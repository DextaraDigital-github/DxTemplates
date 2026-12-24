import { LightningElement, track, api } from 'lwc';
import getFields from '@salesforce/apex/MergeFieldsClass.getFields';

const CURRENCY_FIELDS = [
    { name: 'Currency code', apiName: 'Currency.Code', dataType: 'STRING', isVirtualCurrency: true },
    { name: 'Currency symbol', apiName: 'Currency.Symbol', dataType: 'STRING', isVirtualCurrency: true }
];

export default class DxLookupFieldsDisplaycmp extends LightningElement {

    @track lstOfObjects = [];
    @api selectionObject;
    @track flag1 = false;
    selectedField;
    selectedIsVirtualCurrency = false;
    showStatement = false;
    showLstOfObj = false;


    connectedCallback() {
        this.objectselected = this.selectionObject;
        this.flag1 = true;
        getFields({ selectedObject: this.selectionObject })
            .then(result => {
                if (result) {
                    this.lstOfObjects.push(this.buildColumn(0, result));
                    if (this.lstOfObjects.length > 0) {
                        this.showLstOfObj = true;
                    }
                }
                this.dispatchEvent(new CustomEvent('fieldsloaded'));
            }).catch(error => {
                console.log('error while retrieving the fields' + JSON.stringify(error));
                this.dispatchEvent(new CustomEvent('fieldsloaded'));
            })
    }

    buildColumn(index, result) {
        const allFields = result.map(field => ({ label: field.name, value: field.apiName }));
        const includeCurrency = index === 0;
        const allCurrencyFields = includeCurrency
            ? CURRENCY_FIELDS.map(field => ({ label: field.name, value: field.apiName }))
            : [];
        return {
            index,
            allFields,
            fieldList: allFields.slice(),
            allCurrencyFields,
            currencyFields: allCurrencyFields.slice(),
            hasCurrencyFields: allCurrencyFields.length > 0,
            searchTerm: '',
            hasNoMatches: false,
            fieldWrap: includeCurrency ? [...result, ...CURRENCY_FIELDS] : result,
            uKey: (new Date()).getTime() + ":" + index
        };
    }

    handleSearchChange(event) {
        const index = event.currentTarget.dataset.id;
        const term = (event.target.value || '').trim().toLowerCase();
        const matchesTerm = field =>
            (field.label || '').toLowerCase().includes(term) || (field.value || '').toLowerCase().includes(term);
        this.lstOfObjects = this.lstOfObjects.map(obj => {
            if (String(obj.index) !== String(index)) {
                return obj;
            }
            const base = obj.allFields || obj.fieldList || [];
            const filtered = term ? base.filter(matchesTerm) : base.slice();
            const baseCurrency = obj.allCurrencyFields || [];
            const filteredCurrency = term ? baseCurrency.filter(matchesTerm) : baseCurrency.slice();
            return {
                ...obj,
                searchTerm: event.target.value || '',
                fieldList: filtered,
                currencyFields: filteredCurrency,
                hasCurrencyFields: filteredCurrency.length > 0,
                hasNoMatches: filtered.length === 0 && filteredCurrency.length === 0
            };
        });
    }

    handleSelectedField(event) {
        let selectedField = event.currentTarget.value;
        let index = event.currentTarget.dataset.id;
        this.lstOfObjects.splice(parseInt(index, 10) + 1);
        this.lstOfObjects.forEach(obj => {
            if (obj.index == index) {
                obj.value = selectedField;

                obj.fieldWrap.forEach(field => {
                    if (field.apiName == selectedField) {
                        obj.selectedFieldAPIName = field.apiName;
                        obj.selectedFieldName = field.name;
                        obj.dataType = field.dataType;
                        if (field.dataType == 'REFERENCE') {
                            this.showStatement = false;
                            this.selectedField = undefined;
                            this.selectedIsVirtualCurrency = false;
                            obj.selectedObject = field.sObjectName;
                            obj.relationshipName = field.relationshipName;
                            this.dispatchEvent(new CustomEvent('fieldselect', { detail: { hasSelection: false } }));
                            getFields({ selectedObject: field.sObjectName }).then(result => {
                                if (result) {
                                    this.lstOfObjects.push(this.buildColumn(this.lstOfObjects.length, result));
                                }
                            }).catch(error => {
                                console.log('error while retrieving the fields' + error)
                            })
                        } else {
                            let tempstr;
                            for (let i = 0; i < this.lstOfObjects.length; i++) {
                                if (i == this.lstOfObjects.length - 1) {
                                    if (tempstr) {
                                        tempstr = tempstr + '.' + this.lstOfObjects[i].value;
                                    } else {
                                        tempstr = this.lstOfObjects[i].value;
                                    }
                                } else {
                                    if (tempstr) {
                                        tempstr = tempstr + '.' + this.lstOfObjects[i].relationshipName;
                                    } else {
                                        tempstr = this.lstOfObjects[i].relationshipName;
                                    }
                                }
                            }
                            this.selectedField = tempstr;
                            this.selectedIsVirtualCurrency = Boolean(field.isVirtualCurrency);
                            this.showStatement = true;
                            this.dispatchEvent(new CustomEvent('fieldselect', {
                                detail: { hasSelection: true, field: tempstr, token: this.getMergeFieldToken() }
                            }));
                        }


                    }
                })
            }
        })

    }

    @api getMergeField() {
        return this.selectedField;
    }

    @api getMergeFieldToken() {
        if (!this.selectedField) {
            return undefined;
        }
        return this.selectedIsVirtualCurrency
            ? `{!${this.selectedField}}`
            : `{!${this.selectionObject}.${this.selectedField}}`;
    }
}