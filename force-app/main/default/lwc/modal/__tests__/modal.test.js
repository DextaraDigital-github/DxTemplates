import { createElement } from 'lwc';
import Modal from 'c/modal';

const flush = async () => {
    for (let i = 0; i < 5; i++) {
        // eslint-disable-next-line no-await-in-loop
        await Promise.resolve();
    }
};

describe('c-modal', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.restoreAllMocks();
    });

    it('closes and dispatches closedialog when Escape is pressed while open (U44)', async () => {
        const element = createElement('c-modal', { is: Modal });
        document.body.appendChild(element);

        const closeHandler = jest.fn();
        element.addEventListener('closedialog', closeHandler);

        element.show();
        await flush();
        expect(element.shadowRoot.querySelector('section[role="dialog"]')).not.toBeNull();

        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await flush();

        expect(closeHandler).toHaveBeenCalledTimes(1);
        expect(element.shadowRoot.querySelector('section[role="dialog"]')).toBeNull();
    });

    it('does not dispatch closedialog on Escape when the modal is already closed (U44)', async () => {
        const element = createElement('c-modal', { is: Modal });
        document.body.appendChild(element);

        const closeHandler = jest.fn();
        element.addEventListener('closedialog', closeHandler);

        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await flush();

        expect(closeHandler).not.toHaveBeenCalled();
    });

    it('constrains modal height in CSS so the header and close button stay reachable (U44)', () => {
        const css = require('fs').readFileSync(require.resolve('../modal.css'), 'utf8');
        expect(css).toContain('max-height');
        expect(css).toContain('overflow-y: auto');
    });
});
