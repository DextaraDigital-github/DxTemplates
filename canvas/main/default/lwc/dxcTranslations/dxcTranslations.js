import { api } from 'lwc';
import LightningModal from 'lightning/modal';
import getAllUserLanguages from '@salesforce/apex/LanguageTranslatorClass.getAllUserLanguages';
import getCanvasTranslations from '@salesforce/apex/DxcCanvasController.getCanvasTranslations';
import saveCanvasTranslations from '@salesforce/apex/DxcCanvasController.saveCanvasTranslations';
import getFields from '@salesforce/apex/MergeFieldsClass.getFields';

const reason = error => (error && error.body && error.body.message) || (error && error.message) || String(error);
let nextKey = 0;

function parseCsv(text) {
    const records = [];
    let row = [];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        if (char === '"') {
            if (quoted && text[i + 1] === '"') {
                cell += '"';
                i++;
            } else {
                quoted = !quoted;
            }
        } else if (char === ',' && !quoted) {
            row.push(cell);
            cell = '';
        } else if ((char === '\n' || char === '\r') && !quoted) {
            if (char === '\r' && text[i + 1] === '\n') {
                i++;
            }
            row.push(cell);
            if (row.some(value => value.trim())) {
                records.push(row);
            }
            row = [];
            cell = '';
        } else {
            cell += char;
        }
    }
    row.push(cell);
    if (row.some(value => value.trim())) {
        records.push(row);
    }
    return records;
}

export default class DxcTranslations extends LightningModal {
    @api templateId;
    @api relatedTo;
    @api previewLanguage;
    @api sourceWords = [];

    languages = [];
    language;
    rows = [];
    removedIds = []; // saved words deleted on this screen; they are removed when the translations are saved
    busy = false;
    error;
    success;
    fieldOptions = [];
    selectedField;
    csvName;

    connectedCallback() {
        this.language = this.previewLanguage || 'en_US';
        this.initialize();
    }

    async initialize() {
        await this.loadLanguages();
        await this.loadRows();
    }

    async loadLanguages() {
        try {
            this.languages = await getAllUserLanguages();
            if (!this.languages.some(option => option.value === this.language) && this.languages.length) {
                this.language = this.languages[0].value;
            }
        } catch (error) {
            this.error = `Languages could not be loaded: ${reason(error)}`;
        }
    }

    async loadRows() {
        if (!this.templateId || !this.language) {
            return;
        }
        this.busy = true;
        this.error = undefined;
        this.rows = [];
        this.removedIds = [];
        try {
            const saved = await getCanvasTranslations({ templateId: this.templateId, language: this.language });
            const loaded = (saved || []).map(row => ({ ...row, key: row.id || `saved-${++nextKey}` }));
            const knownKeys = new Set();
            loaded.forEach(row => {
                if (row.fieldValue) {
                    knownKeys.add(row.fieldValue.trim());
                }
                if (row.name) {
                    knownKeys.add(row.name.trim());
                }
            });
            (this.sourceWords || []).forEach(word => {
                const trimmed = (word || '').trim();
                if (trimmed && !knownKeys.has(trimmed)) {
                    knownKeys.add(trimmed);
                    loaded.push({ key: `source-${++nextKey}`, id: null, name: trimmed, fieldValue: trimmed, translatedValue: '' });
                }
            });
            this.rows = loaded;
        } catch (error) {
            this.error = `Translations could not be loaded: ${reason(error)}`;
        } finally {
            this.busy = false;
        }
    }

    get languageDisabled() {
        return this.busy || !this.languages.length;
    }

    get saveDisabled() {
        return this.busy || (!this.rows.length && !this.removedIds.length);
    }

    get validationNotice() {
        return this.validateRows();
    }

    validateRows() {
        if (!this.rows.length) {
            return '';
        }
        if (this.rows.some(row => !row.fieldValue || !row.fieldValue.trim())) {
            return 'Source value is required for every row.';
        }
        const seenValues = new Set();
        const seenNames = new Set();
        for (const row of this.rows) {
            const sourceValue = row.fieldValue.trim();
            if (seenValues.has(sourceValue)) {
                return `Duplicate Source value "${sourceValue}". Each Source value can only appear once in this language.`;
            }
            seenValues.add(sourceValue);
            const word = row.name ? row.name.trim() : '';
            if (word && seenNames.has(word)) {
                return `Duplicate Word "${word}". Each Word can only appear once in this language.`;
            }
            if (word) {
                seenNames.add(word);
            }
        }
        return '';
    }

    handleDeleteRow(event) {
        const key = event.currentTarget.dataset.key;
        const row = this.rows.find(item => item.key === key);
        if (!row) {
            return;
        }
        this.rows = this.rows.filter(item => item.key !== key);
        if (row.id) {
            this.removedIds = [...this.removedIds, row.id];
        }
        const stillUsed = (this.sourceWords || []).includes(row.fieldValue);
        this.error = undefined;
        this.success = `${row.name || row.fieldValue || 'Row'} removed. Save to apply, or Cancel to keep it.${stillUsed ? ' The template still uses this word, so it will be listed again without a translation.' : ''}`;
    }

    handleLanguageChange(event) {
        this.language = event.detail.value;
        this.success = undefined;
        this.loadRows();
    }

    handleRowChange(event) {
        const key = event.target.dataset.key;
        const field = event.target.dataset.field;
        const value = event.detail && event.detail.value !== undefined ? event.detail.value : event.target.value;
        this.rows = this.rows.map(row => {
            if (row.key === key) {
                return { ...row, [field]: value };
            }
            return row;
        });
    }

    handleAddRow() {
        this.rows = [...this.rows, { key: `new-${++nextKey}`, id: null, name: '', fieldValue: '', translatedValue: '' }];
    }

    async handleLoadFields() {
        this.error = undefined;
        try {
            const fields = await getFields({ selectedObject: this.relatedTo });
            this.fieldOptions = (fields || [])
                .filter(field => field.apiName && field.dataType !== 'REFERENCE')
                .map(field => ({ label: `${field.name} (${field.apiName})`, value: field.apiName }));
            if (!this.fieldOptions.length) {
                this.error = 'No merge fields are available for this template object.';
            }
        } catch (error) {
            this.error = `Merge fields could not be loaded: ${reason(error)}`;
        }
    }

    handleFieldChange(event) {
        this.selectedField = event.detail.value;
    }

    handleAddField() {
        if (!this.selectedField) {
            return;
        }
        const exists = this.rows.some(row => (row.fieldValue || '').trim() === this.selectedField);
        if (exists) {
            this.error = `"${this.selectedField}" is already in this list.`;
            return;
        }
        this.error = undefined;
        this.rows = [...this.rows, {
            key: `field-${++nextKey}`,
            id: null,
            name: this.selectedField,
            fieldValue: this.selectedField,
            translatedValue: ''
        }];
    }

    handleFileChange(event) {
        const file = event.target.files && event.target.files[0];
        this.csvName = file ? file.name : undefined;
        if (!file) {
            return;
        }
        const reader = new FileReader();
        reader.onload = () => this.importCsv(String(reader.result || ''));
        reader.onerror = () => {
            this.error = 'The CSV file could not be read.';
        };
        reader.readAsText(file);
    }

    importCsv(text) {
        const records = parseCsv(text);
        if (records.length < 2) {
            this.error = 'The CSV needs a header row and at least one translation.';
            return;
        }
        // Also accepts the classic designer's columns (DxCPQ__FieldValue__c, DxCPQ__Translated_Value__c, DxCPQ__Language__c).
        const header = records[0].map(value => value.trim().toLowerCase().replace(/^\uFEFF?(dxcpq__)?|__c$/g, '').replace(/[\s_-]/g, ''));
        const fieldIndex = header.indexOf('fieldvalue');
        const translatedIndex = header.indexOf('translatedvalue');
        const nameIndex = header.indexOf('name');
        const languageIndex = header.indexOf('language');
        let skipped = 0;
        if (fieldIndex < 0 || translatedIndex < 0) {
            this.error = 'CSV columns must include Field Value and Translated Value.';
            return;
        }
        const existing = new Map(this.rows.map(row => [row.fieldValue, row]));
        records.slice(1).forEach(record => {
            const fieldValue = (record[fieldIndex] || '').trim();
            if (!fieldValue) {
                return;
            }
            if (languageIndex >= 0 && !this.isSelectedLanguage(record[languageIndex])) {
                skipped += 1;
                return;
            }
            const previous = existing.get(fieldValue);
            existing.set(fieldValue, {
                key: previous ? previous.key : `csv-${++nextKey}`,
                id: previous ? previous.id : null,
                name: (nameIndex < 0 ? '' : record[nameIndex] || '').trim() || (previous && previous.name) || fieldValue,
                fieldValue,
                translatedValue: record[translatedIndex] || ''
            });
        });
        this.rows = [...existing.values()];
        this.error = undefined;
        this.success = `${this.csvName || 'CSV'} loaded. Save to apply the imported words.${skipped ? ` ${skipped} row(s) for other languages were skipped: choose that language and import the file again.` : ''}`;
    }

    isSelectedLanguage(text) {
        const wanted = (text || '').trim().toLowerCase();
        const option = this.languages.find(item => item.value === this.language);
        return !wanted || wanted === String(this.language).toLowerCase() || Boolean(option && wanted === String(option.label).toLowerCase());
    }

    // The same columns the import accepts, so the file can be filled in and imported again.
    handleDownload() {
        const quote = value => `"${String(value || '').replace(/"/g, '""')}"`;
        const lines = [['Name', 'DxCPQ__FieldValue__c', 'DxCPQ__Translated_Value__c', 'DxCPQ__Language__c'].join(',')];
        this.rows.forEach(row => lines.push([row.name, row.fieldValue, row.translatedValue, this.language].map(quote).join(',')));
        const link = document.createElement('a');
        link.href = `data:text/csv;charset=utf-8,${encodeURIComponent('\uFEFF' + lines.join('\r\n'))}`;
        link.download = `translations-${this.language}.csv`;
        link.click();
    }

    async handleSave() {
        const issue = this.validateRows();
        if (issue) {
            this.error = issue;
            this.success = undefined;
            this.template.querySelectorAll('lightning-input[data-field="fieldValue"]').forEach(input => {
                if (typeof input.reportValidity === 'function') {
                    input.reportValidity();
                }
            });
            return;
        }
        this.busy = true;
        this.error = undefined;
        this.success = undefined;
        try {
            await saveCanvasTranslations({
                templateId: this.templateId,
                language: this.language,
                rowsJson: JSON.stringify([
                    ...this.removedIds.map(id => ({ id, deleted: true })),
                    ...this.rows.map(({ id, name, fieldValue, translatedValue }) => ({ id, name, fieldValue, translatedValue }))
                ])
            });
            this.close({ language: this.language, saved: true });
        } catch (error) {
            this.error = `Translations could not be saved: ${reason(error)}`;
        } finally {
            this.busy = false;
        }
    }

    handleClose() {
        this.close({ language: this.language, saved: false });
    }
}
