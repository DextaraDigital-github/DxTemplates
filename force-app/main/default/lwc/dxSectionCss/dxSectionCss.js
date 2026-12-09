import { api } from 'lwc';
import LightningModal from 'lightning/modal';
import { EXAMPLES, addExample, asLines, asStyle, checkCss } from './cssCheck';

// The custom CSS window of a section. Closes with { css } on Save and with nothing on Cancel.
export default class DxSectionCss extends LightningModal {
    @api css = '';
    @api readOnly = false;
    @api hideShadedBox = false;
    typed;

    get examples() {
        return this.hideShadedBox ? EXAMPLES.filter(example => example.label !== 'Shaded box') : EXAMPLES;
    }

    get value() {
        return this.typed === undefined ? asLines(this.css) : this.typed;
    }

    get result() {
        return checkCss(this.value);
    }

    get errors() {
        return this.result.errors;
    }

    get warnings() {
        return this.result.warnings;
    }

    get saveDisabled() {
        return this.readOnly || this.errors.length > 0;
    }

    handleInput(event) {
        this.typed = event.target.value;
    }

    handleExample(event) {
        this.typed = addExample(this.value, event.target.dataset.line);
    }

    handleCancel() {
        this.close();
    }

    handleSave() {
        if (!this.saveDisabled) {
            this.close({ css: asStyle(this.value) });
        }
    }
}
