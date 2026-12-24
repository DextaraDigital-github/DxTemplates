import { api } from 'lwc';
import LightningModal from 'lightning/modal';

export default class DxcTableMergeField extends LightningModal {
    @api selectedObjectName;
    @api whenInsert;
    isLoading = true;

    handleFieldsLoaded() {
        this.isLoading = false;
    }

    handleInsert() {
        const picker = this.template.querySelector('c-dx-lookup-fields-displaycmp');
        const field = picker && picker.getMergeField();
        if (!field) {
            return;
        }
        const token = (typeof picker.getMergeFieldToken === 'function' && picker.getMergeFieldToken())
            || (field.startsWith('Currency.') ? `{!${field}}` : `{!${this.selectedObjectName}.${field}}`);
        if (this.whenInsert) {
            this.whenInsert(token);
        }
        this.close();
    }

    handleClose() {
        this.close();
    }
}
