// Test stand-in for lightning/recordPicker.
import { LightningElement, api } from 'lwc';

export default class RecordPicker extends LightningElement {
    @api label;
    @api value;
    @api objectApiName;
}
