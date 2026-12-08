import { LightningElement, wire, api, track } from 'lwc';
import getContentVersions from '@salesforce/apex/FooterClass.getContentVersions';
import getSearchedContentVersions from '@salesforce/apex/FooterClass.getSearchedContentVersions';
import { copyText } from 'c/dxClipboard';
import { upgradeEditorFonts, EDITOR_FONT_OPTIONS, EDITOR_SIZE_OPTIONS, applyEditorFormat, editorFormatAtCursor, isFromEditorText, currentSelection, formatSelection } from 'c/dxPdfFonts';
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

    connectedCallback() {
        this.richtextVal = this.editorcontent;       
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
        this.template.querySelector('c-modal').show();
        this.showmergefield = true;
        this.isModalOpen = false;
    }

    getMergeFieldCopy() {
        const mergeField = this.template.querySelector('c-dx-lookup-fields-displaycmp').getMergeField();
        if (mergeField != undefined) {

            // Changes by Kapil - Merge field first time fix
            //this.mergefieldname = '{!' + this.documenttemplaterecord.DxCPQ__Related_To_Type__c + '.' + mergeField + '}';
            this.mergefieldname = '{!' + this.objectName + '.' + mergeField + '}';         

            copyText(this.mergefieldname);
            this.selectedMergefields.push(this.mergefieldname);
        }
        this.template.querySelector('c-modal').hide();
        this.showmergefield = false;
    }

    getMergeField() {
        const mergeField = this.template.querySelector('c-dx-lookup-fields-displaycmp').getMergeField();
        if (mergeField != undefined) {
           // this.mergefieldname = '{!' + this.documenttemplaterecord.DxCPQ__Related_To_Type__c + '.' + mergeField + '}';
            this.mergefieldname = '{!' + this.objectName + '.' + mergeField + '}'

            this.richtextVal += this.mergefieldname;
            this.selectedMergefields.push(this.mergefieldname);
            this.notifyHeader();
        }
        this.template.querySelector('c-modal').hide();
        this.showmergefield = false;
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

    handleselectedImage(event) {
        this.selectedimageid = event.currentTarget.dataset.id;
        this.isModalOpen = false;
        this.imageselected = true;
        this.selectedimageurl = '/sfc/servlet.shepherd/version/download/' + this.selectedimageid;
        this.imagebuttonlabel = 'Change Image';
        this.showImage = true;
        this.richtextVal = this.richtextVal + '<img src="' + this.selectedimageurl + '"/>';
        this.notifyHeader();
        this.template.querySelector('c-modal').hide();
        this.isModalOpen = false;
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
        return EDITOR_FONT_OPTIONS;
    }

    get fontSizes() {
        return EDITOR_SIZE_OPTIONS;
    }

    handleFontFamilySelection(event) {
        applyEditorFormat(this.template.querySelector('lightning-input-rich-text'), 'font', event.target.value, this.savedRange);
    }

    handleFontSizeSelection(event) {
        applyEditorFormat(this.template.querySelector('lightning-input-rich-text'), 'size', event.target.value, this.savedRange);
    }

    // Called before a toolbar box takes the focus away from the text.
    handleRememberSelection() {
        const now = currentSelection();
        // Only a selection of some text replaces the one remembered from the last click or key in the text.
        if (now && String(now)) {
            this.savedRange = now;
        }
    }

    // The two boxes show the font and size of the text at the cursor.
    handleShowFormat(event) {
        if (!isFromEditorText(event)) {
            return;
        }
        this.savedRange = currentSelection();
        const format = editorFormatAtCursor(this.template.querySelector('lightning-input-rich-text'));
        ['font', 'size'].forEach(name => {
            const box = this.template.querySelector(`select[name="${name}"]`);
            if (box) {
                box.value = format[name];
            }
        });
    }

    async handleAddLink() {
        this.handleRememberSelection();
        const range = this.savedRange;
        const address = await LightningPrompt.open({ label: 'Add link', message: 'Web address for the selected text' });
        const link = (address || '').trim();
        if (link) {
            const url = /^(https?:|mailto:|tel:|[/]|[{]!)/i.test(link) ? link : 'https://' + link;
            const editor = this.template.querySelector('lightning-input-rich-text');
            // The closing prompt gives the focus back to its button: wait for that before returning to the text.
            await new Promise(resolve => { setTimeout(resolve, 500); }); // eslint-disable-line @lwc/lwc/no-async-operation
            await formatSelection(this.template.querySelector('lightning-input-rich-text'), range, { link: url });
        }
    }
}