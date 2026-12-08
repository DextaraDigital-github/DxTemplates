import { createElement } from 'lwc';
import DxtemplateSelectorCmp from 'c/dxtemplateSelectorCmp';
import pdfObjectdetails from '@salesforce/apex/PdfDisplay.getObjectDetails';

jest.mock('@salesforce/apex/PdfDisplay.getObjectDetails', () => ({ default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DisplayPDFController.savePDFtoQuote', () => ({ default: jest.fn() }), { virtual: true });

const flush = () => new Promise(resolve => setTimeout(resolve, 0));
const lookupOf = element => element.shadowRoot.querySelector('c-multi-lookup-component');

function open(properties) {
    const element = createElement('c-dxtemplate-selector-cmp', { is: DxtemplateSelectorCmp });
    Object.assign(element, properties);
    document.body.appendChild(element);
    return element;
}

describe('c-dxtemplate-selector-cmp on a page that does not name the object', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    // Experience Cloud record pages pass the record id but leave the object name empty.
    it('takes the object from the record before offering templates', async () => {
        pdfObjectdetails.mockResolvedValue({ objectName: 'Account', recordName: 'ZZ' });
        const element = open({ recordId: '001000000000001AAA' });
        expect(lookupOf(element)).toBeNull();
        await flush();
        expect(lookupOf(element).whereClauseTwo).toContain("Related_To_Type__c = 'Account'");
    });

    it('uses the object name of the page when there is one', async () => {
        pdfObjectdetails.mockResolvedValue({ objectName: 'Account', recordName: 'ZZ' });
        const element = open({ recordId: '001000000000001AAA', objectApiName: 'Account' });
        expect(lookupOf(element).whereClauseTwo).toContain("Related_To_Type__c = 'Account'");
        await flush();
    });
});
