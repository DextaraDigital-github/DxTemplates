import { createElement } from 'lwc';
import DxSectionCss from 'c/dxSectionCss';

const flush = () => Promise.resolve();

function mount(props) {
    const element = createElement('c-dx-section-css', { is: DxSectionCss });
    Object.assign(element, props);
    document.body.appendChild(element);
    return element;
}

const find = (element, selector) => element.shadowRoot.querySelector(selector);

describe('c-dx-section-css', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
    });

    it('shows the saved CSS one line per style and adds an example below it', async () => {
        const element = mount({ css: 'color: red; border: 1px solid #000;' });
        expect(find(element, 'lightning-textarea').value).toBe('color: red;\nborder: 1px solid #000;');

        find(element, 'lightning-button[data-line="padding: 10px;"]').click();
        await flush();

        expect(find(element, 'lightning-textarea').value).toBe('color: red;\nborder: 1px solid #000;\npadding: 10px;');
    });

    it('lists the mistake and does not let it be saved', async () => {
        const element = mount({ css: '' });
        const textarea = find(element, 'lightning-textarea');
        textarea.value = 'border 2px';
        textarea.dispatchEvent(new CustomEvent('change'));
        await flush();

        expect(find(element, '.messages').textContent).toContain('a ":" is missing');
        expect(find(element, 'lightning-button.save').disabled).toBe(true);
    });

    it('omits the Shaded box example when hideShadedBox is true (U19)', () => {
        const element = mount({ css: '', hideShadedBox: true });
        const labels = [...element.shadowRoot.querySelectorAll('lightning-button.example')].map(b => b.label);
        expect(labels).not.toContain('Shaded box');
        expect(labels).toContain('Border');
    });
});
