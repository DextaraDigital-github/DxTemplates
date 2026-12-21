import { LightningElement, wire, api, track } from 'lwc';
import getContentVersions from '@salesforce/apex/FooterClass.getContentVersions';
import getSearchedContentVersions from '@salesforce/apex/FooterClass.getSearchedContentVersions';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import { copyText } from 'c/dxClipboard';
import { upgradeEditorFonts, fontOptionsWith, EDITOR_SIZE_OPTIONS, applyEditorFormat, currentSelection, captureSelection, hasTextSelection, formatLinkUrl, formatSelection, insertAtCursor, insertPlainText } from 'c/dxPdfFonts';
import { loadCustomFamilies } from 'c/dxFontList';
import LightningPrompt from 'lightning/prompt';

export default class TemplateHeaderType extends LightningElement {
    imageUrls = [];
    mainimageUrls = [];
    combovalue;
    showImage = false;
    showText = true;
    imagebuttonlabel = 'Select Image';
    showimages = false;
    isModalOpen = false;
    imageselected = false;
    selectedimageurl;
    richtextVal = '';
    imagesfound = false;
    showmergefield = false;
    mergeFieldError = '';
    @api headerAlign;
    @api isDisabled = false;
    @api indexvar;
    @api documenttemplaterecord;
    @api editorcontent;
    @api objectName;
    @track mergefieldname;

    options = [{ label: 'Image', value: 'Image' },{ label: 'Text', value: 'Text' }];

    formats = [
        'font',
        'size',
        'bold',
        'italic',
        'underline',
        'strike',
        'list',
        'indent',
        'align',
        'link',
        'table',
        'header',
        'color',
        'image',
        'code-block',
        'script', 'direction'
    ];
    @track selectedMergefields = [];
    @track customFamilies = [];

    connectedCallback() {
        this.richtextVal = this.editorcontent;
        loadCustomFamilies().then(list => { this.customFamilies = list; });
    }

    @api
    handleActivateTemplate(isActive) {
        this.isDisabled = isActive;
    }

    handleRichTextArea(event) {
        this.richtextVal = event.detail.value;
        this.notifyHeader();
    }

    // Tells the header what this column now says. Every change of the text goes through here (typing, merge field,
    // picture), so the header always has the text that will be saved; two spaces in a row are sent as &nbsp; because the
    // PDF would otherwise collapse them.
    notifyHeader() {
        var rtdetails = { value: upgradeEditorFonts(this.handleWhiteSpacesinText(this.richtextVal)), indexvar: this.indexvar, key: (new Date()).getTime() + ":" + this.indexvar };
        var firecustomevent = new CustomEvent('saverichtextheader', { detail: rtdetails });
        this.dispatchEvent(firecustomevent);
    }

    //code added by Bhavya for preserving multiple spaces in Context region
    handleWhiteSpacesinText(str){
        str = str.replace(/  /g, '&nbsp;&nbsp;');
        console.log('preserving whitespaces in header ---> ', str);
        return str;
    }

    handleAddImage() {
        this.template.querySelector('c-modal').show();
        this.isModalOpen = true;
        this.showmergefield = false;
        this.showimages = true;
    }

    handlecomboChange(event) {
        this.combovalue = event.detail.value;
        if (this.combovalue == 'Text') {
            this.showImage = false;
            this.showText = true;
        } else if (this.combovalue == 'Image') {
            this.showImage = true;
            this.showText = false;
        }
    }

    handlemergefieldadd() {
        this.showimages = false;
        this.mergeFieldError = '';
        this.template.querySelector('c-modal').show();
        this.showmergefield = true;
        this.isModalOpen = false;
    }

    handleFieldSelect(event) {
        if (event.detail && event.detail.hasSelection) {
            this.mergeFieldError = '';
        }
    }

    selectedMergeToken() {
        const picker = this.template.querySelector('c-dx-lookup-fields-displaycmp');
        const mergeField = picker && picker.getMergeField();
        if (!mergeField) {
            return null;
        }
        return (typeof picker.getMergeFieldToken === 'function' && picker.getMergeFieldToken())
            || (mergeField.startsWith('Currency.') ? '{!' + mergeField + '}' : '{!' + this.objectName + '.' + mergeField + '}');
    }

    getMergeFieldCopy() {
        const token = this.selectedMergeToken();
        if (!token) {
            this.mergeFieldError = 'Choose a field first. If you selected a related object, pick a field from its list.';
            return;
        }
        this.mergeFieldError = '';
        this.mergefieldname = token;
        copyText(this.mergefieldname);
        this.selectedMergefields.push(this.mergefieldname);
        this.template.querySelector('c-modal').hide();
        this.showmergefield = false;
    }

    async getMergeField() {
        const token = this.selectedMergeToken();
        if (!token) {
            this.mergeFieldError = 'Choose a field first. If you selected a related object, pick a field from its list.';
            return;
        }
        this.mergeFieldError = '';
        this.mergefieldname = token;

        this.template.querySelector('c-modal').hide();
        this.showmergefield = false;
        const range = this.savedRange;
        this.richtextVal = range ? await insertAtCursor(this.template.querySelector('lightning-input-rich-text'), range, this.mergefieldname, this.richtextVal) : this.richtextVal + this.mergefieldname;
        this.selectedMergefields.push(this.mergefieldname);
        this.notifyHeader();
    }

    handleImage() {
        this.template.querySelector('c-modal').show();
        this.isModalOpen = true;
    }

    closeModal() {
        this.isModalOpen = false;
    }

    // handleObjectNameSelection(objName) {
    //     this.objectName = objName;
    // }

    async handleselectedImage(event) {
        this.selectedimageid = event.currentTarget.dataset.id;
        this.isModalOpen = false;
        this.imageselected = true;
        this.selectedimageurl = '/sfc/servlet.shepherd/version/download/' + this.selectedimageid;
        this.imagebuttonlabel = 'Change Image';
        this.showImage = true;
        this.template.querySelector('c-modal').hide();
        const range = this.savedRange;
        this.richtextVal = range ? await insertAtCursor(this.template.querySelector('lightning-input-rich-text'), range, '<img src="' + this.selectedimageurl + '"/>', this.richtextVal) : this.richtextVal + '<img src="' + this.selectedimageurl + '"/>';
        this.notifyHeader();
    }

    @wire(getContentVersions) wiredcontentversions({ error, data }) {
        if (data) {
            if (data != null) {
                data.forEach((val) => {
                    this.imageUrls.push({ Id: val.Id, URL: '/sfc/servlet.shepherd/version/download/' + val.Id, title: val.Title });
                });
                this.showimages = true;
                this.mainimageUrls = this.imageUrls;
                if (this.imageUrls.length > 0) {
                    this.imagesfound = true;
                }
            }
        } else if (error) {
            console.log('error in Content Versions Fetch' + JSON.stringify(error));
        }
    }

    handleSearch(event) {
        var searchlabel = event.currentTarget.value;
        if (searchlabel !== '') {
            getSearchedContentVersions({ searchlabel: searchlabel })
                .then(result => {
                    this.searchData = result;
                    this.imageUrls = [];
                    result.forEach((val) => {
                        this.imageUrls.push({ Id: val.Id, URL: '/sfc/servlet.shepherd/version/download/' + val.Id, title: val.Title });
                    });
                    this.showimages = true;
                })
                .catch(error => {
                    this.searchData = undefined;
                    if (error) {
                        console.log('templateheadertype handleSearch' + JSON.stringify(error));
                    }
                })
        } else {
            this.imageUrls = this.mainimageUrls;
        }
    }

    //code added by Bhavya for Custom Font Family in Rich Text Area
    get fontFamilies() {
        return fontOptionsWith(this.customFamilies);
    }

    get fontSizes() {
        return EDITOR_SIZE_OPTIONS;
    }

    handleFontFamilySelection(event) {
        applyEditorFormat(this.template.querySelector('lightning-input-rich-text'), 'font', event.target.value, this.savedRange);
        event.target.value = ''; // so that the same choice can be made again
    }

    handleFontSizeSelection(event) {
        applyEditorFormat(this.template.querySelector('lightning-input-rich-text'), 'size', event.target.value, this.savedRange);
        event.target.value = ''; // so that the same choice can be made again
    }

    // Called before a toolbar box takes the focus away from the text or when the cursor moves in the editor.
    handleRememberSelection(event) {
        this.savedRange = captureSelection(this.savedRange, event);
    }

    handleCurrencyPickerOpen(event) {
        if (this.isDisabled) {
            return;
        }
        const picker = this.template.querySelector('c-dx-currency-picker');
        if (!picker) {
            return;
        }
        if (picker.isOpen) {
            picker.close('button');
        } else {
            picker.open(event && event.currentTarget);
        }
    }

    async handleCurrencySelect(event) {
        if (this.isDisabled) {
            return;
        }
        const symbol = event.detail && event.detail.symbol;
        if (!symbol) {
            return;
        }
        const range = this.savedRange;
        const editor = this.template.querySelector('lightning-input-rich-text');
        this.richtextVal = range
            ? await insertPlainText(editor, range, symbol, this.richtextVal)
            : (this.richtextVal || '') + symbol;
        this.savedRange = null;
        this.notifyHeader();
        if (editor && typeof editor.focus === 'function') {
            editor.focus();
        }
    }

    handleCurrencyPickerClose(event) {
        if (event.detail && event.detail.reason === 'escape') {
            const editor = this.template.querySelector('lightning-input-rich-text');
            if (editor && typeof editor.focus === 'function') {
                editor.focus();
            }
            if (this.savedRange) {
                const selection = window.getSelection();
                if (selection && (!this.savedRange.startContainer || this.savedRange.startContainer.isConnected !== false)) {
                    selection.removeAllRanges();
                    selection.addRange(this.savedRange);
                }
            }
        }
    }

    async handleAddLink() {
        const now = currentSelection();
        if (now) {
            this.savedRange = now;
        }
        const range = this.savedRange;
        if (!hasTextSelection(range)) {
            this.dispatchEvent(new ShowToastEvent({
                title: 'Select text first',
                message: 'Highlight the text you want to link, then click Add Link.',
                variant: 'warning'
            }));
            return;
        }
        const address = await LightningPrompt.open({ label: 'Add link', message: 'Web address for the selected text' });
        const url = formatLinkUrl(address);
        if (url) {
            // The closing prompt gives the focus back to its button: wait for that before returning to the text.
            await new Promise(resolve => { setTimeout(resolve, 500); }); // eslint-disable-line @lwc/lwc/no-async-operation
            await formatSelection(this.template.querySelector('lightning-input-rich-text'), range, { link: url });
        }
    }
}