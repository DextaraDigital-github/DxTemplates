// The popup that hosts the existing "Save As" component (new version, or new template) for the template on the canvas.
import { createElement } from 'lwc';
import DxcTemplateClone from 'c/dxcTemplateClone';

jest.mock('c/cloneDocumentCmp', () => require('../../../../../../jest-mocks/designer/cloneDocumentCmpStub'));

const template = { id: 'T1', name: 'Grant', relatedTo: 'Account', pageProperties: '{"pageMargins":{}}' };

function open(properties) {
    const element = createElement('c-dxc-template-clone', { is: DxcTemplateClone });
    Object.assign(element, { templateInfo: template, whenCreated: jest.fn() }, properties);
    document.body.appendChild(element);
    return element;
}

describe('c-dxc-template-clone', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
    });

    it('gives the Save As component the template, its object and its page properties', () => {
        const element = open();
        const clone = element.shadowRoot.querySelector('c-clone-document-cmp');
        expect(clone.recordId).toBe('T1');
        expect(clone.objectApiName).toBe('DxCPQ__Document_Template__c');
        expect(clone.parentTemplateRelatedToType).toBe('Account');
        expect(clone.jsonstr).toBe('{"pageMargins":{}}');
    });

    it('tells the canvas which template was made, and closes', () => {
        const whenCreated = jest.fn();
        const element = open({ whenCreated });
        const closed = jest.fn();
        element.addEventListener('modalclose', closed);
        element.shadowRoot.querySelector('c-clone-document-cmp').dispatchEvent(new CustomEvent('doccreated', { detail: { id: 'T2', name: 'Grant v2', templateObj: {} } }));
        expect(whenCreated).toHaveBeenCalledWith({ id: 'T2', name: 'Grant v2', templateObj: {} });
        expect(closed).toHaveBeenCalled();
    });
});
