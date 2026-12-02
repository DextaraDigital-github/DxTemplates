import { LightningElement, api } from 'lwc';

const HOLD_DELAY_MS = 400;
const HOLD_INTERVAL_MS = 80;

export default class DxcNumberStepper extends LightningElement {
    @api label = '';
    @api min;
    @api max;
    @api step = 1;
    @api placeholder = '';
    @api disabled = false;
    @api whenChange;
    @api autoLabel = '';
    @api autoValue;

    _value = '';
    _draft = '';
    _editing = false;
    _steppedOnDown = false;
    _holdTimer;
    _boundUp;

    @api
    get value() {
        return this._value;
    }

    set value(val) {
        this._value = val === null || val === undefined ? '' : val;
        if (!this._editing) {
            this._draft = this._value === '' ? '' : String(this._value);
        }
    }

    disconnectedCallback() {
        this.stopHold();
    }

    get displayValue() {
        if (this._editing) {
            return this._draft;
        }
        return this._value === '' || this._value === null || this._value === undefined ? '' : String(this._value);
    }

    get effectivePlaceholder() {
        return this.autoLabel || this.placeholder || '';
    }

    get boxClass() {
        return this.disabled ? 'stepper-box is-disabled' : 'stepper-box';
    }

    get numericCurrent() {
        const raw = this.displayValue.trim();
        if (!raw) {
            return null;
        }
        const num = Number(raw);
        return Number.isFinite(num) ? num : null;
    }

    get effectiveLimitValue() {
        const cur = this.numericCurrent;
        if (cur !== null) {
            return cur;
        }
        const auto = Number(this.autoValue);
        if (this.autoValue !== undefined && this.autoValue !== null && this.autoValue !== '' && Number.isFinite(auto)) {
            return Math.round(auto);
        }
        return null;
    }

    get hasMin() {
        return this.min !== undefined && this.min !== null && this.min !== '' && Number.isFinite(Number(this.min));
    }

    get hasMax() {
        return this.max !== undefined && this.max !== null && this.max !== '' && Number.isFinite(Number(this.max));
    }

    get isMinDisabled() {
        if (this.disabled) {
            return true;
        }
        if (!this.hasMin) {
            return false;
        }
        const cur = this.effectiveLimitValue;
        return cur === null ? true : cur <= Number(this.min);
    }

    get isMaxDisabled() {
        if (this.disabled) {
            return true;
        }
        if (!this.hasMax) {
            return false;
        }
        const cur = this.effectiveLimitValue;
        return cur === null ? false : cur >= Number(this.max);
    }

    clamp(num) {
        let next = num;
        if (this.hasMin) {
            next = Math.max(Number(this.min), next);
        }
        if (this.hasMax) {
            next = Math.min(Number(this.max), next);
        }
        return next;
    }

    notify(value, source) {
        if (typeof this.whenChange === 'function') {
            this.whenChange({ value, source });
        }
    }

    stepBy(direction, shiftKey) {
        if (this.disabled) {
            return;
        }
        const stepSize = Number(this.step) > 0 ? Number(this.step) : 1;
        const delta = stepSize * (shiftKey ? 10 : 1) * direction;
        const cur = this.numericCurrent;
        let next;
        if (cur !== null) {
            next = this.clamp(cur + delta);
        } else if (this.autoValue !== undefined && this.autoValue !== null && this.autoValue !== '' && Number.isFinite(Number(this.autoValue))) {
            next = this.clamp(Math.round(Number(this.autoValue)) + delta);
        } else if (direction > 0 && this.hasMin) {
            next = this.clamp(Number(this.min));
        } else {
            next = this.clamp(0);
        }
        this._editing = false;
        this._value = next;
        this._draft = String(next);
        const input = this.template.querySelector('input');
        if (input) {
            input.value = this._draft;
        }
        this.notify(next, 'step');
    }

    startHold(direction, event) {
        if (this.disabled || (event && event.button !== undefined && event.button !== 0)) {
            return;
        }
        this.stopHold();
        const shiftKey = !!(event && event.shiftKey);
        this._steppedOnDown = true;
        this.stepBy(direction, shiftKey);
        if ((direction < 0 && this.isMinDisabled) || (direction > 0 && this.isMaxDisabled)) {
            return;
        }
        this._boundUp = () => this.stopHold();
        window.addEventListener('mouseup', this._boundUp);
        window.addEventListener('blur', this._boundUp);
        // Deliberate hold-to-repeat timer: initial 400ms delay, then 80ms repeats until release/leave/blur/disconnect.
        const scheduleRepeat = delay => {
            // eslint-disable-next-line @lwc/lwc/no-async-operation
            this._holdTimer = setTimeout(() => {
                if ((direction < 0 && this.isMinDisabled) || (direction > 0 && this.isMaxDisabled)) {
                    this.stopHold();
                    return;
                }
                this.stepBy(direction, shiftKey);
                if ((direction < 0 && this.isMinDisabled) || (direction > 0 && this.isMaxDisabled)) {
                    this.stopHold();
                    return;
                }
                scheduleRepeat(HOLD_INTERVAL_MS);
            }, delay);
        };
        scheduleRepeat(HOLD_DELAY_MS);
    }

    stopHold = () => {
        if (this._holdTimer) {
            clearTimeout(this._holdTimer);
            this._holdTimer = undefined;
        }
        if (this._boundUp) {
            window.removeEventListener('mouseup', this._boundUp);
            window.removeEventListener('blur', this._boundUp);
            this._boundUp = undefined;
        }
    };

    handleDecDown = event => {
        this.startHold(-1, event);
    };

    handleIncDown = event => {
        this.startHold(1, event);
    };

    handleDecClick = event => {
        if (this._steppedOnDown) {
            this._steppedOnDown = false;
            return;
        }
        this.stepBy(-1, !!(event && event.shiftKey));
    };

    handleIncClick = event => {
        if (this._steppedOnDown) {
            this._steppedOnDown = false;
            return;
        }
        this.stepBy(1, !!(event && event.shiftKey));
    };

    handleInput = event => {
        const raw = event.target.value;
        this._editing = true;
        this._draft = raw;
        this.notify(raw, 'input');
    };

    handleBlur = () => {
        this._editing = false;
        const raw = (this._draft || '').trim();
        let committed;
        if (!raw) {
            if (this.autoLabel) {
                committed = '';
            } else if (this.hasMin) {
                committed = this.clamp(Number(this.min));
            } else {
                committed = '';
            }
        } else {
            const num = Number(raw);
            if (Number.isFinite(num)) {
                committed = this.clamp(num);
            } else {
                committed = this._value === null || this._value === undefined ? '' : this._value;
            }
        }
        this._value = committed;
        this._draft = committed === '' ? '' : String(committed);
        const input = this.template.querySelector('input');
        if (input) {
            input.value = this._draft;
        }
        this.notify(committed, 'blur');
    };

    handleKeyDown = event => {
        if (this.disabled) {
            return;
        }
        if (event.key === 'ArrowUp') {
            event.preventDefault();
            this.stepBy(1, !!event.shiftKey);
        } else if (event.key === 'ArrowDown') {
            event.preventDefault();
            this.stepBy(-1, !!event.shiftKey);
        }
    };
}
