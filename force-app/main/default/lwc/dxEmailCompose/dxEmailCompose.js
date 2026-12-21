import { LightningElement, api } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
import { encodeDefaultFieldValues } from 'lightning/pageReferenceUtils';
import { logError, reason } from 'c/dxError';
import getComposeInfo from '@salesforce/apex/DxEmailController.getComposeInfo';
import renderTemplate from '@salesforce/apex/DxEmailController.renderTemplate';
import sendEmail from '@salesforce/apex/DxEmailController.send';

const ADDRESS = /^[^\s@<>(),;:"[\]]+@[^\s@<>(),;:"[\]]+\.[^\s@<>(),;:"[\]]+$/;
const FIELDS = [{ key: 'to', label: 'To' }, { key: 'cc', label: 'Cc' }];

const escapeHtml = text => String(text || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\r?\n/g, '<br>');

// The compose window of the runtime panel: emails the generated PDF. The server checks everything again.
// Events: cancel (close it), sent (detail: recipients, activitySaved, warning).
export default class DxEmailCompose extends NavigationMixin(LightningElement) {
    @api recordId;
    @api documentId;
    @api templateId;
    // the standard composer does not work on Experience Cloud sites
    @api hideStandardComposer = false;

    info;
    loading = true;
    sending = false;
    error;
    recipients = { to: [], cc: [] };
    pending = { to: '', cc: '' };
    subject = '';
    message = '';
    emailTemplateId = '';
    saveActivity = true;
    copyMe = false;
    templateSeq = 0;

    connectedCallback() {
        getComposeInfo({ recordId: this.recordId, documentId: this.documentId, templateId: this.templateId })
            .then(info => {
                this.info = info;
                this.subject = info.subject || '';
                this.message = info.message || '';
                this.loading = false;
            })
            .catch(error => {
                this.loading = false;
                this.error = logError('dxEmailCompose', 'open the email window', error, { recordId: this.recordId });
            });
    }

    // ---- state the page reads -----------------------------------------------------------------------------------

    get blockedReason() {
        if (!this.info) {
            return undefined;
        }
        if (!this.info.allowed) {
            return this.info.reason;
        }
        return this.info.tooLarge ? 'This PDF is too large to email. Download it and share it another way.' : undefined;
    }

    get showForm() {
        return !!this.info && !this.blockedReason;
    }

    get recipientFields() {
        return FIELDS.map(field => ({
            ...field,
            pending: this.pending[field.key],
            hasChips: this.recipients[field.key].length > 0,
            chips: this.recipients[field.key].map(r => ({ ...r, key: field.key + r.email, removeTitle: `Remove ${r.label}` }))
        }));
    }

    get suggestions() {
        const used = new Set([...this.recipients.to, ...this.recipients.cc].map(r => r.email.toLowerCase()));
        return ((this.info && this.info.suggestions) || [])
            .filter(s => !used.has(s.email.toLowerCase()))
            .map(s => ({
                ...s,
                label: s.optedOut ? `${s.name} has opted out of email` : `+ ${s.name}${s.detail ? ` (${s.detail})` : ''}`,
                ccLabel: `Cc ${s.name}`
            }));
    }

    get hasSuggestions() {
        return this.suggestions.length > 0;
    }

    get hasEmailTemplates() {
        return !!(this.info && this.info.emailTemplates && this.info.emailTemplates.length);
    }

    get emailTemplateOptions() {
        return [{ label: 'None', value: '' }, ...this.info.emailTemplates.map(t => ({ label: t.name, value: t.id }))];
    }

    get fileSizeLabel() {
        const size = this.info && this.info.fileSize;
        if (!size) {
            return '';
        }
        return size < 1048576 ? `${Math.max(1, Math.round(size / 1024))} KB` : `${(size / 1048576).toFixed(1)} MB`;
    }

    get sendLabel() {
        if (this.sending) {
            return 'Sending…';
        }
        return this.error ? 'Try again' : 'Send';
    }

    get showStandardComposer() {
        return !this.hideStandardComposer && !!this.info && this.info.allowed;
    }

    // ---- recipients ---------------------------------------------------------------------------------------------

    addRecipient(field, email, label) {
        const all = [...this.recipients.to, ...this.recipients.cc];
        if (all.some(r => r.email.toLowerCase() === email.toLowerCase())) {
            return true;
        }
        if (all.length >= this.info.maxRecipients) {
            this.error = `You can send to ${this.info.maxRecipients} addresses at most.`;
            return false;
        }
        this.recipients = { ...this.recipients, [field]: [...this.recipients[field], { email, label: label || email }] };
        return true;
    }

    // Turns what was typed into chips. False when something could not be added; that text then stays to be corrected.
    commit(field) {
        const wrong = this.pending[field]
            .split(/[,;\s]+/)
            .filter(part => part)
            .filter(part => !ADDRESS.test(part) || !this.addRecipient(field, part));
        this.pending = { ...this.pending, [field]: wrong.join(', ') };
        const invalid = wrong.find(part => !ADDRESS.test(part));
        if (invalid) {
            this.error = `Check the address "${invalid}" in ${field === 'to' ? 'To' : 'Cc'}.`;
        }
        return wrong.length === 0;
    }

    handleTyped(event) {
        const field = event.target.dataset.field;
        this.pending = { ...this.pending, [field]: event.detail.value };
    }

    handleKey(event) {
        if (event.key === 'Enter' || event.key === ',' || event.key === ';') {
            event.preventDefault();
            this.error = undefined;
            this.commit(event.target.dataset.field);
        }
    }

    handleLeave(event) {
        this.commit(event.target.dataset.field);
    }

    handleRemove(event) {
        const { field, email } = event.currentTarget.dataset;
        this.recipients = { ...this.recipients, [field]: this.recipients[field].filter(r => r.email !== email) };
    }

    // Each suggested person can be added to To or to Cc.
    handleSuggestion(event) {
        const { email, field } = event.currentTarget.dataset;
        const person = this.info.suggestions.find(s => s.email === email);
        if (person && !person.optedOut) {
            this.error = undefined;
            this.addRecipient(field, person.email, person.name);
        }
    }

    // ---- the message --------------------------------------------------------------------------------------------

    handleSubject(event) {
        this.subject = event.detail.value;
    }

    handleMessage(event) {
        this.message = event.detail.value;
    }

    handleEmailTemplate(event) {
        const id = event.detail.value;
        this.emailTemplateId = id;
        const seq = ++this.templateSeq;
        if (!id) {
            this.subject = this.info.subject || '';
            this.message = this.info.message || '';
            return;
        }
        const first = this.recipients.to[0];
        const person = first && (this.info.suggestions || []).find(s => s.email === first.email);
        renderTemplate({ emailTemplateId: id, recordId: this.recordId, contactId: (person && person.contactId) || null })
            .then(result => {
                if (seq === this.templateSeq) {
                    this.subject = result.subject || this.subject;
                    this.message = result.message || this.message;
                }
            })
            .catch(error => {
                this.error = reason(error);
            });
    }

    handleSaveActivity(event) {
        this.saveActivity = event.target.checked;
    }

    handleCopyMe(event) {
        this.copyMe = event.target.checked;
    }

    // ---- sending ------------------------------------------------------------------------------------------------

    handleSend() {
        if (this.sending) {
            return;
        }
        this.error = undefined;
        const toOk = this.commit('to');
        const ccOk = this.commit('cc');
        if (!toOk || !ccOk) {
            return;
        }
        if (!this.recipients.to.length) {
            this.error = 'Add at least one address in To.';
            return;
        }
        if (!this.subject.trim()) {
            this.error = 'Enter a subject.';
            return;
        }
        this.sending = true;
        const request = {
            recordId: this.recordId,
            documentId: this.documentId,
            toAddresses: this.recipients.to.map(r => r.email),
            ccAddresses: this.recipients.cc.map(r => r.email),
            subject: this.subject,
            message: this.message,
            saveActivity: !!this.info.canSaveActivity && this.saveActivity,
            copyMe: this.copyMe
        };
        sendEmail({ requestJson: JSON.stringify(request) })
            .then(result => {
                this.sending = false;
                if (!result.sent) {
                    this.error = result.error;
                    return;
                }
                this.dispatchEvent(new CustomEvent('sent', {
                    detail: { recipients: result.recipients, activitySaved: result.activitySaved, warning: result.warning }
                }));
            })
            .catch(error => {
                this.sending = false;
                // no answer: the email may or may not have gone
                this.error = `${logError('dxEmailCompose', 'send the email', error, { recordId: this.recordId })} Check your activity before trying again.`;
            });
    }

    handleCancel() {
        this.dispatchEvent(new CustomEvent('cancel'));
    }

    handleStandardComposer() {
        this[NavigationMixin.Navigate]({
            type: 'standard__quickAction',
            attributes: { apiName: 'Global.SendEmail' },
            state: {
                recordId: this.recordId,
                defaultFieldValues: encodeDefaultFieldValues({ Subject: this.subject, HtmlBody: escapeHtml(this.message) })
            }
        });
    }
}
