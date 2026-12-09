import { createElement } from 'lwc';
import CloneDocumentCmp from 'c/cloneDocumentCmp';
import cloneDocumentTemplate from '@salesforce/apex/SaveDocumentTemplate.cloneDocumentTemplate';

jest.mock('lightning/actions', () => ({ CloseActionScreenEvent: class CloseActionScreenEvent {} }), { virtual: true });
jest.mock('@salesforce/apex/SaveDocumentTemplate.cloneDocumentTemplate', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });

const flush = async () => {
    for (let i = 0; i < 5; i++) {
        // eslint-disable-next-line no-await-in-loop
        await Promise.resolve();
    }
};

describe('c-clone-document-cmp', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    function mount() {
        const element = createElement('c-clone-document-cmp', { is: CloneDocumentCmp });
        element.recordId = 'a00TEMPLATE';
        element.objectApiName = 'DxCPQ__Document_Template__c';
        element.parentTemplateRelatedToType = 'Account';
        document.body.appendChild(element);
        return element;
    }

    it('renders New Version and New Template as buttons inside lightning-button-group (U45)', async () => {
        const element = mount();
        await flush();

        const buttons = [...element.shadowRoot.querySelectorAll('lightning-button-group lightning-button')];
        expect(buttons.map(b => b.label)).toEqual(['New Version', 'New Template']);
        expect(element.shadowRoot.querySelector('lightning-radio-group')).toBeNull();
    });

    it('refuses an empty or spaces-only New Template name', async () => {
        const element = mount();
        await flush();

        const newTemplateBtn = [...element.shadowRoot.querySelectorAll('lightning-button')]
            .find(b => b.label === 'New Template');
        newTemplateBtn.click();
        await flush();

        const form = element.shadowRoot.querySelector('lightning-record-edit-form');
        form.dispatchEvent(new CustomEvent('submit', { cancelable: true, detail: { fields: { Name: '   ' } } }));
        await flush();

        expect(cloneDocumentTemplate).not.toHaveBeenCalled();
        const alert = element.shadowRoot.querySelector('[role="alert"]');
        expect(alert.textContent).toContain('Enter a template name.');
    });
});
