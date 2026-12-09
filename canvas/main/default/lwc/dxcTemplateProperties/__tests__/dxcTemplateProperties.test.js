// The popup with the template's own properties: name, description, and where the values come from at generation (an Apex class or an autolaunched
// Flow). Name and description are saved by the record form (as in the current designer); the class or Flow by the designer's Apex updateTemplateDetails.
import { createElement } from 'lwc';
import DxcTemplateProperties from 'c/dxcTemplateProperties';
import updateTemplateDetails from '@salesforce/apex/SaveDocumentTemplate.updateTemplateDetails';

jest.mock('@salesforce/apex/SaveDocumentTemplate.updateTemplateDetails', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('c/dxApexCache', () => ({
    getClassNames: jest.fn(() => Promise.resolve({ C1: 'MyHandler', C2: 'OtherHandler' })),
    getFlowNames: jest.fn(() => Promise.resolve({ F1: 'Quote values' }))
}), { virtual: true });

const flush = () => Promise.resolve().then(() => Promise.resolve()).then(() => Promise.resolve());
const template = { id: 'T1', name: 'Grant', relatedTo: 'Account', active: false, previouslyActive: false, classId: null, flowId: null };

function open(properties) {
    const element = createElement('c-dxc-template-properties', { is: DxcTemplateProperties });
    Object.assign(element, { templateInfo: template, whenChanged: jest.fn() }, properties);
    document.body.appendChild(element);
    return element;
}
const find = (element, selector) => element.shadowRoot.querySelector(selector);
const choose = (element, selector, value) => find(element, selector).dispatchEvent(new CustomEvent('change', { detail: { value } }));
const submitted = (element, fields) => find(element, 'lightning-record-edit-form').dispatchEvent(new CustomEvent('success', { detail: { id: 'T1', fields } }));

describe('c-dxc-template-properties', () => {
    beforeEach(() => updateTemplateDetails.mockResolvedValue(undefined));
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('starts with the way values are supplied today', async () => {
        const element = open({ templateInfo: { ...template, classId: 'C2' } });
        await flush();
        expect(find(element, 'lightning-radio-group').value).toBe('class');
        expect(find(element, 'lightning-combobox.class').value).toBe('C2');
        expect(find(element, 'lightning-combobox.class').options).toEqual([{ label: 'MyHandler', value: 'C1' }, { label: 'OtherHandler', value: 'C2' }]);
        expect(find(element, 'lightning-combobox.flow')).toBeNull();
    });

    it('offers no class or Flow when the template has none', async () => {
        const element = open();
        await flush();
        expect(find(element, 'lightning-radio-group').value).toBe('none');
        expect(find(element, 'lightning-combobox.class')).toBeNull();
        expect(find(element, 'lightning-combobox.flow')).toBeNull();
    });

    it('switches from a class to a Flow: the class is cleared, as the designer does', async () => {
        const whenChanged = jest.fn();
        const element = open({ templateInfo: { ...template, classId: 'C1' }, whenChanged });
        const closed = jest.fn();
        element.addEventListener('modalclose', closed);
        await flush();
        choose(element, 'lightning-radio-group', 'flow');
        await flush();
        choose(element, 'lightning-combobox.flow', 'F1');
        submitted(element, { Name: { value: 'Grant' } });
        await flush();
        expect(updateTemplateDetails).toHaveBeenCalledWith({ templateData: { classId: ' ', flowId: 'F1' }, idval: 'T1' });
        expect(whenChanged).toHaveBeenCalledTimes(1);
        expect(closed).toHaveBeenCalled();
    });

    it('clears both when none is chosen', async () => {
        const element = open({ templateInfo: { ...template, flowId: 'F1' } });
        await flush();
        choose(element, 'lightning-radio-group', 'none');
        await flush();
        submitted(element, {});
        await flush();
        expect(updateTemplateDetails).toHaveBeenCalledWith({ templateData: { classId: ' ', flowId: ' ' }, idval: 'T1' });
    });

    it('does not touch the class or Flow when only the name changed', async () => {
        const whenChanged = jest.fn();
        const element = open({ whenChanged });
        await flush();
        submitted(element, { Name: { value: 'New name' } });
        await flush();
        expect(updateTemplateDetails).not.toHaveBeenCalled();
        expect(whenChanged).toHaveBeenCalledTimes(1);
    });

    it('is read only for a template that was active', async () => {
        const element = open({ templateInfo: { ...template, previouslyActive: true, classId: 'C1' } });
        await flush();
        expect(element.shadowRoot.textContent).toContain('This template was active, so it cannot be changed. Make a new version with Save as.');
        expect(find(element, 'lightning-radio-group').disabled).toBe(true);
        expect(find(element, 'lightning-combobox.class').disabled).toBe(true);
        expect(find(element, 'lightning-button.save')).toBeNull();
    });

    it('says "is active" when the template is currently active', async () => {
        const element = open({ templateInfo: { ...template, active: true, previouslyActive: true } });
        await flush();
        expect(element.shadowRoot.textContent).toContain('This template is active, so it cannot be changed. Make a new version with Save as.');
    });
});
