import { createElement } from 'lwc';
import DxcStartScreen from 'c/dxcStartScreen';

const flush = () => Promise.resolve().then(() => Promise.resolve());
const templates = [
    { id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1, active: true, lastModified: '2026-12-01T10:00:00.000Z' },
    { id: 'T2', name: 'Quote', relatedTo: 'Opportunity', versionNumber: 2, active: false, lastModified: '2026-12-10T10:00:00.000Z' },
    { id: 'T3', name: 'Claim', relatedTo: 'Case', versionNumber: 1, active: false, lastModified: '2026-12-05T10:00:00.000Z' }
];
async function make(props) {
    const element = createElement('c-dxc-start-screen', { is: DxcStartScreen });
    Object.assign(element, props);
    document.body.appendChild(element);
    await flush();
    return element;
}
const cardNames = element => [...element.shadowRoot.querySelectorAll('.card .name')].map(n => n.textContent);

describe('c-dxc-start-screen', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
    });

    it('shows the hint and the cards of the recently opened templates in that order', async () => {
        const element = await make({ templates, recentIds: ['T3', 'gone', 'T1'] });
        expect(element.shadowRoot.querySelector('.hint').textContent).toBe('Pick a template on the left to start designing');
        expect(element.shadowRoot.querySelector('.recent-heading').textContent).toBe('Recent templates');
        expect(cardNames(element)).toEqual(['Claim', 'Grant']);
        const first = element.shadowRoot.querySelector('.card');
        expect(first.textContent).toContain('v1 Draft');
        expect(first.textContent).toContain('Case');
        expect(first.textContent).toContain('Last changed');
    });

    it('falls back to the most recently changed templates when there is no history', async () => {
        const element = await make({ templates, recentIds: [] });
        expect(element.shadowRoot.querySelector('.recent-heading').textContent).toBe('Recently changed templates');
        expect(cardNames(element)).toEqual(['Quote', 'Claim', 'Grant']);
    });

    it('keeps at most 6 cards', async () => {
        const many = Array.from({ length: 9 }, (v, i) => ({ id: `X${i}`, name: `N${i}`, versionNumber: 1, lastModified: `2026-12-0${i + 1}T00:00:00.000Z` }));
        const element = await make({ templates: many, recentIds: [] });
        expect(cardNames(element)).toHaveLength(6);
    });

    it('reports New, Import and a clicked card as events', async () => {
        const element = await make({ templates, recentIds: [] });
        const onNew = jest.fn();
        const onImport = jest.fn();
        const onSelect = jest.fn();
        element.addEventListener('new', onNew);
        element.addEventListener('import', onImport);
        element.addEventListener('select', onSelect);
        element.shadowRoot.querySelector('c-dxc-icon-button.new').click();
        element.shadowRoot.querySelector('c-dxc-icon-button.import').click();
        element.shadowRoot.querySelector('.card').click();
        expect(onNew).toHaveBeenCalledTimes(1);
        expect(onImport).toHaveBeenCalledTimes(1);
        expect(onSelect.mock.calls[0][0].detail).toEqual({ id: 'T2' });
    });
});
