// PROOF OF CONCEPT: the popup of the canvas designer that shows the REAL PDF of the canvas layout for a chosen record. The PDF is made on the
// server (createPreview saves a Document, renderPreview prints it with the product's engine) and shown from memory.
// Learned in the browser: a popup cannot send an event to its opener ("parameter 1 is not of type Event"), so it calls a function it is given.
import { api } from 'lwc';
import LightningModal from 'lightning/modal';
import createPreviewForLanguage from '@salesforce/apex/DxcCanvasController.createPreviewForLanguage';
import renderPreview from '@salesforce/apex/DxcCanvasController.renderPreview';
import drawCharts from '@salesforce/apex/PdfChartService.drawCharts';

const reason = error => (error && error.body && error.body.message) || (error && error.message) || String(error);

export default class DxcCanvasPreview extends LightningModal {
    @api templateId;
    @api objectApiName;
    @api payloadJson; // the canvas layout as it was when the popup opened
    @api recordId; // the record used last time, if any
    @api previewLanguage;
    @api previewLanguageLabel;
    @api whenRecordChosen; // function of the canvas, told which record was chosen so that it is remembered for the next preview
    chosenId;
    url;
    note;
    error;
    busy = false;
    latest = 0; // number of the last request, so a slower earlier one does not replace its PDF

    connectedCallback() {
        this.chosenId = this.recordId;
        if (this.chosenId) {
            this.make();
        }
    }
    disconnectedCallback() {
        this.latest++;
        this.release();
    }

    handleRecord(event) {
        this.chosenId = event.detail.recordId;
        if (this.whenRecordChosen) {
            this.whenRecordChosen(this.chosenId);
        }
        this.release();
        this.error = undefined;
        if (this.chosenId) {
            this.make();
        }
    }

    @api hideLanguage = false;
    get showLanguage() {
        return !this.hideLanguage;
    }
    get displayLanguage() {
        return this.previewLanguageLabel || this.previewLanguage;
    }

    get makeDisabled() {
        return !this.chosenId || this.busy;
    }

    // Pie and donut charts are images, saved a few at a time before the PDF is built. A failure never stops the preview.
    async drawImageCharts(documentId) {
        try {
            let outcome;
            let calls = 0;
            do {
                // eslint-disable-next-line no-await-in-loop
                outcome = await drawCharts({ documentId });
                calls += 1;
            } while (outcome && outcome.remaining > 0 && outcome.drawn + outcome.failed > 0 && calls < 20);
        } catch {
            // the preview still prints, without those charts
        }
    }

    async make() {
        const request = ++this.latest;
        const started = Date.now();
        this.busy = true;
        this.error = undefined;
        try {
            const documentId = await createPreviewForLanguage({
                templateId: this.templateId,
                recordId: this.chosenId,
                payloadJson: this.payloadJson,
                previewLanguage: this.previewLanguage
            });
            await this.drawImageCharts(documentId);
            const base64 = await renderPreview({ documentId });
            if (request !== this.latest) {
                return;
            }
            const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
            this.release();
            this.url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
            this.note = `${Math.round(bytes.length / 1024)} KB, made in ${((Date.now() - started) / 1000).toFixed(1)} s`;
        } catch (e) {
            if (request === this.latest) {
                this.release();
                this.error = reason(e);
            }
        } finally {
            if (request === this.latest) {
                this.busy = false;
            }
        }
    }

    release() {
        if (this.url) {
            URL.revokeObjectURL(this.url);
            this.url = undefined;
        }
    }

    handleClose() {
        this.close();
    }
}
