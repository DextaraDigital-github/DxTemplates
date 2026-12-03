// Test stand-in for lightning/input that dispatches a `change` event when `value` or `checked` is set,
// mirroring real Lightning base-component behavior during programmatic updates.
import { LightningElement, api } from 'lwc';

export default class ChangeOnSetInput extends LightningElement {
    @api type;
    @api label;
    @api placeholder;
    @api required;
    @api disabled;

    _value;
    _checked;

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

    @api
    get checked() {
        return this._checked;
    }
    set checked(next) {
        const boolNext = Boolean(next);
        if (boolNext !== this._checked) {
            this._checked = boolNext;
            this.dispatchEvent(new CustomEvent('change', { detail: { checked: boolNext } }));
        }
    }
}
