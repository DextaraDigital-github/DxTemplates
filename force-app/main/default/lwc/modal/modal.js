import { LightningElement, api } from 'lwc';

const CSS_CLASS = 'modal-hidden';

export default class Modal extends LightningElement {
    @api renderModal = false;
    showModal = false;
    @api
    set header(value) {
        this.hasHeaderString = value !== '';
        this._headerPrivate = value;
    }
    get header() {
        return this._headerPrivate;
    }

    hasHeaderString = false;
    _headerPrivate;

    @api show() {
        this.showModal = true;
        this.addEscapeListener();
    }

    @api hide() {
        this.showModal = false;
        this.removeEscapeListener();
    }

    connectedCallback(){
        if(this.renderModal){
            this.showModal = true;
            this.addEscapeListener();
        }
    }

    disconnectedCallback() {
        this.removeEscapeListener();
    }

    handleKeyDown = (event) => {
        if (event.key === 'Escape' && this.showModal) {
            event.stopPropagation();
            this.handleDialogClose();
        }
    };

    addEscapeListener() {
        window.addEventListener('keydown', this.handleKeyDown);
    }

    removeEscapeListener() {
        window.removeEventListener('keydown', this.handleKeyDown);
    }

    handleDialogClose() {
        //Let parent know that dialog is closed (mainly by that cross button) so it can set proper variables if needed
        const closedialog = new CustomEvent('closedialog');
        this.dispatchEvent(closedialog);
        this.hide();
    }

    handleSlotTaglineChange() {
        const taglineEl = this.template.querySelector('p');
        taglineEl.classList.remove(CSS_CLASS);
    }

    handleSlotFooterChange() {
        const footerEl = this.template.querySelector('footer');
        footerEl.classList.remove(CSS_CLASS);
    }
}