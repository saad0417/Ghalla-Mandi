// Saves the open page as a PDF without the print window. The browser itself draws the page, in the way it is printed,
// so Urdu letters join as they should. Sizes are in CSS pixels, of which A4 has 794 by 1123.
const page = { width: 794, height: 1123, margin: 53 };
const inner = { width: page.width - 2 * page.margin, height: page.height - 2 * page.margin };
const sharpness = 2.5;
const svgSpace = "http://www.w3.org/2000/svg";

const asDataUrl = async (url) => {
    const blob = await (await fetch(url)).blob();
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
};

// All styles of the app with those for paper switched on. A drawing may not load files, so the fonts go inside.
const printStyles = async () => {
    let css = [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]).map((rule) => rule.cssText).join("\n")
        .replaceAll("@media print", "@media all")
        .replaceAll("@media screen", "@media speech");

    for (const url of new Set([...css.matchAll(/url\("([^"]+\.woff2)"\)/g)].map((match) => match[1]))) css = css.replaceAll(url, await asDataUrl(url));

    return `${css}\n*, ::before, ::after { animation: none !important; transition: none !important; }`;
};

const draw = (css) => {
    const drawing = document.implementation.createDocument(svgSpace, "svg");
    const style = drawing.createElementNS(svgSpace, "style");
    const frame = drawing.createElementNS(svgSpace, "foreignObject");
    const html = document.documentElement.cloneNode();

    style.textContent = css;
    html.removeAttribute("data-theme");
    html.append(document.body.cloneNode(true));
    html.querySelectorAll("script").forEach((script) => script.remove());
    frame.setAttribute("width", "100%");
    frame.setAttribute("height", "100%");
    frame.append(html);
    drawing.documentElement.style.fontSize = "13px";
    drawing.documentElement.append(style, frame);

    return (height) => {
        drawing.documentElement.setAttribute("width", inner.width);
        drawing.documentElement.setAttribute("height", height);
        return new XMLSerializer().serializeToString(drawing);
    };
};

// How long the page is, and where it can be cut without cutting through a line or a row
const measure = async (svg) => {
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const frame = document.createElement("iframe");
    frame.style.cssText = `position: fixed; left: -9999px; width: ${inner.width}px; height: ${inner.height}px; visibility: hidden`;
    frame.src = url;

    try {
        await new Promise((resolve) => {
            frame.onload = resolve;
            document.body.append(frame);
        });
        const paper = frame.contentDocument;
        const body = paper.querySelector("body");
        body.getBoundingClientRect();
        await paper.fonts.ready;

        const height = Math.ceil(body.getBoundingClientRect().bottom);
        const whole = [...body.querySelectorAll("li, tr, p, dt, dd, h1, h2, h3, [class*='break-inside-avoid']")].map((part) => {
            const { top, bottom } = part.getBoundingClientRect();
            // A heading stays with what comes after it
            return { top, bottom: part.matches("h1, h2, h3") ? bottom + 60 : bottom };
        });

        const cuts = [0];
        while (height - cuts.at(-1) > inner.height) {
            const limit = cuts.at(-1) + inner.height;
            let cut = limit;
            for (let part; (part = whole.find(({ top, bottom }) => top < cut - 1 && bottom > cut + 1)); ) cut = part.top;
            cuts.push(cut > cuts.at(-1) + 1 ? Math.floor(cut) : limit);
        }
        return [...cuts, height];
    } finally {
        frame.remove();
        URL.revokeObjectURL(url);
    }
};

// The smallest PDF there is: one picture on each page
const writePdf = (pictures) => {
    const parts = [];
    const places = [];
    let length = 0;
    const write = (part) => {
        parts.push(part);
        length += part.length;
    };
    const object = (text, picture) => {
        places.push(length);
        write(`${places.length} 0 obj\n${text}\n`);
        if (picture) {
            write("stream\n");
            write(picture);
            write("\nendstream\n");
        }
        write("endobj\n");
    };

    write("%PDF-1.4\n");
    object("<< /Type /Catalog /Pages 2 0 R >>");
    object(`<< /Type /Pages /Count ${pictures.length} /Kids [${pictures.map((_, index) => `${3 + index * 3} 0 R`).join(" ")}] >>`);
    pictures.forEach(({ bytes, width, height }, index) => {
        const first = 3 + index * 3;
        const show = "q 595 0 0 842 0 0 cm /P Do Q";
        object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /P ${first + 2} 0 R >> >> /Contents ${first + 1} 0 R >>`);
        object(`<< /Length ${show.length} >>`, show);
        object(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>`, bytes);
    });

    const start = length;
    write(`xref\n0 ${places.length + 1}\n0000000000 65535 f \n${places.map((place) => `${String(place).padStart(10, "0")} 00000 n \n`).join("")}`);
    write(`trailer\n<< /Size ${places.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`);

    return new Blob(parts, { type: "application/pdf" });
};

export const savePdf = async () => {
    const drawing = draw(await printStyles());
    const cuts = await measure(drawing(inner.height));

    const image = new Image();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(drawing(cuts.at(-1)))}`;
    await image.decode();

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(page.width * sharpness);
    canvas.height = Math.round(page.height * sharpness);
    const pen = canvas.getContext("2d");
    pen.scale(sharpness, sharpness);

    const pictures = [];
    for (const [index, end] of cuts.slice(1).entries()) {
        const height = end - cuts[index];
        pen.fillStyle = "white";
        pen.fillRect(0, 0, page.width, page.height);
        pen.drawImage(image, 0, cuts[index], inner.width, height, page.margin, page.margin, inner.width, height);
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
        pictures.push({ bytes: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height });
    }

    const link = document.createElement("a");
    link.href = URL.createObjectURL(writePdf(pictures));
    link.download = `${document.title}.pdf`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
};
