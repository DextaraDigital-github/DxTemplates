import fs from 'node:fs';
import zlib from 'node:zlib';

const file = process.argv[2];
const casesFile = process.argv[3] || new URL('./cases.json', import.meta.url);
if (!file) throw new Error('Usage: node analyze-pdf.mjs <pdf-path> [cases.json]');
const bytes = fs.readFileSync(file);
const pdf = bytes.toString('latin1');
const cases = JSON.parse(fs.readFileSync(casesFile, 'utf8'));
const streams = [];
const streamRE = /stream\r?\n/g;
let match;
while ((match = streamRE.exec(pdf))) {
    const start = match.index + match[0].length;
    const end = pdf.indexOf('endstream', start);
    if (end < 0) break;
    let content;
    try {
        content = zlib.inflateSync(bytes.subarray(start, end)).toString('latin1');
    } catch {
        content = bytes.subarray(start, end).toString('latin1');
    }
    if (content.trim()) streams.push(content);
    streamRE.lastIndex = end + 'endstream'.length;
}

const all = streams.join('\n');
const pages = (pdf.match(/\/Type\s*\/Page\b/g) || []).length;
const widths = [...all.matchAll(/(-?(?:\d+(?:\.\d*)?|\.\d+))\s+w\b/g)].map(x => Number(x[1]));
const decodePdfString = value => value.replace(/\\([()\\])/g, '$1').replace(/\\n/g, '\n').replace(/\\r/g, '\r');
const textItems = streams.flatMap((stream, page) =>
    [...stream.matchAll(/BT\s*\/([A-Za-z0-9]+)\s+([\d.]+)\s+Tf\s*1\s+0\s+0\s+1\s+(-?[\d.]+)\s+(-?[\d.]+)\s+Tm\s*\(((?:\\.|[^\\)])*)\)\s*Tj\s*ET/g)]
        .map(x => ({ font: x[1], size: Number(x[2]), x: Number(x[3]), y: Number(x[4]), text: decodePdfString(x[5]), offset: x.index, page }))
);

function rgb(hex) {
    const h = hex.replace('#', '');
    return [0, 2, 4].map(i => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(5).replace(/\.?0+$/, '')).join(' ');
}
function parsePaths(source, page) {
    let fillColor = '';
    let points = [];
    const paths = [];
    for (const line of source.split(/\r?\n/)) {
        const color = line.match(/^\s*(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+rg\b/);
        if (color) fillColor = color.slice(1, 4).join(' ');
        const point = line.match(/^\s*(-?[\d.]+)\s+(-?[\d.]+)\s+[ml]\b/);
        if (point) points.push([Number(point[1]), Number(point[2])]);
        if (/^\s*h\s*$/.test(line)) continue;
        if (/^\s*f\*?\s*$/.test(line)) {
            if (points.length) {
                const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
                paths.push({
                    color: fillColor,
                    page,
                    x: Math.min(...xs), y: Math.min(...ys),
                    width: Math.max(...xs) - Math.min(...xs),
                    height: Math.max(...ys) - Math.min(...ys)
                });
            }
            points = [];
        }
        if (/^\s*n\s*$/.test(line)) points = [];
    }
    return paths;
}
const paths = streams.flatMap((stream, page) => parsePaths(stream, page));
function cellPath(item) {
    return paths
        .filter(p => p.page === item.page && p.width > 100 && p.width <= 560 && p.height > 5 && p.height <= 60 &&
            item.x >= p.x - 1 && item.x <= p.x + p.width + 1 && item.y >= p.y - 1 && item.y <= p.y + p.height + 1)
        .sort((a, b) => b.width * b.height - a.width * a.height)[0] || null;
}
function fontFill(item) {
    const before = streams[item.page].slice(0, item.offset);
    const fills = [...before.matchAll(/(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+rg\b/g)];
    return fills.length ? fills[fills.length - 1].slice(1, 4).join(' ') : null;
}
function expectedFill(item, hex) {
    const path = item && cellPath(item);
    return path ? path.color === rgb(hex) : false;
}
function tableCellPaths(test) {
    const caseItems = textItems.filter(item => item.text.startsWith(`${test.id} `) ||
        (test.expected.boldText && item.text.includes(test.expected.boldText)));
    const cellPaths = caseItems.map(item => cellPath(item)).filter(Boolean);
    if (!cellPaths.length) return { caseItems, cellPaths, box: null, outlines: [] };
    const box = {
        x: Math.min(...cellPaths.map(p => p.x)),
        y: Math.min(...cellPaths.map(p => p.y)),
        right: Math.max(...cellPaths.map(p => p.x + p.width)),
        top: Math.max(...cellPaths.map(p => p.y + p.height))
    };
    const outlines = paths.filter(p =>
        p.page === caseItems[0].page &&
        p.width > 0 && p.height > 0 &&
        (p.width <= 3 || p.height <= 3) &&
        p.x >= box.x - 3 && p.x + p.width <= box.right + 3 &&
        p.y >= box.y - 3 && p.y + p.height <= box.top + 3
    );
    return { caseItems, cellPaths, box, outlines };
}

const results = cases.map((test, index) => {
    const html = test.contentHtml;
    const { caseItems, cellPaths, box, outlines } = tableCellPaths(test);
    const byText = text => caseItems.find(item => item.text === text) || null;
    const cellFills = [...html.matchAll(/<(?:th|td)\b[^>]*style="[^"]*background-color:\s*([^;"]+)/g)].map(x => x[1].toLowerCase());
    const borderPaths = test.expected.borderColor ? outlines.filter(p => p.color === rgb(test.expected.borderColor)) : [];
    const borderThicknessPt = borderPaths.map(p => Math.min(p.width, p.height)).filter(n => n > 0 && n < 4);
    const noBorders = test.expected.borders === 'NoBorders';
    const expectedBorderWidthPt = test.expected.tableBorderWidth === '2.5px' || test.expected.borders?.startsWith('Thick') ? 1.875 : 0.75;
    const expectedBorderWidthFound = noBorders ? outlines.length === 0 :
        borderThicknessPt.some(width => Math.abs(width - expectedBorderWidthPt) < 0.02);
    const normalFont = byText(`${test.id} R1C2`)?.font || null;
    const boldFont = test.expected.boldText ? caseItems.find(item => item.text.includes(test.expected.boldText))?.font || null : null;
    const firstColumnFont = byText(`${test.id} R1C1`)?.font || null;
    const mergedHeaderPath = test.expected.headerFill ? cellPath(byText(`${test.id} HEADER`)) : null;
    const blackBoxes = cellPaths.filter(p => p.color === '0 0 0');
    const missingMarkers = [`${test.id} HEADER`, `${test.id} HEAD2`, ...[1, 2, 3].flatMap(r => [`${test.id} R${r}C1`, `${test.id} R${r}C2`])]
        .filter(token => !byText(token) && !(test.expected.headerColspan && token === `${test.id} HEAD2`))
        .filter(token => test.id !== 'BOLD_MERGE_FIELD' || !token.endsWith('R1C1'));
    const found = {
        headerFillStored: (html.match(/<th\b[^>]*style="[^"]*background-color:\s*([^;"]+)/) || [])[1] || null,
        bodyFillStored: (html.match(/<td\b[^>]*style="[^"]*background-color:\s*([^;"]+)/) || [])[1] || null,
        missingCellTokens: missingMarkers,
        headerFillInPdf: test.expected.headBackground ? expectedFill(byText(`${test.id} HEADER`), test.expected.headBackground) : null,
        bodyFillInPdf: test.expected.bodyBackground ? expectedFill(byText(`${test.id} R1C1`), test.expected.bodyBackground) : null,
        firstColumnFillInPdf: test.expected.firstColumnFill ? expectedFill(byText(`${test.id} R1C1`), test.expected.firstColumnFill) : null,
        firstColumnBoldInPdf: test.expected.bold ? Boolean(firstColumnFont && normalFont && firstColumnFont !== normalFont) : null,
        bandFillInPdf: test.expected.bandFill ? expectedFill(byText(`${test.id} R2C1`), test.expected.bandFill) && expectedFill(byText(`${test.id} R2C2`), test.expected.bandFill) : null,
        bandAlternationInPdf: test.expected.bandFill ? expectedFill(byText(`${test.id} R1C1`), test.expected.bodyBackground) && expectedFill(byText(`${test.id} R2C1`), test.expected.bandFill) && expectedFill(byText(`${test.id} R3C1`), test.expected.bodyBackground) : null,
        borderColorInPdf: test.expected.borderColor ? (noBorders ? outlines.length === 0 : borderPaths.length > 0) : null,
        borderWidthMatches: test.expected.borderColor ? expectedBorderWidthFound : null,
        borderPathCount: test.expected.borderColor ? borderPaths.length : null,
        allOutlinePathCount: test.expected.borderColor ? outlines.length : null,
        borderThicknessPt: test.expected.borderColor ? [...new Set(borderThicknessPt)].sort((a, b) => a - b) : null,
        borderPathDetails: test.expected.borderColor ? borderPaths.map(p => ({ color: p.color, x: p.x, y: p.y, width: p.width, height: p.height })) : null,
        boldMarkerInPdf: test.expected.boldText ? Boolean(caseItems.find(item => item.text.includes(test.expected.boldText))) : null,
        boldFontResource: boldFont,
        bodyFontResource: test.expected.boldText ? normalFont : null,
        boldUsesDistinctFont: test.expected.boldText ? Boolean(boldFont && normalFont && boldFont !== normalFont) : null,
        mergeFieldValueInPdf: test.expected.mergedValue ? Boolean(byText(`${test.expected.boldText} ${test.expected.mergedValue}`)) : null,
        mergeTokenStillInPdf: test.expected.mergeField ? caseItems.some(item => item.text.includes(test.expected.mergeField)) : null,
        headerTextColourInPdf: test.expected.headerFont ? fontFill(byText(`${test.id} HEADER`)) === rgb(test.expected.headerFont) : null,
        bodyTextColourInPdf: test.expected.bodyFont ? fontFill(byText(`${test.id} R1C1`)) === rgb(test.expected.bodyFont) : null,
        headerColspan: test.expected.headerColspan ? /<th[^>]*colspan="2"/.test(html) : null,
        mergedHeaderFillInPdf: test.expected.headerFill ? mergedHeaderPath?.color === rgb(test.expected.headerFill) : null,
        mergedFillWidthPt: test.expected.headerFill ? mergedHeaderPath?.width || 0 : null,
        mergedSpanFullWidth: test.expected.headerFill ? Boolean(mergedHeaderPath && box && Math.abs(mergedHeaderPath.width - (box.right - box.x)) < 0.1) : null,
        tableBoundsPt: box ? { x: box.x, y: box.y, width: box.right - box.x, height: box.top - box.y } : null,
        storedCellFills: cellFills,
        foundCellFillColours: [...new Set(cellPaths.map(p => p.color))],
        mappedCellFills: Object.fromEntries(caseItems.map(item => [item.text, cellPath(item) ? cellPath(item).color : null])),
        blackBoxCount: blackBoxes.filter(p => p.width > 100 && p.height > 5).length,
        borderColorPathThicknessPt: test.expected.borderColor ? borderPaths.map(p => Math.min(p.width, p.height)).sort((a, b) => a - b) : null
    };
    return { id: test.id, expected: test.expected, found };
});

const analysis = { pdfBytes: bytes.length, pageCount: pages, decodedStreams: streams.length, strokeWidthsPt: [...new Set(widths)].sort((a, b) => a - b), results };
const outputPath = process.argv[4];
if (outputPath) fs.writeFileSync(outputPath, `${JSON.stringify(analysis, null, 2)}\n`);
else console.log(JSON.stringify(analysis, null, 2));
