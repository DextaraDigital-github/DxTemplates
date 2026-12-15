import { createElement } from 'lwc';
import DisplayRelatedObjectsData from 'c/displayRelatedObjectsData';
import getsectionData from '@salesforce/apex/DisplayRelatedObjects.getsectionData';

jest.mock('@salesforce/apex/DisplayRelatedObjects.getsectionData', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/LogHandler.createLog', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });

const flush = async () => {
    for (let i = 0; i < 15; i++) {
        // eslint-disable-next-line no-await-in-loop
        await Promise.resolve();
    }
};

// What DisplayRelatedObjects.getsectionData returns for a table grouped by stage with one record and a chart.
function sectionJson(overrides = {}) {
    return JSON.stringify({
        headers: ['Name', 'Amount'],
        rowWrapperList: [
            { type: 'Category', values: ['Prospecting'] },
            { type: 'Record', values: ['STRING', 'Deal 1', 'CURRENCY', 100] },
            { type: 'SubTotal', values: ['Empty', 100] },
            { type: 'Total', values: ['Empty', 100] }
        ],
        newPage: false, showSlNo: false, dateFormat: '564/', timeFormat: '124', numberFormat: '2', currencyFormat: '2',
        selGraphvalue: 'Amount', chartLabel: 'Chart', displayChart: true, chartNewPage: true, barChartColor: '#0077b6',
        headFontClr: '#000000', headBgClr: '#ffffff', headFontFam: 'Verdana, sans-serif', headFontSize: '10px',
        catFontClr: '#000000', catBgClr: '#ffffff', catFontFam: 'courier, monospace', catFontSize: '10px',
        ...overrides
    });
}

async function mount(json) {
    getsectionData.mockResolvedValue(json);
    const element = createElement('c-display-related-objects-data', { is: DisplayRelatedObjectsData });
    element.parentrecordid = '001ACCOUNT';
    element.templatesectionid = 'a01SECTION';
    document.body.appendChild(element);
    await flush();
    return element;
}

describe('c-display-related-objects-data', () => {
    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {});
    });

    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.restoreAllMocks();
        jest.clearAllMocks();
    });

    // The chart is drawn in the browser and its text was printed in the PDF engine's default (Times) whatever font
    // the section uses; it follows the font of the table header now.
    it('draws the chart in the font of the table header', async () => {
        const element = await mount(sectionJson());

        const chart = element.shadowRoot.querySelector('table.page-break');
        expect(chart).not.toBeNull();
        expect(chart.getAttribute('style')).toContain('font-family: Verdana, sans-serif');
    });

    it('shows the chart bars in the order of the groups, with their share of the total', async () => {
        const element = await mount(sectionJson());

        const titles = [...element.shadowRoot.querySelectorAll('.itemtitle')].map(e => e.textContent.trim());
        const shares = [...element.shadowRoot.querySelectorAll('.itemvalueout')].map(e => e.textContent.trim());
        expect(titles).toEqual(['PROSPECTING']);
        expect(shares).toEqual(['100%']);
    });

    // a bar of 100% plus its labels ran out of the chart into the next section of the PDF
    it('leaves room for the labels above a bar that holds the whole total', async () => {
        const element = await mount(sectionJson());

        expect(element.shadowRoot.querySelector('.itembar').getAttribute('style')).toContain('height :88%');
    });

    it('draws no chart when the section has none', async () => {
        const element = await mount(sectionJson({ displayChart: false }));

        expect(element.shadowRoot.querySelector('table.page-break')).toBeNull();
    });

    it('renders mixed-currency cells and per-currency subtotal/grand total lines without NaN, undefined, or [object Object]', async () => {
        const element = await mount(sectionJson({
            headers: ['Name', 'Probability', 'Amount'],
            showSlNo: true,
            displayChart: true,
            selGraphvalue: 'Amount',
            rowWrapperList: [
                { type: 'Category', values: ['Prospecting'] },
                { type: 'Record', values: ['STRING', 'Deal 1', 'PERCENT', 20, 'CURRENCY', 'USD 100.00'] },
                { type: 'Record', values: ['STRING', 'Deal 2', 'PERCENT', 30, 'CURRENCY', 'EUR 50.00'] },
                { type: 'Record', values: ['STRING', 'Deal 3', 'PERCENT', 10, 'CURRENCY', null] },
                { type: 'SubTotal', values: ['Empty', 60, ['EUR 50.00', 'USD 100.00']] },
                { type: 'Category', values: ['EmptyGroup'] },
                { type: 'Record', values: ['STRING', 'Deal 4', 'PERCENT', 5, 'CURRENCY', null] },
                { type: 'SubTotal', values: ['Empty', 5, []] },
                { type: 'Total', values: ['Empty', 65, ['EUR 50.00', 'USD 100.00']] }
            ]
        }));

        const shadowText = element.shadowRoot.textContent;
        const shadowHtml = element.shadowRoot.innerHTML;
        expect(shadowText).not.toContain('NaN');
        expect(shadowText).not.toContain('undefined');
        expect(shadowText).not.toContain('[object Object]');
        expect(shadowHtml).not.toContain('NaN');

        const headerTexts = [...element.shadowRoot.querySelectorAll('thead th')].map((th) => th.textContent.trim());
        expect(headerTexts).toEqual(['Sl No', 'Name', 'Probability', 'Amount']);

        const rows = [...element.shadowRoot.querySelectorAll('tbody tr')];
        // Row 1 (Deal 1), Row 2 (Deal 2), Row 3 (Deal 3), Row 4 (Sub Total)
        const deal1Tds = [...rows[1].querySelectorAll('td')];
        const deal2Tds = [...rows[2].querySelectorAll('td')];
        const deal3Tds = [...rows[3].querySelectorAll('td')];
        const deal1Cells = deal1Tds.map((td) => td.textContent.trim());
        const deal2Cells = deal2Tds.map((td) => td.textContent.trim());
        const deal3Cells = deal3Tds.map((td) => td.textContent.trim());
        expect(deal1Cells).toEqual(['1', 'Deal 1', '20', 'USD 100.00']);
        expect(deal2Cells).toEqual(['2', 'Deal 2', '30', 'EUR 50.00']);
        expect(deal3Cells).toEqual(['3', 'Deal 3', '10', '']);
        expect(deal1Tds[1].getAttribute('style')).not.toContain('white-space: nowrap');
        expect(deal1Tds[3].getAttribute('style')).toContain('white-space: nowrap');
        expect(deal2Tds[3].getAttribute('style')).toContain('white-space: nowrap');
        expect(deal3Tds[3].getAttribute('style')).not.toContain('white-space: nowrap');

        const subTotalTd = [...rows[4].querySelectorAll('td')].pop();
        const subTotalLines = subTotalTd.querySelectorAll('div');
        expect([...subTotalLines].map((d) => d.textContent.trim())).toEqual(['EUR 50.00', 'USD 100.00']);
        expect(subTotalTd.getAttribute('style')).toContain('white-space: nowrap');
        [...subTotalLines].forEach((d) => expect(d.getAttribute('style')).toContain('white-space: nowrap'));
        expect(rows[4].textContent).toContain('60.00');

        const emptySubTotalTd = [...rows[7].querySelectorAll('td')].pop();
        const emptySubTotalDivs = emptySubTotalTd.querySelectorAll('div');
        expect(emptySubTotalDivs).toHaveLength(0);
        expect(emptySubTotalTd.getAttribute('style')).not.toContain('white-space: nowrap');

        const grandTotalTd = [...rows[8].querySelectorAll('td')].pop();
        const grandTotalLines = grandTotalTd.querySelectorAll('div');
        expect([...grandTotalLines].map((d) => d.textContent.trim())).toEqual(['EUR 50.00', 'USD 100.00']);
        expect(grandTotalTd.getAttribute('style')).toContain('white-space: nowrap');
        [...grandTotalLines].forEach((d) => expect(d.getAttribute('style')).toContain('white-space: nowrap'));

        // Mixed currency chart is suppressed even if displayChart was true
        expect(element.shadowRoot.querySelector('table.page-break')).toBeNull();
    });

    it('keeps charts on non-currency columns in mixed-currency lists', async () => {
        const element = await mount(sectionJson({
            headers: ['Name', 'Probability', 'Amount'],
            showSlNo: false,
            displayChart: true,
            selGraphvalue: 'Probability',
            rowWrapperList: [
                { type: 'Category', values: ['Prospecting'] },
                { type: 'Record', values: ['STRING', 'Deal 1', 'PERCENT', 20, 'CURRENCY', 'USD 100.00'] },
                { type: 'Record', values: ['STRING', 'Deal 2', 'PERCENT', 30, 'CURRENCY', 'EUR 50.00'] },
                { type: 'SubTotal', values: ['Empty', 50, ['EUR 50.00', 'USD 100.00']] },
                { type: 'Total', values: ['Empty', 50, ['EUR 50.00', 'USD 100.00']] }
            ]
        }));

        const chart = element.shadowRoot.querySelector('table.page-break');
        expect(chart).not.toBeNull();
        expect(element.shadowRoot.querySelector('.itemvaluein').textContent.trim()).toBe('50');
        expect(element.shadowRoot.textContent).not.toContain('NaN');
    });

    it('renders the chart using element.numbers when totals are preformatted currency strings', async () => {
        const element = await mount(sectionJson({
            headers: ['Name', 'Amount'],
            showSlNo: true,
            displayChart: true,
            selGraphvalue: 'Amount',
            rowWrapperList: [
                { type: 'Category', values: ['Prospecting'] },
                { type: 'Record', values: ['STRING', 'Deal 1', 'CURRENCY', 'C$100.00'] },
                { type: 'SubTotal', values: ['Empty', 'C$100.00'], numbers: ['Empty', 100] },
                { type: 'Category', values: ['Closed'] },
                { type: 'Record', values: ['STRING', 'Deal 2', 'CURRENCY', 'C$300.00'] },
                { type: 'SubTotal', values: ['Empty', 'C$300.00'], numbers: ['Empty', 300] },
                { type: 'Total', values: ['Empty', 'C$400.00'], numbers: ['Empty', 400] }
            ]
        }));

        expect(element.shadowRoot.textContent).toContain('C$100.00');
        expect(element.shadowRoot.textContent).toContain('C$300.00');
        expect(element.shadowRoot.textContent).toContain('C$400.00');

        const chart = element.shadowRoot.querySelector('table.page-break');
        expect(chart).not.toBeNull();
        const titles = [...element.shadowRoot.querySelectorAll('.itemtitle')].map((el) => el.textContent.trim());
        const percents = [...element.shadowRoot.querySelectorAll('.itemvalueout')].map((el) => el.textContent.trim());
        const values = [...element.shadowRoot.querySelectorAll('.itemvaluein')].map((el) => el.textContent.trim());
        expect(titles).toEqual(['PROSPECTING', 'CLOSED']);
        expect(percents).toEqual(['25%', '75%']);
        // each bar prints its total with the currency, the same text as the table
        expect(values).toEqual(['C$100.00', 'C$300.00']);
    });

    it('still hides mixed-currency charts when element.numbers carries currency arrays', async () => {
        const element = await mount(sectionJson({
            headers: ['Name', 'Amount'],
            showSlNo: false,
            displayChart: true,
            selGraphvalue: 'Amount',
            rowWrapperList: [
                { type: 'Category', values: ['Prospecting'] },
                { type: 'Record', values: ['STRING', 'Deal 1', 'CURRENCY', 'USD 100.00'] },
                { type: 'Record', values: ['STRING', 'Deal 2', 'CURRENCY', 'EUR 50.00'] },
                { type: 'SubTotal', values: ['Empty', ['EUR 50.00', 'USD 100.00']], numbers: ['Empty', ['EUR 50.00', 'USD 100.00']] },
                { type: 'Total', values: ['Empty', ['EUR 50.00', 'USD 100.00']], numbers: ['Empty', ['EUR 50.00', 'USD 100.00']] }
            ]
        }));

        expect(element.shadowRoot.querySelector('table.page-break')).toBeNull();
    });

    it('adds white-space: nowrap only to formatted currency and currency total cells from saved settings', async () => {
        const element = await mount(sectionJson({
            headers: ['Name', 'Probability', 'Amount'],
            showSlNo: true,
            displayChart: false,
            rowWrapperList: [
                { type: 'Category', values: ['Prospecting'] },
                { type: 'Record', values: ['STRING', 'Deal 1', 'PERCENT', 20, 'CURRENCY', '€2,000,000.00'] },
                { type: 'Record', values: ['STRING', 'Deal 2', 'PERCENT', 30, 'CURRENCY', null] },
                { type: 'SubTotal', values: ['Empty', 50, '€2,000,000.00'], numbers: ['Empty', 50, 2000000] },
                { type: 'Total', values: ['Empty', 50, '€2,000,000.00'], numbers: ['Empty', 50, 2000000] }
            ]
        }));

        const rows = [...element.shadowRoot.querySelectorAll('tbody tr')];
        const deal1Tds = [...rows[1].querySelectorAll('td')];
        const deal2Tds = [...rows[2].querySelectorAll('td')];
        const subTotalTds = [...rows[3].querySelectorAll('td')];
        const grandTotalTds = [...rows[4].querySelectorAll('td')];

        expect(deal1Tds[0].getAttribute('style')).not.toContain('white-space: nowrap');
        expect(deal1Tds[1].getAttribute('style')).not.toContain('white-space: nowrap');
        expect(deal1Tds[2].getAttribute('style')).not.toContain('white-space: nowrap');
        expect(deal1Tds[3].getAttribute('style')).toContain('white-space: nowrap');
        expect(deal2Tds[3].getAttribute('style')).not.toContain('white-space: nowrap');

        expect(subTotalTds[0].getAttribute('style')).not.toContain('white-space: nowrap');
        expect(subTotalTds[1].getAttribute('style')).not.toContain('white-space: nowrap');
        expect(subTotalTds[2].getAttribute('style')).toContain('white-space: nowrap');

        expect(grandTotalTds[0].getAttribute('style')).not.toContain('white-space: nowrap');
        expect(grandTotalTds[1].getAttribute('style')).not.toContain('white-space: nowrap');
        expect(grandTotalTds[2].getAttribute('style')).toContain('white-space: nowrap');
    });

    it('leaves single-currency cells without saved settings free of white-space: nowrap', async () => {
        const element = await mount(sectionJson({
            headers: ['Name', 'Amount'],
            showSlNo: false,
            displayChart: false,
            rowWrapperList: [
                { type: 'Category', values: ['Prospecting'] },
                { type: 'Record', values: ['STRING', 'Deal 1', 'CURRENCY', 2000000] },
                { type: 'SubTotal', values: ['Empty', 2000000] },
                { type: 'Total', values: ['Empty', 2000000] }
            ]
        }));

        const allBodyTds = [...element.shadowRoot.querySelectorAll('tbody td')];
        allBodyTds.forEach((td) => {
            expect(td.getAttribute('style')).not.toContain('white-space: nowrap');
        });
    });
});

// A list that cannot be built used to leave a silent gap in the document.
describe('c-display-related-objects-data when the list cannot be built', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.restoreAllMocks();
        jest.clearAllMocks();
    });

    it.each([
        ['the server answers with nothing', () => getsectionData.mockResolvedValue('')],
        ['the call fails', () => getsectionData.mockRejectedValue({ body: { message: 'No access to Amount' } })]
    ])('puts a visible note in the document when %s', async (name, arrange) => {
        jest.spyOn(console, 'error').mockImplementation(() => {});
        arrange();
        const element = createElement('c-display-related-objects-data', { is: DisplayRelatedObjectsData });
        element.parentrecordid = '001ACCOUNT';
        element.templatesectionid = 'a01SECTION';
        element.index = 3;
        const content = jest.fn();
        element.addEventListener('childcontent', content);
        document.body.appendChild(element);
        await flush();

        expect(content).toHaveBeenCalled();
        expect(content.mock.calls[0][0].detail.content.textContent).toContain('This section could not be generated');
        expect(console.error.mock.calls[0][0]).toContain('displayRelatedObjectsData | load related list failed');
    });
});
