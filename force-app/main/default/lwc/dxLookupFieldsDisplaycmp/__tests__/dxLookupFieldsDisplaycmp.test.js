import { createElement } from 'lwc';
import DxLookupFieldsDisplaycmp from 'c/dxLookupFieldsDisplaycmp';
import getFields from '@salesforce/apex/MergeFieldsClass.getFields';

jest.mock('@salesforce/apex/MergeFieldsClass.getFields', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });

const flush = async () => {
    for (let i = 0; i < 10; i++) {
        // eslint-disable-next-line no-await-in-loop
        await Promise.resolve();
    }
};

const FIELDS = [
    { name: 'Account Name', apiName: 'Name', dataType: 'STRING' },
    { name: 'Billing City', apiName: 'BillingCity', dataType: 'STRING' },
    { name: 'Owner', apiName: 'OwnerId', dataType: 'REFERENCE', sObjectName: 'User', relationshipName: 'Owner' }
];

const USER_FIELDS = [
    { name: 'Email', apiName: 'Email', dataType: 'EMAIL' },
    { name: 'Full Name', apiName: 'Name', dataType: 'STRING' }
];

describe('c-dx-lookup-fields-displaycmp', () => {
    beforeEach(() => {
        getFields.mockImplementation(({ selectedObject }) => {
            if (selectedObject === 'User') {
                return Promise.resolve(USER_FIELDS);
            }
            return Promise.resolve(FIELDS);
        });
    });

    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    function mount() {
        const element = createElement('c-dx-lookup-fields-displaycmp', { is: DxLookupFieldsDisplaycmp });
        element.selectionObject = 'Account';
        document.body.appendChild(element);
        return element;
    }

    it('filters fields in a column by label or API name and reports empty matches', async () => {
        const element = mount();
        await flush();

        const search = element.shadowRoot.querySelector('lightning-input');
        expect(search).toBeTruthy();

        search.value = 'billing';
        search.dispatchEvent(new CustomEvent("change"));
        await flush();
        let options = [...element.shadowRoot.querySelectorAll('select option')].map(o => o.value);
        expect(options).toEqual(['BillingCity']);

        search.value = 'nomatch';
        search.dispatchEvent(new CustomEvent("change"));
        await flush();
        options = [...element.shadowRoot.querySelectorAll('select option')];
        expect(options).toHaveLength(0);
        expect(element.shadowRoot.textContent).toContain('No matching fields.');

        search.value = '';
        search.dispatchEvent(new CustomEvent("change"));
        await flush();
        options = [...element.shadowRoot.querySelectorAll('select option')].map(o => o.value);
        expect(options).toEqual(['Name', 'BillingCity', 'OwnerId', 'Currency.Code', 'Currency.Symbol']);
        const optgroup = element.shadowRoot.querySelector('select[data-id="0"] optgroup');
        expect(optgroup).toBeTruthy();
        expect(optgroup.label).toBe('Currency');
        expect([...optgroup.querySelectorAll('option')].map(o => o.textContent)).toEqual(['Currency code', 'Currency symbol']);

        search.value = 'symbol';
        search.dispatchEvent(new CustomEvent('change'));
        await flush();
        options = [...element.shadowRoot.querySelectorAll('select option')].map(o => o.value);
        expect(options).toEqual(['Currency.Symbol']);
    });

    it('clears the selected leaf field when the user switches to a reference field and keeps Currency on column 0 only', async () => {
        const element = mount();
        await flush();

        const select = element.shadowRoot.querySelector('select[data-id="0"]');
        select.value = 'Currency.Code';
        select.dispatchEvent(new CustomEvent('change'));
        await flush();
        expect(element.getMergeField()).toBe('Currency.Code');
        expect(element.getMergeFieldToken()).toBe('{!Currency.Code}');

        select.value = 'Name';
        select.dispatchEvent(new CustomEvent('change'));
        await flush();
        expect(element.getMergeField()).toBe('Name');
        expect(element.getMergeFieldToken()).toBe('{!Account.Name}');

        select.value = 'OwnerId';
        select.dispatchEvent(new CustomEvent('change'));
        await flush();
        expect(element.getMergeField()).toBeUndefined();
        expect(element.getMergeFieldToken()).toBeUndefined();

        const userSearch = element.shadowRoot.querySelector('lightning-input[data-id="1"]');
        expect(userSearch).toBeTruthy();
        const userSelect = element.shadowRoot.querySelector('select[data-id="1"]');
        expect(userSelect.querySelector('optgroup')).toBeNull();
        userSelect.value = 'Email';
        userSelect.dispatchEvent(new CustomEvent('change'));
        await flush();
        expect(element.getMergeField()).toBe('Owner.Email');
        expect(element.getMergeFieldToken()).toBe('{!Account.Owner.Email}');
    });
    it('fires fieldsloaded once the first column loads, and also when loading fails', async () => {
        const onLoaded = jest.fn();
        let el = createElement('c-dx-lookup-fields-displaycmp', { is: DxLookupFieldsDisplaycmp });
        el.selectionObject = 'Account';
        el.addEventListener('fieldsloaded', onLoaded);
        document.body.appendChild(el);
        expect(onLoaded).not.toHaveBeenCalled();
        await flush();
        expect(onLoaded).toHaveBeenCalledTimes(1);

        getFields.mockImplementation(() => Promise.reject(new Error('boom')));
        el = createElement('c-dx-lookup-fields-displaycmp', { is: DxLookupFieldsDisplaycmp });
        el.selectionObject = 'Account';
        const onErr = jest.fn();
        el.addEventListener('fieldsloaded', onErr);
        document.body.appendChild(el);
        await flush();
        expect(onErr).toHaveBeenCalledTimes(1);
    });});
