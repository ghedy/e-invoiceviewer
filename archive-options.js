"use strict";
const autoSave = document.querySelector("#archive-enabled");
const archiveStatus = document.querySelector("#archive-status");
browser.storage.local.get(["autoDownloadInvoices", "autoDownloadFailure"]).then(prefs => {
    autoSave.checked = prefs.autoDownloadInvoices === true;
    autoSave.disabled = false;
    if (prefs.autoDownloadFailure) {
        archiveStatus.textContent = browser.i18n.getMessage("archiveFailed") + " " +
            new Date(prefs.autoDownloadFailure).toLocaleString();
    }
}).catch(() => { archiveStatus.textContent = browser.i18n.getMessage("prefsReadFailed"); });
autoSave.onchange = async () => {
    autoSave.disabled = true;
    try {
        await browser.storage.local.set({autoDownloadInvoices: autoSave.checked});
        archiveStatus.textContent = browser.i18n.getMessage("prefsSaved");
    } catch {
        autoSave.checked = !autoSave.checked;
        archiveStatus.textContent = browser.i18n.getMessage("prefsSaveFailed");
    } finally { autoSave.disabled = false; }
};

const sourceSelect = document.querySelector("#history-source");
const downloadHistory = document.querySelector("#history-download");
const showDownload = document.querySelector("#history-show");
const historyPath = document.querySelector("#history-path");
const stopHistory = document.querySelector("#history-stop");
const historyStatus = document.querySelector("#history-status");
const sources = [];
const diskFiles = document.querySelector("#disk-files");
const emptyFolder = document.querySelector("#disk-empty");

const message = key => browser.i18n.getMessage(key);
document.querySelector("#open-default").onclick = async () => {
    try { await browser.downloads.showDefaultFolder(); }
    catch { archiveStatus.textContent = message("showFailed"); }
};

let currentPath;
function displayPath(path, legacy = false) {
    currentPath = path;
    showDownload.hidden = !path;
    historyPath.textContent = path
        ? message(legacy ? "registeredFolder" : "lastFolder") + " " + path.replace(/[/\\][^/\\]+$/, "")
        : message("unknownFolder");
}
showDownload.onclick = async () => {
    try {
        // IDs may change after a restart. Look up only the exact recorded file.
        const items = await browser.downloads.search({filename:currentPath, state:"complete"});
        const item = items.find(row => row.filename === currentPath && row.exists !== false);
        if (!item || !await browser.downloads.show(item.id)) throw new Error();
    } catch { archiveStatus.textContent = message("showFailed"); }
};
browser.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.lastInvoicePath) displayPath(changes.lastInvoicePath.newValue);
});
async function restorePath() {
    const {lastInvoicePath} = await browser.storage.local.get("lastInvoicePath");
    if (lastInvoicePath) return displayPath(lastInvoicePath);
    // Previous releases did not record timestamps. Never infer the latest
    // folder from key order if more than one directory has been used.
    const all = await browser.storage.local.get(null);
    const paths = Object.keys(all).filter(k => k.startsWith("invoicePath:")).map(k => k.slice(12));
    const dirs = new Set(paths.map(path => path.replace(/[/\\][^/\\]+$/, "")));
    if (!currentPath) displayPath(dirs.size === 1 ? paths[0] : null, true);
}
restorePath().catch(() => { historyPath.textContent = message("prefsReadFailed"); });

const defaultMode = document.querySelector("#default-mode");
const customMode = document.querySelector("#custom-mode");
const chooseFolder = document.querySelector("#choose-folder");
const customPath = document.querySelector("#custom-path");
let destination;
let activeScan = false;
let choosing = false;

function updateDestination() {
    defaultMode.checked = !destination;
    customMode.checked = Boolean(destination);
    customPath.hidden = !destination;
    customPath.textContent = destination ?
        (destination.storageRef?.providerId || message("privateSpace")) + " / " + destination.path : "";
    document.querySelector("#default-info").hidden = Boolean(destination);
    document.querySelector("#default-check").hidden = Boolean(destination);
    defaultMode.disabled = customMode.disabled = chooseFolder.disabled = activeScan || choosing;
    downloadHistory.disabled = activeScan || choosing || !sourceSelect.value;
}
const pickerNotice = document.querySelector("#picker-notice");
const pickerStatus = document.querySelector("#picker-status");
const focusButton = document.querySelector("#focus-picker");
focusButton.onclick = async () => {
    try {
        const focused = await browser.runtime.sendMessage({type:"focusPicker"});
        pickerStatus.textContent = message(focused ? "pickerWaiting" : "pickerHint");
    } catch { pickerStatus.textContent = message("pickerHint"); }
};

async function setDestination(custom) {
    choosing = true;
    autoSave.disabled = true;
    updateDestination();
    try {
        if (custom) {
            pickerNotice.hidden = false;
            pickerStatus.textContent = message("pickerPermission");
            focusButton.hidden = true;
            if (!await browser.permissions.request({permissions:["management"]})) throw new Error();
            pickerStatus.textContent = message("pickerWaiting");
            focusButton.hidden = false;
            const selected = await browser.runtime.sendMessage({type:"chooseDestination"});
            if (!selected) return;
            destination = selected;
        } else {
            await browser.storage.local.set({invoiceDestination:null, autoDownloadInvoices:false});
            destination = null;
        }
        emptyFolder.checked = autoSave.checked = false;
        archiveStatus.textContent = message("destinationChanged");
    } catch { archiveStatus.textContent = message("destinationFailed"); }
    finally {
        pickerNotice.hidden = true;
        choosing = autoSave.disabled = false;
        updateDestination();
    }
}
defaultMode.onchange = () => setDestination(false);
customMode.onchange = chooseFolder.onclick = () => setDestination(true);

async function loadSources() {
    destination = (await browser.storage.local.get("invoiceDestination")).invoiceDestination;
    const {lastInvoiceSource} = await browser.storage.local.get("lastInvoiceSource");
    for (const account of await browser.accounts.list(true)) {
        function addFolders(folders, prefix) {
            for (const folder of folders || []) {
                const label = prefix + " / " + folder.name;
                const index = sources.push(folder.id || {accountId:account.id,path:folder.path}) - 1;
                sourceSelect.add(new Option(label, String(index)));
                if (JSON.stringify(sources[index]) === JSON.stringify(lastInvoiceSource)) {
                    sourceSelect.value = String(index);
                }
                addFolders(folder.subFolders, label);
            }
        }
        addFolders(account.rootFolder?.subFolders || account.folders, account.name);
    }
}
function showHistory(result) {
    const active = ["running","stopping"].includes(result.state);
    activeScan = active;
    updateDestination();
    emptyFolder.disabled = sourceSelect.disabled = active;
    stopHistory.hidden = !active;
    stopHistory.disabled = result.state === "stopping";
    if (result.state !== "idle") {
        const counts = [result.messages, result.saved, result.existing, result.errors].map(String);
        historyStatus.textContent = browser.i18n.getMessage("history_" + result.state) + " " +
            browser.i18n.getMessage("historyCounts", counts);
    }
}
let poll;
async function historyCommand(type, disk) {
    clearTimeout(poll);
    try {
        const result = await browser.runtime.sendMessage({type, disk, folder:sources[sourceSelect.value]});
        showHistory(result);
        if (["running","stopping"].includes(result.state)) {
            poll = setTimeout(() => historyCommand("historyStatus"), 600);
        }
    } catch {
        activeScan = false;
        updateDestination();
        historyStatus.textContent = message("history_failed");
        emptyFolder.disabled = sourceSelect.disabled = false;
        downloadHistory.disabled = !sourceSelect.value;
    }
}
sourceSelect.onchange = async () => {
    downloadHistory.disabled = !sourceSelect.value;
    try {
        await browser.storage.local.set({lastInvoiceSource: sources[sourceSelect.value] ?? null});
    } catch { historyStatus.textContent = message("prefsSaveFailed"); }
};
async function diskSnapshot(files) {
    const disk = new Set();
    if (!files.length) throw new Error("empty");
    for (const file of files) {
        const parts = file.webkitRelativePath.split("/");
        if (parts[0].toLowerCase() !== "fatture") throw new Error("folder");
        if (parts.length !== 3 || !/\.(xml|p7m)$/i.test(file.name) || file.size > 20 * 1024 * 1024) continue;
        const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", await file.arrayBuffer()));
        disk.add(parts[1].toUpperCase() + "/" + Array.from(hash,b=>b.toString(16).padStart(2,"0")).join(""));
    }
    return [...disk];
}
async function startDownload(files) {
    downloadHistory.disabled = emptyFolder.disabled = sourceSelect.disabled = true;
    emptyFolder.checked = false;
    historyStatus.textContent = message("checkingDisk");
    try {
        const disk = files === null ? [] : await diskSnapshot(files);
        await historyCommand("downloadHistory", disk);
    } catch (error) {
        historyStatus.textContent = message(error.message === "empty" ? "noFiles" : "folderFailed");
        emptyFolder.disabled = sourceSelect.disabled = false;
        downloadHistory.disabled = !sourceSelect.value;
    } finally { diskFiles.value = ""; }
}
downloadHistory.onclick = () => {
    if (destination) {
        activeScan = true;
        updateDestination();
        return historyCommand("downloadHistory", null);
    }
    if (emptyFolder.checked) return startDownload(null);
    diskFiles.click();
};
diskFiles.onchange = () => startDownload(diskFiles.files);
stopHistory.onclick = () => historyCommand("stopHistory");
loadSources().then(() => historyCommand("historyStatus")).catch(() => {
    historyStatus.textContent = browser.i18n.getMessage("history_failed");
});
