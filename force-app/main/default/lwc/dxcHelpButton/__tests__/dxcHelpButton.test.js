import { createElement } from 'lwc';
import DxcHelpButton from 'c/dxcHelpButton';
import { getPDFLinks } from 'c/dxApexCache';
import { NavigationMixin } from 'lightning/navigation';

jest.mock('c/dxApexCache', () => ({ getPDFLinks: jest.fn() }), { virtual: true });

const navigate = jest.fn();
jest.mock('lightning/navigation', () => {
    const Navigate = Symbol('Navigate');
    const NavigationMixin = (Base) => class extends Base {
        [Navigate](config) { return global.__navigate(config); }
    };
    NavigationMixin.Navigate = Navigate;
    return { NavigationMixin };
}, { virtual: true });

const flush = async () => { for (let i = 0; i < 5; i++) { await Promise.resolve(); } };

const URL = 'https://example.com/canvas-guide.pdf';
const links = [
    { MasterLabel: 'DxTemplates', DxCPQ__Section_PDF_URL__c: 'https://example.com/classic.pdf' },
    { MasterLabel: 'Canvas Builder', DxCPQ__Section_PDF_URL__c: URL }
];

const mount = async (helpKey = 'Canvas Builder') => {
    const element = createElement('c-dxc-help-button', { is: DxcHelpButton });
    element.helpKey = helpKey;
    document.body.appendChild(element);
    await flush();
    return element;
};

const iconButton = (element) => element.shadowRoot.querySelector('c-dxc-icon-button');

describe('c-dxc-help-button', () => {
    beforeEach(() => { global.__navigate = navigate; });
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('shows the help icon with the hover text Need Help?', async () => {
        getPDFLinks.mockResolvedValue(links);
        const element = await mount();
        const btn = iconButton(element);
        expect(btn).not.toBeNull();
        expect(btn.icon).toBe('utility:help_doc_ext');
        expect(btn.tooltip).toBe('Need Help?');
        expect(btn.label).toBe('Need Help?');
        const inner = btn.shadowRoot.querySelector('button');
        expect(inner.title).toBe('Need Help?');
        expect(inner.getAttribute('aria-label')).toBe('Need Help?');
    });

    it('opens the link stored for its MasterLabel when clicked', async () => {
        getPDFLinks.mockResolvedValue(links);
        const element = await mount();
        iconButton(element).whenClick({});
        expect(navigate).toHaveBeenCalledTimes(1);
        expect(navigate).toHaveBeenCalledWith({ type: 'standard__webPage', attributes: { url: URL } });
        expect(NavigationMixin.Navigate).toBeDefined();
    });

    it('uses the record named by help-key, so other editors can reuse it', async () => {
        getPDFLinks.mockResolvedValue(links);
        const element = await mount('DxTemplates');
        iconButton(element).whenClick({});
        expect(navigate).toHaveBeenCalledWith({ type: 'standard__webPage', attributes: { url: 'https://example.com/classic.pdf' } });
    });

    it('hides the icon when there is no record for the label', async () => {
        getPDFLinks.mockResolvedValue([links[0]]);
        const element = await mount();
        expect(iconButton(element)).toBeNull();
        expect(navigate).not.toHaveBeenCalled();
    });

    it('hides the icon when the link is blank', async () => {
        getPDFLinks.mockResolvedValue([{ MasterLabel: 'Canvas Builder', DxCPQ__Section_PDF_URL__c: '   ' }]);
        const element = await mount();
        expect(iconButton(element)).toBeNull();
    });

    it('hides the icon without an error when the links cannot be loaded', async () => {
        getPDFLinks.mockRejectedValue(new Error('no access'));
        const element = await mount();
        expect(iconButton(element)).toBeNull();
        expect(navigate).not.toHaveBeenCalled();
    });

    it('hides the icon when the result is not a list', async () => {
        getPDFLinks.mockResolvedValue(null);
        const element = await mount();
        expect(iconButton(element)).toBeNull();
    });
});
