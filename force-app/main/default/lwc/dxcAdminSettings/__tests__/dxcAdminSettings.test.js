import { createElement } from 'lwc';
import DxcAdminSettings from 'c/dxcAdminSettings';
import getSettings from '@salesforce/apex/DxAdminController.getSettings';
import saveSettings from '@salesforce/apex/DxAdminController.saveSettings';
import getFieldOptions from '@salesforce/apex/DxAdminController.getFieldOptions';
import saveLanguageField from '@salesforce/apex/DxAdminController.saveLanguageField';
import removeLanguageField from '@salesforce/apex/DxAdminController.removeLanguageField';
import getFeatures from '@salesforce/apex/DxAdminController.getFeatures';
import listFonts from '@salesforce/apex/DxFontController.listFonts';
import getFontUsage from '@salesforce/apex/DxFontController.getFontUsage';
import getState from '@salesforce/apex/DxBuilderController.getState';
import enableForOrg from '@salesforce/apex/DxBuilderController.enableForOrg';
import LightningConfirm from 'lightning/confirm';

jest.mock('@salesforce/apex/DxAdminController.getSettings', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxAdminController.saveSettings', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxAdminController.getFieldOptions', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxAdminController.saveLanguageField', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxAdminController.removeLanguageField', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxAdminController.getFeatures', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxFontController.listFonts', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxFontController.getFontUsage', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxFontController.saveFont', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxFontController.deleteFont', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxFontController.getFontData', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxBuilderController.getState', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxBuilderController.enableForOrg', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('lightning/confirm', () => ({ __esModule: true, default: { open: jest.fn() } }), { virtual: true });

const settle = () => new Promise(resolve => setTimeout(resolve, 0));
const SETTINGS = {
    translationsEnabled: true, emailEnabled: false, preflightEnabled: true, saveAs: 'File', autoSave: true, cleanupAfterDays: null,
    languageFields: [{ objectName: 'Account', fieldName: 'Site' }],
    objectOptions: [{ label: 'Contact', value: 'Contact' }]
};

async function mount() {
    const element = createElement('c-dxc-admin-settings', { is: DxcAdminSettings });
    document.body.appendChild(element);
    await settle();
    return element;
}
const query = (element, selector) => element.shadowRoot.querySelector(selector);

describe('c-dxc-admin-settings', () => {
    beforeEach(() => {
        getSettings.mockResolvedValue(SETTINGS);
        saveSettings.mockResolvedValue();
        getFeatures.mockResolvedValue({ isAdmin: true });
        listFonts.mockResolvedValue([]);
        getFontUsage.mockResolvedValue({ complete: true, families: [] });
        getState.mockResolvedValue({ orgEnabled: false });
        enableForOrg.mockResolvedValue();
        LightningConfirm.open.mockResolvedValue(true);
    });
    afterEach(() => {
        while (document.body.firstChild) document.body.removeChild(document.body.firstChild);
        jest.clearAllMocks();
    });

    it('saves the switches and the cleanup age, empty meaning never', async () => {
        const element = await mount();
        expect(query(element, '.save').disabled).toBe(true);
        const toggle = query(element, '.translations');
        toggle.checked = false;
        toggle.dispatchEvent(new CustomEvent('change'));
        const days = query(element, '.cleanup');
        days.value = '90';
        days.dispatchEvent(new CustomEvent('change'));
        await settle();
        query(element, '.save').click();
        await settle();
        expect(JSON.parse(saveSettings.mock.calls[0][0].settingsJson)).toEqual({
            translationsEnabled: false, emailEnabled: false, preflightEnabled: true, saveAs: 'File', autoSave: true, cleanupAfterDays: 90
        });
        expect(query(element, '.saved')).not.toBeNull();

        days.value = '';
        days.dispatchEvent(new CustomEvent('change'));
        await settle();
        query(element, '.save').click();
        await settle();
        expect(JSON.parse(saveSettings.mock.calls[1][0].settingsJson).cleanupAfterDays).toBeNull();
    });

    it('disables Save again when a changed switch is put back to its original value', async () => {
        const element = await mount();
        const toggle = query(element, '.translations');
        const original = toggle.checked;
        toggle.checked = !original;
        toggle.dispatchEvent(new CustomEvent('change'));
        await settle();
        expect(query(element, '.save').disabled).toBe(false);
        toggle.checked = original;
        toggle.dispatchEvent(new CustomEvent('change'));
        await settle();
        expect(query(element, '.save').disabled).toBe(true);
    });
    it('warns beside the email switch that the sending domain must be verified', async () => {
        const element = await mount();
        const warning = query(element, '.email-warning');
        expect(query(element, '.email').nextElementSibling).toBe(warning);
        expect(warning.getAttribute('role')).toBe('note');
        expect(warning.textContent).toContain('DKIM Keys or Authorized Email Domains');
        expect(warning.textContent).toContain('never arrive');
        expect(query(element, '.email-warning lightning-icon').alternativeText).toBe('Warning');
        expect(query(element, '.email-warning lightning-icon').title).toBe('Warning');
    });

    it('refuses an age below one day', async () => {
        const element = await mount();
        const days = query(element, '.cleanup');
        days.value = '0';
        days.dispatchEvent(new CustomEvent('change'));
        await settle();
        query(element, '.save').click();
        await settle();
        expect(saveSettings).not.toHaveBeenCalled();
        expect(query(element, '[role="alert"]').textContent).toContain('never delete');
    });

    it('sets and removes the language field of an object', async () => {
        getFieldOptions.mockResolvedValue([{ label: 'Department', value: 'Department' }]);
        saveLanguageField.mockResolvedValue([{ objectName: 'Contact', fieldName: 'Department' }]);
        removeLanguageField.mockResolvedValue([]);
        const element = await mount();
        query(element, '.language-object').dispatchEvent(new CustomEvent('change', { detail: { value: 'Contact' } }));
        await settle();
        query(element, '.language-field').dispatchEvent(new CustomEvent('change', { detail: { value: 'Department' } }));
        await settle();
        query(element, '.set-language').click();
        await settle();
        expect(saveLanguageField).toHaveBeenCalledWith({ objectName: 'Contact', fieldName: 'Department' });
        expect(query(element, '.language-row').textContent).toContain('Department');
        query(element, '.remove-language').click();
        await settle();
        expect(removeLanguageField).toHaveBeenCalledWith({ objectName: 'Contact' });
        expect(query(element, '.language-row')).toBeNull();
    });

    it('switches to the inline Fonts library, keeps unsaved settings across Back to settings, and reports font changes on close', async () => {
        const element = await mount();
        const closed = jest.fn();
        element.addEventListener('modalclose', closed);

        const toggle = query(element, '.translations');
        toggle.checked = false;
        toggle.dispatchEvent(new CustomEvent('change'));
        const days = query(element, '.cleanup');
        days.value = '45';
        days.dispatchEvent(new CustomEvent('change'));
        await settle();

        const openFonts = query(element, '.open-fonts');
        expect(openFonts.disabled).toBe(false);
        openFonts.click();
        await settle();

        expect(closed).not.toHaveBeenCalled();
        expect(query(element, 'lightning-modal-header').label).toBe('Fonts');
        const library = query(element, 'c-dxc-font-library');
        expect(library).not.toBeNull();
        expect(library.inline).toBe(true);
        expect(library.closable).toBe(true);
        expect(library.backLabel).toBe('Back to settings');
        expect(library.backTooltip).toBe('Back to settings');
        expect(library.shadowRoot.querySelector('.library-title')).toBeNull();
        expect(library.shadowRoot.querySelector('.back-btn')).not.toBeNull();
        expect(library.shadowRoot.querySelector('.upload-btn')).not.toBeNull();

        library.dispatchEvent(new CustomEvent('fontschange'));
        query(element, '.back-to-settings').click();
        await settle();

        expect(closed).not.toHaveBeenCalled();
        expect(query(element, 'lightning-modal-header').label).toBe('Admin settings');
        expect(query(element, 'c-dxc-font-library')).toBeNull();
        expect(query(element, '.translations').checked).toBe(false);
        expect(query(element, '.cleanup').value).toBe(45);
        expect(query(element, '.save').disabled).toBe(false);

        query(element, '.close').click();
        expect(closed).toHaveBeenCalledTimes(1);
        expect(closed.mock.calls[0][0].detail).toEqual({ fontsChanged: true });
    });

    it('lays out the five titled blocks in the settings grid in reading order', async () => {
        const element = await mount();
        const grid = query(element, '.settings-grid');
        expect(grid).not.toBeNull();
        const titles = [...grid.querySelectorAll('.block > h2')].map(h => h.textContent);
        expect(titles).toEqual(['Features', 'Generated PDFs', 'Document language', 'Fonts', 'New template builder']);
    });

    it('enables the new template builder for the whole org after confirmation and reports it on close', async () => {
        const element = await mount();
        const closed = jest.fn();
        element.addEventListener('modalclose', closed);

        LightningConfirm.open.mockResolvedValueOnce(false);
        query(element, '.enable-new-builder').click();
        await settle();
        expect(enableForOrg).not.toHaveBeenCalled();

        LightningConfirm.open.mockResolvedValueOnce(true);
        query(element, '.enable-new-builder').click();
        await settle();
        expect(enableForOrg).toHaveBeenCalledTimes(1);
        expect(query(element, '.new-builder-status').textContent).toContain('Enabled for everyone');
        expect(query(element, '.enable-new-builder')).toBeNull();

        query(element, '.close').click();
        expect(closed.mock.calls[0][0].detail).toEqual({ newBuilderEnabled: true });
    });

    it('shows the enabled status without an enable button when already enabled for the org', async () => {
        getState.mockResolvedValue({ orgEnabled: true });
        const element = await mount();
        expect(query(element, '.new-builder-status').textContent).toContain('Enabled for everyone');
        expect(query(element, '.enable-new-builder')).toBeNull();
    });

    it('shows the server message when the settings are refused', async () => {
        getSettings.mockRejectedValue({ body: { message: 'Only a DxTemplates administrator can do this.' } });
        const element = await mount();
        expect(query(element, '[role="alert"]').textContent).toContain('administrator');
        expect(query(element, '.cleanup')).toBeNull();
    });
});
