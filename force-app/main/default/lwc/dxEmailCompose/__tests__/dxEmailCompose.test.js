import { createElement } from 'lwc';
import DxEmailCompose from 'c/dxEmailCompose';
import getComposeInfo from '@salesforce/apex/DxEmailController.getComposeInfo';
import renderTemplate from '@salesforce/apex/DxEmailController.renderTemplate';
import sendEmail from '@salesforce/apex/DxEmailController.send';

jest.mock('@salesforce/apex/DxEmailController.getComposeInfo', () => ({ default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxEmailController.renderTemplate', () => ({ default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxEmailController.send', () => ({ default: jest.fn() }), { virtual: true });
jest.mock('c/dxError', () => ({ logError: jest.fn(() => 'No connection.'), reason: jest.fn(() => 'why') }), { virtual: true });

const flush = () => new Promise(resolve => setTimeout(resolve, 0));
const info = overrides => ({
    allowed: true, senderName: 'Priya', senderEmail: 'priya@example.com', fileName: 'Proposal.pdf', fileSize: 219136, tooLarge: false,
    subject: 'Proposal for Acme', message: 'Hello', canSaveActivity: true, maxRecipients: 3,
    suggestions: [
        { contactId: '003000000000001AAA', name: 'Ravi', email: 'ravi@acme.com', detail: 'Contact', optedOut: false },
        { name: 'John', email: 'john@acme.com', optedOut: true }
    ],
    emailTemplates: [{ id: '00X000000000001AAA', name: 'Follow up' }], ...overrides
});

async function open(overrides, properties) {
    getComposeInfo.mockResolvedValue(info(overrides));
    const element = createElement('c-dx-email-compose', { is: DxEmailCompose });
    Object.assign(element, { recordId: '001000000000001AAA', documentId: '069000000000001AAA' }, properties);
    document.body.appendChild(element);
    await flush();
    return element;
}

const q = (element, selector) => element.shadowRoot.querySelector(selector);
const all = (element, selector) => Array.from(element.shadowRoot.querySelectorAll(selector));
const input = (element, label) => all(element, 'lightning-input').find(i => i.label === label);
const type = (element, label, value) => input(element, label).dispatchEvent(new CustomEvent('change', { detail: { value } }));
const request = () => JSON.parse(sendEmail.mock.calls[0][0].requestJson);

describe('c-dx-email-compose', () => {
    beforeEach(() => {
        sendEmail.mockResolvedValue({ sent: true, recipients: ['ravi@acme.com'], activitySaved: true });
    });
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('starts with the subject, the sender and the attachment', async () => {
        const element = await open();
        expect(input(element, 'Subject').value).toBe('Proposal for Acme');
        expect(element.shadowRoot.textContent).toContain('priya@example.com');
        expect(element.shadowRoot.textContent).toContain('Proposal.pdf');
        expect(element.shadowRoot.textContent).toContain('214 KB');
    });

    it('sends what was chosen and typed, and tells the panel', async () => {
        const element = await open();
        const sent = jest.fn();
        element.addEventListener('sent', sent);
        q(element, 'button.dx-mail-add-to').click();
        type(element, 'Cc', 'typed@example.com');
        q(element, 'lightning-button.dx-mail-send').click();
        await flush();
        expect(request()).toMatchObject({
            toAddresses: ['ravi@acme.com'], ccAddresses: ['typed@example.com'], subject: 'Proposal for Acme', message: 'Hello', saveActivity: true, copyMe: false
        });
        expect(sent.mock.calls[0][0].detail.recipients).toEqual(['ravi@acme.com']);
    });

    it('does not send twice on a second click', async () => {
        const element = await open();
        q(element, 'button.dx-mail-add-to').click();
        const send = q(element, 'lightning-button.dx-mail-send');
        send.click();
        send.click();
        await flush();
        expect(sendEmail).toHaveBeenCalledTimes(1);
    });

    it('refuses a wrong address and an empty To without calling the server', async () => {
        const element = await open();
        q(element, 'lightning-button.dx-mail-send').click();
        await flush();
        expect(q(element, '[role="alert"]').textContent).toContain('at least one address');
        type(element, 'To', 'ravi@acme');
        q(element, 'lightning-button.dx-mail-send').click();
        await flush();
        expect(q(element, '[role="alert"]').textContent).toContain('Check the address "ravi@acme" in To.');
        expect(sendEmail).not.toHaveBeenCalled();
    });

    it('keeps to the recipient cap', async () => {
        const element = await open();
        type(element, 'To', 'a@x.com, b@x.com, c@x.com, d@x.com');
        q(element, 'lightning-button.dx-mail-send').click();
        await flush();
        expect(q(element, '[role="alert"]').textContent).toContain('3 addresses at most');
        expect(sendEmail).not.toHaveBeenCalled();
    });

    it('does not offer a contact who opted out', async () => {
        const element = await open();
        const john = all(element, 'button.dx-mail-add-to')[1];
        expect(john.disabled).toBe(true);
        expect(john.textContent).toContain('opted out');
    });

    it('keeps what was typed when the email is refused', async () => {
        sendEmail.mockResolvedValue({ sent: false, error: 'Sending email is turned off.' });
        const element = await open();
        q(element, 'button.dx-mail-add-to').click();
        q(element, 'lightning-button.dx-mail-send').click();
        await flush();
        expect(q(element, '[role="alert"]').textContent).toContain('turned off');
        expect(q(element, 'button.dx-mail-chip_on').textContent).toContain('Ravi');
        expect(q(element, 'lightning-button.dx-mail-send').label).toBe('Try again');
    });

    it('shows a message and no Send for a PDF that is too large', async () => {
        const element = await open({ tooLarge: true });
        expect(q(element, '[role="alert"]').textContent).toContain('too large to email');
        expect(q(element, 'lightning-button.dx-mail-send')).toBeNull();
    });

    it('shows the reason when the server does not allow it', async () => {
        const element = await open({ allowed: false, reason: 'Not available to you.' });
        expect(q(element, '[role="alert"]').textContent).toContain('Not available');
        expect(q(element, 'lightning-button.dx-mail-send')).toBeNull();
        expect(q(element, 'lightning-button.dx-mail-standard')).toBeNull();
    });

    it('fills subject and message from an email template', async () => {
        renderTemplate.mockResolvedValue({ subject: 'From template', message: 'Template text' });
        const element = await open();
        const pick = value => q(element, 'lightning-combobox').dispatchEvent(new CustomEvent('change', { detail: { value } }));
        pick('00X000000000001AAA');
        await flush();
        expect(q(element, 'lightning-textarea').value).toBe('Template text');
        pick('');
        await flush();
        expect(q(element, 'lightning-textarea').value).toBe('Hello');
    });

    it('offers the standard composer except on a site', async () => {
        const element = await open();
        expect(q(element, 'lightning-button.dx-mail-standard')).not.toBeNull();
        const onSite = await open({}, { hideStandardComposer: true });
        expect(q(onSite, 'lightning-button.dx-mail-standard')).toBeNull();
    });
});
