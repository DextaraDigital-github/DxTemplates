// Chart settings (saved as dxChartV1) and the sample preview. The preview mirrors the geometry the PDF image uses.
export const SLICE_COLORS = ['#007CBA', '#C23934', '#61BD4F', '#EFB21E', '#9050E9', '#FF5B00'];
export const SERIES_COLORS = ['#007CBA', '#F28E2B', '#59A14F', '#E15759', '#B07AA1'];

// Ready colour sets. A chart saves the colour codes themselves, so the preview and the PDF always use the same ones.
const palette = (value, label, sliceColors, seriesColors = sliceColors) => ({ value, label, slices: sliceColors, series: seriesColors });
export const PALETTES = [
    palette('dxtemplates', 'DxTemplates', SLICE_COLORS, SERIES_COLORS),
    palette('default', 'Default', ['#1B96FF', '#16325C', '#76DED9', '#E69F00', '#E2CE7D', '#08A69E']),
    palette('brand', 'Brand', ['#2A76CA', '#0E2F56', '#89AEF8', '#1F5DA0', '#08182F', '#17457A']),
    palette('gray', 'Gray', ['#3E3E3C', '#969492', '#5C5A58', '#C9C7C5', '#201F1E', '#B0ADAB']),
    palette('colorSafe', 'Colour safe', ['#FF800E', '#006BA4', '#ABABAB', '#595959', '#5F9ED1', '#C85200'])
];
export const CUSTOM_PALETTE = 'custom';

const sameColor = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
const uses = (set, colors, series) => colors.every((color, index) => sameColor(color, set.slices[index])) &&
    series.every((item, index) => !item.color || sameColor(item.color, set.series[index % set.series.length]));

// The palette the saved colours belong to; anything else is the customer's own mix.
function paletteName(saved, colors, series) {
    if (saved === CUSTOM_PALETTE) {
        return saved;
    }
    const match = PALETTES.find(set => set.value === saved && uses(set, colors, series)) ||
        PALETTES.find(set => uses(set, colors, series));
    return match ? match.value : CUSTOM_PALETTE;
}

export function applyPalette(settings, value) {
    const set = PALETTES.find(item => item.value === value);
    if (!set) {
        return { ...settings, palette: CUSTOM_PALETTE };
    }
    return {
        ...settings,
        palette: value,
        colors: [...set.slices],
        series: settings.series.map((item, index) => ({ ...item, color: set.series[index % set.series.length] }))
    };
}

export const CHART_TYPES = [
    { value: 'horizontalBar', label: 'Bar' },
    { value: 'verticalBar', label: 'Column' },
    { value: 'stackedBar', label: 'Stacked column' },
    { value: 'donut', label: 'Donut' },
    { value: 'pie', label: 'Pie' },
    { value: 'line', label: 'Line' },
    { value: 'gauge', label: 'Gauge' }
];

// The PDF image has room for twelve points and four lines.
export const LINE_POINTS = 12;
export const LINE_SERIES = 4;

export const isRound = type => type === 'pie' || type === 'donut';

export const chartTypeLabel = type => (CHART_TYPES.find(item => item.value === type) || CHART_TYPES[1]).label;

// Missing keys keep the behaviour charts had before these settings existed.
export function readSettings(spec = {}) {
    const type = spec.type || 'verticalBar';
    const saved = Array.isArray(spec.colors) ? spec.colors : [];
    const colors = SLICE_COLORS.map((color, index) => saved[index] || color);
    const series = (Array.isArray(spec.series) ? spec.series : []).filter(item => item && item.field).map(item => ({ ...item }));
    return {
        type,
        title: spec.title === undefined ? 'Chart' : spec.title,
        subtitle: spec.subtitle || '',
        footer: spec.footer || '',
        categoryField: spec.categoryField || '',
        series,
        sortBy: spec.sortBy || 'category',
        maxGroups: spec.maxGroups || null,
        target: spec.target || null,
        combineSmall: spec.combineSmall !== false,
        showValueLabels: spec.showValueLabels !== false,
        showPercentages: spec.showPercentages !== false,
        showTotal: spec.showTotal !== false,
        showLegend: spec.showLegend !== false,
        legendPosition: spec.legendPosition || 'bottom',
        colors,
        palette: paletteName(spec.palette, colors, series),
        size: spec.size === 'large' ? 'large' : 'medium',
        pageBreak: Boolean(spec.pageBreak)
    };
}

// Keeps every key already saved (including ones this screen does not know).
export function writeSettings(previous, settings) {
    const next = { ...previous, ...settings, version: 1, source: 'dynamicRows' };
    if (isRound(settings.type)) {
        next.series = settings.series.slice(0, 1);
        next.maxGroups = Math.min(6, Math.max(2, Number(settings.maxGroups) || 6));
    } else if (settings.type === 'gauge') {
        next.series = settings.series.slice(0, 1);
        next.target = Number(settings.target) > 0 ? Number(settings.target) : null;
    } else if (settings.type === 'line') {
        next.series = settings.series.slice(0, LINE_SERIES);
        next.maxGroups = Number(settings.maxGroups) > 0 ? Math.min(LINE_POINTS, Math.floor(Number(settings.maxGroups))) : null;
    } else {
        next.maxGroups = Number(settings.maxGroups) > 0 ? Math.floor(Number(settings.maxGroups)) : null;
    }
    return next;
}

const SAMPLE = [
    ['Hardware', 40000], ['Software', 25000], ['Services', 17000], ['Support', 11000],
    ['Training', 4000], ['Travel', 2000], ['Freight', 1000]
];

export function sampleGroups(settings) {
    let groups = SAMPLE.map(([label, value]) => ({ label, value }));
    if (settings.sortBy === 'valueAsc') {
        groups.sort((a, b) => a.value - b.value);
    } else if (settings.sortBy === 'valueDesc') {
        groups.sort((a, b) => b.value - a.value);
    } else {
        groups.sort((a, b) => a.label.localeCompare(b.label));
    }
    const round = isRound(settings.type);
    const total = groups.reduce((sum, item) => sum + item.value, 0);
    const max = round ? Math.min(6, Math.max(2, Number(settings.maxGroups) || 6)) : Number(settings.maxGroups) || 0;
    if (!round) {
        return max > 0 ? groups.slice(0, max) : groups;
    }
    let others = 0;
    if (settings.combineSmall) {
        others = groups.filter(item => item.value <= total * 0.03).reduce((sum, item) => sum + item.value, 0);
        groups = groups.filter(item => item.value > total * 0.03);
    }
    const room = others > 0 ? max - 1 : max;
    if (groups.length > room) {
        const keep = others > 0 ? room : max - 1;
        const kept = [...groups].sort((a, b) => b.value - a.value).slice(0, keep);
        others += groups.filter(item => !kept.includes(item)).reduce((sum, item) => sum + item.value, 0);
        groups = groups.filter(item => kept.includes(item));
    }
    return others > 0 ? [...groups, { label: 'Others', value: others }] : groups;
}

export function compact(value) {
    if (value >= 1000000) {
        return `${Number((value / 1000000).toFixed(1))}M`;
    }
    if (value >= 10000) {
        return `${Number((value / 1000).toFixed(1))}K`;
    }
    return String(Math.round(value));
}

const point = (radius, angle) => [300 + radius * Math.sin(angle), 180 - radius * Math.cos(angle)];
const at = coordinates => coordinates.map(number => number.toFixed(1)).join(' ');
const darkText = color => {
    const [r, g, b] = [1, 3, 5].map(start => parseInt(color.substr(start, 2), 16));
    return r * 0.299 + g * 0.587 + b * 0.114 > 140;
};

export function slices(settings) {
    const groups = sampleGroups(settings);
    const total = groups.reduce((sum, item) => sum + item.value, 0);
    const inner = settings.type === 'donut' ? 60 : 0;
    let before = 0;
    return groups.map((group, index) => {
        const start = (before / total) * Math.PI * 2;
        before += group.value;
        const end = (before / total) * Math.PI * 2;
        const share = group.value / total;
        const large = end - start > Math.PI ? 1 : 0;
        const hole = inner
            ? `L ${at(point(inner, end))} A ${inner} ${inner} 0 ${large} 0 ${at(point(inner, start))}`
            : 'L 300 180';
        const color = settings.colors[index % settings.colors.length];
        const text = settings.showPercentages ? `${Math.round(share * 100)}%`
            : settings.showValueLabels ? compact(group.value) : '';
        const inside = share >= 0.08;
        const [x, y] = point(inside ? (inner ? 99 : 94) : 160, (start + end) / 2);
        return {
            key: group.label,
            label: group.label,
            color,
            path: `M ${at(point(138, start))} A 138 138 0 ${large} 1 ${at(point(138, end))} ${hole} Z`,
            text: share >= 0.03 ? text : '',
            textX: x.toFixed(1),
            textY: y.toFixed(1),
            textColor: inside && !darkText(color) ? '#FFFFFF' : '#222222',
            swatch: `background-color: ${color}`,
            detail: [
                settings.showValueLabels ? group.value.toLocaleString('en-US') : '',
                settings.showPercentages ? `${Math.round(share * 100)}%` : ''
            ].filter(Boolean).join('  '),
            total
        };
    });
}

// Sample total of the gauge preview, against the target typed (or a sample one).
export function gauge(settings) {
    const total = SAMPLE.reduce((sum, item) => sum + item[1], 0);
    const target = Number(settings.target) > 0 ? Number(settings.target) : 125000;
    const share = total / target;
    const angle = Math.PI * Math.min(1, share);
    const end = [300 - 181 * Math.cos(angle), 280 - 181 * Math.sin(angle)];
    return {
        track: 'M 119 280 A 181 181 0 0 1 481 280',
        fill: `M 119 280 A 181 181 0 0 1 ${at(end)}`,
        color: settings.colors[0],
        percent: settings.showPercentages ? `${Math.round(share * 100)}%` : '',
        value: settings.showValueLabels ? compact(total) : '',
        low: settings.showValueLabels ? '0' : '',
        high: settings.showValueLabels ? compact(target) : ''
    };
}

export function lines(settings) {
    const groups = sampleGroups(settings).slice(0, LINE_POINTS);
    const series = (settings.series.length ? settings.series : [{ field: 'sample', label: 'Value' }])
        .slice(0, LINE_SERIES)
        .map((item, index) => ({ ...item, color: item.color || SERIES_COLORS[index % SERIES_COLORS.length] }));
    const column = 600 / groups.length;
    const largest = Math.max(...groups.map(group => group.value), 1);
    const x = index => (index + 0.5) * column;
    const y = value => 320 - (value / largest) * 270;
    const valueOf = (group, index) => group.value * [1, 0.6, 0.4, 0.3][index];
    return {
        paths: series.map((item, index) => ({
            key: item.field,
            color: item.color,
            points: groups.map((group, i) => `${x(i).toFixed(1)},${y(valueOf(group, index)).toFixed(1)}`).join(' ')
        })),
        labels: settings.showValueLabels && series.length === 1
            ? groups.map((group, i) => ({ key: group.label, x: x(i), y: y(group.value) - 18, text: compact(group.value) }))
            : [],
        names: groups.map((group, i) => ({ key: group.label, text: group.label, x: x(i), y: 346 })),
        legend: series.map(item => ({ key: item.field, label: item.label || item.field, swatch: `background-color: ${item.color}`, detail: '' }))
    };
}

export function bars(settings) {
    const groups = sampleGroups(settings);
    const series = (settings.series.length ? settings.series : [{ field: 'sample', label: 'Value' }])
        .map((item, index) => ({ ...item, color: item.color || SERIES_COLORS[index % SERIES_COLORS.length] }));
    const valueOf = (group, index) => Math.round(group.value * [1, 0.6, 0.4, 0.3, 0.2][index % 5]);
    const stacked = settings.type === 'stackedBar';
    const largest = Math.max(...groups.map(group => (stacked
        ? series.reduce((sum, item, index) => sum + valueOf(group, index), 0)
        : group.value)), 1);
    const horizontal = settings.type === 'horizontalBar';
    const slot = (horizontal ? 300 : 560) / groups.length;
    const thickness = (slot * 0.7) / (stacked ? 1 : series.length);
    const marks = [];
    const names = [];
    groups.forEach((group, groupIndex) => {
        let offset = 0;
        series.forEach((item, index) => {
            const value = valueOf(group, index);
            const length = (value / largest) * (horizontal ? 380 : 280);
            const position = 20 + slot * groupIndex + (stacked ? 0 : thickness * index);
            const mark = horizontal
                ? { x: 120, y: position, width: length, height: thickness, textX: 124 + length, textY: position + thickness / 2, anchor: 'start', textColor: '#222222' }
                : { x: position, y: 310 - offset - length, width: thickness, height: length, textX: position + thickness / 2, textY: 310 - offset - length + (stacked ? length / 2 : -8), anchor: 'middle', textColor: stacked && !darkText(item.color) ? '#FFFFFF' : '#222222' };
            marks.push({ ...mark, key: `${group.label}-${index}`, color: item.color, text: settings.showValueLabels ? compact(value) : '' });
            if (stacked) {
                offset += length;
            }
        });
        names.push(horizontal
            ? { key: group.label, text: group.label, x: 114, y: 20 + slot * groupIndex + (slot * 0.7) / 2, anchor: 'end' }
            : { key: group.label, text: group.label, x: 20 + slot * groupIndex + (slot * 0.7) / 2, y: 334, anchor: 'middle' });
    });
    return {
        marks,
        names,
        legend: series.map(item => ({ key: item.field, label: item.label || item.field, swatch: `background-color: ${item.color}`, detail: '' }))
    };
}
