// The Save As popup (new version or new template) for the template on the canvas.
import { createElement } from 'lwc';
import DxcTemplateClone from 'c/dxcTemplateClone';
import cloneDocumentTemplate from '@salesforce/apex/SaveDocumentTemplate.cloneDocumentTemplate';

jest.mock('@salesforce/apex/SaveDocumentTemplate.cloneDocumentTemplate', () => ({ default: jest.fn() }), { virtual: true });

const flush = () => Promise.resolve().then(() => Promise.resolve()).then(() => Promise.resolve());
const template = {
    id: 'T1',
    name: 'Grant',
    relatedTo: 'Account',
    description: 'Standard grant',
    parentTemplateId: 'P1',
    pageProperties: '{"pageMargins":{}}'
};

function open(properties) {
    const element = createElement('c-dxc-template-clone', { is: DxcTemplateClone });
    Object.assign(element, { templateInfo: template, whenCreated: jest.fn() }, properties);
    document.body.appendChild(element);
    return element;
}

const find = (element, selector) => element.shadowRoot.querySelector(selector);
const change = (element, selector, value) => find(element, selector).dispatchEvent(new CustomEvent('change', { detail: { value } }));

describe('c-dxc-template-clone', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('defaults to New Version with disabled name input, maxlength 80, and live character counter', async () => {
        const element = open();
        await flush();

        const nameInput = find(element, 'lightning-input.name');
        expect(nameInput.disabled).toBe(true);
        expect(Number(nameInput.maxLength)).toBe(80);
        expect(find(element, '.name-count').textContent.trim()).toBe('5 / 80');
        expect(find(element, 'lightning-input.related').value).toBe('Account');

        find(element, 'lightning-button.mode-new-template').click();
        await flush();
        expect(find(element, 'lightning-input.name').disabled).toBe(false);
        expect(find(element, 'lightning-input.version')).not.toBeNull();

        change(element, 'lightning-input.name', 'Grant v2');
        await flush();
        expect(find(element, '.name-count').textContent.trim()).toBe('8 / 80');
    });

    it('blocks New Template names that are blank or over 80 characters without truncating', async () => {
        const element = open();
        await flush();
        find(element, 'lightning-button.mode-new-template').click();
        await flush();

        change(element, 'lightning-input.name', '   ');
        find(element, 'lightning-button.save').click();
        await flush();
        expect(element.shadowRoot.textContent).toContain('Enter a template name.');
        expect(cloneDocumentTemplate).not.toHaveBeenCalled();

        change(element, 'lightning-input.name', 'a'.repeat(81));
        find(element, 'lightning-button.save').click();
        await flush();
        expect(find(element, '.name-count').textContent.trim()).toBe('81 / 80');
        expect(element.shadowRoot.textContent).toContain('Template name must be 80 characters or fewer.');
        expect(cloneDocumentTemplate).not.toHaveBeenCalled();
    });

    it('calls cloneDocumentTemplate, reports the new template to the canvas, and closes', async () => {
        cloneDocumentTemplate.mockResolvedValue({ Id: 'T2', Name: 'Grant v2' });
        const whenCreated = jest.fn();
        const element = open({ whenCreated });
        const closed = jest.fn();
        element.addEventListener('modalclose', closed);
        await flush();

        find(element, 'lightning-button.mode-new-template').click();
        await flush();
        change(element, 'lightning-input.name', 'Grant v2');
        find(element, 'lightning-button.save').click();
        await flush();

        expect(cloneDocumentTemplate).toHaveBeenCalledWith({
            docTemp: expect.objectContaining({
                Name: 'Grant v2',
                DxCPQ__Related_To_Type__c: 'Account',
                DxCPQ__Parent_Template__c: null,
                DxCPQ__PDF_Page_Properties__c: '{"pageMargins":{}}',
                DxCPQ__Version_Number__c: 1
            }),
            docTempId: 'T1'
        });
        expect(whenCreated).toHaveBeenCalledWith({ id: 'T2', name: 'Grant v2', templateObj: { Id: 'T2', Name: 'Grant v2' } });
        expect(closed).toHaveBeenCalled();
    });
});
