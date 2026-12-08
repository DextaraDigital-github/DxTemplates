import { createElement } from 'lwc';
import DxcChartModal from 'c/dxcChartModal';
import { readSettings, sampleGroups, slices, writeSettings } from '../chartModel';

const flush = () => Promise.resolve();

describe('chart settings model', () => {
    it('keeps saved keys and one value for a donut', () => {
        const previous = { type: 'verticalBar', future: 'keep', series: [{ field: 'A' }, { field: 'B' }] };
        const next = writeSettings(previous, { ...readSettings(previous), type: 'donut' });
        expect(next.future).toBe('keep');
        expect(next.series).toEqual([{ field: 'A' }]);
        expect(next.maxGroups).toBe(6);
    });

    it('keeps the target of a gauge and limits a line to twelve points and four lines', () => {
        const series = ['A', 'B', 'C', 'D', 'E'].map(field => ({ field }));
        const line = writeSettings({}, { ...readSettings({ type: 'line', series }), maxGroups: 40 });
        expect([line.series.length, line.maxGroups]).toEqual([4, 12]);
        const dial = writeSettings({}, { ...readSettings({ type: 'gauge', series }), target: '5000' });
        expect([dial.series.length, dial.target]).toEqual([1, 5000]);
    });

    it('combines small slices into Others and never exceeds the limit', () => {
        const groups = sampleGroups({ ...readSettings({ type: 'pie' }), sortBy: 'valueDesc', maxGroups: 3 });
        expect(groups.map(item => item.label)).toEqual(['Hardware', 'Software', 'Others']);
        expect(groups.reduce((sum, item) => sum + item.value, 0)).toBe(100000);
        expect(slices(readSettings({ type: 'pie' })).length).toBeLessThanOrEqual(6);
    });
});

describe('c-dxc-chart-modal', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
    });

    it('shows seven chart types, switches settings and previews the choice', async () => {
        const element = createElement('c-dxc-chart-modal', { is: DxcChartModal });
        Object.assign(element, {
            spec: { type: 'verticalBar', categoryField: 'Family', series: [{ field: 'Amount' }] },
            categoryOptions: [{ label: 'Family', value: 'Family' }],
            valueOptions: [{ label: 'Amount', value: 'Amount' }]
        });
        document.body.appendChild(element);
        await flush();
        const root = element.shadowRoot;
        expect(root.querySelectorAll('button.type')).toHaveLength(7);
        expect(root.querySelectorAll('svg.chart rect').length).toBeGreaterThan(0);

        root.querySelector('button[data-type="donut"]').click();
        await flush();
        expect(root.querySelector('lightning-combobox.single-value')).not.toBeNull();
        expect(root.querySelectorAll('path.slice').length).toBeGreaterThan(1);
        expect(root.querySelector('text.total').textContent).toBe('100K');

        root.querySelector('button[data-type="gauge"]').click();
        await flush();
        expect(root.querySelector('lightning-input.target')).not.toBeNull();
        expect(root.querySelector('text.percent').textContent).toBe('80%');

        root.querySelector('button[data-type="line"]').click();
        await flush();
        expect(root.querySelectorAll('svg.chart polyline')).toHaveLength(1);
    });
});
