// Template details and settings dialog (opened from the canvas top bar): the template's own properties are edited right here, the way the current designer's
// "Edit properties" does them: name and description are saved by the record form, the Apex class or autolaunched Flow that supplies values at generation by
// updateTemplateDetails (the designer clears a choice by sending a single space), and currency by DxCurrencyController.saveSettings. Version, status, watermark
// and the version switcher stay as read-only info. A template that was active stays locked. Save as, Activate and Delete live in the canvas top bar.
import { api } from 'lwc';
import CURRENCY from '@salesforce/i18n/currency';
import LightningModal from 'lightning/modal';
import updateTemplateDetails from '@salesforce/apex/SaveDocumentTemplate.updateTemplateDetails';
import getSettings from '@salesforce/apex/DxCurrencyController.getSettings';
import saveSettings from '@salesforce/apex/DxCurrencyController.saveSettings';
import getActiveCurrencies from '@salesforce/apex/DxCurrencyController.getActiveCurrencies';
import { getClassNames, getFlowNames } from 'c/dxApexCache';
import { formatCurrencyExample } from './currencyExample';

const CLEAR = ' ';
const EMPTY_CURRENCY = { field: '', fallback: '', style: 'symbol' };
const VALID_STYLES = new Set(['symbol', 'code', 'country']);
const optionsOf = byId => Object.keys(byId || {}).map(value => ({ label: byId[value], value }));
const reason = error => (error && error.body && error.body.message) || (error && error.message) || String(error);

function parseCurrencySettings(settingsJson) {
    if (!settingsJson || !String(settingsJson).trim()) {
        return { ...EMPTY_CURRENCY };
    }
    try {
        const parsed = JSON.parse(settingsJson);
        const style = parsed && VALID_STYLES.has(parsed.style) ? parsed.style : 'symbol';
        return {
            field: parsed && typeof parsed.field === 'string' ? parsed.field : '',
            fallback: parsed && typeof parsed.fallback === 'string' ? parsed.fallback.trim().toUpperCase() : '',
            style
        };
    } catch (e) {
        return { ...EMPTY_CURRENCY };
    }
}

export default class DxcTemplateDetails extends LightningModal {
    @api templateInfo; // id, name, relatedTo, active, previouslyActive, classId, flowId, versionNumber, hasWatermark
    @api versions = [];
    @api whenChanged; // function: something was saved, read the template again
    @api whenSelectVersion;
    name = '';
    processType = 'none';
    classId;
    flowId;
    classOptions = [];
    flowOptions = [];
    multiCurrency = false;
    fieldOptions = [];
    currencyOptions = [];
    currencyField = '';
    currencyFallback = '';
    currencyStyle = 'symbol';
    initialCurrency = { ...EMPTY_CURRENCY };
    orgCurrency = CURRENCY || 'USD';
    currencyLoading = false;
    currencyLoadFailed = false;
    error;
    busy = false;

    connectedCallback() {
        const t = this.templateInfo || {};
        this.name = t.name || '';
        this.classId = t.classId || undefined;
        this.flowId = t.flowId || undefined;
        this.processType = t.classId ? 'class' : t.flowId ? 'flow' : 'none';
        getClassNames().then(byId => {
            this.classOptions = optionsOf(byId);
        });
        getFlowNames().then(byId => {
            this.flowOptions = optionsOf(byId);
        });
        this.loadCurrencySettings(t.id);
    }

    async loadCurrencySettings(templateId) {
        if (!templateId) {
            return;
        }
        this.currencyLoading = true;
        this.currencyLoadFailed = false;
        try {
            const view = await getSettings({ templateId });
            if (view) {
                this.multiCurrency = !!view.multiCurrency;
                this.fieldOptions = Array.isArray(view.fieldOptions) ? view.fieldOptions : [];
                this.currencyOptions = Array.isArray(view.currencyOptions) ? view.currencyOptions : [];
                const parsed = parseCurrencySettings(view.settingsJson);
                this.currencyField = parsed.field;
                this.currencyFallback = parsed.fallback;
                this.currencyStyle = parsed.style;
                this.initialCurrency = { ...parsed };
                if (this.multiCurrency) {
                    await this.loadCorporateCurrency();
                }
            }
        } catch (e) {
            this.currencyLoadFailed = true;
            this.error = reason(e);
        } finally {
            this.currencyLoading = false;
        }
    }

    async loadCorporateCurrency() {
        try {
            const ctx = await getActiveCurrencies();
            const list = ctx && Array.isArray(ctx.currencies) ? ctx.currencies : [];
            const corporate = list.find(c => c && c.isCorporate && c.isoCode) || list[0];
            if (corporate && corporate.isoCode) {
                this.orgCurrency = String(corporate.isoCode).trim().toUpperCase();
            }
        } catch (e) {
            // Fall back to @salesforce/i18n/currency when CurrencyType cannot be queried.
        }
    }

    get modalTitle() {
        return (this.templateInfo && this.templateInfo.name) || 'Template details';
    }
    get versionText() {
        const num = this.templateInfo && this.templateInfo.versionNumber;
        return `v${num || 1}`;
    }
    get statusText() {
        return this.templateInfo && this.templateInfo.active ? 'Active' : 'Draft';
    }
    get watermarkText() {
        return this.templateInfo && this.templateInfo.hasWatermark ? 'Yes' : 'No';
    }
    get hasVersions() {
        return Array.isArray(this.versions) && this.versions.length > 0;
    }

    get locked() {
        return !!(this.templateInfo && (this.templateInfo.previouslyActive || this.templateInfo.active));
    }
    get lockedMessage() {
        const verb = this.templateInfo && this.templateInfo.active ? 'is' : 'was';
        return `This template ${verb} active, so it cannot be changed. Make a new version with Save as.`;
    }
    get editable() {
        return !this.locked;
    }
    get currencyDisabled() {
        return this.locked || this.currencyLoading || this.currencyLoadFailed;
    }
    get saveDisabled() {
        return this.busy || this.currencyLoading;
    }
    get currencyFieldOptions() {
        const rest = (this.fieldOptions || []).filter(opt => opt && opt.value);
        return [{ label: 'None', value: '' }, ...rest];
    }
    get currencyFallbackOptions() {
        const rest = (this.currencyOptions || []).filter(opt => opt && opt.value);
        return [{ label: 'Org currency', value: '' }, ...rest];
    }
    get currencyStyleOptions() {
        return [
            { label: 'Symbol', value: 'symbol' },
            { label: 'Code', value: 'code' },
            { label: 'Symbol with country', value: 'country' }
        ];
    }
    get currencyExample() {
        const iso = !this.multiCurrency && this.currencyFallback ? this.currencyFallback : this.orgCurrency;
        return `Example: ${formatCurrencyExample(iso, this.currencyStyle, 1250)}`;
    }
    get processOptions() {
        return [
            { label: 'None', value: 'none' },
            { label: 'Apex class', value: 'class' },
            { label: 'Flow', value: 'flow' }
        ];
    }
    get isClass() {
        return this.processType === 'class';
    }
    get isFlow() {
        return this.processType === 'flow';
    }

    get nameLength() {
        return String(this.name || '').length;
    }

    handleName(event) {
        this.name = event.detail.value ?? '';
        // a red 'Complete this field' stays until the field is checked again, so check it once there is text
        if (this.name.trim() && event.target && typeof event.target.reportValidity === 'function') {
            event.target.reportValidity();
        }
        this.error = undefined;
    }
    handleCurrencyField(event) {
        this.currencyField = event.detail.value ?? '';
    }
    handleCurrencyFallback(event) {
        this.currencyFallback = event.detail.value ?? '';
    }
    handleCurrencyStyle(event) {
        this.currencyStyle = event.detail.value || 'symbol';
    }
    // Escape in a combobox only closes its list; left to bubble it closed the whole dialog and discarded the edits (NB-DET-017)
    handleComboKeydown(event) {
        if (event.key === 'Escape') {
            event.stopPropagation();
        }
    }
    handleProcessType(event) {
        this.processType = event.detail.value;
    }
    handleClass(event) {
        this.classId = event.detail.value;
    }
    handleFlow(event) {
        this.flowId = event.detail.value;
    }

    // what is to be saved: only the chosen kind keeps a value, the other one is cleared
    get chosen() {
        return {
            classId: this.isClass ? this.classId : undefined,
            flowId: this.isFlow ? this.flowId : undefined
        };
    }
    get processChanged() {
        const was = { classId: this.templateInfo.classId || undefined, flowId: this.templateInfo.flowId || undefined };
        return was.classId !== this.chosen.classId || was.flowId !== this.chosen.flowId;
    }
    get currencyPayload() {
        return {
            field: this.currencyField || '',
            fallback: this.currencyFallback || '',
            style: this.currencyStyle || 'symbol'
        };
    }
    get currencyChanged() {
        if (this.currencyLoading || this.currencyLoadFailed) {
            return false;
        }
        const now = this.currencyPayload;
        const was = this.initialCurrency;
        return was.field !== now.field || was.fallback !== now.fallback || was.style !== now.style;
    }

    handleSave() {
        this.template.querySelector('lightning-button.form-submit').click();
    }

    // an emptied name renamed the template to its record id
    handleSubmit(event) {
        event.preventDefault();
        const rawName = String(this.name || '');
        if (!rawName.trim()) {
            this.error = 'Enter a template name.';
            return;
        }
        if (rawName.length > 80) {
            this.error = 'Template name must be 80 characters or fewer.';
            return;
        }
        this.error = undefined;
        const fields = { ...(event.detail && event.detail.fields ? event.detail.fields : {}), Name: rawName };
        const form = this.template.querySelector('lightning-record-edit-form');
        if (form && typeof form.submit === 'function') {
            form.submit(fields);
        }
    }

    async handleSuccess() {
        this.busy = true;
        this.error = undefined;
        try {
            if (this.processChanged) {
                const now = this.chosen;
                await updateTemplateDetails({ templateData: { classId: now.classId || CLEAR, flowId: now.flowId || CLEAR }, idval: this.templateInfo.id });
            }
            if (this.currencyChanged) {
                await saveSettings({
                    templateId: this.templateInfo.id,
                    settingsJson: JSON.stringify(this.currencyPayload)
                });
            }
            if (this.whenChanged) {
                this.whenChanged();
            }
            this.close();
        } catch (e) {
            this.error = reason(e);
        } finally {
            this.busy = false;
        }
    }
    handleError(event) {
        this.error = reason(event.detail);
    }
    handleVersion(event) {
        const id = event.currentTarget.dataset.id;
        if (this.whenSelectVersion) {
            this.whenSelectVersion(id);
        }
        this.close();
    }
    handleClose() {
        this.close();
    }
}
