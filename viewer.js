/* global InvoiceCore, invoicePdf */
"use strict";
const openedAttachmentUrls = [];
const token = new URLSearchParams(location.search).get("invoice");
let selectionGeneration = 0;
let printableFrame = null;
const printButton = document.getElementById("print-invoice");
const pdfButton = document.getElementById("download-pdf");

async function saveInvoicePdf(pdf, filename) {
    const url = URL.createObjectURL(pdf);
    try {
        const id = await browser.downloads.download({ url, filename, saveAs: true });
        // The returned ID only confirms that the download started.
        for (let attempt = 0; attempt < 120; attempt++) {
            const [item] = await browser.downloads.search({ id });
            if (item?.state === "complete" && item.filename && item.exists !== false) {
                return browser.i18n.getMessage("pdfSaved", item.filename);
            }
            if (item?.error === "USER_CANCELED") return browser.i18n.getMessage("pdfCanceled");
            if (item?.state !== "in_progress") break;
            await new Promise(resolve => setTimeout(resolve, 250));
        }
        return browser.i18n.getMessage("pdfSaveFailed");
    } catch (error) {
        return browser.i18n.getMessage(/cancel/i.test(error.message) ? "pdfCanceled" : "pdfSaveFailed");
    } finally {
        URL.revokeObjectURL(url);
    }
}

pdfButton.addEventListener("click", async () => {
    const frame = printableFrame;
    if (!frame?.isConnected || pdfButton.disabled) return;
    pdfButton.disabled = true;
    const status = document.getElementById("print-status");
    status.textContent = browser.i18n.getMessage("pdfPreparing");
    try {
        const doc = frame.contentDocument;
        const pdf = await invoicePdf(doc);
        if (frame !== printableFrame) return;
        status.textContent = browser.i18n.getMessage("pdfSaving");
        const base = doc.title.replace(/(?:\.xml)?(?:\.p7m)?$/i, "")
            .replace(/[\\/:*?"<>|\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, "_").slice(0, 175);
        const result = await saveInvoicePdf(pdf, (base || "fattura") + ".pdf");
        if (frame === printableFrame) status.textContent = result;
    } catch {
        if (frame === printableFrame) status.textContent = browser.i18n.getMessage("pdfFailed");
    } finally {
        if (frame === printableFrame) pdfButton.disabled = false;
    }
});

function printInvoice() {
    if (!printableFrame?.isConnected || printButton.disabled) return;
    document.getElementById("print-status").textContent = "";
    try {
        // Print the complete iframe document, not the parent page or its 80vh viewport.
        printableFrame.contentWindow.focus();
        printableFrame.contentWindow.print();
    } catch {
        document.getElementById("print-status").textContent =
            browser.i18n.getMessage("printFailed");
    }
}
printButton.addEventListener("click", printInvoice);
window.addEventListener("unload", () => openedAttachmentUrls.forEach(url => URL.revokeObjectURL(url)));

function childText(parent, localName) {
    return Array.from(parent.children).find(node => node.localName === localName)?.textContent.trim() || "";
}
function renderAttachments(xmlDoc) {
    const list = document.getElementById("attachments-list");
    list.replaceChildren();
    const attachments = Array.from(xmlDoc.getElementsByTagName("*")).filter(node => node.localName === "Allegati");
    document.getElementById("attachments-bar").style.display = attachments.length ? "block" : "none";
    document.getElementById("attachments-title").textContent = attachments.length === 1 ? browser.i18n.getMessage("attachmentOne") : browser.i18n.getMessage("attachmentMany");
    for (const [index, node] of attachments.entries()) {
        const name = (childText(node, "NomeAttachment") || browser.i18n.getMessage("attachmentName", String(index + 1)))
            .replace(/[\\/:*?"<>|\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, "_").slice(0, 180);
        const format = childText(node, "FormatoAttachment").toLowerCase();
        const compression = childText(node, "AlgoritmoCompressione");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "attachment-button";
        button.textContent = name;
        // Decode on click: opening an invoice need not decode every embedded PDF.
        button.addEventListener("click", async () => {
            button.disabled = true;
            try {
                const bytes = InvoiceCore.decodeAttachment(childText(node, "Attachment"));
                const pdf = !compression && (format === "pdf" || /\.pdf$/i.test(name)) && InvoiceCore.isPdf(bytes);
                const url = URL.createObjectURL(new Blob([bytes], { type: pdf ? "application/pdf" : "application/octet-stream" }));
                openedAttachmentUrls.push(url);
                if (pdf) {
                    await browser.tabs.create({ url });
                } else {
                    const link = document.createElement("a");
                    link.href = url;
                    link.download = name;
                    link.click();
                    document.getElementById("attachment-status").textContent =
                        browser.i18n.getMessage("attachmentSaved");
                }
            } catch {
                document.getElementById("attachment-status").textContent =
                    browser.i18n.getMessage("attachmentFailed");
            } finally { button.disabled = false; }
        });
        list.appendChild(button);
    }
}
const stylesheet = fetch(browser.runtime.getURL("shared/assets/assofattura.xsl")).then(response => {
    if (!response.ok) throw new Error(browser.i18n.getMessage("styleLoadFailed"));
    return response.text();
});
// Avoid an unhandled rejection if the viewer was opened without a valid token.
stylesheet.catch(() => {});
async function showInvoice(index = 0) {
    const generation = ++selectionGeneration;
    printableFrame = null;
    printButton.disabled = true;
    pdfButton.disabled = true;
    document.getElementById("print-status").textContent = "";
    const container = document.getElementById("invoice-container");
    container.replaceChildren();
    document.getElementById("attachments-list").replaceChildren();
    document.getElementById("attachments-bar").style.display = "none";
    document.getElementById("attachment-status").textContent = "";
    try {
        const data = await browser.runtime.sendMessage({ type: "getInvoice", token, index });
        if (generation !== selectionGeneration) return;
        const xml = InvoiceCore.checkXmlText(data.xml);
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xml, "application/xml");
        if (xmlDoc.querySelector("parsererror")) throw new Error(browser.i18n.getMessage("malformedXml"));
        const root = xmlDoc.documentElement;
        const namespaces = new Set([
            "http://www.fatturapa.gov.it/sdi/fatturapa/v1.0",
            "http://www.fatturapa.gov.it/sdi/fatturapa/v1.1",
            "http://ivaservizi.agenziaentrate.gov.it/docs/xsd/fatture/v1.2",
            "http://ivaservizi.agenziaentrate.gov.it/docs/xsd/fatture/v1.0"
        ]);
        if (!["FatturaElettronica", "FatturaElettronicaSemplificata"].includes(root.localName) ||
            !namespaces.has(root.namespaceURI)) throw new Error(browser.i18n.getMessage("unsupportedFormat"));
        const stack = [[root, 0]];
        let count = 0;
        while (stack.length) {
            const [node, depth] = stack.pop();
            if (++count > 50000 || depth > 64) throw new Error(browser.i18n.getMessage("tooComplex"));
            for (const child of node.children) stack.push([child, depth + 1]);
        }
        const xslDoc = parser.parseFromString(await stylesheet, "application/xml");
        if (generation !== selectionGeneration) return;
        if (xslDoc.querySelector("parsererror")) throw new Error(browser.i18n.getMessage("invalidStyle"));
        const processor = new XSLTProcessor();
        processor.importStylesheet(xslDoc);
        const result = processor.transformToDocument(xmlDoc);
        if (!result?.documentElement || !result.querySelector("#fattura-container")?.textContent.trim()) {
            throw new Error(browser.i18n.getMessage("emptyTransform"));
        }
        const printStyle = result.createElement("style");
        printStyle.textContent = `
            @media print {
                @page { margin: 10mm; }
                /* Keep the XSL's screen widths and typography: fit the whole
                   invoice to paper in the print dialog instead of reflowing tables. */
                html, body { height: auto; overflow: visible; }
                *, *::before, *::after {
                    print-color-adjust: exact !important;
                    -webkit-print-color-adjust: exact !important;
                }
                tr { break-inside: avoid; }
                thead { display: table-header-group; }
            }
        `;
        result.querySelector("head").appendChild(printStyle);
        const frame = document.createElement("iframe");
        frame.title = browser.i18n.getMessage("invoiceFrame");
        // Same-origin access and modal permission allow the parent to call print().
        // Scripts, forms, popups and top navigation remain blocked by the sandbox;
        // the document CSP independently disallows scripts and remote resources.
        frame.setAttribute("sandbox", "allow-same-origin allow-modals");
        frame.addEventListener("load", () => {
            if (generation !== selectionGeneration || !frame.isConnected) return;
            // The pinned XSL defines every output element and attribute. Invoice
            // values are text nodes. Copy the transformed DOM without parsing HTML.
            const target = frame.contentDocument;
            target.title = data.filename;
            for (const style of result.querySelectorAll("head > style")) {
                target.head.appendChild(target.importNode(style, true));
            }
            target.body.replaceChildren(target.importNode(result.querySelector("#fattura-container"), true));
            printableFrame = frame;
            printButton.disabled = false;
            pdfButton.disabled = false;
        }, { once: true });
        frame.src = browser.runtime.getURL("invoice-frame.html");
        container.replaceChildren(frame);
        document.getElementById("title").textContent = browser.i18n.getMessage("invoiceFilename", data.filename);
        document.getElementById("security-status").textContent =
            (data.senderMatches ? browser.i18n.getMessage("senderMatches") : browser.i18n.getMessage("senderUnverified")) +
            browser.i18n.getMessage("securityStatus");
        const selector = document.getElementById("invoice-select");
        selector.replaceChildren(...data.filenames.map((filename, i) => {
            const option = document.createElement("option");
            option.value = i;
            option.textContent = filename;
            return option;
        }));
        selector.value = index;
        document.getElementById("invoice-choice").hidden = data.filenames.length < 2;
        renderAttachments(xmlDoc);
    } catch (error) {
        if (generation !== selectionGeneration) return;
        document.getElementById("title").textContent = browser.i18n.getMessage("viewerFailed");
        container.textContent = error.message || browser.i18n.getMessage("reopen");
    }
}
document.getElementById("invoice-select").addEventListener("change", event => showInvoice(Number(event.target.value)));
showInvoice();

