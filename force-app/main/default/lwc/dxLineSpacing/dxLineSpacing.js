// Line spacing of the page body, the headers and the footer inside the saved page properties.
// It has its own keys: the old "line-height" values were never printed and must stay that way. No value means "not set".

export const SPACING_OPTIONS = [
    { label: 'Normal', value: '' },
    { label: '1', value: '1' },
    { label: '1.15', value: '1.15' },
    { label: '1.5', value: '1.5' },
    { label: '2', value: '2' }
];

export function readSpacing(data) {
    const headers = (data && data.headerProperties) || {};
    return {
        page: ((data && data.pageMargins) || {})['line-spacing'] || '',
        header: (headers.normalHeaders || {}).lineSpacing || '',
        firstHeader: (headers.firstPageHeaders || {}).lineSpacing || '',
        footer: ((data && data.footerProperties) || {}).lineSpacing || ''
    };
}

// adds the chosen spacing to the page properties about to be saved, and to the header and footer styles the PDF prints
export function applySpacing(data, spacing) {
    if (!spacing) {
        return data;
    }
    if (spacing.page) {
        data.pageMargins['line-spacing'] = spacing.page;
    }
    const bands = [
        [data.headerProperties.normalHeaders, spacing.header, data.headerJSONVal, key => !key.startsWith('first_')],
        [data.headerProperties.firstPageHeaders, spacing.firstHeader, data.headerJSONVal, key => key.startsWith('first_')],
        [data.footerProperties, spacing.footer, data.footerJSONVal, () => true]
    ];
    bands.forEach(([properties, value, styles, belongs]) => {
        if (!value) {
            return;
        }
        properties.lineSpacing = value;
        Object.keys(styles || {}).filter(belongs).forEach(key => {
            styles[key] = styles[key].replace(/\}\s*$/, `line-height: ${value}; }`);
        });
    });
    return data;
}
