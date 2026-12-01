// Test stand-in for lightning/modalHeader.
import { LightningElement, api } from 'lwc';

export default class ModalHeader extends LightningElement {
    @api label;
}
