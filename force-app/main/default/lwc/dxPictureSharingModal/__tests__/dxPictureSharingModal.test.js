import { createElement } from 'lwc';
import DxPictureSharingModal from 'c/dxPictureSharingModal';

const PICTURES = [
    { documentId: '069A', versionId: '068A', name: 'logo.png', places: ['Header'], access: 'NONE', canShare: true },
    { documentId: '069B', versionId: '068B', name: 'sign.png', places: ['Footer'], access: 'INTERNAL', canShare: true },
    { documentId: '069C', versionId: '068C', name: 'mark.png', places: ['Watermark'], access: 'ALL', canShare: true },
    { places: ['Section "Offices"'], canShare: false }
];

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

async function open() {
    const element = createElement('c-dx-picture-sharing-modal', { is: DxPictureSharingModal });
    Object.assign(element, { templateId: 'a0T', templateName: 'Quote', pictures: PICTURES });
    const closed = jest.fn();
    element.addEventListener('modalclose', event => closed(event.detail));
    document.body.appendChild(element);
    await flush();
    const find = selector => element.shadowRoot.querySelector(selector);
    const all = selector => [...element.shadowRoot.querySelectorAll(selector)];
    const choose = (box, value) => box.dispatchEvent(new CustomEvent('change', { detail: { value } }));
    return { find, all, choose, closed };
}

describe('c-dx-picture-sharing-modal', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('starts with everyone including portal users and only offers a choice where access can change', async () => {
        const { find, all, closed } = await open();
        expect(find('.audience').value).toBe('ALL');
        expect(all('.override')).toHaveLength(2);
        expect(all('img')).toHaveLength(3);
        expect(find('.unreachable')).not.toBeNull();
        expect(find('.confirm').label).toBe('Share 2 pictures and activate');
        find('.confirm').click();
        expect(closed).toHaveBeenCalledWith({
            choices: [
                { documentId: '069A', audience: 'ALL' },
                { documentId: '069B', audience: 'ALL' }
            ],
            skipped: false
        });
    });

    it('applies one choice to all, lets a picture differ, and never narrows', async () => {
        const { find, all, choose, closed } = await open();
        choose(find('.audience'), 'INTERNAL');
        await flush();
        expect(find('.confirm').label).toBe('Share 1 picture and activate');
        expect(find('.portal-note')).toBeNull();
        choose(all('.override')[0], 'NONE');
        await flush();
        expect(find('.confirm').label).toBe('Activate');
        choose(find('.audience'), 'ALL');
        await flush();
        expect(all('.override').map(box => box.value)).toEqual(['ALL', 'ALL']);
        find('.confirm').click();
        expect(closed.mock.calls[0][0].choices).toHaveLength(2);
    });

    it('activates without sharing, or cancels', async () => {
        const { find, closed } = await open();
        find('.skip').click();
        expect(closed).toHaveBeenLastCalledWith({ choices: [], skipped: true });
        find('.cancel').click();
        expect(closed).toHaveBeenLastCalledWith(null);
    });
});
