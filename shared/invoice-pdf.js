"use strict";

// Collect the layout from the script-free XSL preview, including off-screen rows.
function invoiceLayout(doc) {
    const root = doc.getElementById("fattura-container");
    const origin = root.getBoundingClientRect();
    const boxes = [], lines = [], rows = [];
    let width = origin.width, height = origin.height;
    function position(rect) {
        const x = rect.left - origin.left, y = rect.top - origin.top;
        width = Math.max(width, x + rect.width);
        height = Math.max(height, y + rect.height);
        return { x, y, w: rect.width, h: rect.height, bottom: y + rect.height };
    }
    const range = doc.createRange();
    // Split wrapped nodes until each fragment occupies one visual line.
    function addText(node, style, start, end) {
        range.setStart(node, start);
        range.setEnd(node, end);
        const rects = range.getClientRects();
        if (!rects.length) return;
        if (rects.length > 1 && end - start > 1) {
            let mid = Math.floor((start + end) / 2);
            if (/[\uDC00-\uDFFF]/.test(node.data[mid])) mid++;
            if (mid < end) {
                addText(node, style, start, mid);
                addText(node, style, mid, end);
                return;
            }
        }
        const text = node.data.slice(start, end).replace(/[\t\n\r ]+/g, " ");
        if (!text.trim()) return;
        const pos = position(range.getBoundingClientRect());
        if (!pos.w || !pos.h) return;
        lines.push({ ...pos, text, color: style.color,
            font: [style.fontStyle, style.fontWeight, style.fontSize, style.fontFamily].join(" ") });
    }
    for (const el of root.querySelectorAll("*")) {
        const style = doc.defaultView.getComputedStyle(el);
        if (style.visibility !== "visible" || !el.getClientRects().length) continue;
        const pos = position(el.getBoundingClientRect());
        if (el.localName === "tr") rows.push(pos);
        const edges = ["Top", "Right", "Bottom", "Left"].map(side =>
            parseFloat(style["border" + side + "Width"]) || 0);
        if (edges.some(Boolean) || style.backgroundColor !== "rgba(0, 0, 0, 0)") {
            boxes.push({ ...pos, edges, fill: style.backgroundColor });
        }
        for (const node of el.childNodes) {
            if (node.nodeType === 3 && node.data.trim()) addText(node, style, 0, node.length);
        }
    }
    if (!lines.length || !width) throw new Error("Empty invoice");
    return { boxes, lines, rows, width: width + 2, height: height + 2 };
}

async function invoicePdf(doc) {
    const { boxes, lines, rows, width, height } = invoiceLayout(doc);
    const canvas = document.createElement("canvas");
    const scale = 2000 / width;
    const capacity = width * 786 / 539;
    const images = [];
    for (let top = 0; top < height;) {
        if (!doc.defaultView || images.length >= 250) throw new Error("PDF unavailable");
        let end = Math.min(height, top + capacity);
        // Keep ordinary rows together. Oversized rows can break between lines.
        for (const group of [rows, lines]) {
            for (const item of group) {
                if (item.y > top && item.y < end && item.bottom > end) end = item.y;
            }
        }
        canvas.width = 2000;
        canvas.height = Math.ceil((end - top) * scale);
        const ctx = canvas.getContext("2d", { alpha: false });
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(scale, scale);
        ctx.translate(1, 1 - top);
        for (const b of boxes) {
            if (b.bottom <= top || b.y >= end) continue;
            ctx.fillStyle = b.fill;
            ctx.fillRect(b.x, b.y, b.w, b.h);
        }
        // The XSL uses vertical borders only between detail and reference rows.
        // Draw the four CSS edges independently, after all backgrounds.
        ctx.fillStyle = "black";
        for (const b of boxes) {
            if (b.bottom < top || b.y >= end) continue;
            const [t, r, bottom, l] = b.edges;
            if (t) ctx.fillRect(b.x, b.y - t / 2, b.w, t);
            if (r) ctx.fillRect(b.x + b.w - r / 2, b.y, r, b.h);
            if (bottom) ctx.fillRect(b.x, b.bottom - bottom / 2, b.w, bottom);
            if (l) ctx.fillRect(b.x - l / 2, b.y, l, b.h);
        }
        ctx.textBaseline = "middle";
        for (const line of lines) {
            if (line.y < top || line.y >= end) continue;
            ctx.font = line.font;
            ctx.fillStyle = line.color;
            ctx.fillText(line.text, line.x, line.y + line.h / 2, line.w);
        }
        const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.96));
        if (!blob) throw new Error("Image encoding failed");
        images.push({ blob, width: canvas.width, height: canvas.height });
        top = end;
    }
    return pdfPages(images);
}

// PDF 1.4 with one JPEG per A4 page. All structural strings are ASCII,
// so Blob byte sizes give exact cross-reference offsets even for binary images.
function pdfPages(images) {
    const parts = ["%PDF-1.4\n"];
    const offsets = [];
    let size = parts[0].length;
    function object(...content) {
        offsets.push(size);
        const part = new Blob([offsets.length + " 0 obj\n", ...content, "\nendobj\n"]);
        parts.push(part);
        size += part.size;
    }
    object("<< /Type /Catalog /Pages 2 0 R >>");
    const refs = images.map((_, i) => (3 + 3 * i) + " 0 R");
    object("<< /Type /Pages /Count " + refs.length + " /Kids [" + refs.join(" ") + "] >>");
    for (const { blob, width, height } of images) {
        const id = offsets.length + 1;
        object("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] " +
            "/Resources << /XObject << /Im " + (id + 1) + " 0 R >> >> /Contents " + (id + 2) + " 0 R >>");
        object("<< /Type /XObject /Subtype /Image /Width " + width + " /Height " + height +
            " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " +
            blob.size + " >>\nstream\n", blob, "\nendstream");
        const h = 539 * height / width;
        const cmd = "q 539 0 0 " + h.toFixed(3) + " 28 " + (814 - h).toFixed(3) + " cm /Im Do Q\n";
        object("<< /Length " + cmd.length + " >>\nstream\n" + cmd + "endstream");
    }
    const count = offsets.length + 1;
    parts.push("xref\n0 " + count + "\n0000000000 65535 f \n");
    for (const pos of offsets) parts.push(String(pos).padStart(10, "0") + " 00000 n \n");
    parts.push("trailer\n<< /Size " + count + " /Root 1 0 R >>\nstartxref\n" + size + "\n%%EOF\n");
    return new Blob(parts, { type: "application/pdf" });
}
