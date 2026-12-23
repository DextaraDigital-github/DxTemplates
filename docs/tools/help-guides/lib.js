// Builds the Word guides of docs/product/help-new from the plain content files in ./guides.
// Run: DOCX_PATH=<folder with node_modules/docx> node build.js   (see build.js)
// Content blocks: h1, h2, h3, p, note, steps, bullets, table, shot (screenshot placeholder).
const path = require('path');
const docx = require(path.join(process.env.DOCX_PATH || '.', 'node_modules', 'docx'));
const {
    Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, ShadingType, AlignmentType,
    Footer, Header, PageNumber, LevelFormat, BorderStyle, PageBreak
} = docx;

const VERSION = '0.26';
const DATE = '2026-12-23';
const FONT = 'Calibri';
const BLUE = '1B365D';

// the content API used by the guide files
class Guide {
    constructor(number, file, title, tagline) {
        this.number = number;
        this.file = file;
        this.title = title;
        this.tagline = tagline;
        this.blocks = [];
        this.shots = [];
    }
    h1(t) { this.blocks.push({ k: 'h1', t }); return this; }
    h2(t) { this.blocks.push({ k: 'h2', t }); return this; }
    h3(t) { this.blocks.push({ k: 'h3', t }); return this; }
    p(t) { this.blocks.push({ k: 'p', t }); return this; }
    note(label, t) { this.blocks.push({ k: 'note', label, t }); return this; }
    steps(items) { this.blocks.push({ k: 'steps', items }); return this; }
    bullets(items) { this.blocks.push({ k: 'bullets', items }); return this; }
    table(head, rows, widths) { this.blocks.push({ k: 'table', head, rows, widths }); return this; }
    // screen: where, state: what must be on screen, notes: extra capture advice
    shot(screen, state, notes = '') {
        const id = `T-${this.number}-${String(this.shots.length + 1).padStart(2, '0')}`;
        this.shots.push({ id, guide: this.file, screen, state, notes });
        this.blocks.push({ k: 'shot', id, text: `[Screenshot ${id}: ${screen}. ${state}]` });
        return this;
    }
}

// **bold** and `code` inside text
function runs(text, base = {}) {
    const out = [];
    const re = /(\*\*[^*]+\*\*|`[^`]+`|\[VERIFY ON SCREEN\])/g;
    let last = 0;
    let m;
    const s = String(text);
    while ((m = re.exec(s))) {
        if (m.index > last) out.push(new TextRun({ text: s.slice(last, m.index), font: FONT, ...base }));
        const tok = m[0];
        if (tok.startsWith('**')) out.push(new TextRun({ text: tok.slice(2, -2), bold: true, font: FONT, ...base }));
        else if (tok.startsWith('`')) out.push(new TextRun({ text: tok.slice(1, -1), font: 'Consolas', size: 20, ...base }));
        else out.push(new TextRun({ text: tok, bold: true, color: 'B00020', highlight: 'yellow', font: FONT, ...base }));
        last = m.index + tok.length;
    }
    if (last < s.length) out.push(new TextRun({ text: s.slice(last), font: FONT, ...base }));
    return out;
}

const cellBorder = { style: BorderStyle.SINGLE, size: 4, color: 'BFC5CC' };
const borders = { top: cellBorder, bottom: cellBorder, left: cellBorder, right: cellBorder };

function buildTable(b) {
    const cols = b.head.length;
    const total = 9360; // US Letter, 1 inch margins, in DXA
    const widths = b.widths || Array(cols).fill(Math.floor(total / cols));
    const sum = widths.reduce((a, x) => a + x, 0);
    const scaled = widths.map(w => Math.floor((w / sum) * total));
    const mk = (text, i, header) => new TableCell({
        width: { size: scaled[i], type: WidthType.DXA },
        borders,
        shading: header ? { fill: BLUE, type: ShadingType.CLEAR, color: 'auto' } : undefined,
        margins: { top: 60, bottom: 60, left: 100, right: 100 },
        children: [new Paragraph({ spacing: { after: 0 }, children: runs(text, header ? { bold: true, color: 'FFFFFF', size: 20 } : { size: 20 }) })]
    });
    return new Table({
        width: { size: total, type: WidthType.DXA },
        columnWidths: scaled,
        rows: [
            new TableRow({ tableHeader: true, cantSplit: true, children: b.head.map((h, i) => mk(h, i, true)) }),
            ...b.rows.map(r => new TableRow({ cantSplit: true, children: r.map((c, i) => mk(c, i, false)) }))
        ]
    });
}

function build(guide) {
    const numberingConfigs = [{
        reference: 'bul',
        levels: [{ level: 0, format: LevelFormat.BULLET, text: '\u2022', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }]
    }];
    const children = [];
    // cover block
    children.push(new Paragraph({ spacing: { before: 1800, after: 120 }, children: [new TextRun({ text: 'DxTemplates', font: FONT, size: 28, color: '6B7785', bold: true })] }));
    children.push(new Paragraph({ heading: HeadingLevel.TITLE, spacing: { after: 160 }, children: [new TextRun({ text: guide.title, font: FONT })] }));
    children.push(new Paragraph({ spacing: { after: 240 }, children: runs(guide.tagline, { size: 26, color: '444444' }) }));
    children.push(new Paragraph({
        border: { top: { style: BorderStyle.SINGLE, size: 12, color: BLUE, space: 6 } },
        spacing: { before: 240, after: 60 },
        children: runs(`New canvas builder guide ${guide.number} of 14`, { size: 22, color: '444444' })
    }));
    children.push(new Paragraph({ spacing: { after: 60 }, children: runs(`Version ${VERSION}`, { size: 22, color: '444444' }) }));
    children.push(new Paragraph({ spacing: { after: 60 }, children: runs(`Date ${DATE}`, { size: 22, color: '444444' }) }));
    children.push(new Paragraph({
        spacing: { before: 360, after: 0 },
        shading: { type: ShadingType.CLEAR, fill: 'FFF4CE', color: 'auto' },
        children: runs('Draft for review. Items marked [VERIFY ON SCREEN] were not confirmed from the code or test logs and must be checked in the product before release. Grey boxes marked Screenshot are placeholders for pictures.', { size: 20 })
    }));
    children.push(new Paragraph({ children: [new PageBreak()] }));

    let listNo = 0;
    for (const b of guide.blocks) {
        switch (b.k) {
            case 'h1': children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: b.t, font: FONT })] })); break;
            case 'h2': children.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: b.t, font: FONT })] })); break;
            case 'h3': children.push(new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun({ text: b.t, font: FONT })] })); break;
            case 'p': children.push(new Paragraph({ spacing: { after: 120 }, children: runs(b.t) })); break;
            case 'note': children.push(new Paragraph({
                spacing: { before: 60, after: 140 },
                indent: { left: 200, right: 200 },
                border: { left: { style: BorderStyle.SINGLE, size: 24, color: '2B579A', space: 8 } },
                shading: { type: ShadingType.CLEAR, fill: 'EAF1FB', color: 'auto' },
                children: [new TextRun({ text: `${b.label}: `, bold: true, font: FONT }), ...runs(b.t)]
            })); break;
            case 'bullets':
                b.items.forEach(t => children.push(new Paragraph({ numbering: { reference: 'bul', level: 0 }, spacing: { after: 60 }, children: runs(t) })));
                break;
            case 'steps': {
                listNo += 1;
                const reference = `num${listNo}`;
                numberingConfigs.push({
                    reference,
                    levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }]
                });
                b.items.forEach(t => children.push(new Paragraph({ numbering: { reference, level: 0 }, spacing: { after: 80 }, children: runs(t) })));
                break;
            }
            case 'table':
                children.push(buildTable(b));
                children.push(new Paragraph({ spacing: { after: 160 }, children: [] }));
                break;
            case 'shot':
                children.push(new Paragraph({
                    spacing: { before: 120, after: 160 },
                    keepLines: true,
                    shading: { type: ShadingType.CLEAR, fill: 'E5E7EB', color: 'auto' },
                    border: {
                        top: { style: BorderStyle.DASHED, size: 6, color: '6B7280', space: 6 },
                        bottom: { style: BorderStyle.DASHED, size: 6, color: '6B7280', space: 6 },
                        left: { style: BorderStyle.DASHED, size: 6, color: '6B7280', space: 6 },
                        right: { style: BorderStyle.DASHED, size: 6, color: '6B7280', space: 6 }
                    },
                    children: [new TextRun({ text: b.text, italics: true, font: FONT, size: 20, color: '374151' })]
                }));
                break;
            default: throw new Error('unknown block ' + b.k);
        }
    }

    return new Document({
        creator: 'DxTemplates',
        title: guide.title,
        description: `DxTemplates new builder guide, version ${VERSION}`,
        styles: {
            default: { document: { run: { font: FONT, size: 22 } } },
            paragraphStyles: [
                { id: 'Title', name: 'Title', basedOn: 'Normal', next: 'Normal', run: { size: 56, bold: true, color: BLUE, font: FONT }, paragraph: { spacing: { before: 0, after: 160 } } },
                { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 32, bold: true, color: BLUE, font: FONT }, paragraph: { spacing: { before: 360, after: 140 }, outlineLevel: 0, keepNext: true } },
                { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 26, bold: true, color: '2B579A', font: FONT }, paragraph: { spacing: { before: 260, after: 100 }, outlineLevel: 1, keepNext: true } },
                { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 23, bold: true, color: '333333', font: FONT }, paragraph: { spacing: { before: 200, after: 80 }, outlineLevel: 2, keepNext: true } }
            ]
        },
        numbering: { config: numberingConfigs },
        sections: [{
            properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1300, right: 1440, bottom: 1300, left: 1440 } }, titlePage: true },
            headers: {
                default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: `DxTemplates | ${guide.title}`, font: FONT, size: 18, color: '6B7280' })] })] }),
                first: new Header({ children: [new Paragraph({ children: [] })] })
            },
            footers: {
                default: new Footer({
                    children: [new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                            new TextRun({ text: `Version ${VERSION} | ${DATE} | Page `, font: FONT, size: 18, color: '6B7280' }),
                            new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 18, color: '6B7280' }),
                            new TextRun({ text: ' of ', font: FONT, size: 18, color: '6B7280' }),
                            new TextRun({ children: [PageNumber.TOTAL_PAGES], font: FONT, size: 18, color: '6B7280' })
                        ]
                    })]
                }),
                first: new Footer({
                    children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `Version ${VERSION} | ${DATE}`, font: FONT, size: 18, color: '6B7280' })] })]
                })
            },
            children
        }]
    });
}

async function write(guide, outDir) {
    const buf = await Packer.toBuffer(build(guide));
    require('fs').writeFileSync(path.join(outDir, `${guide.file}.docx`), buf);
}

function stats(guide) {
    const text = JSON.stringify(guide.blocks);
    return {
        shots: guide.shots.length,
        verify: (text.match(/\[VERIFY ON SCREEN\]/g) || []).length
    };
}

module.exports = { Guide, write, stats };
