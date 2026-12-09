// The layout logic of the canvas proof of concept (no DOM): flowing blocks that can be reordered, new text blocks, and items pinned freely on the page.
import { buildModel, moveBlock, addTextBlock, removeBlock, updateBlock, addPinned, updatePinned, movePinOnSheet, findTargetBlock, savedToSheetPosition, syncPinsToSheet, resolvePinsForSave, setPinImage, sizeAfterChange, resetPinSize, removePinned, previewPayload, refreshSections, layoutSignature, savePlan, orderedSectionIds, pageSetup, pageBodyBounds, sheetGeometry, startsNewPage, zoomFor, stepZoom, pinStyle, draggedTo, watermarkView, printablePageWidthPx, fitTablesToPageWidth, PAPER, MM_PX } from '../canvasModel';

const headerJson = JSON.stringify({ sectionsCount: '2', sectionsContent: [{ value: '<p>right</p>', indexvar: 1 }, { value: '<p>left</p>', indexvar: 0 }, { value: '<p>unused</p>', indexvar: 2 }] });
// what the server sends: the template's page properties, with the header and footer rules already cleaned by the product
const setupJson = JSON.stringify({
    margins: { 'margin-bottom': '60px', 'margin-left': '12px', 'margin-right': '0px' },
    headerHeight: '70px',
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
    it('carries hasFilter and filterExpression on blocks', () => {
        const withFilter = [
            { id: 'S1', name: 'Intro', type: 'Context', sequence: 0, content: '<p>Hi</p>', hasFilter: true, filterExpression: 'Condition1 && Condition2' },
            { id: 'S2', name: 'Plain', type: 'Context', sequence: 1, content: '<p>Plain</p>', hasFilter: false }
        ];
        const m = buildModel(withFilter);
        expect(m.blocks[0]).toMatchObject({ hasFilter: true, filterExpression: 'Condition1 && Condition2' });
        expect(m.blocks[1]).toMatchObject({ hasFilter: false, filterExpression: '' });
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

// Canvas items are saved as ordinary Context sections with their layout as JSON (Layout_Details__c): a text block, and a pinned item that is
// first page, every page, or attached to a block by sitting right before that block.
const layout = json => JSON.stringify(json);
const saved = [
    { id: 'P1', name: 'Canvas Pin (first)', type: 'Context', sequence: 0, newPage: false, content: '<div>..</div>', layoutDetails: layout({ kind: 'pinned', attach: 'first', xMm: 120, yMm: 5, widthMm: 40, text: 'FIRST' }) },
    { id: 'S1', name: 'Intro', type: 'Context', sequence: 1, newPage: false, content: '<p>Hello</p>' },
    { id: 'P2', name: 'Canvas Pin (section)', type: 'Context', sequence: 2, newPage: false, content: '<div>..</div>', layoutDetails: layout({ kind: 'pinned', attach: 'section', xMm: 100, yMm: 2, widthMm: 40, text: 'BLOCK' }) },
    { id: 'S2', name: 'Prices', type: 'Table', sequence: 3, newPage: false, content: '<table></table>' },
    { id: 'T1', name: 'Canvas Text', type: 'Context', sequence: 4, newPage: true, content: '<div>..</div>', layoutDetails: layout({ kind: 'text', text: 'Typed text' }) }
];

describe('saved canvas items come back on the canvas', () => {
    it('turns a saved text section into a text block and keeps its section id', () => {
        const m = buildModel(saved);
        expect(m.blocks.map(b => b.sectionId)).toEqual(['S1', 'S2', 'T1']);
        expect(m.blocks[2]).toMatchObject({ type: 'Text', text: 'Typed text', newPage: true, sectionId: 'T1' });
    });
    it('turns saved pins into pinned items, a block pin belonging to the block right after it', () => {
        const m = buildModel(saved);
        expect(m.pinned).toHaveLength(2);
        expect(m.pinned[0]).toMatchObject({ sectionId: 'P1', attach: 'first', xMm: 120, yMm: 5, widthMm: 40, text: 'FIRST', blockKey: null });
        expect(m.pinned[1]).toMatchObject({ sectionId: 'P2', attach: 'section', text: 'BLOCK', blockKey: m.blocks[1].key });
    });
    it('treats a block pin with no block after it as a first page pin', () => {
        const m = buildModel([saved[1], { ...saved[2], sequence: 9 }]);
        expect(m.pinned[0].attach).toBe('first');
    });
    it('ignores a layout that cannot be read and shows the section as it is', () => {
        const m = buildModel([{ ...saved[1], layoutDetails: '{not json' }]);
        expect(m.blocks).toHaveLength(1);
        expect(m.pinned).toHaveLength(0);
    });
    it('is not disturbed when the editors saved a section: items stay as they are on the canvas', () => {
        let m = buildModel(saved);
        m = updateBlock(m, m.blocks[2].key, { text: 'Edited, not saved' });
        const next = refreshSections(m, saved, setupJson);
        expect(next.blocks.find(b => b.sectionId === 'T1').text).toBe('Edited, not saved');
        expect(next.pinned).toHaveLength(2);
    });
});

describe('the layout is saved only when it changed', () => {
    it('has the same signature until something is changed', () => {
        const m = buildModel(saved);
        expect(layoutSignature(m)).toBe(layoutSignature(buildModel(saved)));
    });
    it('changes when text, a pin or the order changes', () => {
        const m = buildModel(saved);
        const base = layoutSignature(m);
        expect(layoutSignature(updateBlock(m, m.blocks[2].key, { text: 'x' }))).not.toBe(base);
        expect(layoutSignature(updatePinned(m, m.pinned[0].key, { xMm: 50 }))).not.toBe(base);
        expect(layoutSignature(moveBlock(m, m.blocks[1].key, 0))).not.toBe(base);
        expect(layoutSignature(addTextBlock(m, null))).not.toBe(base);
    });
});

describe('savePlan: what to delete and what to save', () => {
    it('deletes saved items that are gone from the canvas', () => {
        let m = buildModel(saved);
        m = removeBlock(m, m.blocks[2].key); // the text block T1
        m = removePinned(m, m.pinned[0].key); // P1
        expect(savePlan(m, ['P1', 'P2', 'T1']).remove.sort()).toEqual(['P1', 'T1']);
    });
    it('saves text blocks first, then pins; new items have no section id', () => {
        let m = buildModel(saved);
        m = addTextBlock(m, null);
        const plan = savePlan(m, ['P1', 'P2', 'T1']);
        expect(plan.saves.map(s => s.json.kind)).toEqual(['text', 'text', 'pinned', 'pinned']);
        expect(plan.saves[0].json).toMatchObject({ sectionId: 'T1', kind: 'text', text: 'Typed text', newPage: true });
        expect(plan.saves[1].json.sectionId).toBeUndefined();
        expect(plan.saves[3].json).toMatchObject({ sectionId: 'P2', kind: 'pinned', attach: 'section', xMm: 100, yMm: 2, widthMm: 40, text: 'BLOCK' });
        expect(plan.saves[3].targetKey).toBe(m.blocks[1].key);
        expect(plan.saves[2].targetKey).toBeNull();
    });
});

describe('orderedSectionIds: the final order of all the sections', () => {
    it('puts first page and every page pins first, a block pin right before its block, then the blocks in canvas order', () => {
        let m = buildModel(saved);
        m = moveBlock(m, m.blocks[2].key, 0); // T1 to the front
        const ids = {};
        m.blocks.forEach(b => (ids[b.key] = b.sectionId));
        m.pinned.forEach(p => (ids[p.key] = p.sectionId));
        expect(orderedSectionIds(m, ids)).toEqual(['P1', 'T1', 'S1', 'P2', 'S2']);
    });
    it('uses the ids the server gave to new items', () => {
        let m = addTextBlock(buildModel(saved), null);
        const ids = {};
        m.blocks.forEach(b => (ids[b.key] = b.sectionId || 'NEW'));
        m.pinned.forEach(p => (ids[p.key] = p.sectionId));
        expect(orderedSectionIds(m, ids)).toEqual(['P1', 'S1', 'P2', 'S2', 'T1', 'NEW']);
    });
});

describe('pinned items', () => {
    it('defaults new pins to auto, keeps sheet position separate from saved fields, and clamps to the sheet', () => {
        let m = addPinned(buildModel(sections, setupJson));
        const key = m.pinned[0].key;
        expect(m.pinned[0]).toMatchObject({ attach: 'auto', widthMm: 50, blockKey: null });
        const origSaved = { attach: m.pinned[0].attach, xMm: m.pinned[0].xMm, yMm: m.pinned[0].yMm, blockKey: m.pinned[0].blockKey };

        // Dragging on sheet never changes attachment or saved xMm/yMm, and keeps at least the pin's height visible on the sheet
        m = movePinOnSheet(m, key, -20, 9999);
        expect(m.pinned[0].sheetXMm).toBe(0);
        expect(m.pinned[0].sheetYMm).toBe(PAPER.heightMm - 5);
        expect({ attach: m.pinned[0].attach, xMm: m.pinned[0].xMm, yMm: m.pinned[0].yMm, blockKey: m.pinned[0].blockKey }).toEqual(origSaved);

        // Dragging to top-right clamps to sheetWidthMm - widthMm and 0
        m = movePinOnSheet(m, key, 400, -10);
        expect(m.pinned[0].sheetXMm).toBe(PAPER.widthMm - m.pinned[0].widthMm);
        expect(m.pinned[0].sheetYMm).toBe(0);

        // Explicit heightMm is respected when clamping vertically
        m = updatePinned(m, key, { heightMm: 20 });
        m = movePinOnSheet(m, key, 10, 9999);
        expect(m.pinned[0].sheetYMm).toBe(PAPER.heightMm - 20);

        expect(removePinned(m, key).pinned).toEqual([]);
    });
    it('accepts only the known places to pin to', () => {
        let m = addPinned(buildModel(sections));
        m = updatePinned(m, m.pinned[0].key, { attach: 'page 3' });
        expect(m.pinned[0].attach).toBe('auto');
    });
    it('sets and clears imageId on a pin, allows empty text, and includes imageId in signature, savePlan and previewPayload', () => {
        let m = addPinned(buildModel(sections));
        const key = m.pinned[0].key;
        const baseSig = layoutSignature(m);

        m = setPinImage(m, key, '068000000000001AAA');
        m = updatePinned(m, key, { text: '' });
        expect(m.pinned[0]).toMatchObject({ imageId: '068000000000001AAA', text: '' });
        expect(layoutSignature(m)).not.toBe(baseSig);
        expect(savePlan(m, []).saves[0].json).toMatchObject({ kind: 'pinned', imageId: '068000000000001AAA', text: '' });
        expect(previewPayload(m).pinned[0]).toMatchObject({ imageId: '068000000000001AAA', text: '' });

        m = setPinImage(m, key, null);
        expect(m.pinned[0].imageId).toBeNull();
        expect(savePlan(m, []).saves[0].json.imageId).toBeNull();
    });
    it('reads imageId from saved layoutDetails in buildModel', () => {
        const withImage = [
            { id: 'P3', name: 'Canvas Pin (first)', type: 'Context', sequence: 0, newPage: false, content: '<div>..</div>', layoutDetails: layout({ kind: 'pinned', attach: 'first', xMm: 15, yMm: 25, widthMm: 60, text: '', imageId: '068000000000002AAA' }) }
        ];
        const m = buildModel(withImage);
        expect(m.pinned[0]).toMatchObject({ sectionId: 'P3', imageId: '068000000000002AAA', text: '', widthMm: 60, heightMm: null, keepRatio: true });
    });
    it('reads heightMm and keepRatio from saved layoutDetails, and includes them in signature, savePlan and previewPayload', () => {
        const withSize = [
            { id: 'P4', name: 'Canvas Pin (first)', type: 'Context', sequence: 0, newPage: false, content: '<div>..</div>', layoutDetails: layout({ kind: 'pinned', attach: 'first', xMm: 15, yMm: 25, widthMm: 60, heightMm: 40, keepRatio: false, text: '', imageId: '068000000000002AAA' }) }
        ];
        let m = buildModel(withSize);
        expect(m.pinned[0]).toMatchObject({ widthMm: 60, heightMm: 40, keepRatio: false });
        const baseSig = layoutSignature(m);

        m = updatePinned(m, m.pinned[0].key, { heightMm: 45 });
        expect(m.pinned[0].heightMm).toBe(45);
        expect(layoutSignature(m)).not.toBe(baseSig);
        expect(savePlan(m, ['P4']).saves[0].json).toMatchObject({ widthMm: 60, heightMm: 45, keepRatio: false });
        expect(previewPayload(m).pinned[0]).toMatchObject({ widthMm: 60, heightMm: 45, keepRatio: false });
    });
    it('computes sizeAfterChange with keepRatio on/off, clamping 5..400, and resets with resetPinSize', () => {
        const pin = { key: 'p1', widthMm: 60, heightMm: null, keepRatio: true };
        // Keep proportions on: width -> height, height -> width (ratio = 2.0)
        expect(sizeAfterChange(pin, 'widthMm', 80, 2)).toEqual({ widthMm: 80, heightMm: 40 });
        expect(sizeAfterChange(pin, 'heightMm', 30, 2)).toEqual({ widthMm: 60, heightMm: 30 });
        // Clamping to 5..400 mm
        expect(sizeAfterChange(pin, 'widthMm', 2, 2)).toEqual({ widthMm: 5, heightMm: 5 });
        expect(sizeAfterChange(pin, 'widthMm', 600, 2)).toEqual({ widthMm: 400, heightMm: 200 });
        expect(sizeAfterChange(pin, 'heightMm', 300, 2)).toEqual({ widthMm: 400, heightMm: 300 });
        // Empty or invalid height clears to automatic (null) without changing width
        expect(sizeAfterChange(pin, 'heightMm', '', 2)).toEqual({ widthMm: 60, heightMm: null });
        expect(sizeAfterChange(pin, 'heightMm', 'abc', 2)).toEqual({ widthMm: 60, heightMm: null });

        // Keep proportions off: width and height are independent
        const freePin = { key: 'p2', widthMm: 60, heightMm: 30, keepRatio: false };
        expect(sizeAfterChange(freePin, 'widthMm', 90, 2)).toEqual({ widthMm: 90, heightMm: 30 });
        expect(sizeAfterChange(freePin, 'heightMm', 50, 2)).toEqual({ widthMm: 60, heightMm: 50 });

        // resetPinSize clears heightMm to null and restores keepRatio to true
        let m = addPinned(buildModel(sections));
        const key = m.pinned[0].key;
        m = updatePinned(m, key, { widthMm: 80, heightMm: 50, keepRatio: false });
        m = resetPinSize(m, key);
        expect(m.pinned[0]).toMatchObject({ widthMm: 80, heightMm: null, keepRatio: true });
    });
});

describe('pageSetup: page 1 as the PDF prints it', () => {
    it('takes the margins and the normal header height when the header has no unique first page', () => {
        const page = pageSetup(setupJson, headerJson, null);
        expect(page).toMatchObject({ top: '70px', bottom: '60px', left: '12px', right: '0px' });
    });
    it('takes firstHeaderHeight when the header has its own first page, and falls back to 100px when neither height is given', () => {
        const withFirst = JSON.stringify({ sectionsCount: '1', sectionsFirstCount: '1', sectionsContent: [] });
        expect(pageSetup(setupJson, withFirst, null).top).toBe('90px');
        expect(pageSetup('{}', headerJson, null).top).toBe('100px');
        expect(pageSetup('{}', withFirst, null).top).toBe('100px');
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
        const page = pageSetup(setupJson, content, null);
        expect(page.top).toBe('90px');
        expect(page.header.map(c => c.html)).toEqual(['first']);
        expect(page.header[0].style).toContain('padding-top: 9px;');
    });
    it('falls back to 100px when neither headerHeight nor firstHeaderHeight is given', () => {
        expect(pageSetup('{}', headerJson, null).top).toBe('100px');
    });
    it('puts the page number in the last footer cell when the footer asks for it', () => {
        const content = JSON.stringify({ sectionsCount: '2', displaypagesequence: true, sectionsContent: [{ value: 'a', indexvar: 0 }, { value: 'b', indexvar: 1 }] });
        expect(pageSetup(setupJson, null, content).footer.map(c => c.pageNumber)).toEqual([false, true]);
    });
    it('handles header displayOn modes (all, first, notFirst) on page 1 and laterPagesHaveHeader', () => {
        const withTop = JSON.stringify({ ...JSON.parse(setupJson), margins: { 'margin-top': '18px', 'margin-bottom': '60px', 'margin-left': '12px', 'margin-right': '0px' } });

        const allPage = pageSetup(withTop, headerJson, null);
        expect(allPage.top).toBe('70px');
        expect(allPage.header).toHaveLength(2);
        expect(allPage.laterPagesHaveHeader).toBe(true);
        expect(allPage.headerMode).toBe('all');

        const firstOnly = pageSetup(withTop, JSON.stringify({ ...JSON.parse(headerJson), displayOn: 'first' }), null);
        expect(firstOnly.top).toBe('70px');
        expect(firstOnly.header).toHaveLength(2);
        expect(firstOnly.laterPagesHaveHeader).toBe(false);
        expect(firstOnly.headerMode).toBe('first');

        const notFirst = pageSetup(withTop, JSON.stringify({ sectionsCount: '1', sectionsFirstCount: '1', displayOn: 'notFirst', sectionsContent: [{ value: 'normal', indexvar: 0 }, { value: 'first', indexvar: 3 }] }), null);
        expect(notFirst.top).toBe('18px');
        expect(notFirst.header).toEqual([]);
        expect(notFirst.hasFirstHeader).toBe(false);
        expect(notFirst.laterPagesHaveHeader).toBe(true);
        expect(notFirst.headerMode).toBe('notFirst');

        expect(pageSetup(withTop, null, null).laterPagesHaveHeader).toBe(false);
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
    it('is drawn at its sheet millimetres from the paper top-left corner', () => {
        expect(pinStyle({ attach: 'first', sheetXMm: 100, sheetYMm: 10, xMm: 0, yMm: 0, widthMm: 50 })).toBe('left:378px; top:38px; width:189px;');
        expect(pinStyle({ attach: 'section', xMm: 0, yMm: 0, widthMm: 190 })).toBe('left:0px; top:0px; width:718px;');
        expect(pinStyle({ attach: 'every', sheetXMm: 10, sheetYMm: 20, xMm: 0, yMm: 0, widthMm: 50 })).toBe('left:38px; top:76px; width:189px;');
    });
    it('follows the mouse at any zoom', () => {
        const moved = draggedTo({ xMm: 10, yMm: 20 }, MM_PX * 0.5 * 30, MM_PX * 0.5 * -5, 0.5);
        expect(moved.xMm).toBeCloseTo(40);
        expect(moved.yMm).toBeCloseTo(15);
    });
});

describe('G12: target block lookup, safety clamp on save, and load-to-sheet conversion', () => {
    const rects = [
        { key: 'b1', topMm: 40, bottomMm: 80 },
        { key: 'b2', topMm: 95, bottomMm: 140 },
        { key: 'b3', topMm: 155, bottomMm: 200 }
    ];

    it('finds the target block from measured rectangles (inside, between, above first, below last)', () => {
        expect(findTargetBlock(50, rects)).toBe('b1');
        expect(findTargetBlock(88, rects)).toBe('b1'); // between b1 and b2 -> nearest above (b1)
        expect(findTargetBlock(25, rects)).toBe('b1'); // above first -> first
        expect(findTargetBlock(220, rects)).toBe('b3'); // below last -> last
        expect(findTargetBlock(50, [])).toBeNull();
    });

    it('links auto pins and re-links section pins on save, including unsaved text blocks', () => {
        let m = buildModel(sections, setupJson);
        m = addTextBlock(m, m.blocks[2].key); // unsaved text block at index 3
        const textKey = m.blocks[3].key;
        m = addPinned(m); // auto pin
        const autoKey = m.pinned[0].key;
        const blockRects = [
            { key: m.blocks[0].key, topMm: 30, bottomMm: 60 },
            { key: m.blocks[1].key, topMm: 70, bottomMm: 100 },
            { key: m.blocks[2].key, topMm: 110, bottomMm: 140 },
            { key: textKey, topMm: 150, bottomMm: 190 }
        ];
        // Place auto pin over the unsaved text block, including into the left margin (-5 mm from textAreaLeft)
        const textAreaLeftMm = (12 + 38) / MM_PX; // ~13.23 mm
        m = movePinOnSheet(m, autoKey, textAreaLeftMm - 5, 165);

        const { model: resolved, clamped } = resolvePinsForSave(m, blockRects);
        expect(clamped).toBe(false);
        expect(resolved.pinned[0]).toMatchObject({
            attach: 'section',
            blockKey: textKey,
            xMm: -5,
            yMm: 15
        });
    });

    it('applies the safety clamp on save (left < -8, right, top above header/block, bottom into footer) and flags clamped', () => {
        let m = buildModel(sections, setupJson);
        m = addPinned(m);
        const key = m.pinned[0].key;
        const blockRects = [{ key: m.blocks[0].key, topMm: 40, bottomMm: 120 }];

        // Left beyond -8mm from text area left (sheetX = 0, textAreaLeft ~ 13.23 -> xMm ~ -13 -> clamped to -8)
        // Top above block (sheetY = 20 < blockTop 40 -> yMm clamped to 0)
        m = movePinOnSheet(m, key, 0, 20);
        let res = resolvePinsForSave(m, blockRects);
        expect(res.clamped).toBe(true);
        expect(res.model.pinned[0].xMm).toBe(-8);
        expect(res.model.pinned[0].yMm).toBe(0);

        // Bottom into footer (footerTopMm ~ 281.25mm, pin height 20mm -> max sheetYMm ~ 261.25mm)
        m = updatePinned(m, key, { heightMm: 20 });
        m = movePinOnSheet(m, key, 180, 275);
        res = resolvePinsForSave(m, blockRects, { [key]: 20 });
        expect(res.clamped).toBe(true);
        expect(res.model.pinned[0].sheetYMm + 20).toBeLessThanOrEqual((1123 - 60) / MM_PX + 0.01);
        expect(res.model.pinned[0].xMm).toBeLessThanOrEqual(Math.floor(PAPER.widthMm - (12 + 38) / MM_PX - 50));
    });

    it('converts saved pins back to sheet positions after load', () => {
        const withHeader = [...saved, { id: 'H', name: 'Header', type: 'Header', sequence: -1, content: headerJson }];
        const m = buildModel(withHeader, setupJson);
        const textAreaLeftMm = (12 + 38) / MM_PX;
        const textAreaTopMm = (70 + 28) / MM_PX;
        const blockTops = { [m.blocks[1].key]: 85 };

        const firstSheet = savedToSheetPosition(m.pinned[0], m.page);
        expect(firstSheet.sheetXMm).toBeCloseTo(textAreaLeftMm + 120, 2);
        expect(firstSheet.sheetYMm).toBeCloseTo(textAreaTopMm + 5, 2);

        const synced = syncPinsToSheet(m, blockTops);
        expect(synced.pinned[1].sheetXMm).toBeCloseTo(textAreaLeftMm + 100, 2);
        expect(synced.pinned[1].sheetYMm).toBeCloseTo(85 + 2, 2);
    });
});

describe('previewPayload with saved text blocks', () => {
    it('sends a text block as text (its edited text), never as a saved section', () => {
        const m = buildModel(saved);
        const block = previewPayload(m).blocks.find(b => b.key === m.blocks[2].key);
        expect(block).toMatchObject({ sectionId: null, text: 'Typed text', newPage: true });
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

describe('watermarkView', () => {
    it('returns null when no watermark version id is set', () => {
        expect(watermarkView(null)).toBeNull();
        expect(watermarkView({})).toBeNull();
        expect(watermarkView({ watermarkVersionId: '' })).toBeNull();
    });

    it('builds rendition and fallback URLs, page-1 visibility, and note for all three page options', () => {
        const all = watermarkView({ watermarkVersionId: '068WM1', watermarkPages: 'all' });
        expect(all).toEqual({
            versionId: '068WM1',
            url: '/sfc/servlet.shepherd/version/renditionDownload?rendition=ORIGINAL_Png&versionId=068WM1',
            fallbackUrl: '/sfc/servlet.shepherd/version/download/068WM1',
            showOnPage1: true,
            note: 'Watermark: all pages'
        });

        const onlyFirst = watermarkView({ watermarkVersionId: '068WM2', watermarkPages: 'onlyFirst' });
        expect(onlyFirst.showOnPage1).toBe(true);
        expect(onlyFirst.note).toBe('Watermark: first page only');

        const exceptFirst = watermarkView({ watermarkVersionId: '068WM3', watermarkPages: 'exceptFirst' });
        expect(exceptFirst.showOnPage1).toBe(false);
        expect(exceptFirst.note).toBe('Watermark: all pages except the first');
    });

    it('defaults unknown or missing watermarkPages to all pages', () => {
        const fallback = watermarkView({ watermarkVersionId: '068WM4' });
        expect(fallback.showOnPage1).toBe(true);
        expect(fallback.note).toBe('Watermark: all pages');
    });
});

describe('header and footer band pins (G13)', () => {
    const headerWithPins = JSON.stringify({
        sectionsCount: '2',
        sectionsContent: [{ value: '<p>L</p>', indexvar: 0 }, { value: '<p>R</p>', indexvar: 1 }],
        pins: [{ key: 'hp1', xMm: 15, yMm: 4, widthMm: 30, heightMm: 10, keepRatio: true, text: 'H-PIN', imageId: null }]
    });
    const footerWithPins = JSON.stringify({
        sectionsCount: '1',
        sectionsContent: [{ value: '<p>F</p>', indexvar: 0 }],
        pins: [{ key: 'fp1', xMm: 100, yMm: 3, widthMm: 40, heightMm: null, keepRatio: true, text: 'F-PIN', imageId: '068IMG' }]
    });
    const bandSections = [
        { id: 'H', name: 'Header', type: 'Header', sequence: -1, content: headerWithPins },
        { id: 'S1', name: 'Intro', type: 'Context', sequence: 0, content: '<p>Intro</p>' },
        { id: 'F', name: 'Footer', type: 'Footer', sequence: 99, content: footerWithPins }
    ];

    it('loads header and footer pins and maps their sheet positions', () => {
        const m = buildModel(bandSections, setupJson);
        expect(m.pinned).toHaveLength(2);
        expect(m.pinned[0]).toMatchObject({ key: 'hp1', attach: 'header', xMm: 15, yMm: 4, widthMm: 30, heightMm: 10, text: 'H-PIN' });
        expect(m.pinned[1]).toMatchObject({ key: 'fp1', attach: 'footer', xMm: 100, yMm: 3, widthMm: 40, heightMm: null, text: 'F-PIN', imageId: '068IMG' });

        const synced = syncPinsToSheet(m, { [m.blocks[0].key]: 40 });
        expect(synced.pinned[0].sheetXMm).toBe(15);
        expect(synced.pinned[0].sheetYMm).toBe(4);
        expect(synced.pinned[1].sheetXMm).toBe(100);
        expect(synced.pinned[1].sheetYMm).toBeCloseTo((1123 - 60) / MM_PX + 3, 2);
    });

    it('allows dragging across the whole sheet including header and footer bands', () => {
        let m = buildModel(bandSections, setupJson);
        m = addPinned(m);
        const bodyKey = m.pinned[2].key;
        m = movePinOnSheet(m, bodyKey, 180, 2);
        expect(m.pinned[2].sheetYMm).toBe(2);
        expect(m.pinned[2].sheetXMm).toBe(160);

        m = movePinOnSheet(m, bodyKey, 120, 290);
        expect(m.pinned[2].sheetYMm).toBe(290);
    });

    it('resolves pins in header/footer bands, clamps xMm/yMm, and handles moving between body and bands', () => {
        let m = buildModel([
            ...bandSections,
            {
                id: 'B1', name: 'Canvas Pin (first)', type: 'Context', sequence: 1, content: '<div></div>',
                layoutDetails: JSON.stringify({ kind: 'pinned', attach: 'first', xMm: 10, yMm: 10, widthMm: 30, text: 'MOVED-TO-HDR' })
            }
        ], setupJson);
        const blockRects = [{ key: m.blocks[0].key, topMm: 35, bottomMm: 80 }];
        const bodyPinKey = m.pinned.find(p => p.sectionId === 'B1').key;
        const hdrPinKey = 'hp1';

        // Move body pin into header band (y=5 < headerBottomMm ~ 18.5)
        m = movePinOnSheet(m, bodyPinKey, 195, 5);
        // Move header pin down into body (y=50)
        m = movePinOnSheet(m, hdrPinKey, 40, 50);

        const res = resolvePinsForSave(m, blockRects);
        const movedToHdr = res.model.pinned.find(p => p.key === bodyPinKey);
        expect(movedToHdr.attach).toBe('header');
        expect(movedToHdr.xMm).toBe(180); // clamped to 210 - 30
        expect(movedToHdr.yMm).toBe(5);

        const movedToBody = res.model.pinned.find(p => p.key === hdrPinKey);
        expect(movedToBody.attach).toBe('section');
        expect(movedToBody.blockKey).toBe(m.blocks[0].key);

        // savePlan removes B1 (now in header) and saves hp1 (now in body)
        const plan = savePlan(res.model, ['B1']);
        expect(plan.remove).toEqual(['B1']);
        expect(plan.saves.map(s => s.key)).toEqual([hdrPinKey]);
        expect(orderedSectionIds(res.model, { [m.blocks[0].key]: 'S1', [hdrPinKey]: 'NEW_HP1' })).toEqual(['NEW_HP1', 'S1']);
    });

    it('keeps pin in body and flags missingHeader/missingFooter when no header or footer section exists', () => {
        let m = buildModel([{ id: 'S1', name: 'Intro', type: 'Context', sequence: 0, content: '<p>Intro</p>' }], setupJson);
        m = addPinned(m);
        const key = m.pinned[0].key;
        const blockRects = [{ key: m.blocks[0].key, topMm: 35, bottomMm: 80 }];

        m = movePinOnSheet(m, key, 20, 290);
        const res = resolvePinsForSave(m, blockRects, { [key]: 10 });
        expect(res.missingFooter).toBe(true);
        expect(res.model.pinned[0].attach).toBe('section');
        expect(res.model.pinned[0].sheetYMm).toBeLessThan((1123 - 60) / MM_PX);
    });
});

describe('page size and orientation geometry (U4)', () => {
    it('computes sheet dimensions in mm and px for presets and swaps for Landscape', () => {
        expect(sheetGeometry()).toEqual({ size: 'A4', orientation: 'Portrait', widthMm: 210, heightMm: 297, widthPx: 794, heightPx: 1123 });
        expect(sheetGeometry('Unknown', 'Sideways')).toEqual({ size: 'A4', orientation: 'Portrait', widthMm: 210, heightMm: 297, widthPx: 794, heightPx: 1123 });
        expect(sheetGeometry('A3', 'Portrait')).toEqual({ size: 'A3', orientation: 'Portrait', widthMm: 297, heightMm: 420, widthPx: 1123, heightPx: 1587 });
        expect(sheetGeometry('A5', 'Portrait')).toEqual({ size: 'A5', orientation: 'Portrait', widthMm: 148, heightMm: 210, widthPx: 559, heightPx: 794 });
        expect(sheetGeometry('Letter', 'Portrait')).toEqual({ size: 'Letter', orientation: 'Portrait', widthMm: 215.9, heightMm: 279.4, widthPx: 816, heightPx: 1056 });
        expect(sheetGeometry('A4', 'Landscape')).toEqual({ size: 'A4', orientation: 'Landscape', widthMm: 297, heightMm: 210, widthPx: 1123, heightPx: 794 });
        expect(sheetGeometry('Letter', 'Landscape')).toEqual({ size: 'Letter', orientation: 'Landscape', widthMm: 279.4, heightMm: 215.9, widthPx: 1056, heightPx: 816 });
    });

    it('uses landscape header styles and sheet dimensions in pageSetup and pageBodyBounds', () => {
        const landscapeSetup = JSON.stringify({
            pageSize: 'A3',
            pageOrientation: 'Landscape',
            margins: { 'margin-bottom': '60px', 'margin-left': '12px', 'margin-right': '0px' },
            headerHeight: '70px',
            styles: {
                header_left: 'div.header_left { color: black; }',
                header_left_landscape: 'div.header_left { color: blue; }'
            }
        });
        const page = pageSetup(landscapeSetup, headerJson, null);
        expect(page.pageSize).toBe('A3');
        expect(page.pageOrientation).toBe('Landscape');
        expect(page.widthMm).toBe(420);
        expect(page.heightMm).toBe(297);
        expect(page.header[0].style).toBe('color: blue;');

        const bounds = pageBodyBounds(page);
        expect(bounds.rightMm).toBe(420);
        expect(bounds.footerTopMm).toBeCloseTo((1123 - 60) / MM_PX, 4);
        // text area inset stays 10 mm left (38 px + margin-left) and 7.4 mm top (28 px + headerHeight)
        expect(bounds.textAreaLeftMm).toBeCloseTo((12 + 38) / MM_PX, 4);
        expect(bounds.textAreaTopMm).toBeCloseTo((70 + 28) / MM_PX, 4);
    });

    it('scales fit zoom to the sheet width and clamps pins to the active sheet', () => {
        const a3Landscape = sheetGeometry('A3', 'Landscape');
        expect(zoomFor('fit', 824, a3Landscape.widthPx)).toBe(Math.floor(((824 - 24) / a3Landscape.widthPx) * 100) / 100);

        const landscapeSetup = JSON.stringify({
            pageSize: 'A4',
            pageOrientation: 'Landscape',
            margins: { 'margin-bottom': '50px', 'margin-left': '0px', 'margin-right': '0px' },
            headerHeight: '50px',
            styles: {}
        });
        let m = buildModel([
            { id: 'S1', name: 'Intro', type: 'Context', sequence: 0, content: '<p>Hi</p>' }
        ], landscapeSetup);
        m = addPinned(m);
        const key = m.pinned[0].key;
        // x=260 fits on 297mm wide A4 Landscape (widthMm=50 -> maxX=247), y=250 clamps to 210 - 5 = 205
        m = movePinOnSheet(m, key, 240, 250);
        expect(m.pinned[0].sheetXMm).toBe(240);
        expect(m.pinned[0].sheetYMm).toBe(205);

        const res = resolvePinsForSave(m, [{ key: m.blocks[0].key, topMm: 20, bottomMm: 80 }], { [key]: 10 });
        expect(res.model.pinned[0].sheetXMm).toBe(240);
    });
});

describe('table shrinking for canvas parity (U16)', () => {
    it('computes printable page width inside margins and leaves fitting tables untouched', () => {
        expect(printablePageWidthPx({ widthPx: 794, left: '0px', right: '0px' })).toBe(718);
        expect(printablePageWidthPx({ widthPx: 794, left: '38px', right: '38px' })).toBe(642);

        const fitting = '<table style="width: 100%;"><thead><tr><th style="width: 200px;">A</th><th style="width: 200px;">B</th></tr></thead></table>';
        expect(fitTablesToPageWidth(fitting, 718)).toBe(fitting);
    });

    it('proportionally scales oversized px and % column widths to printable page width without dropping columns', () => {
        const widePx = '<table style="table-layout: fixed;"><thead><tr>'
            + '<th style="width: 600px;">A</th>'
            + '<th style="width: 600px;">B</th>'
            + '<th style="width: 300px;">C</th>'
            + '</tr></thead><tbody><tr><td>1</td><td>2</td><td>3</td></tr></tbody></table>';
        const fitted = fitTablesToPageWidth(widePx, 750);
        const doc = new DOMParser().parseFromString(fitted, 'text/html');
        const table = doc.querySelector('table');
        const widths = [...doc.querySelectorAll('th')].map(th => parseInt(th.style.width, 10));
        expect(table.style.width).toBe('100%');
        expect(table.style.maxWidth).toBe('100%');
        expect(table.style.tableLayout).toBe('fixed');
        expect(widths).toHaveLength(3);
        expect(widths[0]).toBe(300);
        expect(widths[1]).toBe(300);
        expect(widths[2]).toBe(150);

        const widePct = '<table><thead><tr><th style="width: 80%;">X</th><th style="width: 80%;">Y</th></tr></thead></table>';
        const fittedPct = fitTablesToPageWidth(widePct, 718);
        const pctDoc = new DOMParser().parseFromString(fittedPct, 'text/html');
        expect([...pctDoc.querySelectorAll('th')].map(th => th.style.width)).toEqual(['50%', '50%']);
    });
});
