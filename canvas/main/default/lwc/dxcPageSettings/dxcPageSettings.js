// PROOF OF CONCEPT (canvas/, never packaged): the template's PAGE SETTINGS in a popup, CLONED from the current designer (templateDesignerCMP: page margins,
// header and first page header boxes, footer box; the same fields, handlers, helpers and saved JSON, so the PDF page uses them exactly as before).
// The helpers (pageSettingsUtils) and the defaults are copies of templateDesignerCMPUtils / templateDesignerCMPDefaults with one change: after saving
// they call closeSettings() instead of hiding the designer's modal. The canvas is told about a save by a function property.
import { api, track } from 'lwc';
import LightningModal from 'lightning/modal';
import { savingPageProperties, updatePropertiesFromJSON } from './pageSettingsUtils';
import { defaultPageProperties } from './pageSettingsDefaults';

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

    // Header Properties
    @track headerProperties = {
        height: { value: 50, unit: 'mm' },
        margins: {
            left: { value: 10, unit: 'mm' },
            right: { value: 10, unit: 'mm' },
            top: { value: 10, unit: 'mm' },
            bottom: { value: 10, unit: 'mm' }
        },
        lineHeight: { value: 10, unit: 'px' },
        borderColor: '#000000',
        // borderRadius: { value: 0, unit: 'mm' },
        borderOpacity: 1,
        borderWeight: { value: 1, unit: 'px' },
        separateBorders: []
    };

    // Footer Properties
    @track footerProperties = defaultPageProperties().footerProperties;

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

    get unitOptions() {
      return [
        { label: 'px', value: 'px' },
        { label: 'mm', value: 'mm' },
        { label: 'cm', value: 'cm' },
        { label: 'inch', value: 'inch' },
        { label: '%', value: '%' }
      ];
    }

    get borderOptions() {
      return [
        { label: 'Top', value: 'top' },
        { label: 'Right', value: 'right' },
        { label: 'Bottom', value: 'bottom' },
        { label: 'Left', value: 'left' }
      ];
    }

    //JS code to store data of Page Settings

    handleUserInputChange(event) {
      const field = event.target.dataset.id;
      const value = event.target.value;
      const isUnitChange = field.includes('Unit');
      const marginType = field.replace('Unit', '').replace('Val', '');
      if (isUnitChange) {
          this.pageMargins[marginType].unit = value;
      } else {
          this.pageMargins[marginType].value = parseFloat(value);
      }
      console.log('pageMargins map after val changing --> ', this.pageMargins);
    }

    handleFooterInputChange(event) {
      const { value, dataset, name, type } = event.target;
      const propertyType = dataset.id || dataset.footer;
      let propName;
      let targetObject;

      if (propertyType.includes('Margin') || propertyType.includes('height') || propertyType === 'lineHeightVal' || propertyType.includes('borderWeight')) {
          if (propertyType.includes('Margin')) {
              propName = propertyType.replace('Val', '').replace('Unit', '');
              targetObject = this.footerProperties.margins[propName];
          } else if (propertyType === 'lineHeightVal') {
              targetObject = this.footerProperties.margins.lineHeight;
          } else {
              propName = propertyType.replace('Val', '').replace('Unit', '');
              // 'borderWeight' keeps its capital; lower-casing it made the typed value go nowhere.
              propName = propName === 'borderWeight' ? propName : propName.toLowerCase();
              targetObject = this.footerProperties[propName];
          }
      } else if (propertyType === 'borderColor') {
          this.footerProperties.borderColor.value = value;
          return;
      } else if (propertyType === 'borderOpacity') {
          this.footerProperties.borderOpacity = parseFloat(value);
          return;
      }
       else if (propertyType === 'borderWeight') {
          this.footerProperties.borderWeight = parseFloat(value);
          return;
      }
      if (targetObject) {
          if (name === 'unit') {
              targetObject.unit = value;
          } else {
              targetObject.value = type === 'number' ? parseFloat(value) : value;
          }
      }
      console.log('footerProperties --> ', this.footerProperties);
  }

    @track firstHeaderProperties = defaultPageProperties().firstHeaderProperties;

    @track secondHeaderProperties = defaultPageProperties().secondHeaderProperties;

    // unitOptions = [
    //   { label: 'px', value: 'px' },
    //   { label: '%', value: '%' },
    // ];

  handlePropertyChange(event, targetProperties) {
    const { value, dataset, name, type } = event.target;
    const propertyType = dataset.id;
    let propName;
    let targetObject;

    if (propertyType.includes('Margin') || propertyType.includes('height')  || propertyType.includes('borderRadius') ||  propertyType.includes('borderWeight') || propertyType.includes('Padding')) {
        propName = propertyType.replace('Val', '').replace('Unit', '');
        if(propertyType.includes('Margin')){
          targetObject = targetProperties.margins[propName];
        }
        else if(propertyType.includes('Padding')){
          targetObject = targetProperties.paddings[propName];
        }
        else if(propertyType.includes('height') || propertyType.includes('borderRadius') || propertyType.includes('borderWeight') ){
          targetObject = targetProperties[propName];
        }
    } else if (propertyType === 'lineHeight') {
        targetObject = targetProperties.lineHeight;
    } else if (propertyType === 'borderWeight') {
        targetObject = targetProperties.borderWeight;
    } else if (propertyType === 'borderColor') {
        targetProperties.borderColor.value = value;
        return;
    } else if (propertyType === 'bgColor') {
      targetProperties.bgColor.value = value;
      return;
    } else if (propertyType === 'borderOpacity') {
        targetProperties.borderOpacity = parseFloat(value);
        return;
    } else {
        propName = propertyType.toLowerCase();
        targetObject = targetProperties[propName];
    }

    if (targetObject) {
        if (name === 'unit') {
            targetObject.unit = value;
        } else if (name === 'value') {
            targetObject.value = type === 'number' ? parseFloat(value) : value;
        }
    }

    console.log(`${JSON.stringify(targetProperties, null, 2)}`);
}

handleFirstHeaderPropertiesChange(event) {
    this.handlePropertyChange(event, this.firstHeaderProperties);
    console.log('firstHeaderProperties --> ', this.firstHeaderProperties);
}

handleSecondHeaderPropertiesChange(event) {
    this.handlePropertyChange(event, this.secondHeaderProperties);
    console.log('secondHeaderProperties --> ', this.secondHeaderProperties);
}
  
    handlePageTypeChange(event) {
        this.pageType = event.detail.value;
    }

    handlePageOrientationChange(event) {
        this.pageOrientation = event.detail.value;
    }

    handleMarginChange(event) {
        const margin = event.target.dataset.margin;
        this.pageMargins[margin].value = event.target.value;
    }

    handleMarginUnitChange(event) {
        const margin = event.target.dataset.margin;
        this.pageMargins[margin].unit = event.detail.value;
    }

    handleHeaderChange(event) {
        const field = event.target.dataset.header;
        const value = event.target.value;
        if (field.startsWith('border')) {
            this.headerProperties[field] = value;
        } else if (field === 'border-color') {
            this.headerProperties.borderColor = value;
        } else if (field.includes('margin')) {
            this.headerProperties.margins[field.replace('margin-', '')].value = value;
        } else {
            this.headerProperties[field].value = value;
        }
    }

    handleHeaderUnitChange(event) {
        const field = event.target.dataset.header;
        this.headerProperties[field].unit = event.detail.value;
    }

    handleHeaderBorderChange(event) {
        this.headerProperties.separateBorders = event.detail.value;
    }

    handleFooterChange(event) {
        const field = event.target.dataset.footer;
        const value = event.target.value;
        if (field.startsWith('border')) {
            this.footerProperties[field] = value;
        } else if (field === 'border-color') {
            this.footerProperties.borderColor = value;
        } else if (field.includes('margin')) {
            this.footerProperties.margins[field.replace('margin-', '')].value = value;
        } else {
            this.footerProperties[field].value = value;
        }
    }

    handleFooterUnitChange(event) {
        const field = event.target.dataset.footer;
        this.footerProperties[field].unit = event.detail.value;
    }

    handleFooterBorderChange(event) {
        this.footerProperties.separateBorders = event.detail.value;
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
