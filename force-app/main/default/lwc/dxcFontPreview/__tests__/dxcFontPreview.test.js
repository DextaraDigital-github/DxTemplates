import { createElement } from 'lwc';
import DxcFontPreview from 'c/dxcFontPreview';
import getFontData from '@salesforce/apex/DxFontController.getFontData';

jest.mock('@salesforce/apex/DxFontController.getFontData', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });

const flush = () => new Promise(resolve => setTimeout(resolve, 0));
const find = (el, sel) => el.shadowRoot.querySelector(sel);
const findAll = (el, sel) => [...el.shadowRoot.querySelectorAll(sel)];

describe('c-dxc-font-preview', () => {
    let created;
    let broken;
    let fontSet;

    beforeEach(() => {
        created = [];
        broken = [];
        fontSet = { add: jest.fn(), delete: jest.fn() };
        Object.defineProperty(document, 'fonts', { configurable: true, value: fontSet });
        global.FontFace = class {
            constructor(family, source, descriptors) {
                Object.assign(this, { family, source, ...descriptors });
                created.push(this);
            }
            load() {
                return broken.some(part => String(this.source).includes(part)) ? Promise.reject(new Error('no')) : Promise.resolve(this);
            }
        };
    });

    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        delete global.FontFace;
        delete global.IntersectionObserver;
        jest.clearAllMocks();
    });

    async function mount(faces, familyName = 'Open Sans') {
        const element = createElement('c-dxc-font-preview', { is: DxcFontPreview });
        element.familyName = familyName;
        element.faces = faces;
        document.body.appendChild(element);
        await flush();
        return element;
    }

    it('writes the name and sample in an internal family, with samples only for the faces there are', async () => {
        const element = await mount([{ face: 'Italic', url: '/a-italic' }, { face: 'Regular', url: '/a-regular' }]);

        expect(created.map(f => [f.source, f.weight, f.style])).toEqual([
            ['url("/a-regular")', 'normal', 'normal'],
            ['url("/a-italic")', 'normal', 'italic']
        ]);
        expect(created[0].family).toMatch(/^dx-preview-\d+-Open-Sans$/);
        expect(fontSet.add).toHaveBeenCalledTimes(2);
        const name = find(element, '.preview-name');
        expect(name.textContent).toBe('Open Sans');
        expect(name.getAttribute('style')).toContain(created[0].family);
        expect(findAll(element, '.preview-face').map(e => e.textContent)).toEqual(['Italic']);
        expect(find(element, '.preview-status')).toBeNull();
    });

    it('does not fetch the same file twice', async () => {
        const faces = [{ face: 'Regular', url: '/cached' }];
        await mount(faces);
        await mount(faces);
        expect(created).toHaveLength(1);
    });

    it('says when the font cannot be loaded and leaves the name in the page font', async () => {
        broken = ['/bad'];
        const element = await mount([{ face: 'Regular', url: '/bad-regular' }]);

        expect(find(element, '.preview-failed').textContent).toBe('Preview not available');
        expect(find(element, '.preview-name').getAttribute('style') || '').toBe('');
        expect(find(element, '.preview-sample')).toBeNull();
    });

    it('says when there is no FontFace in the page', async () => {
        delete global.FontFace;
        const element = await mount([{ face: 'Regular', url: '/no-api' }]);
        expect(find(element, '.preview-failed').textContent).toBe('Preview not available');
    });

    it('names a face that fails while keeping the others', async () => {
        broken = ['/part-bold'];
        const element = await mount([{ face: 'Regular', url: '/part-regular' }, { face: 'Bold', url: '/part-bold' }]);

        expect(find(element, '.preview-sample')).not.toBeNull();
        expect(findAll(element, '.preview-face')).toHaveLength(0);
        expect(find(element, '.preview-failed').textContent).toBe('Preview not available: Bold');
    });

    it('loads the bytes of a chosen file and lets go of them when replaced or removed', async () => {
        const buffer = new ArrayBuffer(8);
        const element = await mount([{ face: 'Bold', buffer }]);
        expect(created[0].source).toBe(buffer);
        expect(created[0].weight).toBe('bold');

        element.faces = [{ face: 'Regular', buffer: new ArrayBuffer(8) }];
        await flush();
        expect(fontSet.delete).toHaveBeenCalledWith(created[0]);
        expect(created[1].family).not.toBe(created[0].family);

        document.body.removeChild(element);
        expect(fontSet.delete).toHaveBeenCalledWith(created[1]);
    });

    it('fetches an uploaded font through Apex, one face at a time, and only once', async () => {
        const answers = [];
        getFontData.mockImplementation(() => new Promise(resolve => answers.push(resolve)));
        const faces = [{ face: 'Bold', fontId: 'a0B' }, { face: 'Regular', fontId: 'a0A' }];
        const element = await mount(faces, 'Acme Sans');
        await mount([{ face: 'Regular', fontId: 'a0C' }], 'Other');

        expect(getFontData.mock.calls).toEqual([[{ fontId: 'a0A' }]]);
        answers[0](btoa('ABC'));
        await flush();
        expect([...new Uint8Array(created[0].source)]).toEqual([65, 66, 67]);
        expect(find(element, '.preview-sample')).not.toBeNull();

        expect(getFontData).toHaveBeenCalledTimes(2);
        answers[1](btoa('D'));
        await flush();
        answers[2](btoa('E'));
        await flush();
        expect(findAll(element, '.preview-face').map(e => e.textContent)).toEqual(['Bold']);

        await mount(faces, 'Acme Sans');
        expect(getFontData).toHaveBeenCalledTimes(3);
    });

    it('says when an uploaded font is too large to send, and tries again next time', async () => {
        getFontData.mockResolvedValue(null);
        const faces = [{ face: 'Regular', fontId: 'a0BIG' }];
        const element = await mount(faces);
        expect(find(element, '.preview-failed').textContent).toBe('Preview not available');

        await mount(faces);
        expect(getFontData).toHaveBeenCalledTimes(2);
    });

    it('waits until it is on screen before loading', async () => {
        let notify;
        const disconnect = jest.fn();
        global.IntersectionObserver = class {
            constructor(callback) {
                notify = callback;
            }
            observe() {}
            disconnect = disconnect;
        };
        const element = await mount([{ face: 'Regular', url: '/lazy' }]);
        expect(created).toHaveLength(0);
        expect(find(element, '.preview-status').textContent).toBe('Loading preview...');

        notify([{ isIntersecting: true }]);
        await flush();
        expect(created).toHaveLength(1);
        expect(disconnect).toHaveBeenCalled();
        expect(find(element, '.preview-sample')).not.toBeNull();
    });
});
