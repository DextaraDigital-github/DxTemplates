import { createElement } from 'lwc';
import DxcTemplateDrawer from 'c/dxcTemplateDrawer';
import getCurrentTemplates from '@salesforce/apex/DxcCanvasController.getCurrentTemplates';
import { exportTemplates, importTemplates, readFileText } from 'c/dxcTemplateTransfer';

jest.mock('@salesforce/apex/DxcCanvasController.getCurrentTemplates', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('c/dxcTemplateTransfer', () => ({
    __esModule: true,
    exportTemplates: jest.fn(),
    importTemplates: jest.fn(),
    readFileText: jest.fn()
}), { virtual: true });

const flush = () => Promise.resolve().then(() => Promise.resolve()).then(() => Promise.resolve()).then(() => Promise.resolve()).then(() => Promise.resolve());
const templates = [
    { id: 'T2', name: 'Grant', relatedTo: 'Account', versionNumber: 2, active: false },
    { id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1, active: true },
    { id: 'T3', name: 'Quote', relatedTo: 'Opportunity', versionNumber: 1, active: true },
    { id: 'T4', name: 'Claim', relatedTo: 'Case', versionNumber: 1, active: false }
];
const find = (element, selector) => element.shadowRoot.querySelector(selector);
const findAll = (element, selector) => [...element.shadowRoot.querySelectorAll(selector)];
const names = element => findAll(element, '.row .name').map(node => node.textContent);

async function openDrawer(currentId = 'T1') {
    const element = createElement('c-dxc-template-drawer', { is: DxcTemplateDrawer });
    element.templates = templates;
    element.currentId = currentId;
    element.open = true;
    document.body.appendChild(element);
    await flush();
    return element;
}

describe('c-dxc-template-drawer', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('renders nothing while closed', async () => {
        const element = createElement('c-dxc-template-drawer', { is: DxcTemplateDrawer });
        element.templates = templates;
        document.body.appendChild(element);
        await flush();
        expect(find(element, '.drawer')).toBeNull();
    });

    it('lists templates by name with version and status badge, the object, the current one highlighted, and the count', async () => {
        const element = await openDrawer('T1');
        expect(names(element)).toEqual(['Claim', 'Grant', 'Grant', 'Quote']);
        const rows = findAll(element, '.row');
        expect(rows[1].textContent).toContain('v2 Draft');
        expect(rows[2].textContent).toContain('v1 Active');
        expect(rows[1].querySelector('.object').textContent).toBe('Account');
        expect(rows.map(row => row.classList.contains('current'))).toEqual([false, false, true, false]);
        expect(find(element, '.count').textContent).toBe('4 of 4 templates');
        expect(find(element, '.title').textContent).toBe('Templates');
    });

    it('filters as you type by template or object name and shows an empty message', async () => {
        const element = await openDrawer();
        const search = find(element, 'lightning-input.search');
        search.dispatchEvent(new CustomEvent('change', { detail: { value: 'opp' } }));
        await flush();
        expect(names(element)).toEqual(['Quote']);
        expect(find(element, '.count').textContent).toBe('1 of 4 templates');
        search.dispatchEvent(new CustomEvent('change', { detail: { value: 'gran' } }));
        await flush();
        expect(names(element)).toEqual(['Grant', 'Grant']);
        search.dispatchEvent(new CustomEvent('change', { detail: { value: 'zzz' } }));
        await flush();
        expect(find(element, '.empty').textContent).toContain('No templates match');
    });

    it('filters by Active and Draft with chips', async () => {
        const element = await openDrawer();
        const chip = value => findAll(element, '.chip').find(node => node.dataset.value === value);
        expect(chip('all').classList.contains('chip-on')).toBe(true);
        chip('active').click();
        await flush();
        expect(names(element)).toEqual(['Grant', 'Quote']);
        chip('draft').click();
        await flush();
        expect(names(element)).toEqual(['Claim', 'Grant']);
        expect(chip('draft').getAttribute('aria-pressed')).toBe('true');
    });

    it('sorts by name, recently changed (newest first) and object from the sort menu, and closes the menu', async () => {
        const element = await openDrawer();
        expect(find(element, '.sort-menu')).toBeNull();
        find(element, 'c-dxc-icon-button.sort').shadowRoot.querySelector('button').click();
        await flush();
        const labels = findAll(element, '.sort-item').map(node => node.textContent);
        expect(labels).toEqual(['Name A-Z', 'Recently changed', 'Object']);
        findAll(element, '.sort-item')[2].click();
        await flush();
        expect(find(element, '.sort-menu')).toBeNull();
        expect(names(element)).toEqual(['Grant', 'Grant', 'Claim', 'Quote']);

        find(element, 'c-dxc-icon-button.sort').shadowRoot.querySelector('button').click();
        await flush();
        findAll(element, '.sort-item')[1].click();
        await flush();
        expect(names(element)[0]).toBe('Claim'); // T4 is the newest id when no change date is supplied
    });

    it('closes the sort menu on a click elsewhere in the drawer', async () => {
        const element = await openDrawer();
        find(element, 'c-dxc-icon-button.sort').shadowRoot.querySelector('button').click();
        await flush();
        expect(find(element, '.sort-menu')).not.toBeNull();
        find(element, '.list').click();
        await flush();
        expect(find(element, '.sort-menu')).toBeNull();
    });

    it('tells the canvas what was chosen: row, close, scrim, New and Full list', async () => {
        const element = await openDrawer();
        const events = [];
        ['select', 'close', 'new', 'full'].forEach(name => element.addEventListener(name, event => events.push([name, event.detail])));
        findAll(element, '.row')[0].click();
        find(element, 'c-dxc-icon-button.close').shadowRoot.querySelector('button').click();
        find(element, '.scrim').click();
        find(element, 'c-dxc-icon-button.new').shadowRoot.querySelector('button').click();
        find(element, '.full-list').click();
        expect(events).toEqual([['select', { id: 'T4' }], ['close', null], ['close', null], ['new', null], ['full', null]]);
    });

    it('has hover texts on the icon buttons and has the Export hover text', async () => {
        const element = await openDrawer('');
        expect(find(element, 'c-dxc-icon-button.close').tooltip).toBeTruthy();
        expect(find(element, 'c-dxc-icon-button.sort').tooltip).toBe('Sort the list');
        expect(find(element, 'c-dxc-icon-button.new').tooltip).toBe('Create a new template');
        expect(find(element, 'c-dxc-icon-button.import').tooltip).toBeTruthy();
        expect(find(element, 'c-dxc-icon-button.export').disabled).toBe(false);
        expect(find(element, 'c-dxc-icon-button.export').tooltip).toBe('Choose templates to export');
    });

    const startExport = async element => {
        find(element, 'c-dxc-icon-button.export').shadowRoot.querySelector('button').click();
        await flush();
    };
    const rowFor = (element, id) => find(element, `.row[data-id="${id}"]`);

    it('enters export mode with the current template ticked, and Cancel and Esc leave it', async () => {
        const element = await openDrawer('T1');
        await startExport(element);
        expect(find(element, '.export-bar')).not.toBeNull();
        expect(rowFor(element, 'T1').getAttribute('aria-checked')).toBe('true');
        expect(rowFor(element, 'T3').getAttribute('aria-checked')).toBe('false');
        expect(find(element, '.export-run').label).toBe('Export 1 selected');
        find(element, '.export-cancel').click();
        await flush();
        expect(find(element, '.export-bar')).toBeNull();
        await startExport(element);
        find(element, '.drawer').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await flush();
        expect(find(element, '.export-bar')).toBeNull();
    });

    it('toggles a row instead of opening it in export mode and counts the selection', async () => {
        const element = await openDrawer('T1');
        const events = [];
        element.addEventListener('select', e => events.push(e.detail.id));
        await startExport(element);
        rowFor(element, 'T3').click();
        await flush();
        expect(events).toEqual([]);
        expect(find(element, '.export-run').label).toBe('Export 2 selected');
        rowFor(element, 'T1').click();
        rowFor(element, 'T3').click();
        await flush();
        expect(find(element, '.export-run').label).toBe('Export 0 selected');
        expect(find(element, '.export-run').disabled).toBe(true);
    });

    it('selects all on the filtered list, keeps the selection across filters, and exports the chosen ids', async () => {
        const element = await openDrawer('');
        await startExport(element);
        find(element, '.chip[data-value="active"]').click();
        await flush();
        expect(find(element, '.select-all span').textContent).toBe('Select all (2 shown)');
        const all = find(element, '.select-all-input');
        all.checked = true;
        all.dispatchEvent(new CustomEvent('change'));
        await flush();
        expect(find(element, '.export-run').label).toBe('Export 2 selected');
        find(element, '.chip[data-value="all"]').click();
        await flush();
        expect(find(element, '.export-run').label).toBe('Export 2 selected');
        exportTemplates.mockResolvedValue(undefined);
        find(element, '.export-run').click();
        await flush();
        expect(exportTemplates).toHaveBeenCalledWith(['T1', 'T3']);
        expect(find(element, '.export-bar')).toBeNull();
    });

    it('shows an export failure and stays in export mode', async () => {
        const element = await openDrawer('T1');
        await startExport(element);
        exportTemplates.mockRejectedValue({ body: { message: 'No access' } });
        find(element, '.export-run').click();
        await flush();
        expect(find(element, '.error').textContent).toBe('No access');
        expect(find(element, '.export-bar')).not.toBeNull();
    });

    it('imports a chosen file, shows the summary, refreshes the list through an event and can open the imported template', async () => {
        const element = await openDrawer();
        const file = { name: 'x.json' };
        readFileText.mockResolvedValue('{"Templates":[]}');
        importTemplates.mockResolvedValue({ summaryLines: ['Imported (version 1)', '1 section'], warnings: ['Check files'], imported: { id: 'T9' } });
        const newList = [...templates, { id: 'T9', name: 'Imported', relatedTo: 'Account', versionNumber: 1 }];
        getCurrentTemplates.mockResolvedValue(newList);
        const listed = jest.fn();
        const selected = jest.fn();
        element.addEventListener('listed', listed);
        element.addEventListener('select', selected);

        const input = find(element, '.import-file');
        Object.defineProperty(input, 'files', { configurable: true, value: [file] });
        input.dispatchEvent(new CustomEvent('change'));
        await flush();
        await flush();

        expect(readFileText).toHaveBeenCalledWith(file);
        expect(importTemplates).toHaveBeenCalledWith('{"Templates":[]}');
        expect(listed.mock.calls[0][0].detail.templates).toEqual(newList);
        expect(find(element, '.import-summary').textContent).toContain('Imported (version 1)');
        expect(find(element, '.warning').textContent).toBe('Check files');
        find(element, '.open-imported').click();
        expect(selected.mock.calls[0][0].detail).toEqual({ id: 'T9' });
    });

    it('shows an import failure and creates nothing', async () => {
        const element = await openDrawer();
        readFileText.mockResolvedValue('nope');
        importTemplates.mockRejectedValue(new Error('Data is not in JSON format. Please try again'));
        const input = find(element, '.import-file');
        Object.defineProperty(input, 'files', { configurable: true, value: [{}] });
        input.dispatchEvent(new CustomEvent('change'));
        await flush();
        await flush();
        expect(find(element, '.error').textContent).toBe('Data is not in JSON format. Please try again');
        expect(find(element, '.import-summary')).toBeNull();
    });

    it('starts with an empty search each time it opens', async () => {
        const element = await openDrawer();
        find(element, 'lightning-input.search').dispatchEvent(new CustomEvent('change', { detail: { value: 'quote' } }));
        await flush();
        element.open = false;
        await flush();
        element.open = true;
        await flush();
        expect(names(element)).toHaveLength(4);
    });
});

describe('c-dxc-template-drawer: docked', () => {
    it('has no dimming layer when docked beside the start screen, and has one otherwise', async () => {
        const element = createElement('c-dxc-template-drawer', { is: DxcTemplateDrawer });
        element.templates = templates;
        element.open = true;
        element.docked = true;
        document.body.appendChild(element);
        await Promise.resolve();
        expect(element.shadowRoot.querySelector('.scrim')).toBeNull();
        expect(element.shadowRoot.querySelector('.drawer')).not.toBeNull();
        element.docked = false;
        await Promise.resolve();
        expect(element.shadowRoot.querySelector('.scrim')).not.toBeNull();
        document.body.removeChild(element);
    });
});
