// The admin settings dialog of the designer. It only shows what DxAdminController returns; every change is checked on the server.
import LightningModal from 'lightning/modal';
import LightningConfirm from 'lightning/confirm';
import getSettings from '@salesforce/apex/DxAdminController.getSettings';
import saveSettings from '@salesforce/apex/DxAdminController.saveSettings';
import getFieldOptions from '@salesforce/apex/DxAdminController.getFieldOptions';
import saveLanguageField from '@salesforce/apex/DxAdminController.saveLanguageField';
import removeLanguageField from '@salesforce/apex/DxAdminController.removeLanguageField';
import getState from '@salesforce/apex/DxBuilderController.getState';
import enableForOrg from '@salesforce/apex/DxBuilderController.enableForOrg';

const reason = (error, fallback) => (error && error.body && error.body.message) || (error && error.message) || fallback;

export default class DxcAdminSettings extends LightningModal {
    settings;
    loading = true;
    busy = false;
    original = {};
    saved = false;
    error;
    objectName;
    fieldName;
    fieldOptions = [];
    showFonts = false;
    fontsChanged = false;
    orgEnabled = false;
    newBuilderEnabledChanged = false;
    saveAsOptions = [
        { label: 'File', value: 'File' },
        { label: 'Attachment', value: 'Attachment' }
    ];

    async connectedCallback() {
        try {
            const [settings, builderState] = await Promise.all([
                getSettings(),
                getState({ templateId: null }).catch(() => null)
            ]);
            this.settings = { ...settings };
            this.original = this.snapshot(this.settings);
            this.orgEnabled = !!(builderState && builderState.orgEnabled);
        } catch (e) {
            this.error = reason(e, 'The settings could not be loaded.');
        } finally {
            this.loading = false;
        }
    }

    get languageRows() {
        return ((this.settings && this.settings.languageFields) || []).map(row => ({ ...row, removeLabel: `Remove the language field of ${row.objectName}` }));
    }
    get fieldDisabled() {
        return this.busy || !this.fieldOptions.length;
    }
    get setDisabled() {
        return this.busy || !this.objectName || !this.fieldName;
    }
    snapshot(settings) {
        const { translationsEnabled, emailEnabled, preflightEnabled, saveAs, autoSave, cleanupAfterDays } = settings || {};
        return { translationsEnabled, emailEnabled, preflightEnabled, saveAs, autoSave, cleanupAfterDays };
    }
    // Dirty means different from what was loaded or last saved, so a toggle put back to its original value leaves Save disabled again.
    get dirty() {
        const now = this.snapshot(this.settings);
        return Object.keys(now).some(key => now[key] !== this.original[key]);
    }
    get saveDisabled() {
        return this.busy || !this.dirty;
    }
    get modalLabel() {
        return this.showFonts ? 'Fonts' : 'Admin settings';
    }
    get isOrgBuilderEnabled() {
        return !!this.orgEnabled;
    }

    change(field, value) {
        this.settings = { ...this.settings, [field]: value };
        this.saved = false;
    }
    handleToggle(event) {
        this.change(event.target.dataset.field, event.target.checked);
    }
    handleSaveAs(event) {
        this.change('saveAs', event.detail.value);
    }
    handleCleanup(event) {
        const text = String(event.target.value === undefined || event.target.value === null ? '' : event.target.value).trim();
        this.change('cleanupAfterDays', text === '' ? null : Number(text));
    }

    async run(action, fallback) {
        this.busy = true;
        this.error = undefined;
        try {
            await action();
        } catch (e) {
            this.error = reason(e, fallback);
        } finally {
            this.busy = false;
        }
    }

    handleSave() {
        const days = this.settings.cleanupAfterDays;
        if (days !== null && days !== undefined && !(Number.isInteger(days) && days >= 1 && days <= 36500)) {
            this.error = 'Enter a number of days from 1 to 36500, or leave it empty to never delete.';
            return undefined;
        }
        return this.run(async () => {
            const { translationsEnabled, emailEnabled, preflightEnabled, saveAs, autoSave, cleanupAfterDays } = this.settings;
            await saveSettings({ settingsJson: JSON.stringify({ translationsEnabled, emailEnabled, preflightEnabled, saveAs, autoSave, cleanupAfterDays }) });
            this.original = this.snapshot(this.settings);
            this.saved = true;
        }, 'The settings could not be saved.');
    }

    handleObject(event) {
        const objectName = event.detail.value;
        this.objectName = objectName;
        this.fieldName = undefined;
        this.fieldOptions = [];
        return this.run(async () => {
            const options = await getFieldOptions({ objectName });
            if (this.objectName === objectName) {
                this.fieldOptions = [...options].sort((a, b) => a.label.localeCompare(b.label));
            }
        }, 'The fields could not be loaded.');
    }
    handleField(event) {
        this.fieldName = event.detail.value;
    }
    handleSetLanguage() {
        return this.run(async () => {
            const languageFields = await saveLanguageField({ objectName: this.objectName, fieldName: this.fieldName });
            this.settings = { ...this.settings, languageFields };
        }, 'The language field could not be saved.');
    }
    handleRemoveLanguage(event) {
        const objectName = event.target.dataset.object;
        return this.run(async () => {
            const languageFields = await removeLanguageField({ objectName });
            this.settings = { ...this.settings, languageFields };
        }, 'The language field could not be removed.');
    }

    handleOpenFonts() {
        this.showFonts = true;
    }
    handleBackToSettings() {
        this.showFonts = false;
    }
    handleFontsChange() {
        this.fontsChanged = true;
    }
    async handleEnableNewBuilder() {
        const confirmed = await LightningConfirm.open({
            message: 'Enabling the new template builder for the whole org is permanent: there is no way back to the old builder, and if something blocks you there is no fallback until a fix is released. Try it in a sandbox first. Nothing is converted or lost.',
            label: 'Enable new template builder for everyone',
            theme: 'warning'
        });
        if (!confirmed) {
            return;
        }
        await this.run(async () => {
            await enableForOrg();
            this.orgEnabled = true;
            this.newBuilderEnabledChanged = true;
        }, 'The new template builder could not be enabled.');
    }

    handleClose() {
        const detail = {};
        if (this.fontsChanged) {
            detail.fontsChanged = true;
        }
        if (this.newBuilderEnabledChanged) {
            detail.newBuilderEnabled = true;
        }
        this.close(Object.keys(detail).length ? detail : undefined);
    }
}
