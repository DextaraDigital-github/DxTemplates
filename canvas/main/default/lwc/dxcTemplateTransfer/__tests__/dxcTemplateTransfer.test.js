import { exportTemplates, importTemplates } from 'c/dxcTemplateTransfer';
import getRelatedToChoices from '@salesforce/apex/DxcCanvasController.getRelatedToChoices';
import exportData from '@salesforce/apex/TemplateMigration.exportData';
import importData from '@salesforce/apex/TemplateMigration.importData';

jest.mock('@salesforce/apex/DxcCanvasController.getRelatedToChoices', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/TemplateMigration.exportData', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/TemplateMigration.importData', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });

describe('dxcTemplateTransfer', () => {
    beforeEach(() => {
        URL.createObjectURL = jest.fn(() => 'blob:x');
        URL.revokeObjectURL = jest.fn();
    });

    it('exports the ids and downloads a dated JSON file', async () => {
        exportData.mockResolvedValue('{"Templates":[]}');
        const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
        await exportTemplates(['T1']);
        expect(exportData).toHaveBeenCalledWith({ templateIds: ['T1'] });
        expect(click).toHaveBeenCalled();
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x');
        click.mockRestore();
    });

    it('rejects text that is not JSON or has no Templates, and unknown object types', async () => {
        await expect(importTemplates('nope')).rejects.toThrow('Data is not in JSON format. Please try again');
        await expect(importTemplates('{"a":1}')).rejects.toThrow('does not contain Templates');
        getRelatedToChoices.mockResolvedValue([{ value: 'Account' }]);
        await expect(importTemplates(JSON.stringify({ Templates: [{ Name: 'X', DxCPQ__Related_To_Type__c: 'Zed' }] }))).rejects.toThrow('X has the "Related to Type" value - Zed');
        expect(importData).not.toHaveBeenCalled();
    });

    it('imports valid text and summarises what was created', async () => {
        getRelatedToChoices.mockResolvedValue([{ value: 'Account' }]);
        importData.mockResolvedValue({ templates: [{ id: 'T9', name: 'Imp', version: 1 }], sections: 1, rules: 2, conditions: 0, clauses: 0, translations: 0, files: 0, warnings: ['w'] });
        const result = await importTemplates(JSON.stringify({ Templates: [{ Name: 'Imp', DxCPQ__Related_To_Type__c: 'Account' }] }));
        expect(result.summaryLines[0]).toBe('Imp (version 1)');
        expect(result.summaryLines[1]).toBe('1 section, 2 rules, 0 conditions, 0 clauses, 0 translations, 0 files');
        expect(result.warnings).toEqual(['w']);
        expect(result.imported.id).toBe('T9');
    });
});
