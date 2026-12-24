import { createElement } from 'lwc';
import DxcTableMergeField from 'c/dxcTableMergeField';
import getFields from '@salesforce/apex/MergeFieldsClass.getFields';

jest.mock(
    '@salesforce/apex/MergeFieldsClass.getFields',
    () => ({ default: jest.fn() }),
    { virtual: true }
);

const flush = () => Promise.resolve().then(() => Promise.resolve()).then(() => Promise.resolve());

describe('c-dxc-table-merge-field', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        getFields.mockResolvedValue([{ name: 'Name', apiName: 'Name', dataType: 'STRING' }]);
    });

    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
    });

    it('passes the object to the existing picker and reports a classic merge field through its callback', async () => {
        const whenInsert = jest.fn();
        const element = createElement('c-dxc-table-merge-field', { is: DxcTableMergeField });
        Object.assign(element, { selectedObjectName: 'Account', whenInsert });
        document.body.appendChild(element);
        await flush();

        expect(element.shadowRoot.querySelector('c-dx-lookup-fields-displaycmp').selectionObject).toBe('Account');
        const fieldPicker = element.shadowRoot.querySelector('c-dx-lookup-fields-displaycmp');
        const select = fieldPicker.shadowRoot.querySelector('select');
        select.value = 'Name';
        select.dispatchEvent(new CustomEvent('change', { bubbles: true }));
        await flush();
        element.shadowRoot.querySelector('lightning-button[title="Insert merge field"]').click();

        expect(whenInsert).toHaveBeenCalledWith('{!Account.Name}');
    });

    it('inserts document-level Currency tokens without prefixing the selected object name', async () => {
        const whenInsert = jest.fn();
        const element = createElement('c-dxc-table-merge-field', { is: DxcTableMergeField });
        Object.assign(element, { selectedObjectName: 'Account', whenInsert });
        document.body.appendChild(element);
        await flush();

        const fieldPicker = element.shadowRoot.querySelector('c-dx-lookup-fields-displaycmp');
        const select = fieldPicker.shadowRoot.querySelector('select[data-id="0"]');
        select.value = 'Currency.Symbol';
        select.dispatchEvent(new CustomEvent('change', { bubbles: true }));
        await flush();
        element.shadowRoot.querySelector('lightning-button[title="Insert merge field"]').click();

        expect(whenInsert).toHaveBeenCalledWith('{!Currency.Symbol}');
    });
    it('shows a Loading fields spinner until the picker reports its fields are loaded', async () => {
        const element = createElement('c-dxc-table-merge-field', { is: DxcTableMergeField });
        Object.assign(element, { selectedObjectName: 'Account' });
        document.body.appendChild(element);
        await Promise.resolve();
        expect(element.shadowRoot.querySelector('lightning-spinner')).not.toBeNull();
        expect(element.shadowRoot.querySelector('lightning-spinner').alternativeText).toBe('Loading fields');
        await flush();
        expect(element.shadowRoot.querySelector('lightning-spinner')).toBeNull();
    });});
