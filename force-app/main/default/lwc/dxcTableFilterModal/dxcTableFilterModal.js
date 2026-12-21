import { api } from 'lwc';
import LightningModal from 'lightning/modal';

const errorMessage = error =>
    (error && error.body && error.body.message) || (error && error.message) || 'Unable to update this table filter.';

export default class DxcTableFilterModal extends LightningModal {
    @api targetOptions = [];
    _selectedFilterTarget = '';
    @api
    get selectedFilterTarget() {
        return this._selectedFilterTarget;
    }

    set selectedFilterTarget(value) {
        this._selectedFilterTarget = value || '';
    }
    @api initialState;
    @api whenTargetChange;
    @api whenSave;
    @api whenClear;
    @api readOnly = false;

    fieldWrapper = [];
    filterConditions = [];
    filterExpression = '';
    filterGlobalValue = 'allConditionsAreMet';
    filterScopeHelp = '';
    filterError = '';
    filterReady = false;
    filterBusy = false;

    connectedCallback() {
        this.applyState(this.initialState);
    }

    get hasTargets() {
        return this.targetOptions.length > 0;
    }

    get saveDisabled() {
        return this.readOnly || this.filterBusy || !this.filterReady;
    }

    applyState(state = {}) {
        this.fieldWrapper = state.fieldWrapper || [];
        this.filterConditions = state.conditions || [];
        this.filterExpression = state.expression || '';
        this.filterGlobalValue = state.globalValue || 'allConditionsAreMet';
        this.filterScopeHelp = state.scopeHelp || '';
        this.filterError = state.error || '';
        this.filterReady = !state.error;
    }

    async handleTargetChange(event) {
        this._selectedFilterTarget = event.detail.value;
        this.filterReady = false;
        this.filterError = '';
        try {
            this.applyState(await this.whenTargetChange(this._selectedFilterTarget));
        } catch (error) {
            this.filterError = errorMessage(error);
        }
    }

    flattenConditions(arrayList, out = []) {
        (arrayList || []).forEach(condition => {
            out.push({
                conditionName: String(condition.conditionName || '').trim(),
                dataType: condition.dataType,
                operator: condition.operator,
                selectedObject: condition.selectedObject,
                selectedField: condition.selectedField,
                value: condition.value
            });
            (condition.children || []).forEach(child => {
                if (child.group && child.group.length) {
                    this.flattenConditions(child.group, out);
                }
            });
        });
        return out;
    }

    async handleSave() {
        const component = this.template.querySelector('c-conditioncmp');
        if (!component || this.saveDisabled) {
            return;
        }
        this.filterBusy = true;
        this.filterError = '';
        try {
            const details = component.getConditionDetails();
            const conditions = this.flattenConditions(details.listOfConditions);
            const definition = conditions.length && details.expression
                ? { expression: String(details.expression), conditions }
                : null;
            await this.whenSave(this._selectedFilterTarget, definition);
            this.close();
        } catch (error) {
            this.filterError = errorMessage(error);
        } finally {
            this.filterBusy = false;
        }
    }

    async handleClear() {
        if (this.saveDisabled) {
            return;
        }
        this.filterBusy = true;
        this.filterError = '';
        try {
            await this.whenClear(this._selectedFilterTarget);
            this.close();
        } catch (error) {
            this.filterError = errorMessage(error);
        } finally {
            this.filterBusy = false;
        }
    }

    handleCancel() {
        this.close();
    }
}
