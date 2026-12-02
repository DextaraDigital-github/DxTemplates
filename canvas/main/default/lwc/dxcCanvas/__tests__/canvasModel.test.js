// The layout logic of the canvas proof of concept (no DOM): flowing blocks that can be reordered, new text blocks, and items pinned freely on the page.
import { buildModel, moveBlock, addTextBlock, removeBlock, updateBlock, addPinned, updatePinned, removePinned, previewPayload, refreshSections, sectionOrderChanged, sectionSequences, pageSetup, startsNewPage, zoomFor, stepZoom, pinStyle, draggedTo, PAGE, MM_PX } from '../canvasModel';

const headerJson = JSON.stringify({ sectionsCount: '2', sectionsContent: [{ value: '<p>right</p>', indexvar: 1 }, { value: '<p>left</p>', indexvar: 0 }, { value: '<p>unused</p>', indexvar: 2 }] });
// what the server sends: the template's page properties, with the header and footer rules already cleaned by the product
const setupJson = JSON.stringify({
    margins: { 'margin-bottom': '60px', 'margin-left': '12px', 'margin-right': '0px' },
    firstHeaderHeight: '90px',
    styles: { header_left: 'div.header_left { padding-top: 5px; }', header_center: 'div.header_center { color: red; }', first_header_left: 'div.first_header_left { padding-top: 9px; }', footer_left: 'div.footer_left { border-top: 1px solid #000000; }' }
});
const sections = [
    { id: 'S2', name: 'Prices', type: 'Table', sequence: 1, newPage: true, content: '<table></table>' },
    { id: 'H', name: 'Header', type: 'Header', sequence: -1, content: headerJson },
    { id: 'S1', name: 'Intro', type: 'Context', sequence: 0, content: '<p>Hello {!Account.Name}</p>' },
    { id: 'F', name: 'Footer', type: 'Footer', sequence: 99, content: 'not json' },
    { id: 'S3', name: 'Contacts', type: 'Related Objects', sequence: 2, content: '{"x":1}' }
];

describe('buildModel', () => {
    it('keeps the sections in their sequence and takes header and footer out of the flow', () => {
        const m = buildModel(sections);
        expect(m.blocks.map(b => b.sectionId)).toEqual(['S1', 'S2', 'S3']);
        expect(m.blocks[1].newPage).toBe(true);
        expect(m.pinned).toEqual([]);
    });
    it('reads header cells in column order, only as many as the column count', () => {
        expect(buildModel(sections).page.header.map(c => c.html)).toEqual(['<p>left</p>', '<p>right</p>']);
    });
    it('does not fail on a footer that is not readable', () => {
        expect(buildModel(sections).page.footer).toEqual([]);
    });
    it('keeps what the section editors need to open a section: its sequence, and where the header and footer sections are', () => {
        const m = buildModel(sections);
        expect(m.blocks[1]).toMatchObject({ sectionId: 'S2', sequence: 1 });
        expect(m.page.headerSection).toEqual({ id: 'H', type: 'Header', name: 'Header', sequence: -1 });
        expect(m.page.footerSection).toEqual({ id: 'F', type: 'Footer', name: 'Footer', sequence: 99 });
        expect(buildModel([sections[2]]).page.headerSection).toBeUndefined();
    });
    it('shows the column headings of a Related Objects section when the server sends them', () => {
        const ro = buildModel([{ id: 'R', name: 'Contacts', type: 'Related Objects', sequence: 0, content: '<tr><th>Email</th></tr>' }]).blocks[0];
        expect(ro.html).toContain('<table class="tableMainClass"><tr><th>Email</th></tr>');
        expect(ro.html).toContain('Contacts');
    });
    it('shows a Related Objects section as a placeholder instead of its settings', () => {
        const ro = buildModel(sections).blocks[2];
        expect(ro.html).toContain('Contacts');
        expect(ro.html).not.toContain('"x":1');
    });
});

describe('flowing blocks', () => {
    const model = () => buildModel(sections);
    it('moves a block to a new position without changing the original model', () => {
        const before = model();
        const after = moveBlock(before, before.blocks[2].key, 0);
        expect(after.blocks.map(b => b.sectionId)).toEqual(['S3', 'S1', 'S2']);
        expect(before.blocks.map(b => b.sectionId)).toEqual(['S1', 'S2', 'S3']);
    });
    it('ignores an unknown block and keeps the position inside the list', () => {
        const m = model();
        expect(moveBlock(m, 'nope', 0)).toEqual(m);
        expect(moveBlock(m, m.blocks[0].key, 99).blocks.map(b => b.sectionId)).toEqual(['S2', 'S3', 'S1']);
    });
    it('adds a text block after the chosen block, or at the end', () => {
        const m = model();
        const after = addTextBlock(m, m.blocks[0].key);
        expect(after.blocks[1]).toMatchObject({ type: 'Text', sectionId: null, name: 'New text' });
        expect(addTextBlock(m).blocks[3].type).toBe('Text');
        expect(new Set(addTextBlock(addTextBlock(m)).blocks.map(b => b.key)).size).toBe(5);
    });
    it('changes and removes a block; removing also drops items pinned to it', () => {
        let m = addTextBlock(model());
        const key = m.blocks[3].key;
        m = updateBlock(m, key, { text: 'Typed', newPage: true });
        expect(m.blocks[3]).toMatchObject({ text: 'Typed', newPage: true });
        m = addPinned(m);
        m = updatePinned(m, m.pinned[0].key, { attach: 'section', blockKey: key });
        m = removeBlock(m, key);
        expect(m.blocks).toHaveLength(3);
        expect(m.pinned).toHaveLength(0);
    });
});

describe('refreshSections: the canvas after a section was saved in an editor', () => {
    const fresh = [
        { id: 'S1', name: 'Intro (renamed)', type: 'Context', sequence: 0, newPage: false, content: '<p>changed</p>' },
        { id: 'S4', name: 'Added', type: 'Context', sequence: 1, newPage: false, content: '<p>new</p>' },
        { id: 'S2', name: 'Prices', type: 'Table', sequence: 2, newPage: true, content: '<table></table>' }
    ];
    const before = () => {
        let m = buildModel(sections); // blocks S1, S2, S3
        m = addTextBlock(m, m.blocks[0].key); // S1, text, S2, S3
        return addPinned(m);
    };

    it('shows the saved content of a section where it already was, with its key kept', () => {
        const m = before();
        const next = refreshSections(m, fresh, setupJson);
        const s1 = next.blocks.find(b => b.sectionId === 'S1');
        expect(s1.key).toBe(m.blocks[0].key);
        expect(s1).toMatchObject({ name: 'Intro (renamed)', html: '<p>changed</p>' });
    });
    it('keeps the new text blocks and the pinned items', () => {
        const next = refreshSections(before(), fresh, setupJson);
        expect(next.blocks.filter(b => b.type === 'Text')).toHaveLength(1);
        expect(next.pinned).toHaveLength(1);
    });
    it('puts a section that is new before the next section it comes ahead of, or at the end when none follows', () => {
        expect(refreshSections(before(), fresh, setupJson).blocks.map(b => b.sectionId)).toEqual(['S1', null, 'S4', 'S2']);
        const atEnd = [...fresh, { id: 'S5', name: 'Last', type: 'Context', sequence: 9, newPage: false, content: '' }];
        expect(refreshSections(before(), atEnd, setupJson).blocks.map(b => b.sectionId)).toEqual(['S1', null, 'S4', 'S2', 'S5']);
    });
    it('drops a deleted section together with the items pinned to it', () => {
        let m = before();
        m = updatePinned(m, m.pinned[0].key, { attach: 'section', blockKey: m.blocks.find(b => b.sectionId === 'S3').key });
        const next = refreshSections(m, fresh, setupJson);
        expect(next.blocks.some(b => b.sectionId === 'S3')).toBe(false);
        expect(next.pinned).toHaveLength(0);
    });
    it('takes the page setup of the saved template', () => {
        expect(refreshSections(before(), fresh, setupJson).page.bottom).toBe('60px');
    });
});

describe('the order of the sections, saved with the existing Apex (saveDocumentTemplateSectionSequences)', () => {
    it('is unchanged until a section is moved, and text blocks do not count', () => {
        let m = buildModel(sections);
        expect(sectionOrderChanged(m, sections)).toBe(false);
        m = addTextBlock(m, m.blocks[0].key);
        expect(sectionOrderChanged(m, sections)).toBe(false);
        m = moveBlock(m, m.blocks[2].key, 0);
        expect(sectionOrderChanged(m, sections)).toBe(true);
    });
    it('gives each section its place among the sections, starting at 0 as the designer does', () => {
        let m = buildModel(sections); // S1, S2, S3
        m = addTextBlock(m, m.blocks[0].key);
        m = moveBlock(m, m.blocks.find(b => b.sectionId === 'S3').key, 0);
        expect(sectionSequences(m)).toEqual([
            { Id: 'S3', DxCPQ__Sequence__c: 0 },
            { Id: 'S1', DxCPQ__Sequence__c: 1 },
            { Id: 'S2', DxCPQ__Sequence__c: 2 }
        ]);
    });
});

describe('pinned items', () => {
    it('starts on the first page and stays inside the page when moved', () => {
        let m = addPinned(buildModel(sections));
        const key = m.pinned[0].key;
        expect(m.pinned[0]).toMatchObject({ attach: 'first', widthMm: 50 });
        m = updatePinned(m, key, { xMm: -10, yMm: 9999 });
        expect(m.pinned[0].xMm).toBe(0);
        expect(m.pinned[0].yMm).toBe(PAGE.heightMm - 5);
        m = updatePinned(m, key, { xMm: 400 });
        expect(m.pinned[0].xMm).toBe(PAGE.widthMm - m.pinned[0].widthMm);
        expect(removePinned(m, key).pinned).toEqual([]);
    });
    it('accepts only the known places to pin to', () => {
        let m = addPinned(buildModel(sections));
        m = updatePinned(m, m.pinned[0].key, { attach: 'page 3' });
        expect(m.pinned[0].attach).toBe('first');
    });
});

describe('pageSetup: page 1 as the PDF prints it', () => {
    it('takes the margins and the header height from the template page properties', () => {
        const page = pageSetup(setupJson, headerJson, null);
        expect(page).toMatchObject({ top: '90px', bottom: '60px', left: '12px', right: '0px' });
    });
    it('has no top margin without a header section, and usual margins without page properties', () => {
        expect(pageSetup(setupJson, null, null).top).toBe('0px');
        expect(pageSetup('', null, null)).toMatchObject({ top: '0px', bottom: '80px', left: '0px', header: [], footer: [] });
    });
    it('gives each header cell the declarations of its own style rule', () => {
        const [left, center] = pageSetup(setupJson, headerJson, null).header;
        expect(left.style).toContain('padding-top: 5px;');
        expect(left.style).not.toContain('{');
        expect(center.style).toContain('color: red;');
    });
    it('says whether the header has its own first page columns (the page settings then edit that box too)', () => {
        const withFirst = JSON.stringify({ sectionsCount: '1', sectionsFirstCount: '2', sectionsContent: [] });
        expect(pageSetup(setupJson, withFirst, null).hasFirstHeader).toBe(true);
        expect(pageSetup(setupJson, headerJson, null).hasFirstHeader).toBe(false);
        expect(pageSetup(setupJson, null, null).hasFirstHeader).toBe(false);
    });
    it('uses the first page header when the template has one', () => {
        const content = JSON.stringify({ sectionsCount: '1', sectionsFirstCount: '1', sectionsContent: [{ value: 'later', indexvar: 0 }, { value: 'first', indexvar: 3 }] });
        const header = pageSetup(setupJson, content, null).header;
        expect(header.map(c => c.html)).toEqual(['first']);
        expect(header[0].style).toContain('padding-top: 9px;');
    });
    it('puts the page number in the last footer cell when the footer asks for it', () => {
        const content = JSON.stringify({ sectionsCount: '2', displaypagesequence: true, sectionsContent: [{ value: 'a', indexvar: 0 }, { value: 'b', indexvar: 1 }] });
        expect(pageSetup(setupJson, null, content).footer.map(c => c.pageNumber)).toEqual([false, true]);
    });
});

describe('page breaks shown on the canvas', () => {
    it('marks the blocks that the PDF starts on a new page', () => {
        expect(startsNewPage({ type: 'Text', newPage: true, html: '' })).toBe(true);
        expect(startsNewPage({ type: 'Related Objects', newPage: true, html: '' })).toBe(true);
        expect(startsNewPage({ type: 'Context', newPage: false, html: '<div style="page-break-before: always;">x</div>' })).toBe(true);
        // the New Page tick of other sections works through the wrapper saved in their content, so the tick alone changes nothing
        expect(startsNewPage({ type: 'Context', newPage: true, html: '<p>x</p>' })).toBe(false);
    });
});

describe('zoom', () => {
    it('fits the page into the space, within limits', () => {
        expect(zoomFor('fit', 794 + 24)).toBe(1);
        expect(zoomFor('fit', 421)).toBe(0.5);
        expect(zoomFor('fit', 100)).toBe(0.3);
        expect(zoomFor('fit', 5000)).toBe(1.5);
        expect(zoomFor('fit', 0)).toBe(1);
        expect(zoomFor(0.8, 100)).toBe(0.8);
    });
    it('steps in tenths', () => {
        expect(stepZoom(0.83, 0.1)).toBe(0.9);
        expect(stepZoom(1.5, 0.1)).toBe(1.5);
        expect(stepZoom(0.3, -0.1)).toBe(0.3);
    });
});

describe('where a pinned item is drawn', () => {
    it('is at its millimetres from the start of the text area', () => {
        expect(pinStyle({ attach: 'first', xMm: 100, yMm: 10, widthMm: 50 })).toBe('left:378px; top:38px; width:189px;');
        expect(pinStyle({ attach: 'section', xMm: 0, yMm: 0, widthMm: 190 })).toBe('left:0px; top:0px; width:718px;');
    });
    it('is measured from the top of the page body when it repeats on every page, as the PDF does', () => {
        expect(pinStyle({ attach: 'every', xMm: 0, yMm: 10, widthMm: 50 })).toBe('left:0px; top:10px; width:189px;');
    });
    it('follows the mouse at any zoom', () => {
        const moved = draggedTo({ xMm: 10, yMm: 20 }, MM_PX * 0.5 * 30, MM_PX * 0.5 * -5, 0.5);
        expect(moved.xMm).toBeCloseTo(40);
        expect(moved.yMm).toBeCloseTo(15);
    });
});

describe('previewPayload', () => {
    it('describes the blocks in canvas order and the pinned items', () => {
        let m = addTextBlock(buildModel(sections), null);
        m = updateBlock(m, m.blocks[3].key, { text: 'Bye {!Account.Name}' });
        m = moveBlock(m, m.blocks[3].key, 0);
        m = addPinned(m);
        const p = previewPayload(m);
        expect(p.blocks[0]).toEqual({ key: m.blocks[0].key, sectionId: null, text: 'Bye {!Account.Name}', newPage: false });
        expect(p.blocks[1]).toEqual({ key: m.blocks[1].key, sectionId: 'S1', text: null, newPage: false });
        expect(p.pinned).toHaveLength(1);
    });
});
