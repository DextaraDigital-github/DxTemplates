import { createElement } from 'lwc';
import DxTemplateSetup from 'c/dxTemplateSetup';
import getDocumentTemplates from '@salesforce/apex/SaveDocumentTemplate.getDocumentTemplates';
import getRelatedToTypeOptions from '@salesforce/apex/SaveDocumentTemplate.getRelatedToTypeOptions';
import { getDomainUrl, getClassNames, getFlowNames } from 'c/dxApexCache';

jest.mock('c/dxError', () => ({ logError: jest.fn() }), { virtual: true });
jest.mock('c/dxPageRefresh', () => ({ refreshPage: jest.fn() }), { virtual: true });
jest.mock('c/dxClipboard', () => ({ copyText: jest.fn() }), { virtual: true });
jest.mock('c/dxApexCache', () => ({
    getDomainUrl: jest.fn(),
    getClassNames: jest.fn(),
    getFlowNames: jest.fn()
}), { virtual: true });

jest.mock('c/templateDesignerCMP', () => require('../../../../../../jest-mocks/designer/templateDesignerCMPStub'));

jest.mock('@salesforce/apex/PopUpMessageSelector.getAllConstants', () => {
    const { createApexTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
    return { __esModule: true, default: createApexTestWireAdapter(jest.fn()) };
}, { virtual: true });
jest.mock('@salesforce/apex/SaveDocumentTemplate.getDocumentTemplates', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/SaveDocumentTemplate.createDocumentTemplate', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/SaveDocumentTemplate.getRelatedToTypeOptions', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/ImportExportData.getAllRelatedToTypeOptions', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/TemplateMigration.listTemplates', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/TemplateMigration.exportData', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/TemplateMigration.importData', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DisplayPDFController.saveContentVersion', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });

const flush = async () => {
    for (let i = 0; i < 10; i++) {
        // eslint-disable-next-line no-await-in-loop
        await Promise.resolve();
    }
};

describe('c-dx-template-setup', () => {
    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {});
        jest.spyOn(console, 'error').mockImplementation(() => {});
        getDomainUrl.mockResolvedValue('https://example.my.salesforce.com');
        getClassNames.mockResolvedValue({});
        getFlowNames.mockResolvedValue({});
        getRelatedToTypeOptions.mockResolvedValue([]);
        getDocumentTemplates.mockResolvedValue([
            { Id: 'a001', Name: 'First Template', DxCPQ__Version_Number__c: 1, DxCPQ__Related_To_Type__c: 'Account' },
            { Id: 'a002', Name: 'No Version Template', DxCPQ__Version_Number__c: null, DxCPQ__Related_To_Type__c: 'Account' }
        ]);
    });

    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.restoreAllMocks();
        jest.clearAllMocks();
    });

    it('omits version suffix instead of showing vundefined when version number is missing (U45)', async () => {
        const element = createElement('c-dx-template-setup', { is: DxTemplateSetup });
        document.body.appendChild(element);
        await flush();

        const menuSetup = element.shadowRoot.querySelector('c-menu-setup');
        const rows = menuSetup.getRowWrapper();
        expect(rows[0].label).toBe('First Template - v1');
        expect(rows[1].label).toBe('No Version Template');
        expect(rows[1].label).not.toContain('vundefined');
    });

    it('keeps the edited template highlighted in the list after Edit Properties saves (U43)', async () => {
        const element = createElement('c-dx-template-setup', { is: DxTemplateSetup });
        document.body.appendChild(element);
        await flush();

        const menuSetup = element.shadowRoot.querySelector('c-menu-setup');
        menuSetup.dispatchEvent(new CustomEvent('active', { detail: { row: { Name: 'a002' } } }));
        await flush();

        const designer = element.shadowRoot.querySelector('c-template-designer-c-m-p');
        designer.dispatchEvent(new CustomEvent('docedited', {
            detail: { id: 'a002', name: 'Renamed Second', version: 2 }
        }));
        await flush();

        const rows = menuSetup.getRowWrapper();
        expect(rows[0].selected).toBe('');
        expect(rows[1].selected).toBe('active');
        expect(rows[1].label).toBe('Renamed Second - v2');
    });
});
