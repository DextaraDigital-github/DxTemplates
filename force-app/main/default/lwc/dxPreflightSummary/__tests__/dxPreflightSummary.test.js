import { createElement } from 'lwc';
import DxPreflightSummary from 'c/dxPreflightSummary';

const flush = () => Promise.resolve();
const make = props => {
    const element = createElement('c-dx-preflight-summary', { is: DxPreflightSummary });
    Object.assign(element, props);
    document.body.appendChild(element);
    return element;
};
const text = el => el.shadowRoot.textContent;

describe('c-dx-preflight-summary', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
    });

    it('shows nothing when the check is off', () => {
        expect(make({ result: { enabled: false } }).shadowRoot.querySelector('.dx-pf')).toBeNull();
        expect(make({}).shadowRoot.querySelector('.dx-pf')).toBeNull();
    });

    it('shows a small loading state', () => {
        expect(text(make({ loading: true }))).toContain('Checking the document');
    });

    it('is green and short when clean', () => {
        const el = make({ result: { enabled: true } });
        expect(text(el)).toContain('Ready to generate');
        expect(el.shadowRoot.querySelector('.dx-pf_ok')).not.toBeNull();
    });

    it('lists the findings and says generating is still possible', () => {
        const el = make({ result: { enabled: true, blankFields: [{ token: 'Account.Industry' }] } });
        expect(text(el)).toContain('Check before you generate');
        expect(text(el)).toContain('1 empty value: Account.Industry');
        expect(text(el)).toContain('You can still generate the document. Empty values print as blank.');
    });

    it('shows errors plainly', () => {
        const el = make({ result: { enabled: true, errors: ['The record is of another type'] } });
        expect(el.shadowRoot.querySelector('.dx-pf-line_error').textContent).toBe('The record is of another type');
        expect(text(el)).toContain('You can still generate the document.');
        expect(text(el)).not.toContain('Empty values print as blank');
    });

    it('is one line with details on a tap on the phone', async () => {
        const el = make({ compact: true, result: { enabled: true, blankFields: [{ token: 'a' }, { token: 'b' }], hiddenSections: [{ name: 'S' }] } });
        expect(text(el)).toContain('2 empty values, 1 section skipped');
        expect(el.shadowRoot.querySelector('ul')).toBeNull();
        const toggle = el.shadowRoot.querySelector('button.dx-pf-toggle');
        expect(toggle.getAttribute('aria-expanded')).toBe('false');
        toggle.click();
        await flush();
        expect(el.shadowRoot.querySelector('ul').textContent).toContain('2 empty values: a, b');
        expect(text(el)).toContain('Hide details');
    });
});
