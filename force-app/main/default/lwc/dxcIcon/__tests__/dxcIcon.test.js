import { createElement } from 'lwc';
import DxcIcon from 'c/dxcIcon';

const mount = props => {
    const element = createElement('c-dxc-icon', { is: DxcIcon });
    Object.assign(element, props);
    document.body.appendChild(element);
    return element;
};

describe('c-dxc-icon', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
    });

    it('draws an outline icon and sizes it', async () => {
        const element = mount({ icon: 'dxc:code', size: 'xx-small' });
        const svg = element.shadowRoot.querySelector('svg');
        expect(svg.getAttribute('style')).toContain('width:15px');
        expect(element.shadowRoot.querySelector('path.line').getAttribute('d')).not.toBe('');
        expect(element.shadowRoot.querySelector('path.solid').getAttribute('d')).toBe('');
    });

    it('draws the translate icon as a filled shape', async () => {
        const element = mount({ icon: 'dxc:translate' });
        expect(element.shadowRoot.querySelector('path.solid').getAttribute('d')).not.toBe('');
        expect(element.shadowRoot.querySelector('svg').getAttribute('style')).toContain('width:17px');
    });

    it('hides a decorative icon from screen readers and exposes one with alternative text', async () => {
        const plain = mount({ icon: 'dxc:anchor' });
        expect(plain.shadowRoot.querySelector('svg').getAttribute('aria-hidden')).toBe('true');
        const labelled = mount({ icon: 'dxc:anchor', alternativeText: 'Pinned to' });
        expect(labelled.shadowRoot.querySelector('svg').getAttribute('aria-hidden')).toBe('false');
    });
});
