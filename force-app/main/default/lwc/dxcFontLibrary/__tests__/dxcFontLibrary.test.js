import { createElement } from 'lwc';
import DxcFontLibrary from 'c/dxcFontLibrary';
import listFonts from '@salesforce/apex/DxFontController.listFonts';
import saveFont from '@salesforce/apex/DxFontController.saveFont';
import deleteFont from '@salesforce/apex/DxFontController.deleteFont';
import getFontUsage from '@salesforce/apex/DxFontController.getFontUsage';
import LightningConfirm from 'lightning/confirm';

jest.mock('@salesforce/apex/DxFontController.listFonts', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxFontController.saveFont', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxFontController.deleteFont', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxFontController.getFontUsage', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxFontController.getFontData', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('lightning/confirm', () => ({ __esModule: true, default: { open: jest.fn() } }), { virtual: true });

const flush = () => Promise.resolve().then(() => Promise.resolve()).then(() => Promise.resolve()).then(() => Promise.resolve());
const find = (el, sel) => el.shadowRoot.querySelector(sel);
const findAll = (el, sel) => [...el.shadowRoot.querySelectorAll(sel)];

const SAMPLE_FAMILIES = [
    {
        familyName: 'Roboto',
        source: 'Included',
        totalSize: 734003,
        usedBy: 3,
        status: 'ready',
        canRemove: false,
        faces: [
            { id: 'f1', face: 'Regular', source: 'Included', fileSize: 367000 },
            { id: 'f2', face: 'Bold', source: 'Included', fileSize: 367003 }
        ]
    },
    {
        familyName: 'Acme Serif',
        source: 'Uploaded',
        totalSize: 209715,
        usedBy: 0,
        status: 'noBoldItalic',
        canRemove: true,
        faces: [
            {
                id: 'f3',
                face: 'Regular',
                source: 'Uploaded',
                fileSize: 209715,
                uploadedBy: 'A. Admin',
                uploadedOn: '2026-12-14T10:00:00.000Z'
            }
        ]
    }
];

function buildMinimalTtfBuffer(family = 'Acme Sans') {
    const nameChars = [...family].flatMap(ch => [0, ch.charCodeAt(0)]);
    const nameHeaderLen = 6 + 12;
    const nameLen = nameHeaderLen + nameChars.length;
    const dirStart = 12;
    const dataStart = dirStart + 2 * 16;
    const glyfOff = dataStart;
    const nameOff = glyfOff + 4;
    const buffer = new ArrayBuffer(nameOff + nameLen);
    const view = new DataView(buffer);

    view.setUint32(0, 0x00010000, false);
    view.setUint16(4, 2, false);

    'glyf'.split('').forEach((c, i) => view.setUint8(dirStart + i, c.charCodeAt(0)));
    view.setUint32(dirStart + 8, glyfOff, false);
    view.setUint32(dirStart + 12, 4, false);

    'name'.split('').forEach((c, i) => view.setUint8(dirStart + 16 + i, c.charCodeAt(0)));
    view.setUint32(dirStart + 24, nameOff, false);
    view.setUint32(dirStart + 28, nameLen, false);

    view.setUint16(nameOff + 2, 1, false);
    view.setUint16(nameOff + 4, nameHeaderLen, false);
    view.setUint16(nameOff + 6, 3, false);
    view.setUint16(nameOff + 8, 1, false);
    view.setUint16(nameOff + 10, 0x0409, false);
    view.setUint16(nameOff + 12, 1, false);
    view.setUint16(nameOff + 14, nameChars.length, false);
    view.setUint16(nameOff + 16, 0, false);
    nameChars.forEach((b, i) => view.setUint8(nameOff + nameHeaderLen + i, b));
    return buffer;
}

async function mountComponent() {
    const element = createElement('c-dxc-font-library', { is: DxcFontLibrary });
    document.body.appendChild(element);
    await flush();
    return element;
}

describe('c-dxc-font-library', () => {
    const OriginalFileReader = global.FileReader;

    const usage = (counts, complete = true) => ({
        complete,
        families: Object.entries(counts).map(([familyName, names]) => ({ familyName, usedBy: names.length, templateNames: names }))
    });

    beforeEach(() => {
        getFontUsage.mockResolvedValue(usage({ Roboto: ['A', 'B', 'C'], 'Acme Serif': [] }));
    });

    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        global.FileReader = OriginalFileReader;
        jest.clearAllMocks();
    });

    it('renders font rows, status pills, and hides Remove for Included fonts', async () => {
        listFonts.mockResolvedValue(SAMPLE_FAMILIES);
        const element = await mountComponent();

        expect(find(element, '.library-title').textContent).toBe('Fonts');
        const rows = findAll(element, '.font-row');
        expect(rows).toHaveLength(2);
        expect(rows[0].querySelector('c-dxc-font-preview').familyName).toBe('Roboto');
        expect(rows[0].textContent).toContain('Regular, Bold');
        expect(rows[0].textContent).toContain('Included');
        expect(rows[0].textContent).toContain('0.7 MB');
        expect(rows[0].textContent).toContain('3 templates');
        expect(rows[0].textContent).toContain('ready');
        expect(rows[0].querySelector('.remove-btn')).toBeNull();

        expect(rows[1].querySelector('c-dxc-font-preview').familyName).toBe('Acme Serif');
        expect(rows[1].textContent).toContain('Uploaded by A. Admin');
        expect(rows[1].textContent).toContain('no bold or italic');
        expect(rows[1].querySelector('.remove-btn')).not.toBeNull();
    });

    it('previews included fonts from static resources and uploaded fonts by record id', async () => {
        const uploaded = { ...SAMPLE_FAMILIES[1], faces: [{ id: 'f3', face: 'Regular' }] };
        listFonts.mockResolvedValue([SAMPLE_FAMILIES[0], uploaded]);
        const element = await mountComponent();

        const [included, own] = findAll(element, 'c-dxc-font-preview');
        expect(included.faces.map(item => item.face)).toEqual(['Regular', 'Bold']);
        expect(included.faces[0].url).toContain('DxFont_Roboto_Regular');
        expect(own.faces).toEqual([{ face: 'Regular', fontId: 'f3' }]);
    });

    it('renders the empty state when no fonts exist', async () => {
        listFonts.mockResolvedValue([]);
        const element = await mountComponent();

        expect(find(element, '.empty-state').textContent).toBe(
            'No fonts yet. Upload a TrueType (.ttf) font to use it in your documents.'
        );
    });

    it('renders an error banner when loading fails', async () => {
        listFonts.mockRejectedValue({ body: { message: 'Permission denied' } });
        const element = await mountComponent();

        expect(find(element, '.error-banner').textContent).toBe('Permission denied');
    });

    it('confirms and deletes uploaded faces when Remove is clicked', async () => {
        listFonts.mockResolvedValueOnce(SAMPLE_FAMILIES).mockResolvedValueOnce([SAMPLE_FAMILIES[0]]);
        LightningConfirm.open.mockResolvedValue(true);
        deleteFont.mockResolvedValue(undefined);

        const element = await mountComponent();
        find(element, '.remove-btn').click();
        await flush();
        await flush();

        expect(LightningConfirm.open).toHaveBeenCalledTimes(1);
        expect(deleteFont).toHaveBeenCalledWith({ fontId: 'f3' });
        expect(listFonts).toHaveBeenCalledTimes(2);
    });

    it('blocks Remove and names the templates while a template uses the font', async () => {
        listFonts.mockResolvedValue(SAMPLE_FAMILIES);
        getFontUsage.mockResolvedValue(usage({ Roboto: [], 'Acme Serif': ['Quote', 'Order'] }));

        const element = await mountComponent();
        await flush();
        const cell = findAll(element, '.used-cell')[1];
        expect(cell.textContent).toBe('2 templates');
        expect(cell.title).toBe('Quote, Order');
        find(element, '.remove-btn').click();
        await flush();

        expect(find(element, '.error-banner').textContent).toBe('Acme Serif cannot be removed. It is used by 2 templates: Quote, Order.');
        expect(LightningConfirm.open).not.toHaveBeenCalled();
        expect(deleteFont).not.toHaveBeenCalled();
    });

    it('does not remove a font when its use cannot be checked', async () => {
        listFonts.mockResolvedValue(SAMPLE_FAMILIES);
        getFontUsage.mockResolvedValue(usage({ 'Acme Serif': [] }, false));

        const element = await mountComponent();
        await flush();
        expect(findAll(element, '.used-cell')[1].textContent).toBe('at least 0 templates');
        find(element, '.remove-btn').click();
        await flush();

        expect(find(element, '.error-banner').textContent).toContain('could not be checked');
        expect(deleteFont).not.toHaveBeenCalled();
    });

    it('handles the upload dialog flow, disables Add until licence is ticked, and saves', async () => {
        const ttfBuffer = buildMinimalTtfBuffer('Acme Sans');
        global.FileReader = jest.fn(() => ({
            readAsArrayBuffer() {
                this.result = ttfBuffer;
                if (this.onload) {
                    this.onload();
                }
            }
        }));

        listFonts.mockResolvedValue([]);
        saveFont.mockResolvedValue('a01FontId');

        const element = await mountComponent();
        find(element, 'c-dxc-icon-button.upload-btn').shadowRoot.querySelector('button').click();
        await flush();

        expect(find(element, '[role="dialog"]')).not.toBeNull();
        expect(find(element, '.add-btn').disabled).toBe(true);

        const file = { name: 'AcmeSans-Regular.ttf', size: ttfBuffer.byteLength };
        find(element, '.file-input').dispatchEvent(new CustomEvent('change', { detail: { files: [file] } }));
        await flush();

        expect(find(element, '[role="dialog"]').textContent).toContain('Family: Acme Sans');
        expect(find(element, '[role="dialog"]').textContent).toContain('TrueType');
        const preview = find(element, '.upload-preview c-dxc-font-preview');
        expect(preview.familyName).toBe('Acme Sans');
        expect(preview.faces).toEqual([{ face: 'Regular', buffer: ttfBuffer }]);
        expect(find(element, '.add-btn').disabled).toBe(true);

        find(element, '.licence-checkbox').dispatchEvent(new CustomEvent('change', { detail: { checked: true } }));
        await flush();
        expect(find(element, '.add-btn').disabled).toBe(false);

        find(element, '.add-btn').click();
        await flush();

        expect(saveFont).toHaveBeenCalledTimes(1);
        expect(saveFont.mock.calls[0][0].fileName).toBe('AcmeSans-Regular.ttf');
        expect(find(element, '[role="dialog"]')).toBeNull();
        expect(listFonts).toHaveBeenCalledTimes(2);
    });

    it('shows Apex save errors inside the upload dialog', async () => {
        const ttfBuffer = buildMinimalTtfBuffer('Acme Sans');
        global.FileReader = jest.fn(() => ({
            readAsArrayBuffer() {
                this.result = ttfBuffer;
                if (this.onload) {
                    this.onload();
                }
            }
        }));

        listFonts.mockResolvedValue([]);
        saveFont.mockRejectedValue({ body: { message: 'This font already has a Regular face.' } });

        const element = await mountComponent();
        find(element, 'c-dxc-icon-button.upload-btn').shadowRoot.querySelector('button').click();
        await flush();

        const file = { name: 'AcmeSans-Regular.ttf', size: ttfBuffer.byteLength };
        find(element, '.file-input').dispatchEvent(new CustomEvent('change', { detail: { files: [file] } }));
        await flush();
        find(element, '.licence-checkbox').dispatchEvent(new CustomEvent('change', { detail: { checked: true } }));
        await flush();

        find(element, '.add-btn').click();
        await flush();

        expect(find(element, '[role="dialog"]')).not.toBeNull();
        expect(find(element, '.dialog-error').textContent).toBe('This font already has a Regular face.');
    });

    it('renders upload and remove confirmation inline without opening a second modal when inline is true', async () => {
        const ttfBuffer = buildMinimalTtfBuffer('Acme Sans');
        global.FileReader = jest.fn(() => ({
            readAsArrayBuffer() {
                this.result = ttfBuffer;
                if (this.onload) {
                    this.onload();
                }
            }
        }));

        listFonts.mockResolvedValueOnce(SAMPLE_FAMILIES).mockResolvedValueOnce(SAMPLE_FAMILIES).mockResolvedValueOnce([SAMPLE_FAMILIES[0]]);
        saveFont.mockResolvedValue('a01FontId');
        deleteFont.mockResolvedValue(undefined);

        const element = createElement('c-dxc-font-library', { is: DxcFontLibrary });
        element.inline = true;
        document.body.appendChild(element);
        await flush();

        expect(find(element, '.library-title')).toBeNull();
        expect(find(element, 'c-dxc-icon-button.upload-btn')).not.toBeNull();

        const fontsChanged = jest.fn();
        element.addEventListener('fontschange', fontsChanged);

        find(element, 'c-dxc-icon-button.upload-btn').shadowRoot.querySelector('button').click();
        await flush();

        expect(find(element, '[role="dialog"]')).toBeNull();
        expect(find(element, '.slds-backdrop')).toBeNull();
        expect(find(element, '.upload-inline')).not.toBeNull();

        const file = { name: 'AcmeSans-Regular.ttf', size: ttfBuffer.byteLength };
        find(element, '.file-input').dispatchEvent(new CustomEvent('change', { detail: { files: [file] } }));
        await flush();
        find(element, '.licence-checkbox').dispatchEvent(new CustomEvent('change', { detail: { checked: true } }));
        await flush();
        find(element, '.add-btn').click();
        await flush();

        expect(saveFont).toHaveBeenCalledTimes(1);
        expect(fontsChanged).toHaveBeenCalledTimes(1);
        expect(find(element, '.upload-inline')).toBeNull();

        find(element, '.remove-btn').click();
        await flush();

        expect(LightningConfirm.open).not.toHaveBeenCalled();
        expect(find(element, '.confirm-banner')).not.toBeNull();
        find(element, '.confirm-remove-btn').click();
        await flush();
        await flush();

        expect(deleteFont).toHaveBeenCalledWith({ fontId: 'f3' });
        expect(fontsChanged).toHaveBeenCalledTimes(2);
    });
});
