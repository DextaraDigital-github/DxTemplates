import { createElement } from 'lwc';
import DxcTemplateNew from 'c/dxcTemplateNew';
import getRelatedToChoices from '@salesforce/apex/DxcCanvasController.getRelatedToChoices';
import createTemplate from '@salesforce/apex/DxcCanvasController.createTemplate';

jest.mock('@salesforce/apex/DxcCanvasController.getRelatedToChoices', () => {
    const { createApexTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
    return { __esModule: true, default: createApexTestWireAdapter(jest.fn()) };
}, { virtual: true });
jest.mock('@salesforce/apex/DxcCanvasController.createTemplate', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });

const flush = () => Promise.resolve().then(() => Promise.resolve()).then(() => Promise.resolve()).then(() => Promise.resolve()).then(() => Promise.resolve());

function open(properties = {}) {
    const element = createElement('c-dxc-template-new', { is: DxcTemplateNew });
    Object.assign(element, properties);
    document.body.appendChild(element);
    return element;
}

const find = (element, selector) => element.shadowRoot.querySelector(selector);
const change = (element, selector, value) => find(element, selector).dispatchEvent(new CustomEvent('change', { detail: { value } }));

describe('c-dxc-template-new', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('populates object choices from Apex', async () => {
        const element = open();
        getRelatedToChoices.emit([
            { value: 'Account', label: 'Account' },
            { value: 'Contact', label: 'Contact' }
        ]);
        await flush();

        expect(find(element, 'lightning-combobox.related').options).toEqual([
            { value: 'Account', label: 'Account' },
            { value: 'Contact', label: 'Contact' }
        ]);
    });

    it('requires a template name before creating', async () => {
        const element = open();
        const closed = jest.fn();
        element.addEventListener('modalclose', closed);
        find(element, 'lightning-button.create').click();
        await flush();

        expect(element.shadowRoot.textContent).toContain('Enter a template name.');
        expect(createTemplate).not.toHaveBeenCalled();
        expect(closed).not.toHaveBeenCalled();

        // typing a name takes the message away
        change(element, 'lightning-input.name', 'Proposal');
        await flush();
        expect(element.shadowRoot.textContent).not.toContain('Enter a template name.');
    });

    it('requires an object before creating', async () => {
        const element = open();
        const closed = jest.fn();
        element.addEventListener('modalclose', closed);
        change(element, 'lightning-input.name', 'Proposal');
        find(element, 'lightning-button.create').click();
        await flush();

        expect(element.shadowRoot.textContent).toContain('Choose the object the template is for.');
        expect(createTemplate).not.toHaveBeenCalled();
        expect(closed).not.toHaveBeenCalled();
    });

    it('creates the template, closes, and reports its id', async () => {
        createTemplate.mockResolvedValue('T2');
        const whenCreated = jest.fn();
        const element = open({ whenCreated });
        const closed = jest.fn();
        element.addEventListener('modalclose', closed);
        change(element, 'lightning-input.name', 'Proposal');
        change(element, 'lightning-combobox.related', 'Account');
        change(element, 'lightning-textarea.description', 'For customers');
        find(element, 'lightning-button.create').click();
        await flush();

        expect(createTemplate).toHaveBeenCalledWith({ name: 'Proposal', relatedTo: 'Account', description: 'For customers' });
        expect(closed).toHaveBeenCalled();
        expect(whenCreated).toHaveBeenCalledWith('T2');
    });

    it('shows an Apex error and remains open when creation fails', async () => {
        createTemplate.mockRejectedValue({ body: { message: 'Creation denied' } });
        const element = open();
        const closed = jest.fn();
        element.addEventListener('modalclose', closed);
        change(element, 'lightning-input.name', 'Proposal');
        change(element, 'lightning-combobox.related', 'Account');
        find(element, 'lightning-button.create').click();
        await flush();

        expect(element.shadowRoot.textContent).toContain('Creation denied');
        expect(closed).not.toHaveBeenCalled();
    });

    it('closes when Cancel is clicked', () => {
        const element = open();
        const closed = jest.fn();
        element.addEventListener('modalclose', closed);
        find(element, 'lightning-button.cancel').click();

        expect(closed).toHaveBeenCalled();
    });

    it('enforces 80 character limit with a live counter without truncating', async () => {
        const element = open();
        await flush();

        const nameInput = find(element, 'lightning-input.name');
        expect(Number(nameInput.maxLength)).toBe(80);
        expect(find(element, '.name-count').textContent.trim()).toBe('0 / 80');

        change(element, 'lightning-input.name', 'Customer Proposal');
        await flush();
        expect(find(element, '.name-count').textContent.trim()).toBe('17 / 80');

        change(element, 'lightning-input.name', 'a'.repeat(81));
        change(element, 'lightning-combobox.related', 'Account');
        find(element, 'lightning-button.create').click();
        await flush();

        expect(find(element, '.name-count').textContent.trim()).toBe('81 / 80');
        expect(element.shadowRoot.textContent).toContain('Template name must be 80 characters or fewer.');
        expect(createTemplate).not.toHaveBeenCalled();
    });
});
