// Visibility filter(s) modal for a saved section: loads existing rule, saves or clears via DxcCanvasLayoutController, and respects readOnly.
import { createElement } from 'lwc';
import DxcSectionFilter from 'c/dxcSectionFilter';
import gettemplatesectiondata from '@salesforce/apex/SaveDocumentTemplatesection.gettemplatesectiondata';
import getSObjectListFiltering from '@salesforce/apex/RelatedObjectsClass.getSObjectListFiltering';
import getExistingConditions from '@salesforce/apex/RelatedObjectsClass.getExistingConditions';
import saveSectionVisibilityRule from '@salesforce/apex/DxcCanvasLayoutController.saveSectionVisibilityRule';
import clearSectionVisibilityRule from '@salesforce/apex/DxcCanvasLayoutController.clearSectionVisibilityRule';
import { createRuleConditionHierarcy } from 'c/conditionUtil';

jest.mock('@salesforce/apex/SaveDocumentTemplatesection.gettemplatesectiondata', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/RelatedObjectsClass.getSObjectListFiltering', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/RelatedObjectsClass.getExistingConditions', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxcCanvasLayoutController.saveSectionVisibilityRule', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxcCanvasLayoutController.clearSectionVisibilityRule', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('c/conditionUtil', () => ({ __esModule: true, createRuleConditionHierarcy: jest.fn() }), { virtual: true });

const flush = async () => {
    for (let i = 0; i < 10; i++) {
        // eslint-disable-next-line no-await-in-loop
        await Promise.resolve();
    }
};

const fieldWrapper = [{ objectLabelName: 'Account', objectAPIName: 'Account', fieldSet: [] }];
const find = (element, selector) => element.shadowRoot.querySelector(selector);

function open(props = {}) {
    const element = createElement('c-dxc-section-filter', { is: DxcSectionFilter });
    Object.assign(element, {
        sectionId: 'S1',
        sectionName: 'Intro',
        objectApiName: 'Account',
        readOnly: false,
        whenSaved: jest.fn(),
        ...props
    });
    document.body.appendChild(element);
    return element;
}

describe('c-dxc-section-filter', () => {
    beforeEach(() => {
        getSObjectListFiltering.mockResolvedValue(fieldWrapper);
        gettemplatesectiondata.mockResolvedValue({
            Id: 'S1',
            DxCPQ__Section_Visibility_Rule__c: null
        });
        getExistingConditions.mockResolvedValue([]);
        saveSectionVisibilityRule.mockResolvedValue('R1');
        clearSectionVisibilityRule.mockResolvedValue(undefined);
        createRuleConditionHierarcy.mockReturnValue({
            listOfConditions: [{ Id: 'RC1', conditionName: 'Condition1' }],
            selectedGlobalValue: 'allConditionsAreMet'
        });
    });

    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('loads an existing visibility rule and passes it to c-conditioncmp', async () => {
        gettemplatesectiondata.mockResolvedValue({
            Id: 'S1',
            DxCPQ__Section_Visibility_Rule__c: 'R1',
            DxCPQ__Section_Visibility_Rule__r: { DxCPQ__Rule_Expression__c: 'Condition1' }
        });
        getExistingConditions.mockResolvedValue([{ Id: 'RC1', Name: 'Condition1' }]);

        const element = open();
        await flush();

        expect(getSObjectListFiltering).toHaveBeenCalledWith({ selectedChildObjectLabel: 'Account' });
        expect(gettemplatesectiondata).toHaveBeenCalledWith({ editrecordid: 'S1' });
        expect(getExistingConditions).toHaveBeenCalledWith({ ruleName: 'R1' });

        const cmp = find(element, 'c-conditioncmp');
        expect(cmp).not.toBeNull();
        expect(cmp.fieldWrapper).toEqual(fieldWrapper);
        expect(cmp.existingExpression).toBe('Condition1');
        expect(cmp.existingGlobalValue).toBe('allConditionsAreMet');
        expect(cmp.listOfExistingConditions).toEqual([{ Id: 'RC1', conditionName: 'Condition1' }]);
        expect(cmp.readOnly).toBe(false);
        expect(find(element, 'lightning-button.clear')).not.toBeNull();
    });

    it('opens without existing conditions when the section has no rule', async () => {
        const element = open();
        await flush();

        expect(getExistingConditions).not.toHaveBeenCalled();
        expect(find(element, 'c-conditioncmp')).not.toBeNull();
        expect(find(element, 'lightning-button.clear')).toBeNull();
    });

    it('saves conditions, calls whenSaved, and closes the modal', async () => {
        const whenSaved = jest.fn();
        const element = open({ whenSaved });
        const closed = jest.fn();
        element.addEventListener('modalclose', closed);
        await flush();

        const cmp = find(element, 'c-conditioncmp');
        cmp.getConditionDetails = jest.fn(() => ({
            expression: 'Condition1',
            listOfConditions: [{
                Id: null,
                conditionName: 'Condition1',
                dataType: 'STRING',
                operator: '==',
                selectedObject: 'Account',
                selectedField: 'Name',
                value: 'Acme',
                _index: '0'
            }]
        }));

        find(element, 'lightning-button.save').click();
        await flush();

        expect(saveSectionVisibilityRule).toHaveBeenCalledWith({
            sectionId: 'S1',
            ruleConditions: JSON.stringify([{
                Id: null,
                conditionName: 'Condition1',
                dataType: 'STRING',
                operator: '==',
                selectedObject: 'Account',
                selectedField: 'Name',
                value: 'Acme',
                conditionIndex: '0'
            }]),
            ruleExpression: '"Condition1"',
            deleteIds: null
        });
        expect(whenSaved).toHaveBeenCalledTimes(1);
        expect(closed).toHaveBeenCalledTimes(1);
    });

    it('clears an existing rule, calls whenSaved, and closes the modal', async () => {
        gettemplatesectiondata.mockResolvedValue({
            Id: 'S1',
            DxCPQ__Section_Visibility_Rule__c: 'R1',
            DxCPQ__Section_Visibility_Rule__r: { DxCPQ__Rule_Expression__c: 'Condition1' }
        });
        getExistingConditions.mockResolvedValue([{ Id: 'RC1', Name: 'Condition1' }]);

        const whenSaved = jest.fn();
        const element = open({ whenSaved });
        const closed = jest.fn();
        element.addEventListener('modalclose', closed);
        await flush();

        find(element, 'lightning-button.clear').click();
        await flush();

        expect(clearSectionVisibilityRule).toHaveBeenCalledWith({ sectionId: 'S1' });
        expect(whenSaved).toHaveBeenCalledTimes(1);
        expect(closed).toHaveBeenCalledTimes(1);
    });

    it('is read-only when the template is locked', async () => {
        gettemplatesectiondata.mockResolvedValue({
            Id: 'S1',
            DxCPQ__Section_Visibility_Rule__c: 'R1',
            DxCPQ__Section_Visibility_Rule__r: { DxCPQ__Rule_Expression__c: 'Condition1' }
        });
        getExistingConditions.mockResolvedValue([{ Id: 'RC1', Name: 'Condition1' }]);

        const element = open({ readOnly: true });
        await flush();

        expect(find(element, 'c-conditioncmp').readOnly).toBe(true);
        expect(find(element, 'lightning-button.save')).toBeNull();
        expect(find(element, 'lightning-button.clear')).toBeNull();
    });

    it('shows a message instead of saving when a second condition is empty', async () => {
        const element = open();
        await flush();

        const cmp = find(element, 'c-conditioncmp');
        cmp.getConditionDetails = jest.fn(() => ({
            expression: 'Condition1 && Condition2',
            listOfConditions: [
                { Id: null, conditionName: 'Condition1', dataType: 'STRING', operator: '==', selectedObject: 'Account', selectedField: 'Name', value: 'Acme', _index: 0 },
                { Id: null, conditionName: 'Condition2', dataType: 'STRING', operator: '==', selectedObject: '', selectedField: '', value: '', _index: 1 }
            ]
        }));

        find(element, 'lightning-button.save').click();
        await flush();

        expect(saveSectionVisibilityRule).not.toHaveBeenCalled();
        expect(find(element, '[role="alert"]').textContent).toBe('Choose a field in every condition, or remove the empty condition.');
    });

    it('refuses a non-numeric value on a numeric field', async () => {
        const element = open();
        await flush();

        const cmp = find(element, 'c-conditioncmp');
        cmp.getConditionDetails = jest.fn(() => ({
            expression: 'Condition1',
            listOfConditions: [
                { Id: null, conditionName: 'Condition1', dataType: 'CURRENCY', operator: '>', selectedObject: 'Account', selectedField: 'AnnualRevenue', value: 'abc', _index: 0 }
            ]
        }));

        find(element, 'lightning-button.save').click();
        await flush();

        expect(saveSectionVisibilityRule).not.toHaveBeenCalled();
        expect(find(element, '[role="alert"]').textContent).toBe('Enter a valid number for every numeric condition.');
    });
});
