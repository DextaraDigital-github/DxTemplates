import { api } from 'lwc';
import LightningModal from 'lightning/modal';
import {
    CHART_TYPES, CUSTOM_PALETTE, LINE_POINTS, PALETTES, SERIES_COLORS, applyPalette, bars, compact, gauge, isRound, lines,
    readSettings, slices, writeSettings
} from './chartModel';

const CHECKS = ['combineSmall', 'showValueLabels', 'showPercentages', 'showTotal', 'showLegend', 'pageBreak'];

export default class DxcChartModal extends LightningModal {
    @api spec;
    @api categoryOptions = [];
    @api valueOptions = [];
    @api readOnly = false;

    settings = readSettings();

    connectedCallback() {
        this.settings = readSettings(this.spec);
    }

    get typeButtons() {
        return CHART_TYPES.map(item => ({
            ...item,
            title: `${item.label} chart`,
            className: item.value === this.settings.type ? 'type selected' : 'type',
            pressed: item.value === this.settings.type ? 'true' : 'false',
            isBar: item.value === 'horizontalBar',
            isColumn: item.value === 'verticalBar',
            isStacked: item.value === 'stackedBar',
            isDonut: item.value === 'donut',
            isPie: item.value === 'pie',
            isLine: item.value === 'line',
            isGauge: item.value === 'gauge'
        }));
    }

    get round() {
        return isRound(this.settings.type);
    }

    get isDonut() {
        return this.settings.type === 'donut';
    }

    get isGauge() {
        return this.settings.type === 'gauge';
    }

    get isLine() {
        return this.settings.type === 'line';
    }

    get oneValue() {
        return this.round || this.isGauge;
    }

    get grouped() {
        return !this.isGauge;
    }

    get groupLimitLabel() {
        return this.isLine ? `Maximum points (up to ${LINE_POINTS})` : 'Maximum groups (blank for all)';
    }

    get categoryLabel() {
        return this.round ? 'Sliced by' : 'Category';
    }

    get sortOptions() {
        return [
            { label: 'Category name', value: 'category' },
            { label: 'Value, largest first', value: 'valueDesc' },
            { label: 'Value, smallest first', value: 'valueAsc' }
        ];
    }

    get sliceLimitOptions() {
        return [2, 3, 4, 5, 6].map(count => ({ label: String(count), value: String(count) }));
    }

    get sliceLimit() {
        return String(Math.min(6, Math.max(2, Number(this.settings.maxGroups) || 6)));
    }

    get legendPositionOptions() {
        return [{ label: 'Below the chart', value: 'bottom' }, { label: 'Right of the chart', value: 'right' }];
    }

    get sizeOptions() {
        return [{ label: 'Medium', value: 'medium' }, { label: 'Large', value: 'large' }];
    }

    get singleValue() {
        return this.settings.series.length ? this.settings.series[0].field : '';
    }

    get selectedValues() {
        return this.settings.series.map(item => item.field);
    }

    get paletteOptions() {
        return [...PALETTES.map(({ label, value }) => ({ label, value })), { label: 'Custom', value: CUSTOM_PALETTE }];
    }

    get seriesColors() {
        return !this.oneValue;
    }

    get noSeries() {
        return !this.settings.series.length;
    }

    get seriesColorRows() {
        return this.settings.series.map((item, index) => ({
            field: item.field,
            label: item.label || item.field,
            color: String(item.color || SERIES_COLORS[index % SERIES_COLORS.length]).toLowerCase(),
            title: `Series colour for ${item.label || item.field}`
        }));
    }

    get sliceColorRows() {
        return this.settings.colors.map((color, index) => ({
            index,
            color: String(color).toLowerCase(),
            title: `Colour of slice ${index + 1}`
        }));
    }

    get incomplete() {
        if (this.isGauge) {
            return !this.settings.series.length || !(Number(this.settings.target) > 0);
        }
        return !this.settings.categoryField || !this.settings.series.length;
    }

    get incompleteText() {
        return this.isGauge ? 'Choose a value and a target, or no chart will print.'
            : 'Choose what to slice or group by and a value, or no chart will print.';
    }

    get gaugePreview() {
        return this.isGauge ? [{ key: 'gauge', ...gauge(this.settings) }] : [];
    }

    get linePreview() {
        return this.isLine ? lines(this.settings) : { paths: [], labels: [], names: [], legend: [] };
    }

    get showLegendOptions() {
        return !this.isGauge;
    }

    get hasLegend() {
        return !this.isGauge && this.settings.showLegend;
    }

    get gaugeColor() {
        return String(this.settings.colors[0]).toLowerCase();
    }

    get roundSlices() {
        return this.round ? slices(this.settings) : [];
    }

    get barPreview() {
        return this.round || this.isGauge || this.isLine ? { marks: [], names: [], legend: [] } : bars(this.settings);
    }

    get centreTotal() {
        const first = this.roundSlices[0];
        return this.isDonut && this.settings.showTotal && first ? compact(first.total) : '';
    }

    get legendItems() {
        if (this.isLine) {
            return this.linePreview.legend;
        }
        return this.round ? this.roundSlices : this.barPreview.legend;
    }

    get figureClass() {
        return `figure legend-${this.settings.legendPosition} size-${this.settings.size}`;
    }

    handleType(event) {
        this.settings = { ...this.settings, type: event.currentTarget.dataset.type };
    }

    handleChange(event) {
        const key = event.target.dataset.key;
        let value = event.detail && event.detail.value !== undefined ? event.detail.value : event.target.value;
        if (CHECKS.includes(key)) {
            value = Boolean(event.detail && event.detail.checked !== undefined ? event.detail.checked : event.target.checked);
        }
        this.settings = { ...this.settings, [key]: value };
    }

    handleValues(event) {
        const wanted = [].concat(event.detail.value || []).filter(Boolean);
        const known = new Map(this.settings.series.map(item => [item.field, item]));
        const next = {
            ...this.settings,
            series: wanted.map((field, index) => known.get(field) ||
                { field, label: field, color: SERIES_COLORS[index % SERIES_COLORS.length] })
        };
        // A ready palette colours the values in their order; a custom mix keeps what each value had.
        this.settings = next.palette === CUSTOM_PALETTE ? next : applyPalette(next, next.palette);
    }

    handlePalette(event) {
        this.settings = applyPalette(this.settings, event.detail.value);
    }

    handleSeriesColor(event) {
        const field = event.target.dataset.field;
        const color = event.target.value;
        this.settings = {
            ...this.settings,
            palette: CUSTOM_PALETTE,
            series: this.settings.series.map(item => (item.field === field ? { ...item, color } : item))
        };
    }

    handleSliceColor(event) {
        const index = Number(event.target.dataset.index);
        const color = event.target.value;
        this.settings = {
            ...this.settings,
            palette: CUSTOM_PALETTE,
            colors: this.settings.colors.map((old, i) => (i === index ? color : old))
        };
    }

    handleCancel() {
        this.close(undefined);
    }

    handleApply() {
        this.close(writeSettings(this.spec || {}, this.settings));
    }
}
