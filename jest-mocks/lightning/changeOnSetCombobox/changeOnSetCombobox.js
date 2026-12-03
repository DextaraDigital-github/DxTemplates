// Test stand-in for lightning/combobox that dispatches a `change` event when `value` is set,
// mirroring real Lightning base-component behavior during programmatic updates.
import { LightningElement, api } from 'lwc';

export default class ChangeOnSetCombobox extends LightningElement {
    @api label;
    @api variant;
    @api options;
    @api disabled;

    _value;

    @api
    get value() {
        return this._value;
    }
    set value(next) {
        if (next !== this._value) {
            this._value = next;
            this.dispatchEvent(new CustomEvent('change', { detail: { value: next } }));
        }
    }
}
