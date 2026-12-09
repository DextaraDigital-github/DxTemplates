// PROOF OF CONCEPT (canvas/, never packaged): the template's PAGE SETTINGS in a popup, CLONED from the current designer (templateDesignerCMP: page margins,
// header and first page header boxes, footer box; the same fields, handlers, helpers and saved JSON, so the PDF page uses them exactly as before).
// The helpers (pageSettingsUtils) and the defaults are copies of templateDesignerCMPUtils / templateDesignerCMPDefaults with one change: after saving
// they call closeSettings() instead of hiding the designer's modal. The canvas is told about a save by a function property.
import { api, track } from 'lwc';
import LightningModal from 'lightning/modal';
import { savingPageProperties, updatePropertiesFromJSON } from './pageSettingsUtils';
import { defaultPageProperties } from './pageSettingsDefaults';
import { SPACING_OPTIONS } from 'c/dxLineSpacing';

export default class DxcPageSettings extends LightningModal {
    @api templateInfo; // id, active, previouslyActive, pageProperties (the saved JSON)
    @api hasFirstHeader = false; // the header has its own first page columns: their box is edited as well
    @api whenSaved; // function(json): the page properties were saved
    @api notify; // function(title, message, variant): shows a toast
    showPageProperties = true;
    savedJson = '';

    // The helper puts the saved JSON here after a successful save: that is when the canvas is told.
    get jsonStr() {
        return this.savedJson;
    }
    set jsonStr(value) {
        const changed = !!value && value !== this.savedJson;
        this.savedJson = value;
        if (changed && this.whenSaved) {
            this.whenSaved(value);
        }
    }

    connectedCallback() {
        this.savedJson = this.templateInfo.pageProperties || '';
        this.showFirstHeaderProperties = !!this.hasFirstHeader;
        updatePropertiesFromJSON(this, this.savedJson);
    }

    // a template that was active is read only
    get disableEditing() {
        return !!(this.templateInfo.previouslyActive || this.templateInfo.active);
    }
    get lockedMessage() {
        const verb = this.templateInfo && this.templateInfo.active ? 'is' : 'was';
        return `This template ${verb} active, so page settings cannot be changed. Make a new version with Save as.`;
    }
    get recordId() {
        return this.templateInfo.id;
    }
    showFirstHeaderProperties = false;

    // A popup cannot dispatch events in the browser (not even a toast), so the canvas shows it for us.
    showToast(title, message, variant) {
        if (this.notify) {
            this.notify(title, message, variant);
        }
    }
    closeSettings() {
        this.close();
    }

    @track pageType = 'A4';
    @track pageOrientation = 'Portrait';
    @track pageMargins = defaultPageProperties().pageMargins;

    @track footerProperties = defaultPageProperties().footerProperties;
    @track firstHeaderProperties = defaultPageProperties().firstHeaderProperties;
    @track secondHeaderProperties = defaultPageProperties().secondHeaderProperties;
    spacingOptions = SPACING_OPTIONS;

    // Options
    get pageTypeOptions() {
      return [
        { label: 'A3', value: 'A3' },
        { label: 'A4', value: 'A4' },
        { label: 'A5', value: 'A5' },
        { label: 'B4', value: 'B4' },
        { label: 'B5', value: 'B5' },
        { label: 'Letter', value: 'Letter' },
        { label: 'Legal', value: 'Legal' },
        { label: 'Ledger', value: 'Ledger' }
      ];
    }

    get pageOrientationOptions() {
      return [
        { label: 'Portrait', value: 'Portrait' },
        { label: 'Landscape', value: 'Landscape' }
      ];
    }

    // "in" is what CSS calls an inch; "inch" was ignored by the PDF
    get unitOptions() {
        return [
            { label: 'px', value: 'px' },
            { label: 'mm', value: 'mm' },
            { label: 'cm', value: 'cm' },
            { label: 'inch', value: 'in' },
            { label: '%', value: '%' }
        ];
    }

    // The screen is drawn from this list. A "path" says which saved value a field edits: <group>.<property>...
    get tabs() {
        const headers = [this.headerPanel('header', 'Header', this.secondHeaderProperties)];
        if (this.showFirstHeaderProperties) {
            headers[0].title = 'Other pages';
            headers.unshift(this.headerPanel('firstHeader', 'First page', this.firstHeaderProperties));
        }
        return [
            { key: 'page', label: 'Page Properties', isPage: true, panels: [this.pagePanel()] },
            { key: 'header', label: 'Header Properties', panels: headers },
            { key: 'footer', label: 'Footer Properties', panels: [this.footerPanel()] }
        ];
    }

    field(path, label, setting) {
        return { key: path, path, label, unitLabel: label + ' unit', value: setting.value, unit: setting.unit };
    }

    // one row of four cells; a side without a setting shows a dash
    sides(path, settings, kind, help, without = []) {
        return {
            key: path + kind,
            label: kind,
            help,
            cells: ['top', 'right', 'bottom', 'left'].map(side => {
                if (without.includes(side)) {
                    return { key: path + kind + side };
                }
                const name = side + kind;
                const label = side.charAt(0).toUpperCase() + side.slice(1) + ' ' + kind;
                return this.field(path + '.' + name, label, settings[name]);
            })
        };
    }

    pagePanel() {
        return {
            key: 'page',
            spacing: { path: 'page.lineSpacing', value: this.pageMargins.lineSpacing || '' },
            rows: [this.sides('page', this.pageMargins, 'Margin', 'Space at the edges of the page. The top margin is used on pages without a header')]
        };
    }

    band(group, title, properties, rows) {
        return {
            key: group,
            title: '',
            spacing: { path: group + '.lineSpacing', value: properties.lineSpacing || '' },
            line: {
                colourLabel: title,
                colour: properties.borderColor.value,
                colourPath: group + '.borderColor',
                weight: properties.borderWeight.value,
                weightPath: group + '.borderWeight'
            },
            rows
        };
    }

    headerPanel(group, title, properties) {
        const panel = this.band(group, 'Colour of line under header', properties, [
            this.sides(group + '.margins', properties.margins, 'Margin', 'Space outside the header content and its line'),
            this.sides(group + '.paddings', properties.paddings, 'Padding', 'Space around the text. Left and right are never less than 10px')
        ]);
        panel.title = this.showFirstHeaderProperties ? title : '';
        panel.size = {
            ...this.field(group + '.height', 'Header Height', properties.height),
            caption: 'Header height',
            help: 'Space kept at the top of the page; pictures in the header are not taller than this'
        };
        panel.background = { path: group + '.bgColor', value: properties.bgColor.value };
        return panel;
    }

    footerPanel() {
        const properties = this.footerProperties;
        const panel = this.band('footer', 'Colour of line above footer', properties, [
            this.sides('footer.margins', properties.margins, 'Margin', 'Space outside the footer content and its line', ['bottom']),
            this.sides('footer.paddings', properties.paddings, 'Padding', 'Space around the text. Left and right are never less than 10px', ['bottom'])
        ]);
        panel.size = {
            ...this.field('footer.height', 'Picture height limit', properties.height),
            caption: 'Picture height limit',
            help: "Pictures in the footer are not taller than this. The footer's space is the page's bottom margin"
        };
        return panel;
    }

    handleChange(event) {
        const { path, part } = event.currentTarget.dataset;
        const groups = {
            page: this.pageMargins,
            header: this.secondHeaderProperties,
            firstHeader: this.firstHeaderProperties,
            footer: this.footerProperties
        };
        const [group, ...keys] = path.split('.');
        const last = keys.pop();
        const target = keys.reduce((object, key) => object[key], groups[group]);
        const value = event.detail && event.detail.value !== undefined ? event.detail.value : event.target.value;
        if (part === 'plain') {
            target[last] = value;
        } else if (part === 'unit') {
            target[last].unit = value;
        } else if (part === 'text') {
            // a half typed or invalid colour keeps the one before
            if (/^#([0-9a-f]{3}){1,2}$/i.test(value)) {
                target[last].value = value;
            }
        } else {
            const number = parseFloat(value);
            // only header/footer inner margins may be negative; page margins cannot be negative, and a line is at most 20px thick
            const lowest = path.includes('.margins.') ? -2000 : 0;
            const highest = last === 'borderWeight' ? 20 : 2000;
            const kept = Number.isFinite(number) ? Math.min(Math.max(number, lowest), highest) : 0;
            target[last].value = kept;
            if (Number.isFinite(number) && kept !== number) {
                event.target.value = kept;
            }
        }
    }

    handlePageTypeChange(event) {
        this.pageType = event.detail.value;
    }

    handlePageOrientationChange(event) {
        this.pageOrientation = event.detail.value;
    }

    combineValueAndUnit(valueObj) {
        return valueObj.value !== undefined && valueObj.unit ? `${valueObj.value}${valueObj.unit}` : null;
    }

    handleSavePageProperties() {
        try {
            savingPageProperties(this);
        } catch (error) {
            this.showToast('Error', 'An error occurred while saving the page settings.', 'error');
        }
    }

    handleCancelPageSettings() {
        this.close();
    }
}
