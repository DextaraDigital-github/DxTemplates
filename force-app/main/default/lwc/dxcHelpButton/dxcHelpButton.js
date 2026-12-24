// A help icon for the new builder. It opens the guide stored in the custom metadata record DxTemplates_PDFLink
// whose MasterLabel equals helpKey (for example "Canvas Builder"). Later context icons (table editor, section
// editor) reuse it with another helpKey. When the record is missing, has no link, or cannot be loaded, the icon is not shown.
import { LightningElement, api } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
import { getPDFLinks } from 'c/dxApexCache';

export default class DxcHelpButton extends NavigationMixin(LightningElement) {
    url = '';
    _helpKey = '';

    @api
    get helpKey() {
        return this._helpKey;
    }
    set helpKey(value) {
        this._helpKey = value;
        this.loadUrl();
    }

    async loadUrl() {
        const key = this._helpKey;
        let url = '';
        try {
            const links = await getPDFLinks();
            const link = Array.isArray(links) ? links.find((item) => item && item.MasterLabel === key) : null;
            url = link && typeof link.DxCPQ__Section_PDF_URL__c === 'string' ? link.DxCPQ__Section_PDF_URL__c.trim() : '';
        } catch (e) {
            url = ''; // no help link: the icon stays hidden, nothing else is affected
        }
        if (key === this._helpKey) {
            this.url = url;
        }
    }

    handleHelp = () => {
        if (!this.url) {
            return;
        }
        this[NavigationMixin.Navigate]({ type: 'standard__webPage', attributes: { url: this.url } });
    };
}
