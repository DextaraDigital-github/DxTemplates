// Modal for editing a section's visibility filter(s) by reusing c-conditioncmp and the product's rule Apex via DxcCanvasLayoutController.
import { api } from 'lwc';
import LightningModal from 'lightning/modal';
import gettemplatesectiondata from '@salesforce/apex/SaveDocumentTemplatesection.gettemplatesectiondata';
import getSObjectListFiltering from '@salesforce/apex/RelatedObjectsClass.getSObjectListFiltering';
import getExistingConditions from '@salesforce/apex/RelatedObjectsClass.getExistingConditions';
import saveSectionVisibilityRule from '@salesforce/apex/DxcCanvasLayoutController.saveSectionVisibilityRule';
import clearSectionVisibilityRule from '@salesforce/apex/DxcCanvasLayoutController.clearSectionVisibilityRule';
import { createRuleConditionHierarcy } from 'c/conditionUtil';

const NUMERIC_TYPES = new Set(['CURRENCY', 'DOUBLE', 'INTEGER', 'PERCENT']);
const isInvalidNumber = condition => {
    if (!NUMERIC_TYPES.has(condition.dataType)) {
        return false;
    }
    if (condition.value === '' || condition.value === null || condition.value === undefined) {
        return false;
    }
    const text = String(condition.value).trim();
    return text !== '' && !Number.isFinite(Number(text));
};

const reason = error => (error && error.body && error.body.message) || (error && error.message) || String(error);

export default class DxcSectionFilter extends LightningModal {
    @api sectionId;
    @api sectionName;
    @api objectApiName;
    @api readOnly = false;
    @api whenSaved; // function property: modals cannot dispatch custom events to their opener

    fieldWrapper = [];
    listOfExistingConditions = [];
    selectedGlobalValue;
    ruleExpression = '';
    conditionsArr = [];
    ruleExists = false;
    ready = false;
    busy = false;
    error;

    connectedCallback() {
        this.load();
    }

    get heading() {
        return this.sectionName ? `Visibility filter(s): ${this.sectionName}` : 'Visibility filter(s)';
    }

    get showClear() {
        return this.ruleExists && !this.readOnly;
    }

    get showSave() {
        return !this.readOnly;
    }

    get saveDisabled() {
        return this.busy || !this.ready;
    }

    async load() {
        this.error = undefined;
        try {
            const [wrapper, section] = await Promise.all([
                getSObjectListFiltering({ selectedChildObjectLabel: this.objectApiName }),
                gettemplatesectiondata({ editrecordid: this.sectionId })
            ]);
            this.fieldWrapper = wrapper || [];
            const ruleId = section && section.DxCPQ__Section_Visibility_Rule__c;
            if (ruleId) {
                this.ruleExists = true;
                this.ruleExpression = (section.DxCPQ__Section_Visibility_Rule__r && section.DxCPQ__Section_Visibility_Rule__r.DxCPQ__Rule_Expression__c) || '';
                const existing = await getExistingConditions({ ruleName: ruleId });
                if (existing && existing.length > 0) {
                    this.conditionsArr = JSON.parse(JSON.stringify(existing));
                    const mapOfRC = new Map();
                    this.conditionsArr.forEach(con => mapOfRC.set(con.Name, con));
                    const hierarchy = createRuleConditionHierarcy(this.ruleExpression, mapOfRC, this.fieldWrapper);
                    this.listOfExistingConditions = hierarchy.listOfConditions || [];
                    this.selectedGlobalValue = hierarchy.selectedGlobalValue;
                }
            }
            this.ready = true;
        } catch (e) {
            // a rule stored with an empty condition cannot be shown: say how to get past it
            this.error = this.ruleExists ? 'This rule cannot be shown. Press Clear rule and set it again.' : reason(e);
        }
    }

    // Flattens c-conditioncmp's condition tree into the RuleConditionWrapper list expected by RelatedObjectsClass.
    buildConditionsPayload(arrayList, out = []) {
        (arrayList || []).forEach(condition => {
            out.push({
                Id: condition.Id || null,
                conditionName: condition.conditionName,
                dataType: condition.dataType,
                operator: condition.operator === '==' ? '==' : condition.operator,
                selectedObject: condition.selectedObject,
                selectedField: condition.selectedField,
                value: condition.value,
                conditionIndex: condition._index
            });
            if (condition.children && condition.children.length > 0) {
                condition.children.forEach(child => {
                    if (child.group && child.group.length > 0) {
                        this.buildConditionsPayload(child.group, out);
                    }
                });
            }
        });
        return out;
    }

    deletedConditionIds(currentConditions) {
        const keptIds = new Set(currentConditions.map(c => c.Id).filter(Boolean));
        return this.conditionsArr.map(c => c.Id).filter(id => id && !keptIds.has(id));
    }

    async handleSave() {
        const conditionCmp = this.template.querySelector('c-conditioncmp');
        if (!conditionCmp) {
            return;
        }
        this.busy = true;
        this.error = undefined;
        try {
            const details = conditionCmp.getConditionDetails();
            const conditions = this.buildConditionsPayload(details.listOfConditions);
            if (conditions.some(condition => !condition.selectedField)) {
                this.error = 'Choose a field in every condition, or remove the empty condition.';
                return;
            }
            if (conditions.some(isInvalidNumber)) {
                this.error = 'Enter a valid number for every numeric condition.';
                return;
            }
            const deleteIds = this.ruleExists ? this.deletedConditionIds(conditions) : null;
            await saveSectionVisibilityRule({
                sectionId: this.sectionId,
                ruleConditions: JSON.stringify(conditions),
                ruleExpression: JSON.stringify(details.expression),
                deleteIds
            });
            if (this.whenSaved) {
                this.whenSaved();
            }
            this.close();
        } catch (e) {
            this.error = reason(e);
        } finally {
            this.busy = false;
        }
    }

    async handleClear() {
        this.busy = true;
        this.error = undefined;
        try {
            await clearSectionVisibilityRule({ sectionId: this.sectionId });
            if (this.whenSaved) {
                this.whenSaved();
            }
            this.close();
        } catch (e) {
            this.error = reason(e);
        } finally {
            this.busy = false;
        }
    }

    handleCancel() {
        this.close();
    }
}
