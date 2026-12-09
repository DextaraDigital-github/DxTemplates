import { createElement } from 'lwc';
import MultiLookupComponent from 'c/multiLookupComponent';
import retrieveRecords from '@salesforce/apex/MultiSelectLookupController.retrieveRecords';

jest.mock(
    '@salesforce/apex/MultiSelectLookupController.retrieveRecords',
    () => ({ __esModule: true, default: jest.fn() }),
    { virtual: true }
);
jest.mock(
    'c/dxError',
    () => ({ __esModule: true, logError: jest.fn() }),
    { virtual: true }
);

const flush = () => Promise.resolve().then(() => Promise.resolve()).then(() => Promise.resolve());

describe('c-multi-lookup-component', () => {
    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('debounces rapid typing and ignores stale out-of-order search responses', async () => {
        let resolveFirst;
        let resolveSecond;
        retrieveRecords
            .mockImplementationOnce(() => new Promise(resolve => { resolveFirst = resolve; }))
            .mockImplementationOnce(() => new Promise(resolve => { resolveSecond = resolve; }));

        const element = createElement('c-multi-lookup-component', { is: MultiLookupComponent });
        element.objectApiName = 'Document_Template__c';
        element.fieldApiNames = 'Id,Name';
        element.filterFieldApiName = 'Name';
        element.hasMultiSelect = 'false';
        document.body.appendChild(element);
        await flush();

        const input = element.shadowRoot.querySelector('lightning-input[data-source="searchInputField"]');

        // Rapid typing: only one Apex call should fire after the debounce delay.
        input.value = 'ZZ';
        input.dispatchEvent(new CustomEvent('change'));
        input.value = 'ZZ Copy';
        input.dispatchEvent(new CustomEvent('change'));
        expect(retrieveRecords).not.toHaveBeenCalled();

        jest.advanceTimersByTime(300);
        await flush();
        expect(retrieveRecords).toHaveBeenCalledTimes(1);
        expect(retrieveRecords).toHaveBeenLastCalledWith(expect.objectContaining({ strInput: 'ZZ Copy' }));

        // User types more while the first request is still in flight.
        input.value = 'ZZ Copy W';
        input.dispatchEvent(new CustomEvent('change'));
        jest.advanceTimersByTime(300);
        await flush();
        expect(retrieveRecords).toHaveBeenCalledTimes(2);
        expect(retrieveRecords).toHaveBeenLastCalledWith(expect.objectContaining({ strInput: 'ZZ Copy W' }));

        // Newer response arrives first, older stale response arrives second.
        resolveSecond([{ recordId: 'T_NEW', recordName: 'ZZ Copy W' }]);
        await flush();
        resolveFirst([{ recordId: 'T_OLD', recordName: 'ZZ Copy Other' }]);
        await flush();

        const items = [...element.shadowRoot.querySelectorAll('.slds-listbox__option-text_entity')].map(el => el.textContent);
        expect(items).toEqual(['ZZ Copy W']);

        const listbox = element.shadowRoot.querySelector('[role="listbox"]');
        expect(listbox).not.toBeNull();
        expect(listbox.className).toContain('lookup-dropdown');
        expect(listbox.className).not.toContain('slds-file-selector_integrated');
    });
});
