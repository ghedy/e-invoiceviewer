"use strict";

function recipientFolder(xml) {
    const root = new DOMParser().parseFromString(xml, "application/xml").documentElement;
    if (!/^FatturaElettronica(?:Semplificata)?$/.test(root.localName)) throw new Error("Invalid invoice");
    const child = (parent, name) => Array.from(parent?.children || []).find(el => el.localName === name);
    const recipient = child(child(root, "FatturaElettronicaHeader"), "CessionarioCommittente");
    const data = child(recipient, "DatiAnagrafici") || child(recipient, "IdentificativiFiscali");
    const value = (parent, name) => child(parent, name)?.textContent.trim().toUpperCase() || "";
    const cf = value(data, "CodiceFiscale");
    if (/^(?:[0-9]{11}|[A-Z0-9]{16})$/.test(cf)) return cf;
    const vat = child(data, "IdFiscaleIVA");
    const country = value(vat, "IdPaese");
    const id = value(vat, "IdCodice");
    return /^[A-Z]{2}$/.test(country) && /^[A-Z0-9]{1,28}$/.test(id) ? "PIVA_" + country + id : "Da_verificare";
}
async function downloadOriginal(file, filename, counts) {
    const url = URL.createObjectURL(file);
    try {
        const id = await browser.downloads.download({url, filename, saveAs: false, conflictAction: "uniquify"});
        for (let i = 0; i < 120; i++) {
            const [result] = await browser.downloads.search({id});
            if (result?.state === "complete" && result.exists !== false) {
                counts.lastId = id;
                counts.lastPath = result.filename;
                return result.filename;
            }
            if (result?.state !== "in_progress") break;
            await new Promise(resolve => setTimeout(resolve, 250));
        }
        throw new Error("Invoice download not confirmed");
    } finally {
        URL.revokeObjectURL(url);
    }
}

// Download IDs can change across sessions. Match stored paths against a
// snapshot of Thunderbird's invoice downloads, never arbitrary local files.
async function invoiceDownloads() {
    const records = await browser.downloads.search({
        filenameRegex: "[/\\\\]Fatture[/\\\\][^/\\\\]+[/\\\\][^/\\\\]+\\.(?:[xX][mM][lL]|[pP]7[mM])$",
        state: "complete", limit: 0
    });
    const paths = new Map(), legacy = new Map();
    for (const record of records) {
        if (record.byExtensionId && record.byExtensionId !== browser.runtime.id) continue;
        const path = record.filename;
        const relative = path.replace(/\\/g, "/").split("/").slice(-3).join("/");
        if (!relative.startsWith("Fatture/")) continue;
        if ((paths.get(path)?.startTime ?? -1) >= (record.startTime ?? 0)) continue;
        paths.set(path, record);
        if (record.byExtensionId === browser.runtime.id && record.exists === true) {
            legacy.set(relative, record);
        }
    }
    return {paths, legacy};
}

async function saveOriginalOnce(file, bytes, relative, enabled, batch) {
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    const key = "invoiceSHA256:" + Array.from(digest, b => b.toString(16).padStart(2, "0")).join("");
    if (batch.seen.has(key)) return false;
    const storage = browser.storage.local;
    // A user-selected directory snapshot is authoritative for manual scans.
    if (batch.disk) {
        const recipient = relative.split("/")[1];
        if (batch.disk.has(recipient + "/" + key.slice("invoiceSHA256:".length))) {
            batch.seen.add(key);
            return false;
        }
    } else if (await alreadyDownloaded(key, relative, bytes, batch)) {
        batch.seen.add(key);
        return false;
    }
    if (!await enabled()) return;
    const path = await downloadOriginal(file, relative, batch.counts);
    batch.seen.add(key);
    await storage.set({[key]: path, ["invoicePath:" + path]: key, lastInvoicePath: path});
    return true;
}

async function alreadyDownloaded(key, relative, bytes, batch) {
    const storage = browser.storage.local;
    const previous = (await storage.get(key))[key];
    if (previous) {
        // A cleared download history is not proof of deletion.
        const record = batch.paths.get(previous);
        if (record?.exists !== false) {
            return true;
        }
    }
    // 1.3.4 wrote no hashes. Only adopt an existing download from this
    // extension with the exact recipient, name and size, once per path.
    const old = batch.legacy.get(relative);
    if (!previous && old && batch.paths.get(old.filename) === old &&
        (old.fileSize > 0 ? old.fileSize : old.bytesReceived) === bytes.length) {
        const owner = "invoicePath:" + old.filename;
        if (!(await storage.get(owner))[owner]) {
            await storage.set({[key]: old.filename, [owner]: key});
            return true;
        }
    }
    return false;
}

let clientPromise;
async function archiveClient() {
    if (!await browser.permissions.contains({permissions:["management"]})) {
        throw new Error("Missing provider permission");
    }
    if (!clientPromise) {
        clientPromise = import("./vfs-client/vfs-client.mjs").then(client => {
            client.init({enableExternalProviders:true, configStorageKey:"archiveVfsConnections"});
            return client;
        }).catch(error => { clientPromise = null; throw error; });
    }
    return clientPromise;
}

let pickerWindowId = null;
let pendingDestination = null;

async function focusPicker() {
    const id = pickerWindowId;
    if (!Number.isInteger(id)) return false;
    try {
        const win = await browser.windows.get(id);
        if (id !== pickerWindowId) return false;
        await browser.windows.update(id, win.state === "minimized"
            ? {state:"normal", focused:true} : {focused:true});
        return true;
    } catch { return false; }
}

async function chooseDestination() {
    if (pendingDestination) {
        void focusPicker();
        return pendingDestination;
    }
    pendingDestination = (async () => {
        const client = await archiveClient();
        const entry = await client.showDirectoryPicker({
            id:"invoiceArchive",
            onOpen(id) {
                pickerWindowId = id;
                void focusPicker();
            }
        });
        if (!entry) return null;
        const destination = {path:entry.path, storageRef:entry.storageRef ?? null};
        await browser.storage.local.set({invoiceDestination:destination, autoDownloadInvoices:false});
        return destination;
    })();
    try { return await pendingDestination; }
    finally { pickerWindowId = null; pendingDestination = null; }
}

async function writeArchive(client, batch, folder, stem, extension, file, bytes, enabled) {
    const {path, storageRef} = batch.destination;
    const dir = {path:path.replace(/\/$/, "") + "/" + folder, storageRef};
    let entries = batch.folders.get(folder);
    if (!entries) {
        const parent = await client.list(batch.destination);
        if (!parent.some(entry => entry.name === folder && entry.kind === "directory")) {
            if (!await enabled()) return;
            try { await client.addFolder(dir); }
            catch (err) { if (err.code !== "E:EXIST") throw err; }
        }
        entries = (await client.list(dir)).filter(entry =>
            entry.kind === "file" && /\.(xml|p7m)$/i.test(entry.name));
        batch.folders.set(folder, entries);
    }
    // Read only potential matches. Also recognize renamed originals.
    for (const entry of entries) {
        if (entry.size != null && entry.size !== bytes.length) continue;
        if (!await enabled()) return;
        const previous = await client.readFile({storageRef, path:dir.path + "/" + entry.name});
        if (previous.size !== bytes.length) continue;
        const other = new Uint8Array(await previous.arrayBuffer());
        if (other.every((value, i) => value === bytes[i])) return false;
    }
    for (let suffix = 0; await enabled(); suffix++) {
        const name = stem + (suffix ? "_" + suffix : "") + extension;
        if (entries.some(entry => entry.name === name)) continue;
        const target = {storageRef, path:dir.path + "/" + name};
        try {
            await client.writeFile(target, file, {overwrite:false});
            entries.push({name, size:file.size});
            return true;
        } catch (error) {
            if (error.code !== "E:EXIST") throw error;
            const existing = await client.readFile(target);
            if (existing.size === bytes.length &&
                new Uint8Array(await existing.arrayBuffer()).every((v,i) => v === bytes[i])) return false;
        }
    }
}

async function saveInvoice(item, enabled, batch) {
    const file = await browser.messages.getAttachmentFile(item.messageId, item.partName);
    if (file.size > InvoiceCore.MAX_FILE_BYTES) throw new Error("Oversize invoice");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const folder = recipientFolder(InvoiceCore.extractInvoiceXml(bytes, item.filename));
    const filename = item.filename;
    const extension = filename.match(/(?:\.xml\.p7m|\.xml|\.p7m)$/i)?.[0];
    if (!extension) throw new Error("Invalid extension");
    let stem = filename.slice(0, -extension.length).replace(/[<>:"/\\|?*\x00-\x1f\x7f]/g, "_")
        .replace(/^[. ]+|[. ]+$/g, "").slice(0, 145) || "fattura";
    if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(stem)) stem = "_" + stem;
    const safe = stem.replace(/[\u202a-\u202e\u2066-\u2069]/g, "_");
    if (batch.destination) {
        return writeArchive(await archiveClient(), batch, folder, safe, extension, file, bytes, enabled);
    }
    // Query the download history only when an invoice has been found.
    if (!batch.disk && !batch.paths) Object.assign(batch, await invoiceDownloads());
    return saveOriginalOnce(file, bytes, "Fatture/" + folder + "/" + safe + extension, enabled, batch);
}

let pendingWrite = Promise.resolve();
async function scanArchive(page, enabled, counts, report, disk) {
    const {invoiceDestination} = await browser.storage.local.get("invoiceDestination");
    if (counts && Boolean(invoiceDestination) !== (disk === null)) throw new Error("Destination changed");
    const batch = {counts: counts || {}, seen: new Set(), disk,
        destination:invoiceDestination, folders:new Map()};
    do {
        for (const message of page.messages) {
            if (!await enabled()) return;
            try {
                for (const item of await findInvoices(message, false)) {
                    try {
                        if (!await enabled()) return;
                        const write = pendingWrite.then(() => saveInvoice(item, enabled, batch));
                        pendingWrite = write.catch(() => {});
                        const saved = await write;
                        if (counts && saved !== undefined) counts[saved ? "saved" : "existing"]++;
                    } catch { await report(); }
                }
            } catch { await report(); }
            if (counts) counts.messages++;
        }
        page = page.id ? await browser.messages.continueList(page.id) : null;
    } while (page);
}

const autoEnabled = async () => (await browser.storage.local.get("autoDownloadInvoices")).autoDownloadInvoices === true;
const autoFailure = () => browser.storage.local.set({autoDownloadFailure: Date.now()});
browser.messages.onNewMailReceived.addListener(async (_folder, page) => {
    try {
        if (await autoEnabled()) await scanArchive(page, autoEnabled, null, autoFailure);
    } catch { await autoFailure(); }
});

let history = {state:"idle", messages:0, saved:0, existing:0, errors:0};
async function runHistory(folder, counts, disk) {
    try {
        const first = await browser.messages.list(folder);
        await scanArchive(first, () => counts.state === "running", counts, () => {counts.errors++;}, disk);
        counts.state = counts.state === "stopping" ? "stopped" : "done";
    } catch {
        counts.errors++;
        counts.state = "failed";
    }
}

browser.runtime.onMessage.addListener((request, sender) => {
    if (sender.id !== browser.runtime.id || sender.url !== browser.runtime.getURL("options.html")) return;
    if (request?.type === "focusPicker") return focusPicker();
    if (request?.type === "chooseDestination") return chooseDestination();
    if (request?.type === "downloadHistory") {
        if (request.folder && (request.disk === null || Array.isArray(request.disk)) && !["running","stopping"].includes(history.state)) {
            history = {state:"running", messages:0, saved:0, existing:0, errors:0};
            void runHistory(request.folder, history, request.disk === null ? null : new Set(request.disk));
        }
    } else if (request?.type === "stopHistory") {
        if (history.state === "running") history.state = "stopping";
    } else if (request?.type !== "historyStatus") return;
    return Promise.resolve({...history});
});
