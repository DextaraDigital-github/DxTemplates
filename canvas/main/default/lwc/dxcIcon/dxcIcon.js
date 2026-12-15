import { LightningElement, api } from 'lwc';

// Icons Salesforce's own set does not have. Name them as "dxc:<name>". Each is drawn on a 24 x 24 grid:
// `line` is stroked (outline) and `solid` is filled. "translate" is the Material Design icon (Apache 2.0);
// the others are simple shapes drawn for this designer.
const ICONS = {
    translate: {
        solid: 'M12.87 15.07l-2.54-2.51.03-.03c1.74-1.94 2.98-4.17 3.71-6.53H17V4h-7V2H8v2H1v1.99h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12zm-2.62 7l1.62-4.33L19.12 17h-3.24z'
    },
    code: { line: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16' },
    merge_field: { line: 'M8 4c-2 0-3 1-3 3v2c0 1.5-1 3-2 3 1 0 2 1.5 2 3v2c0 2 1 3 3 3M16 4c2 0 3 1 3 3v2c0 1.5 1 3 2 3-1 0-2 1.5-2 3v2c0 2-1 3-3 3' },
    copy_to: { line: 'M4 4h10v16H4zM12 12h9M18 9l3 3-3 3' },
    row_above: { line: 'M4 11h16v9H4zM4 15.5h16M12 3v5M9.5 5.5h5' },
    row_below: { line: 'M4 4h16v9H4zM4 8.5h16M12 16v5M9.5 18.5h5' },
    column_left: { line: 'M11 4h9v16h-9zM15.5 4v16M3 12h5M5.5 9.5v5' },
    column_right: { line: 'M4 4h9v16H4zM8.5 4v16M16 12h5M18.5 9.5v5' },
    delete_row: { line: 'M4 4h16v16H4zM4 9.3h16M4 14.7h16M10 10.5l4 3.5M14 10.5l-4 3.5' },
    delete_column: { line: 'M4 4h16v16H4zM9.3 4v16M14.7 4v16M10.5 10l3 4M13.5 10l-3 4' },
    eraser: { line: 'M14 4l6 6-8.5 8.5H7L3.5 15 14 4zM9 9l6 6M12 20.5h9' },
    column_width: { line: 'M3 5v14M21 5v14M5 12h14M8 9l-3 3 3 3M16 9l3 3-3 3' },
    align_top: { line: 'M4 4h16M12 20V8M8 12l4-4 4 4' },
    align_middle: { line: 'M4 12h16M8 6l4 4 4-4M8 18l4-4 4 4' },
    align_bottom: { line: 'M4 20h16M12 4v12M8 12l4 4 4-4' },
    vertical_space: { line: 'M4 12h16M12 3v6M9 6l3-3 3 3M12 21v-6M9 18l3 3 3-3' },
    page_header: { line: 'M5 3h14v18H5zM5 9h14' },
    page_footer: { line: 'M5 3h14v18H5zM5 15h14' },
    anchor: { line: 'M12 3a2.2 2.2 0 110 4.4A2.2 2.2 0 0112 3zM12 7.4V21M8 11h8M5 13c0 4 3 8 7 8s7-4 7-8M3 14l2-2 2 2M17 14l2-2 2 2' },
    watermark: { line: 'M12 3c3 4 6 7 6 11a6 6 0 01-12 0c0-4 3-7 6-11z' }
};

// drawn icons leave more room around the shape than Salesforce's, so they are a little larger to look the same size
const SIZES = { 'xx-small': 15, 'x-small': 17, small: 19, medium: 23 };

export default class DxcIcon extends LightningElement {
    @api icon;
    @api size = 'x-small';
    @api alternativeText = '';

    get name() {
        return String(this.icon || '').replace(/^dxc:/, '');
    }
    get def() {
        return ICONS[this.name] || {};
    }
    get linePath() {
        return this.def.line || '';
    }
    get solidPath() {
        return this.def.solid || '';
    }
    get pixels() {
        return SIZES[this.size] || SIZES['x-small'];
    }
    get svgStyle() {
        return `width:${this.pixels}px;height:${this.pixels}px;`;
    }
    get hidden() {
        return this.alternativeText ? 'false' : 'true';
    }
}
