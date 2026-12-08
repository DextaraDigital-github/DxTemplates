// Minimal reader for the PDFs of the default (Visualforce) engine: text, page boxes and embedded images. No dependencies.
import zlib from 'node:zlib';

export function inspect(bytes) {
    const pdf = bytes.toString('latin1');
    const streams = [];
    const objects = [pdf];
    const opening = /stream\r?\n/g;
    let match;
    while ((match = opening.exec(pdf))) {
        const start = match.index + match[0].length;
        const end = pdf.indexOf('endstream', start);
        if (end < 0) break;
        try {
            const content = zlib.inflateSync(bytes.subarray(start, end)).toString('latin1');
            streams.push(content);
            objects.push(content);
        } catch {
            streams.push(bytes.subarray(start, end).toString('latin1'));
        }
        opening.lastIndex = end + 'endstream'.length;
    }
    const unescape = value => value.replace(/\\([()\\])/g, '$1');
    const literal = /\(((?:\\.|[^\\)])*)\)/g;
    const text = streams.filter(s => /\bBT\b/.test(s))
        .flatMap(s => [...s.matchAll(/(\((?:\\.|[^\\)])*\)\s*Tj)|(\[(?:\\.|[^\]\\])*\]\s*TJ)/g)])
        .map(shown => [...shown[0].matchAll(literal)].map(part => unescape(part[1])).join(''))
        .join(' ');
    const everything = objects.join('\n');
    return {
        text,
        boxes: [...everything.matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)].map(box => [Number(box[1]), Number(box[2])]),
        images: (everything.match(/\/Subtype\s*\/Image\b/g) || []).length
    };
}
