// Layout model of the canvas proof of concept, free of LWC and DOM so it can be unit tested.
//   blocks  content that FLOWS down the page (existing template sections, or new text), in print order
//   pinned  items placed freely, in millimetres from the top left of the page body, attached to the first page, every page, or one block
// Every function returns a new model; the one given is not changed.

export const PAGE = { widthMm: 190, heightMm: 250 }; // the printable body of the A4 page (inside margins, header and footer), used to keep pinned items on the page
export const ATTACH = ['first', 'every', 'section'];

// The canvas draws the A4 page at its true size in CSS pixels (96 per inch, as the PDF engine counts them) and is then zoomed to fit the screen,
// so text breaks into lines as it does in the PDF.
export const MM_PX = 96 / 25.4;
export const PAGE_PX = { width: 794, height: 1123 };
// renderAsPdfLWC starts its text below and right of the page area: the body's default margin (8px) plus the content box padding (20px, 30px).
export const INSET_PX = { top: 28, side: 38 };
const ZOOM = { min: 0.3, max: 1.5, room: 24 };
const SIZE = { min: 5, max: 400 };
const CELL_NAMES = ['left', 'center', 'right']; // the product's names for the header and footer cells; with two cells the second is "center"

let nextKey = 0;
const newKey = prefix => `${prefix}-${++nextKey}`;

const parseJson = text => {
    try {
        return JSON.parse(text) || {};
    } catch (e) {
        return {};
    }
};

// "div.header_left { padding: 0; }" -> "padding: 0;"
const declarations = rule => {
    const text = String(rule || '');
    const open = text.indexOf('{');
    const close = text.lastIndexOf('}');
    return open < 0 || close < open ? '' : text.slice(open + 1, close).trim();
};

// Header and footer sections store {"sectionsCount": "3", "sectionsContent": [{ value, indexvar }]}. The cells are indexvar 0..count-1;
// a header with its own first page also has "sectionsFirstCount", with those cells from indexvar 3.
function bandCells(content, styles, band) {
    const parsed = parseJson(content);
    const first = band === 'header' && Number(parsed.sectionsFirstCount) > 0;
    const count = Math.min(Number(first ? parsed.sectionsFirstCount : parsed.sectionsCount) || 0, CELL_NAMES.length);
    const values = Array.isArray(parsed.sectionsContent) ? parsed.sectionsContent : [];
    return CELL_NAMES.slice(0, count).map((name, i) => {
        const cell = values.find(c => c.indexvar === (first ? 3 : 0) + i);
        return {
            key: `${band}-${i}`,
            html: (cell && cell.value) || '',
            style: declarations(styles[`${first ? 'first_' : ''}${band}_${name}`]),
            pageNumber: band === 'footer' && !!parsed.displaypagesequence && i === count - 1
        };
    });
}

const WATERMARK_NOTES = {
    all: 'Watermark: all pages',
    onlyFirst: 'Watermark: first page only',
    exceptFirst: 'Watermark: all pages except the first'
};

// Page-1 watermark view data derived from TemplateInfo; returns null when no primary watermark is set.
export function watermarkView(template) {
    const versionId = template && template.watermarkVersionId ? String(template.watermarkVersionId).trim() : '';
    if (!versionId) {
        return null;
    }
    const pages = WATERMARK_NOTES[template.watermarkPages] ? template.watermarkPages : 'all';
    return {
        versionId,
        url: `/sfc/servlet.shepherd/version/renditionDownload?rendition=ORIGINAL_Png&versionId=${versionId}`,
        fallbackUrl: `/sfc/servlet.shepherd/version/download/${versionId}`,
        showOnPage1: pages !== 'exceptFirst',
        note: WATERMARK_NOTES[pages]
    };
}

const headerDisplayMode = parsed => {
    const mode = parsed && parsed.displayOn;
    return mode === 'first' || mode === 'notFirst' ? mode : 'all';
};

// Page 1 as the PDF prints it: its margins, and the header and footer cells with the template's own styles.
// setupJson comes from the server (page margins, first page header height, header and footer style rules).
export function pageSetup(setupJson, headerContent, footerContent) {
    const setup = parseJson(setupJson);
    const margins = setup.margins || {};
    const styles = setup.styles || {};
    const hasHeader = headerContent !== null && headerContent !== undefined;
    const parsedHeader = hasHeader ? parseJson(headerContent) : {};
    const headerMode = hasHeader ? headerDisplayMode(parsedHeader) : 'all';
    const marginTop = margins['margin-top'] || '0px';
    const firstPageHasHeader = hasHeader && headerMode !== 'notFirst';
    // Page 1 uses firstHeaderHeight only when a unique first-page header is enabled; otherwise the PDF uses normalHeaders.height.
    const hasFirstHeader = firstPageHasHeader && Number(parsedHeader.sectionsFirstCount) > 0;
    const headerHeight = hasFirstHeader ? setup.firstHeaderHeight : setup.headerHeight;
    return {
        top: hasHeader ? (firstPageHasHeader ? headerHeight || '100px' : marginTop) : '0px',
        bottom: margins['margin-bottom'] || '80px',
        left: margins['margin-left'] || '0px',
        right: margins['margin-right'] || '0px',
        hasFirstHeader,
        headerMode,
        laterPagesHaveHeader: hasHeader && headerMode !== 'first',
        header: firstPageHasHeader ? bandCells(headerContent, styles, 'header') : [],
        footer: footerContent ? bandCells(footerContent, styles, 'footer') : []
    };
}

// Whether the PDF starts this block on a new page. New text and related lists follow their New Page tick; other sections carry the page break
// inside their saved content.
export function startsNewPage(block) {
    if (block.newPage && (block.type === 'Text' || block.type === 'Related Objects')) {
        return true;
    }
    return /page-break-before\s*:\s*always/i.test(block.html || '');
}

const limit = (value, min, max) => Math.max(min, Math.min(value, max));
const clampSize = value => limit(Math.round(value), SIZE.min, SIZE.max);
const parseHeight = value => {
    if (value === '' || value === null || value === undefined) {
        return null;
    }
    const num = Number(value);
    return Number.isFinite(num) && num > 0 ? clampSize(num) : null;
};

export function zoomFor(mode, availableWidth) {
    if (mode !== 'fit') {
        return mode;
    }
    if (!availableWidth) {
        return 1;
    }
    return limit(Math.floor(((availableWidth - ZOOM.room) / PAGE_PX.width) * 100) / 100, ZOOM.min, ZOOM.max);
}

export function stepZoom(current, by) {
    return limit(Math.round((current + by) * 10) / 10, ZOOM.min, ZOOM.max);
}

// CSS position of a pinned item inside the text area. An item on every page is measured from the top of the page body, which on page 1 is
// above the start of the text.
export function pinStyle(pin) {
    const top = Math.round(pin.yMm * MM_PX) - (pin.attach === 'every' ? INSET_PX.top : 0);
    return `left:${Math.round(pin.xMm * MM_PX)}px; top:${top}px; width:${Math.round(pin.widthMm * MM_PX)}px;`;
}

// New millimetre position after the mouse moved dxPx, dyPx on a canvas shown at this zoom.
export function draggedTo(start, dxPx, dyPx, zoom) {
    return { xMm: start.xMm + dxPx / (MM_PX * zoom), yMm: start.yMm + dyPx / (MM_PX * zoom) };
}

const escapeHtml = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// A related list is filled when the document is made: the canvas shows its saved column headings and one row saying so.
function relatedListHtml(section) {
    const note = `<em>Rows of "${escapeHtml(section.name)}" are filled from the chosen record in the preview.</em>`;
    const headings = String(section.content || '').trim();
    return headings.startsWith('<') ? `<table class="tableMainClass">${headings}<tr><td colspan="50">${note}</td></tr></table>` : `<p>${note}</p>`;
}

// A canvas item saved on a section: {"kind":"text","text":..} or {"kind":"pinned","attach":..,"xMm":..,"yMm":..,"widthMm":..,"text":..,"imageId":..}; null for any other section.
function layoutOf(section) {
    if (!section.layoutDetails) {
        return null;
    }
    const layout = parseJson(section.layoutDetails);
    return layout.kind === 'text' || layout.kind === 'pinned' ? layout : null;
}

export function buildModel(sections, setupJson) {
    const ordered = [...sections].sort((a, b) => a.sequence - b.sequence);
    const of = type => ordered.find(s => s.type === type);
    const header = of('Header');
    const footer = of('Footer');
    const asSection = s => (s ? { id: s.id, type: s.type, name: s.name, sequence: s.sequence } : undefined);
    const body = ordered.filter(s => s.type !== 'Header' && s.type !== 'Footer');
    const items = new Map(body.map(s => [s.id, layoutOf(s)]));
    const blocks = body
        .filter(s => !items.get(s.id) || items.get(s.id).kind === 'text')
        .map(s => {
            const item = items.get(s.id);
            return {
                key: newKey('b'),
                sectionId: s.id,
                name: s.name,
                type: item ? 'Text' : s.type,
                sequence: s.sequence,
                newPage: !!s.newPage,
                hasFilter: !!s.hasFilter,
                filterExpression: s.filterExpression || '',
                relatedObject: s.relatedObject || null,
                text: item ? item.text || '' : null,
                html: item ? '' : s.type === 'Related Objects' ? relatedListHtml(s) : s.content || ''
            };
        });
    const keyOf = new Map(blocks.map(b => [b.sectionId, b.key]));
    // a block pin belongs to the block that follows it
    const pinned = body
        .filter(s => items.get(s.id) && items.get(s.id).kind === 'pinned')
        .map(s => {
            const pin = items.get(s.id);
            const next = body.slice(body.indexOf(s) + 1).find(n => keyOf.has(n.id));
            const toBlock = pin.attach === 'section' && next;
            return {
                key: newKey('p'),
                sectionId: s.id,
                text: pin.text || '',
                imageId: pin.imageId || null,
                xMm: Number(pin.xMm) || 0,
                yMm: Number(pin.yMm) || 0,
                widthMm: clampSize(Number(pin.widthMm) || 50),
                heightMm: parseHeight(pin.heightMm),
                keepRatio: pin.keepRatio !== false,
                attach: pin.attach === 'every' ? 'every' : toBlock ? 'section' : 'first',
                blockKey: toBlock ? keyOf.get(next.id) : null
            };
        });
    return {
        page: {
            ...pageSetup(setupJson, header ? header.content || '' : null, footer ? footer.content : null),
            headerSection: asSection(header),
            footerSection: asSection(footer)
        },
        blocks,
        pinned
    };
}

// The canvas after sections were saved, added or deleted in an editor: the sections come from the server again, but the arrangement made on the canvas
// stays (order, new text blocks, pinned items, block keys). A section that is new goes before the next section that was already there, else to the end.
export function refreshSections(model, sections, setupJson) {
    // saved canvas items are not read again: what is on the canvas (possibly changed, not saved yet) stays
    const fresh = buildModel(sections.filter(s => !layoutOf(s)), setupJson);
    const bySection = new Map(fresh.blocks.map(b => [b.sectionId, b]));
    const known = new Set(model.blocks.map(b => b.sectionId).filter(Boolean));    const kept = model.blocks
        .filter(b => b.sectionId === null || b.type === 'Text' || bySection.has(b.sectionId))
        .map(b => (b.sectionId === null || b.type === 'Text' ? b : { ...bySection.get(b.sectionId), key: b.key }));
    const blocks = [...kept];
    fresh.blocks.forEach((added, index) => {
        if (known.has(added.sectionId)) {
            return;
        }
        const next = fresh.blocks.slice(index + 1).find(b => blocks.some(k => k.sectionId === b.sectionId));
        const at = next ? blocks.findIndex(k => k.sectionId === next.sectionId) : blocks.length;
        blocks.splice(at, 0, added);
    });
    const keys = new Set(blocks.map(b => b.key));
    return { ...model, page: fresh.page, blocks, pinned: model.pinned.filter(p => p.attach !== 'section' || keys.has(p.blockKey)) };
}

export function moveBlock(model, key, toIndex) {
    const from = model.blocks.findIndex(b => b.key === key);
    if (from < 0) {
        return model;
    }
    const blocks = [...model.blocks];
    const [moved] = blocks.splice(from, 1);
    blocks.splice(Math.max(0, Math.min(toIndex, blocks.length)), 0, moved);
    return { ...model, blocks };
}

export function addTextBlock(model, afterKey) {
    const block = { key: newKey('b'), sectionId: null, name: 'New text', type: 'Text', newPage: false, text: 'Type here', html: '' };
    const at = model.blocks.findIndex(b => b.key === afterKey);
    const blocks = [...model.blocks];
    blocks.splice(at < 0 ? blocks.length : at + 1, 0, block);
    return { ...model, blocks };
}

export function updateBlock(model, key, changes) {
    return { ...model, blocks: model.blocks.map(b => (b.key === key ? { ...b, ...changes } : b)) };
}

export function removeBlock(model, key) {
    return {
        ...model,
        blocks: model.blocks.filter(b => b.key !== key),
        pinned: model.pinned.filter(p => !(p.attach === 'section' && p.blockKey === key))
    };
}

export function addPinned(model) {
    const item = { key: newKey('p'), text: 'Pinned text', xMm: 130, yMm: 5, widthMm: 50, heightMm: null, keepRatio: true, attach: 'first', blockKey: null };
    return { ...model, pinned: [...model.pinned, item] };
}

export function updatePinned(model, key, changes) {
    return {
        ...model,
        pinned: model.pinned.map(p => {
            if (p.key !== key) {
                return p;
            }
            const next = { ...p, ...changes };
            if (!ATTACH.includes(next.attach)) {
                next.attach = p.attach;
            }
            next.widthMm = clampSize(Number(next.widthMm) || p.widthMm);
            next.heightMm = 'heightMm' in changes ? parseHeight(changes.heightMm) : (p.heightMm ?? null);
            next.keepRatio = next.keepRatio !== false;
            next.xMm = limit(Math.round(Number(next.xMm) || 0), 0, Math.max(0, PAGE.widthMm - next.widthMm));
            next.yMm = limit(Math.round(Number(next.yMm) || 0), 0, PAGE.heightMm - 5);
            return next;
        })
    };
}

export function removePinned(model, key) {
    return { ...model, pinned: model.pinned.filter(p => p.key !== key) };
}

// Sets or clears the ContentVersion image id on a pinned item and resets any explicit height to automatic.
export function setPinImage(model, key, imageId) {
    return {
        ...model,
        pinned: model.pinned.map(p => (p.key === key ? { ...p, imageId: imageId || null, heightMm: null } : p))
    };
}

// Computes the next { widthMm, heightMm } after editing widthMm or heightMm, respecting keepRatio and 5..400 mm bounds.
export function sizeAfterChange(pin, field, value, ratio) {
    const keep = pin.keepRatio !== false;
    const hasRatio = Number.isFinite(ratio) && ratio > 0;
    const currentHeight = pin.heightMm ?? null;
    if (field === 'widthMm') {
        const num = Number(value);
        if (value === '' || value === null || value === undefined || !Number.isFinite(num) || num <= 0) {
            return { widthMm: pin.widthMm, heightMm: currentHeight };
        }
        const widthMm = clampSize(num);
        const heightMm = keep && hasRatio ? clampSize(widthMm / ratio) : currentHeight;
        return { widthMm, heightMm };
    }
    if (field === 'heightMm') {
        const heightMm = parseHeight(value);
        if (heightMm === null) {
            return { widthMm: pin.widthMm, heightMm: null };
        }
        const widthMm = keep && hasRatio ? clampSize(heightMm * ratio) : pin.widthMm;
        return { widthMm, heightMm };
    }
    return { widthMm: pin.widthMm, heightMm: currentHeight };
}

// Clears explicit height (back to automatic natural proportion at the current width) and re-enables keepRatio.
export function resetPinSize(model, key) {
    return {
        ...model,
        pinned: model.pinned.map(p => (p.key === key ? { ...p, heightMm: null, keepRatio: true } : p))
    };
}

// ----- saving the layout: text blocks and pinned items are saved as sections (see DxcCanvasLayoutController); the order with the designer's own Apex -----

// Everything that is saved, as a string: the order of the blocks, the text blocks, the pinned items. The canvas compares it with the one taken when it was loaded or saved.
export function layoutSignature(model) {
    const blocks = model.blocks.map(b => [b.sectionId, b.type === 'Text' ? b.text : null, b.newPage]);
    const pins = model.pinned.map(p => [p.sectionId, p.text, p.imageId || null, p.xMm, p.yMm, p.widthMm, p.heightMm ?? null, p.keepRatio !== false, p.attach, model.blocks.findIndex(b => b.key === p.blockKey)]);
    return JSON.stringify({ blocks, pins });
}

const itemJson = (source, kind) => ({ ...(source.sectionId ? { sectionId: source.sectionId } : {}), kind });

// What to do on the server: delete the saved items that are no longer on the canvas, and save the text blocks, then the pinned items (a pin that belongs to a block
// needs that block saved first; targetKey is the key of the block it sits before).
export function savePlan(model, savedItemIds) {
    const present = new Set([...model.blocks, ...model.pinned].map(i => i.sectionId).filter(Boolean));
    const texts = model.blocks
        .filter(b => b.type === 'Text')
        .map(b => ({ key: b.key, targetKey: null, json: { ...itemJson(b, 'text'), text: b.text, newPage: !!b.newPage } }));
    const pins = model.pinned.map(p => ({
        key: p.key,
        targetKey: p.attach === 'section' ? p.blockKey : null,
        json: { ...itemJson(p, 'pinned'), attach: p.attach, xMm: p.xMm, yMm: p.yMm, widthMm: p.widthMm, heightMm: p.heightMm ?? null, keepRatio: p.keepRatio !== false, text: p.text, imageId: p.imageId || null }
    }));
    return { remove: savedItemIds.filter(id => !present.has(id)), saves: [...texts, ...pins] };
}

// All the sections in their final order: first page and every page pins, then each block with the pins that belong to it right before it. ids maps a block or pin key to its section id.
export function orderedSectionIds(model, ids) {
    const first = model.pinned.filter(p => p.attach !== 'section').map(p => ids[p.key]);
    const flow = [];
    model.blocks.forEach(b => {
        model.pinned.filter(p => p.attach === 'section' && p.blockKey === b.key).forEach(p => flow.push(ids[p.key]));
        flow.push(ids[b.key]);
    });
    return [...first, ...flow].filter(Boolean);
}

// What the server needs to print the canvas: section ids in canvas order, the text of new blocks, and the pinned items.
// A text block is always sent as text (its edited text), never as the section saved for it.
export function previewPayload(model) {
    return {
        blocks: model.blocks.map(b => ({ key: b.key, sectionId: b.type === 'Text' ? null : b.sectionId, text: b.text, newPage: b.newPage })),
        pinned: model.pinned
    };
}
