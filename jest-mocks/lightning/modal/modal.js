// Test stand-in for lightning/modal (the test tool ships none): close() is seen by a test as a "modalclose" event.
import { LightningElement, api } from 'lwc';

export default class LightningModal extends LightningElement {
    @api size;
    @api label;

    static open() {
        return Promise.resolve();
    }

    close(result) {
        this.dispatchEvent(new CustomEvent('modalclose', { detail: result }));
    }
}
