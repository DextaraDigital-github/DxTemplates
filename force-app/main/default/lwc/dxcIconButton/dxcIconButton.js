import { LightningElement, api } from 'lwc';

export default class DxcIconButton extends LightningElement {
    @api icon;
    @api label = '';
    @api tooltip = '';
    @api variant = '';
    @api disabled = false;
    @api whenClick;
    @api mode = 'expand'; // 'expand' | 'chip' | 'permanent'
    @api size = 'medium'; // 'medium' | 'small'

    active = false;
    _handledEvents = new WeakSet();

    connectedCallback() {
        this._onHostClick = this.handleHostClick.bind(this);
        this.addEventListener('click', this._onHostClick);
        this._onHostMouseUp = this.handleHostMouseUp.bind(this);
        this.addEventListener('mouseup', this._onHostMouseUp);
        this._onWindowMouseDown = event => {
            this._lastDown = { t: Date.now(), x: event.clientX, y: event.clientY };
        };
        window.addEventListener('mousedown', this._onWindowMouseDown, true);
    }

    disconnectedCallback() {
        if (this._onHostClick) {
            this.removeEventListener('click', this._onHostClick);
        }
        if (this._onHostMouseUp) {
            this.removeEventListener('mouseup', this._onHostMouseUp);
        }
        if (this._onWindowMouseDown) {
            window.removeEventListener('mousedown', this._onWindowMouseDown, true);
        }
    }

    get isChipMode() {
        return this.mode === 'chip';
    }

    get isPermanentMode() {
        return this.mode === 'permanent';
    }

    get isExpandMode() {
        return !this.isChipMode && !this.isPermanentMode;
    }

    get showInlineLabel() {
        return !this.isChipMode && Boolean(this.label);
    }

    get isInverse() {
        return this.variant === 'brand' || this.variant === 'active';
    }

    // icons Salesforce does not have are drawn by c-dxc-icon and named "dxc:<name>"
    get isDrawnIcon() {
        return typeof this.icon === 'string' && this.icon.startsWith('dxc:');
    }

    get iconClass() {
        return this.isInverse ? 'icon icon-inverse' : 'icon';
    }

    get iconVariant() {
        return this.isInverse ? 'inverse' : undefined;
    }

    get iconSize() {
        return this.size === 'small' ? 'xx-small' : 'x-small';
    }

    get nativeTitle() {
        return this.tooltip || this.label || '';
    }

    get ariaLabel() {
        return this.label || this.tooltip || '';
    }

    get wrapClass() {
        const classes = ['wrap'];
        if (this.size === 'small') {
            classes.push('size-small');
        }
        if (this.isPermanentMode) {
            classes.push('permanent-wrap');
        }
        if (this.isChipMode && this.active && this.label) {
            classes.push('chip-visible');
        }
        return classes.join(' ');
    }

    get buttonClass() {
        const classes = ['btn'];
        if (this.isChipMode) {
            classes.push('chip-mode');
        } else if (this.isPermanentMode) {
            classes.push('permanent');
        } else {
            classes.push('expand');
            if (this.active && this.label) {
                classes.push('expanded');
            }
        }
        if (this.size === 'small') {
            classes.push('size-small');
        }
        if (this.variant === 'border') {
            classes.push('variant-border');
        } else if (this.variant === 'destructive') {
            classes.push('variant-destructive');
        } else if (this.isInverse) {
            classes.push('variant-brand');
        }
        return classes.join(' ');
    }

    handleEnter() {
        this.active = true;
    }

    // A mouse press gives the button focus too; that focus must not keep the label open (it would cover the neighbouring button).
    handleMouseDown() {
        this._pointerPress = true;
    }

    // Only keyboard focus opens the label. Focus given by a mouse press, or restored after a dialog closed, must not expand
    // the button: its label would sit over the next button and swallow the click aimed at it.
    handleFocus(event) {
        if (this._pointerPress) {
            this._pointerPress = false;
            return;
        }
        if (this.isExpandMode && !this.isKeyboardFocus(event)) {
            return;
        }
        this.active = true;
    }

    isKeyboardFocus(event) {
        const target = event && event.target;
        try {
            return !target || typeof target.matches !== 'function' || target.matches(':focus-visible');
        } catch (e) {
            return true; // :focus-visible not supported: keep the old behaviour
        }
    }

    handleLeave() {
        this.active = false;
    }

    handleButtonClick(event) {
        this._handledEvents.add(event);
        this.invokeWhenClick(event);
    }

    // A quick press and release that ends on this button but did not start on it (a closing dialog's backdrop was still under the
    // pointer at mouse-down) makes the browser fire the click on a common ancestor, so the button never sees it and only shows
    // its hover label. Run the action once if no click arrived right after the mouse-up.
    handleHostMouseUp(event) {
        const down = this._lastDown;
        this._lastDown = undefined;
        this._clickSeen = false;
        if (!down || this.disabled || Date.now() - down.t > 600 || Math.abs(event.clientX - down.x) > 4 || Math.abs(event.clientY - down.y) > 4) {
            return;
        }
        // eslint-disable-next-line @lwc/lwc/no-async-operation
        setTimeout(() => {
            if (!this._clickSeen) {
                this.invokeWhenClick(event);
            }
        }, 0);
    }

    handleHostClick(event) {
        this._clickSeen = true;
        if (this._handledEvents.has(event)) {
            return;
        }
        this.invokeWhenClick(event);
    }

    invokeWhenClick(event) {
        if (this.disabled) {
            if (event && event.stopPropagation) {
                event.stopPropagation();
            }
            return;
        }
        if (typeof this.whenClick === 'function') {
            const host = (this.template && this.template.host) || this;
            this.whenClick({
                currentTarget: host,
                target: event ? event.target : host,
                stopPropagation: () => event && event.stopPropagation && event.stopPropagation(),
                preventDefault: () => event && event.preventDefault && event.preventDefault()
            });
        }
    }
}
