// Layout model of the canvas proof of concept, free of LWC and DOM so it can be unit tested.
//   blocks  content that FLOWS down the page (existing template sections, or new text), in print order
//   pinned  items placed freely, in millimetres from the top left of the page body, attached to the first page, every page, or one block
// Every function returns a new model; the one given is not changed.

export const PAGE = { widthMm: 190, heightMm: 250 }; // the printable body of the A4 page (inside margins, header and footer), used to keep pinned items on the page
export const PAPER = { widthMm: 210, heightMm: 297 }; // full A4 paper in millimetres
export const ATTACH = ['auto', 'first', 'every', 'section', 'header', 'footer'];

// The canvas draws the A4 page at its true size in CSS pixels (96 per inch, as the PDF engine counts them) and is then zoomed to fit the screen,
// so text breaks into lines as it does in the PDF.
export const MM_PX = 96 / 25.4;
export const PAGE_PX = { width: 794, height: 1123 };

// Preset sheet dimensions in millimetres (portrait orientation; Landscape swaps width and height).
export const SHEET_SIZES_MM = {
    A3: { widthMm: 297, heightMm: 420 },
    A4: { widthMm: 210, heightMm: 297 },
    A5: { widthMm: 148, heightMm: 210 },
    B4: { widthMm: 250, heightMm: 353 },
    B5: { widthMm: 176, heightMm: 250 },
    Letter: { widthMm: 215.9, heightMm: 279.4 },
    Legal: { widthMm: 215.9, heightMm: 355.6 },
    Ledger: { widthMm: 279.4, heightMm: 431.8 }
};

/**
 * Returns sheet dimensions in mm and CSS px for a preset paper size and orientation.
 * Unknown or blank sizes fall back to A4; only 'Landscape' rotates, anything else is 'Portrait'.
 */
export function sheetGeometry(size, orientation) {
    const resolvedSize = SHEET_SIZES_MM[size] ? size : 'A4';
    const resolvedOrientation = orientation === 'Landscape' ? 'Landscape' : 'Portrait';
    const dims = SHEET_SIZES_MM[resolvedSize];
    const widthMm = resolvedOrientation === 'Landscape' ? dims.heightMm : dims.widthMm;
    const heightMm = resolvedOrientation === 'Landscape' ? dims.widthMm : dims.heightMm;
    return {
        size: resolvedSize,
        orientation: resolvedOrientation,
        widthMm,
        heightMm,
        widthPx: Math.round(widthMm * MM_PX),
        heightPx: Math.round(heightMm * MM_PX)
    };
}

const sheetFromPage = page => (page && page.widthMm && page.heightMm
    ? { widthMm: page.widthMm, heightMm: page.heightMm, widthPx: page.widthPx || Math.round(page.widthMm * MM_PX), heightPx: page.heightPx || Math.round(page.heightMm * MM_PX) }
    : { widthMm: PAPER.widthMm, heightMm: PAPER.heightMm, widthPx: PAGE_PX.width, heightPx: PAGE_PX.height });
// renderAsPdfLWC starts its text below and right of the page area: the body's default margin (8px) plus the content box padding (20px, 30px).
export const INSET_PX = { top: 28, side: 38 };
export const ZOOM = { min: 0.3, max: 1.5, room: 24 };
export const SIZE = { min: 5, max: 400 };
export const PIN_LIMIT = { minX: -8, maxX: 250, minY: 0, maxPageY: 292, maxSectionY: 400 };
const CELL_NAMES = ['left', 'center', 'right']; // the product's names for the header and footer cells; with two cells the second is "center"

const parsePx = value => {
    const num = parseFloat(value);
    return Number.isFinite(num) ? num : 0;
};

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
function bandCells(content, styles, band, orientation = 'Portrait') {
    const parsed = parseJson(content);
    const first = band === 'header' && Number(parsed.sectionsFirstCount) > 0;
    const count = Math.min(Number(first ? parsed.sectionsFirstCount : parsed.sectionsCount) || 0, CELL_NAMES.length);
    const values = Array.isArray(parsed.sectionsContent) ? parsed.sectionsContent : [];
    const isLandscape = orientation === 'Landscape';
    return CELL_NAMES.slice(0, count).map((name, i) => {
        const cell = values.find(c => c.indexvar === (first ? 3 : 0) + i);
        const baseKey = `${first ? 'first_' : ''}${band}_${name}`;
        const rawStyle = (isLandscape && styles[`${baseKey}_landscape`]) || styles[baseKey];
        return {
            key: `${band}-${i}`,
            html: (cell && cell.value) || '',
            style: declarations(rawStyle),
            pageNumber: band === 'footer' && !!parsed.displaypagesequence && i === count - 1
        };
    });
}

/**
 * Parses a merged header or footer Section_Content__c JSON string into a map of cell key -> HTML.
 */
export function mergedBandCellMap(content, setupJson, band) {
    if (!content) {
        return {};
    }
    const setup = parseJson(setupJson);
    const sheet = sheetGeometry(setup.pageSize, setup.pageOrientation);
    const cells = bandCells(content, setup.styles || {}, band, sheet.orientation);
    const map = {};
    cells.forEach(c => {
        map[c.key] = c.html;
    });
    return map;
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
    const sheet = sheetGeometry(setup.pageSize, setup.pageOrientation);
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
        pageSize: sheet.size,
        pageOrientation: sheet.orientation,
        widthMm: sheet.widthMm,
        heightMm: sheet.heightMm,
        widthPx: sheet.widthPx,
        heightPx: sheet.heightPx,
        top: hasHeader ? (firstPageHasHeader ? headerHeight || '100px' : marginTop) : '0px',
        bottom: margins['margin-bottom'] || '80px',
        left: margins['margin-left'] || '0px',
        right: margins['margin-right'] || '0px',
        hasFirstHeader,
        headerMode,
        laterPagesHaveHeader: hasHeader && headerMode !== 'first',
        header: firstPageHasHeader ? bandCells(headerContent, styles, 'header', sheet.orientation) : [],
        footer: footerContent ? bandCells(footerContent, styles, 'footer', sheet.orientation) : []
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

export function zoomFor(mode, availableWidth, pageWidthPx = PAGE_PX.width) {
    if (mode !== 'fit') {
        return mode;
    }
    if (!availableWidth) {
        return 1;
    }
    const widthPx = pageWidthPx || PAGE_PX.width;
    return limit(Math.floor(((availableWidth - ZOOM.room) / widthPx) * 100) / 100, ZOOM.min, ZOOM.max);
}

export function stepZoom(current, by) {
    return limit(Math.round((current + by) * 10) / 10, ZOOM.min, ZOOM.max);
}

// Sheet coordinates (mm from paper top-left) of the page's header bottom, footer top, and text area origin.
export function pageBodyBounds(page) {
    const sheet = sheetFromPage(page);
    const topPx = parsePx(page && page.top);
    const bottomPx = parsePx(page && page.bottom);
    const leftPx = parsePx(page && page.left);
    return {
        leftMm: 0,
        rightMm: sheet.widthMm,
        headerBottomMm: topPx / MM_PX,
        footerTopMm: (sheet.heightPx - bottomPx) / MM_PX,
        textAreaLeftMm: (leftPx + INSET_PX.side) / MM_PX,
        textAreaTopMm: (topPx + INSET_PX.top) / MM_PX
    };
}

// CSS position of a pinned item on the paper sheet (mm from the paper's top-left corner).
export function pinStyle(pin) {
    const x = pin.sheetXMm !== undefined && pin.sheetXMm !== null ? pin.sheetXMm : pin.xMm;
    const y = pin.sheetYMm !== undefined && pin.sheetYMm !== null ? pin.sheetYMm : pin.yMm;
    return `left:${Math.round(x * MM_PX)}px; top:${Math.round(y * MM_PX)}px; width:${Math.round(pin.widthMm * MM_PX)}px;`;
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
    return ['text', 'pinned', 'space'].includes(layout.kind) ? layout : null;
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
        .filter(s => !items.get(s.id) || items.get(s.id).kind !== 'pinned')
        .map(s => {
            const item = items.get(s.id);
            if (item && item.kind === 'space') {
                return { ...spaceBlock(item.heightMm), key: newKey('b'), sectionId: s.id, sequence: s.sequence, hasFilter: !!s.hasFilter, filterExpression: s.filterExpression || '' };
            }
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
    const headerPins = header ? bandPins(header.content, 'header') : [];
    const footerPins = footer ? bandPins(footer.content, 'footer') : [];
    // a block pin belongs to the block that follows it
    const bodyPinned = body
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
    const pinned = [...headerPins, ...bodyPinned, ...footerPins];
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
        .filter(b => b.sectionId === null || isCanvasItem(b) || bySection.has(b.sectionId))
        .map(b => (b.sectionId === null || isCanvasItem(b) ? b : { ...bySection.get(b.sectionId), key: b.key }));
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

// A space block is empty room between two sections. Its name is its height, so the outline reads "Space 5 mm".
export const SPACE = { min: 1, max: 100, initial: 5 };
const isCanvasItem = b => b.type === 'Text' || b.type === 'Space';

export function spaceBlock(height) {
    const heightMm = limit(Math.round(Number(height)) || SPACE.initial, SPACE.min, SPACE.max);
    return { sectionId: null, name: `${heightMm} mm`, type: 'Space', heightMm, newPage: false, text: null, html: '' };
}

export function addSpaceBlock(model, afterKey) {
    const at = model.blocks.findIndex(b => b.key === afterKey);
    const blocks = [...model.blocks];
    blocks.splice(at < 0 ? blocks.length : at + 1, 0, { key: newKey('b'), ...spaceBlock() });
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
    const sheet = sheetFromPage(model && model.page);
    const bounds = pageBodyBounds(model && model.page);
    const widthMm = 50;
    const sheetXMm = limit(bounds.textAreaLeftMm + 130, 0, Math.max(0, sheet.widthMm - widthMm));
    const sheetYMm = limit(bounds.textAreaTopMm + 5, bounds.headerBottomMm, Math.max(bounds.headerBottomMm, bounds.footerTopMm - 5));
    const item = {
        key: newKey('p'),
        text: 'Pinned text',
        xMm: 130,
        yMm: 5,
        sheetXMm,
        sheetYMm,
        savedSheetXMm: null,
        savedSheetYMm: null,
        widthMm,
        heightMm: null,
        keepRatio: true,
        attach: 'auto',
        blockKey: null
    };
    return { ...model, pinned: [...model.pinned, item] };
}

// Sheet position limits (mm from paper top-left) for a pin of its current size.
export function sheetPinBounds(sheetWidthMm, sheetHeightMm, pin) {
    const width = pin && Number.isFinite(Number(pin.widthMm)) ? Number(pin.widthMm) : 0;
    const height = pin && pin.heightMm != null && Number.isFinite(Number(pin.heightMm)) ? Number(pin.heightMm) : SIZE.min;
    return {
        minX: 0,
        maxX: Math.max(0, sheetWidthMm - width),
        minY: 0,
        maxY: Math.max(0, sheetHeightMm - height)
    };
}

// Moves a pin freely over the whole sheet (including header and footer bands) without changing its attachment or saved xMm/yMm fields.
export function movePinOnSheet(model, key, sheetXMm, sheetYMm) {
    const sheet = sheetFromPage(model && model.page);
    return {
        ...model,
        pinned: model.pinned.map(p => {
            if (p.key !== key) {
                return p;
            }
            const bounds = sheetPinBounds(sheet.widthMm, sheet.heightMm, p);
            return {
                ...p,
                sheetXMm: limit(Number(sheetXMm) || 0, bounds.minX, bounds.maxX),
                sheetYMm: limit(Number(sheetYMm) || 0, bounds.minY, bounds.maxY)
            };
        })
    };
}

// Finds the block under the pin's top-left corner from measured block rectangles (sheet mm).
export function findTargetBlock(sheetYMm, blockRects) {
    if (!blockRects || !blockRects.length) {
        return null;
    }
    const inside = blockRects.find(b => sheetYMm >= b.topMm && sheetYMm <= b.bottomMm);
    if (inside) {
        return inside.key;
    }
    const above = blockRects.filter(b => b.bottomMm < sheetYMm);
    return above.length ? above[above.length - 1].key : blockRects[0].key;
}

// Converts a saved pin's attachment offsets back to sheet coordinates (mm from the paper's top-left corner).
export function savedToSheetPosition(pin, page, blockTopMm = 0) {
    const bounds = pageBodyBounds(page);
    if (pin.attach === 'header') {
        return { sheetXMm: Number(pin.xMm) || 0, sheetYMm: Number(pin.yMm) || 0 };
    }
    if (pin.attach === 'footer') {
        return { sheetXMm: Number(pin.xMm) || 0, sheetYMm: bounds.footerTopMm + (Number(pin.yMm) || 0) };
    }
    const sheetXMm = bounds.textAreaLeftMm + (Number(pin.xMm) || 0);
    let sheetYMm;
    if (pin.attach === 'every') {
        sheetYMm = bounds.headerBottomMm + (Number(pin.yMm) || 0);
    } else if (pin.attach === 'first') {
        sheetYMm = bounds.textAreaTopMm + (Number(pin.yMm) || 0);
    } else {
        sheetYMm = blockTopMm + (Number(pin.yMm) || 0);
    }
    return { sheetXMm, sheetYMm };
}

// Populates transient sheet coordinates for loaded pins (or only section-attached pins after a block reorder).
export function syncPinsToSheet(model, blockTopsByKey = {}, { onlySection = false } = {}) {
    return {
        ...model,
        pinned: model.pinned.map(p => {
            if (p.attach === 'auto' || (onlySection && p.attach !== 'section')) {
                return p;
            }
            const blockTopMm = blockTopsByKey[p.blockKey] ?? 0;
            const { sheetXMm, sheetYMm } = savedToSheetPosition(p, model.page, blockTopMm);
            return {
                ...p,
                sheetXMm,
                sheetYMm,
                savedSheetXMm: onlySection ? p.savedSheetXMm : sheetXMm,
                savedSheetYMm: onlySection ? p.savedSheetYMm : sheetYMm
            };
        })
    };
}

// Resolves pins to the header band, footer band, or body block under their top-left corner and applies the safety clamp before saving.
export function resolvePinsForSave(model, blockRects = [], pinHeightsByKey = {}) {
    const page = model && model.page;
    const sheet = sheetFromPage(page);
    const bounds = pageBodyBounds(page);
    const maxPinX = Math.max(PIN_LIMIT.maxX, Math.ceil(sheet.widthMm));
    const maxPageYLimit = Math.max(PIN_LIMIT.maxPageY, Math.ceil(sheet.heightMm));
    const hasHeader = !!(page && page.headerSection);
    const hasFooter = !!(page && page.footerSection);
    const rectByKey = new Map(blockRects.map(r => [r.key, r]));
    let clamped = false;
    let missingHeader = false;
    let missingFooter = false;
    const pinned = model.pinned.map(p => {
        const hasSheetPos = p.sheetXMm !== undefined && p.sheetXMm !== null && p.sheetYMm !== undefined && p.sheetYMm !== null;
        const rect = rectByKey.get(p.blockKey);
        const fallback = hasSheetPos ? null : savedToSheetPosition(p, page, rect ? rect.topMm : 0);
        let sheetX = p.sheetXMm !== undefined && p.sheetXMm !== null ? p.sheetXMm : fallback.sheetXMm;
        let sheetY = p.sheetYMm !== undefined && p.sheetYMm !== null ? p.sheetYMm : fallback.sheetYMm;
        const pinH = pinHeightsByKey[p.key] ?? p.heightMm ?? 5;

        const inHeader = (bounds.headerBottomMm > 0 && sheetY < bounds.headerBottomMm - 0.01) || (p.attach === 'header' && sheetY < bounds.headerBottomMm);
        if (inHeader) {
            if (hasHeader && bounds.headerBottomMm > 0) {
                const maxBandX = Math.max(0, sheet.widthMm - p.widthMm);
                const maxBandY = Math.max(0, Math.floor(bounds.headerBottomMm));
                const xMm = limit(Math.round(sheetX), 0, maxBandX);
                const yMm = limit(Math.round(sheetY), 0, maxBandY);
                if (xMm !== Math.round(sheetX) || yMm !== Math.round(sheetY)) {
                    clamped = true;
                }
                return { ...p, attach: 'header', blockKey: null, xMm, yMm, sheetXMm: xMm, sheetYMm: yMm };
            }
            missingHeader = true;
            clamped = true;
            sheetY = bounds.headerBottomMm;
        }

        if (sheetY >= bounds.footerTopMm - 0.01) {
            if (hasFooter) {
                const footerHeightMm = Math.max(0, sheet.heightMm - bounds.footerTopMm);
                const maxBandX = Math.max(0, sheet.widthMm - p.widthMm);
                const maxBandY = Math.max(0, Math.floor(footerHeightMm));
                const xMm = limit(Math.round(sheetX), 0, maxBandX);
                const yMm = limit(Math.round(sheetY - bounds.footerTopMm), 0, maxBandY);
                if (xMm !== Math.round(sheetX) || yMm !== Math.round(sheetY - bounds.footerTopMm)) {
                    clamped = true;
                }
                return { ...p, attach: 'footer', blockKey: null, xMm, yMm, sheetXMm: xMm, sheetYMm: bounds.footerTopMm + yMm };
            }
            missingFooter = true;
            clamped = true;
            sheetY = Math.max(bounds.headerBottomMm, bounds.footerTopMm - pinH);
        }

        const rawX = Math.round(sheetX - bounds.textAreaLeftMm);
        const maxX = Math.min(maxPinX, Math.max(PIN_LIMIT.minX, Math.floor(sheet.widthMm - bounds.textAreaLeftMm - p.widthMm)));
        const xMm = limit(rawX, PIN_LIMIT.minX, maxX);
        if (xMm !== rawX) {
            clamped = true;
            sheetX = bounds.textAreaLeftMm + xMm;
        }

        const minSheetY = bounds.headerBottomMm;
        const maxSheetY = Math.max(minSheetY, bounds.footerTopMm - pinH);
        if (sheetY < minSheetY - 0.01) {
            clamped = true;
            sheetY = minSheetY;
        } else if (sheetY > maxSheetY + 0.01) {
            clamped = true;
            sheetY = maxSheetY;
        }

        let attach = p.attach === 'header' || p.attach === 'footer' ? 'auto' : p.attach;
        let blockKey = p.blockKey;
        let yMm;
        if (attach === 'auto' || attach === 'section') {
            const targetKey = findTargetBlock(sheetY, blockRects);
            if (targetKey && rectByKey.has(targetKey)) {
                attach = 'section';
                blockKey = targetKey;
                const originY = rectByKey.get(targetKey).topMm;
                const rawY = Math.round(sheetY - originY);
                const maxYInFooter = Math.max(PIN_LIMIT.minY, Math.floor(bounds.footerTopMm - pinH - originY));
                const maxY = Math.min(PIN_LIMIT.maxSectionY, maxYInFooter);
                yMm = limit(rawY, PIN_LIMIT.minY, maxY);
                if (yMm !== rawY) {
                    clamped = true;
                    sheetY = originY + yMm;
                }
            } else {
                attach = 'first';
                blockKey = null;
                const rawY = Math.round(sheetY - bounds.textAreaTopMm);
                yMm = limit(rawY, PIN_LIMIT.minY, maxPageYLimit);
                if (yMm !== rawY) {
                    clamped = true;
                    sheetY = bounds.textAreaTopMm + yMm;
                }
            }
        } else {
            blockKey = null;
            const originY = attach === 'every' ? bounds.headerBottomMm : bounds.textAreaTopMm;
            const rawY = Math.round(sheetY - originY);
            const maxYInFooter = Math.max(PIN_LIMIT.minY, Math.floor(bounds.footerTopMm - pinH - originY));
            const maxY = Math.min(maxPageYLimit, maxYInFooter);
            yMm = limit(rawY, PIN_LIMIT.minY, maxY);
            if (yMm !== rawY) {
                clamped = true;
                sheetY = originY + yMm;
            }
        }
        return { ...p, attach, blockKey, xMm, yMm, sheetXMm: sheetX, sheetYMm: sheetY };
    });
    return { model: { ...model, pinned }, clamped, missingHeader, missingFooter };
}

export function updatePinned(model, key, changes) {
    const sheet = sheetFromPage(model && model.page);
    const maxPinX = Math.max(PIN_LIMIT.maxX, Math.ceil(sheet.widthMm));
    const maxPageYLimit = Math.max(PIN_LIMIT.maxPageY, Math.ceil(sheet.heightMm));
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
            next.xMm = limit(Math.round(Number(next.xMm) || 0), PIN_LIMIT.minX, maxPinX);
            next.yMm = limit(Math.round(Number(next.yMm) || 0), PIN_LIMIT.minY, next.attach === 'section' ? PIN_LIMIT.maxSectionY : maxPageYLimit);
            if (next.sheetXMm !== undefined && next.sheetXMm !== null) {
                next.sheetXMm = limit(Number(next.sheetXMm) || 0, 0, Math.max(0, sheet.widthMm - next.widthMm));
            }
            if (next.sheetYMm !== undefined && next.sheetYMm !== null) {
                next.sheetYMm = limit(Number(next.sheetYMm) || 0, 0, Math.max(0, sheet.heightMm - (next.heightMm ?? 5)));
            }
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
    const blocks = model.blocks.map(b => [b.sectionId, b.type === 'Text' ? b.text : b.type === 'Space' ? b.heightMm : null, b.newPage]);
    const pins = model.pinned.map(p => [
        p.sectionId,
        p.text,
        p.imageId || null,
        p.xMm,
        p.yMm,
        p.sheetXMm !== undefined && p.sheetXMm !== null ? Math.round(p.sheetXMm * 10) : null,
        p.sheetYMm !== undefined && p.sheetYMm !== null ? Math.round(p.sheetYMm * 10) : null,
        p.widthMm,
        p.heightMm ?? null,
        p.keepRatio !== false,
        p.attach,
        model.blocks.findIndex(b => b.key === p.blockKey)
    ]);
    return JSON.stringify({ blocks, pins });
}

const itemJson = (source, kind) => ({ ...(source.sectionId ? { sectionId: source.sectionId } : {}), kind });
const isBandPin = p => p.attach === 'header' || p.attach === 'footer';
const bandPinJson = p => ({ key: p.key, xMm: p.xMm, yMm: p.yMm, widthMm: p.widthMm, heightMm: p.heightMm ?? null, keepRatio: p.keepRatio !== false, text: p.text, imageId: p.imageId || null });

// What to do on the server: delete the saved items that are no longer on the canvas, and save the text blocks, then the pinned items (a pin that belongs to a block
// needs that block saved first; targetKey is the key of the block it sits before). Band pins are saved separately into header/footer content.
export function savePlan(model, savedItemIds) {
    const bodyPins = model.pinned.filter(p => !isBandPin(p));
    const present = new Set([...model.blocks, ...bodyPins].map(i => i.sectionId).filter(Boolean));
    const texts = model.blocks
        .filter(b => b.type === 'Text')
        .map(b => ({ key: b.key, targetKey: null, json: { ...itemJson(b, 'text'), text: b.text, newPage: !!b.newPage } }));
    const spaces = model.blocks
        .filter(b => b.type === 'Space')
        .map(b => ({ key: b.key, targetKey: null, json: { ...itemJson(b, 'space'), heightMm: b.heightMm } }));
    const pins = bodyPins.map(p => ({
        key: p.key,
        targetKey: p.attach === 'section' ? p.blockKey : null,
        json: { ...itemJson(p, 'pinned'), attach: p.attach, xMm: p.xMm, yMm: p.yMm, widthMm: p.widthMm, heightMm: p.heightMm ?? null, keepRatio: p.keepRatio !== false, text: p.text, imageId: p.imageId || null }
    }));
    return {
        remove: savedItemIds.filter(id => !present.has(id)),
        saves: [...texts, ...spaces, ...pins],
        headerPins: model.pinned.filter(p => p.attach === 'header').map(bandPinJson),
        footerPins: model.pinned.filter(p => p.attach === 'footer').map(bandPinJson)
    };
}

// All the sections in their final order: first page and every page pins, then each block with the pins that belong to it right before it. ids maps a block or pin key to its section id.
export function orderedSectionIds(model, ids) {
    const first = model.pinned.filter(p => !isBandPin(p) && p.attach !== 'section').map(p => ids[p.key]);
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
        blocks: model.blocks.filter(b => !b.hidden).map(b => (b.type === 'Space'
            ? { key: b.key, sectionId: null, spaceMm: b.heightMm }
            : { key: b.key, sectionId: b.type === 'Text' ? null : b.sectionId, text: b.text, newPage: b.newPage })),
        pinned: model.pinned.filter(p => !isBandPin(p))
    };
}

// Extracts saved header or footer pins from Section_Content__c JSON.
function bandPins(content, band) {
    const parsed = parseJson(content);
    const list = Array.isArray(parsed.pins) ? parsed.pins : [];
    return list.map(pin => ({
        key: pin.key || newKey('p'),
        sectionId: null,
        text: pin.text || '',
        imageId: pin.imageId || null,
        xMm: Number(pin.xMm) || 0,
        yMm: Number(pin.yMm) || 0,
        widthMm: clampSize(Number(pin.widthMm) || 50),
        heightMm: parseHeight(pin.heightMm),
        keepRatio: pin.keepRatio !== false,
        attach: band,
        blockKey: null
    }));
}

const MIN_AUTO_TABLE_COL_PX = 36;
const MIN_SCALED_TABLE_COL_PX = 20;

function parseHorizontalLengthPx(raw, basePx) {
    const match = String(raw || '').trim().match(/^(-?\d+(?:\.\d+)?)\s*(px|mm|cm|inch|in|%)?$/i);
    if (!match) {
        return null;
    }
    const num = parseFloat(match[1]);
    if (!Number.isFinite(num)) {
        return null;
    }
    const unit = (match[2] || 'px').toLowerCase();
    switch (unit) {
        case 'mm':
            return num * MM_PX;
        case 'cm':
            return num * MM_PX * 10;
        case 'in':
        case 'inch':
            return num * 96;
        case '%':
            return (num / 100) * basePx;
        default:
            return num;
    }
}

/**
 * Computes the printable body width inside page margins and renderAsPdfLWC horizontal insets.
 */
export function printablePageWidthPx(page) {
    const widthPx = (page && page.widthPx) || PAGE_PX.width;
    const leftPx = Math.max(0, parseHorizontalLengthPx(page && page.left, widthPx) || 0);
    const rightPx = Math.max(0, parseHorizontalLengthPx(page && page.right, widthPx) || 0);
    return Math.max(100, Math.round(widthPx - leftPx - rightPx - (INSET_PX.side * 2)));
}

function distributeScaled(rawValues, targetTotal, minEach) {
    const scaled = rawValues.map(val => Math.max(minEach, Math.floor(val)));
    let current = scaled.reduce((sum, n) => sum + n, 0);
    const order = scaled.map((_, idx) => idx).sort((a, b) => rawValues[b] - rawValues[a]);
    let guard = 0;
    while (current > targetTotal && guard < 10000) {
        let reduced = false;
        for (const idx of order) {
            if (current <= targetTotal) {
                break;
            }
            if (scaled[idx] > 1) {
                scaled[idx] -= 1;
                current -= 1;
                reduced = true;
            }
        }
        if (!reduced) {
            break;
        }
        guard += 1;
    }
    guard = 0;
    while (current < targetTotal && order.length > 0 && guard < 10000) {
        for (const idx of order) {
            if (current >= targetTotal) {
                break;
            }
            scaled[idx] += 1;
            current += 1;
        }
        guard += 1;
    }
    return scaled;
}

/**
 * Proportionally shrinks tables wider than `maxWidthPx` so canvas display matches shrunk PDF output.
 */
export function fitTablesToPageWidth(html, maxWidthPx = printablePageWidthPx()) {
    if (!html || typeof html !== 'string' || !/<table\b/i.test(html) || typeof DOMParser === 'undefined') {
        return html;
    }
    const maxPx = Math.max(100, Math.round(Number(maxWidthPx) || printablePageWidthPx()));
    const doc = new DOMParser().parseFromString(`<div data-fit-root="1">${html}</div>`, 'text/html');
    const root = doc && doc.body && doc.body.firstElementChild;
    if (!root) {
        return html;
    }
    let changed = false;
    root.querySelectorAll('table').forEach(table => {
        if (table.parentElement && table.parentElement.closest('table')) {
            const nestedRaw = table.style.width || table.getAttribute('width') || '';
            const nestedPx = /%$/.test(nestedRaw) ? null : parseHorizontalLengthPx(nestedRaw, maxPx);
            const nestedPct = /%$/.test(nestedRaw) ? parseFloat(nestedRaw) : null;
            if ((nestedPx !== null && nestedPx > maxPx) || (nestedPct !== null && nestedPct > 100)) {
                table.style.width = '100%';
                table.style.maxWidth = '100%';
                table.removeAttribute('width');
                changed = true;
            }
            return;
        }
        const thead = [...table.children].find(el => el.tagName === 'THEAD');
        const tbody = [...table.children].find(el => el.tagName === 'TBODY');
        const rowContainer = thead || tbody || table;
        const firstRow = [...rowContainer.querySelectorAll('tr')].find(
            tr => !tr.classList.contains('colswap') && !tr.classList.contains('colwidthupdaterow')
        );
        const cells = firstRow
            ? [...firstRow.children].filter(el => el.tagName === 'TH' || el.tagName === 'TD')
            : [];
        const visibleCells = cells.filter(el => (el.style.display || '').toLowerCase() !== 'none');

        let explicitPxSum = 0;
        let explicitPctSum = 0;
        let autoSlots = 0;
        const measured = visibleCells.map(cell => {
            const rawWidth = String(cell.style.width || cell.getAttribute('width') || '').trim();
            const span = Math.max(1, parseInt(cell.getAttribute('colspan'), 10) || 1);
            if (!rawWidth || /^auto$/i.test(rawWidth)) {
                autoSlots += span;
                return { cell, kind: 'auto', value: 0 };
            }
            if (/%$/.test(rawWidth)) {
                const pct = parseFloat(rawWidth);
                if (Number.isFinite(pct) && pct > 0) {
                    explicitPctSum += pct;
                    return { cell, kind: '%', value: pct };
                }
            }
            const px = parseHorizontalLengthPx(rawWidth, maxPx);
            if (px !== null && px > 0) {
                explicitPxSum += px;
                return { cell, kind: 'px', value: px };
            }
            autoSlots += span;
            return { cell, kind: 'auto', value: 0 };
        });

        const tableWidthRaw = String(table.style.width || table.getAttribute('width') || '').trim();
        const tableWidthPct = /%$/.test(tableWidthRaw) ? parseFloat(tableWidthRaw) : null;
        const tableWidthPx = tableWidthRaw && !/%$/.test(tableWidthRaw) && !/^auto$/i.test(tableWidthRaw)
            ? parseHorizontalLengthPx(tableWidthRaw, maxPx)
            : null;
        const pctAsPx = (explicitPctSum / 100) * maxPx;
        const totalNeededPx = explicitPxSum + pctAsPx + (autoSlots * MIN_AUTO_TABLE_COL_PX);

        const needsScale = (tableWidthPx !== null && tableWidthPx > maxPx)
            || (tableWidthPct !== null && tableWidthPct > 100)
            || (explicitPctSum > 100 && explicitPxSum === 0)
            || ((explicitPxSum > 0 || explicitPctSum > 0) && totalNeededPx > maxPx);
        if (!needsScale) {
            return;
        }

        changed = true;
        if (explicitPxSum === 0 && explicitPctSum > 100) {
            const pctItems = measured.filter(item => item.kind === '%');
            const targetPct = autoSlots > 0 ? Math.max(10, 100 - (autoSlots * 5)) : 100;
            const factor = targetPct / explicitPctSum;
            const scaledPcts = distributeScaled(pctItems.map(item => item.value * factor), targetPct, 1);
            pctItems.forEach((item, idx) => {
                item.cell.style.width = `${scaledPcts[idx]}%`;
                item.cell.removeAttribute('width');
            });
        } else if (explicitPxSum > 0 || explicitPctSum > 0) {
            const explicitItems = measured.filter(item => item.kind === 'px' || item.kind === '%');
            const budgetPx = Math.max(40, maxPx - (autoSlots * MIN_AUTO_TABLE_COL_PX));
            const totalExplicitPx = explicitPxSum + pctAsPx;
            const factor = budgetPx / totalExplicitPx;
            const rawScaled = explicitItems.map(item => {
                const basePx = item.kind === '%' ? (item.value / 100) * maxPx : item.value;
                return basePx * factor;
            });
            const scaledPxs = distributeScaled(
                rawScaled,
                autoSlots === 0 ? maxPx : budgetPx,
                Math.min(MIN_SCALED_TABLE_COL_PX, Math.floor(budgetPx / Math.max(1, explicitItems.length)))
            );
            explicitItems.forEach((item, idx) => {
                item.cell.style.width = `${scaledPxs[idx]}px`;
                item.cell.removeAttribute('width');
            });
        }

        cells.filter(el => (el.style.display || '').toLowerCase() === 'none').forEach(hiddenCell => {
            hiddenCell.style.removeProperty('width');
            hiddenCell.removeAttribute('width');
        });
        table.style.width = '100%';
        table.style.maxWidth = '100%';
        table.style.tableLayout = 'fixed';
        table.removeAttribute('width');
    });
    return changed ? root.innerHTML : html;
}
