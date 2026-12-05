import { api } from 'lwc';
import LightningModal from 'lightning/modal';

export default class DxcTableMergeField extends LightningModal {
    @api selectedObjectName;
    @api whenInsert;

    handleInsert() {
        const picker = this.template.querySelector('c-dx-lookup-fields-displaycmp');
        const field = picker && picker.getMergeField();
        if (!field) {
            return;
        }
        if (this.whenInsert) {
            this.whenInsert(`{!${this.selectedObjectName}.${field}}`);
        }
        this.close();
    }

    handleClose() {
        this.close();
    }
}
