// The Template details and settings dialog: summary of the template, its versions, and actions (Properties, Page settings, Watermark, Save As, Activate/Deactivate, Delete).
import { createElement } from 'lwc';
import DxcTemplateDetails from 'c/dxcTemplateDetails';

const flush = () => Promise.resolve().then(() => Promise.resolve()).then(() => Promise.resolve());

const baseTemplate = {
    id: 'T1',
    name: 'Grant Agreement',
    description: 'Standard grant template',
    relatedTo: 'Account',
    versionNumber: 2,
    active: false,
    previouslyActive: false,
    processType: 'Apex class',
    processName: 'GrantDataHandler',
    classId: '01p000000000001',
    flowId: null,
    hasWatermark: true
};

const baseVersions = [
    { id: 'T1', versionNumber: 2, active: false, label: 'Version 2 · shown' },
    { id: 'T0', versionNumber: 1, active: true, label: 'Version 1 (active)' }
];

function openModal(props = {}) {
    const element = createElement('c-dxc-template-details', { is: DxcTemplateDetails });
    Object.assign(element, {
        templateInfo: baseTemplate,
        versions: baseVersions,
        whenProperties: jest.fn(),
        whenPageSettings: jest.fn(),
        whenWatermark: jest.fn(),
        whenClone: jest.fn(),
        whenActivate: jest.fn(),
        whenDelete: jest.fn(),
        whenSelectVersion: jest.fn()
    }, props);
    document.body.appendChild(element);
    return element;
}

const find = (element, selector) => element.shadowRoot.querySelector(selector);
const findAll = (element, selector) => [...element.shadowRoot.querySelectorAll(selector)];

describe('c-dxc-template-details', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('renders the template name as modal title and displays the read-only summary', async () => {
        const element = openModal();
        await flush();

        expect(find(element, 'lightning-modal-header').label).toBe('Grant Agreement');
        const text = element.shadowRoot.textContent;
        expect(text).toContain('Grant Agreement');
        expect(text).toContain('Standard grant template');
        expect(text).toContain('Account');
        expect(text).toContain('v2');
        expect(text).toContain('Draft');
        expect(text).toContain('Apex class');
        expect(text).toContain('GrantDataHandler');
        expect(text).toContain('Yes');
    });

    it('renders Flow details and Active status when configured', async () => {
        const element = openModal({
            templateInfo: {
                ...baseTemplate,
                active: true,
                previouslyActive: true,
                processType: 'Flow',
                processName: 'Quote_Values_Flow',
                classId: null,
                flowId: '300000000000001',
                hasWatermark: false
            }
        });
        await flush();

        const text = element.shadowRoot.textContent;
        expect(text).toContain('Active');
        expect(text).toContain('Flow');
        expect(text).toContain('Quote_Values_Flow');
        expect(text).toContain('No');
        expect(find(element, 'lightning-button.activate').label).toBe('Deactivate');
    });

    it.each([
        ['lightning-button.properties', 'whenProperties'],
        ['lightning-button.page-settings', 'whenPageSettings'],
        ['lightning-button.watermark', 'whenWatermark'],
        ['lightning-button.clone', 'whenClone'],
        ['lightning-button.activate', 'whenActivate']
    ])('calls %s handler %s and closes the dialog', async (selector, handlerName) => {
        const handler = jest.fn();
        const element = openModal({ [handlerName]: handler });
        const closed = jest.fn();
        element.addEventListener('modalclose', closed);
        await flush();
        find(element, selector).click();
        await flush();
        expect(handler).toHaveBeenCalledTimes(1);
        expect(closed).toHaveBeenCalledTimes(1);
    });

    it('calls whenSelectVersion when a version button is clicked and closes', async () => {
        const whenSelectVersion = jest.fn();
        const element = openModal({ whenSelectVersion });
        const closed = jest.fn();
        element.addEventListener('modalclose', closed);
        await flush();

        const v1Btn = findAll(element, 'lightning-button.version').find(b => b.dataset.id === 'T0');
        expect(v1Btn).not.toBeNull();
        v1Btn.click();
        await flush();

        expect(whenSelectVersion).toHaveBeenCalledWith('T0');
        expect(closed).toHaveBeenCalledTimes(1);
    });

    it('deletes only after confirmation, and cancels cleanly', async () => {
        const whenDelete = jest.fn();
        const element = openModal({ whenDelete });
        const closed = jest.fn();
        element.addEventListener('modalclose', closed);
        await flush();

        find(element, 'lightning-button.delete').click();
        await flush();
        expect(whenDelete).not.toHaveBeenCalled();
        expect(find(element, 'lightning-button.confirm-delete')).not.toBeNull();

        find(element, 'lightning-button.cancel-delete').click();
        await flush();
        expect(whenDelete).not.toHaveBeenCalled();
        expect(find(element, 'lightning-button.confirm-delete')).toBeNull();

        find(element, 'lightning-button.delete').click();
        await flush();
        find(element, 'lightning-button.confirm-delete').click();
        await flush();
        expect(whenDelete).toHaveBeenCalledTimes(1);
        expect(closed).toHaveBeenCalledTimes(1);
    });

    it('renders Actions first, then the 3-column details summary, then Versions', async () => {
        const element = openModal();
        await flush();

        const sections = findAll(element, 'lightning-modal-body > .details-section');
        expect(sections.map(s => s.dataset.section)).toEqual(['actions', 'details', 'versions']);
        expect(findAll(element, '.actions-grid lightning-button')).toHaveLength(6);
    });

    it('disables edit/delete actions when the template is active (locked)', async () => {
        const element = openModal({
            templateInfo: { ...baseTemplate, active: true, previouslyActive: true }
        });
        await flush();

        expect(find(element, 'lightning-button.delete').disabled).toBe(true);
        expect(find(element, 'lightning-button.activate').label).toBe('Deactivate');
        expect(find(element, 'lightning-button.activate').disabled).toBeFalsy();
        expect(find(element, 'lightning-button.clone').disabled).toBeFalsy();
    });

    it('shows the full template name as a hover title on summary details and version buttons', async () => {
        const longName = 'T'.repeat(80);
        const element = openModal({ templateInfo: { ...baseTemplate, name: longName } });
        await flush();

        const nameDd = element.shadowRoot.querySelector('dl.summary-grid dd');
        expect(nameDd.title).toBe(longName);
        expect(find(element, 'lightning-button.version').title).toBe('Version 2 · shown');
    });
});
