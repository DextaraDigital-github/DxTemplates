import { LightningElement, track, api } from 'lwc';
import getFields from '@salesforce/apex/MergeFieldsClass.getFields';
export default class DxLookupFieldsDisplaycmp extends LightningElement {

    @track lstOfObjects = [];
    @api selectionObject;
    @track flag1 = false;
    selectedField;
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
            }).catch(error => {
                console.log('error while retrieving the fields' + JSON.stringify(error));
            })
    }

    buildColumn(index, result) {
        const allFields = result.map(field => ({ label: field.name, value: field.apiName }));
        return {
            index,
            allFields,
            fieldList: allFields.slice(),
            searchTerm: '',
            hasNoMatches: false,
            fieldWrap: result,
            uKey: (new Date()).getTime() + ":" + index
        };
    }

    handleSearchChange(event) {
        const index = event.currentTarget.dataset.id;
        const term = (event.target.value || '').trim().toLowerCase();
        this.lstOfObjects = this.lstOfObjects.map(obj => {
            if (String(obj.index) !== String(index)) {
                return obj;
            }
            const base = obj.allFields || obj.fieldList || [];
            const filtered = term
                ? base.filter(field => (field.label || '').toLowerCase().includes(term) || (field.value || '').toLowerCase().includes(term))
                : base.slice();
            return {
                ...obj,
                searchTerm: event.target.value || '',
                fieldList: filtered,
                hasNoMatches: filtered.length === 0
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
                            this.showStatement = true;
                            this.dispatchEvent(new CustomEvent('fieldselect', { detail: { hasSelection: true, field: tempstr } }));
                        }


                    }
                })
            }
        })

    }

    @api getMergeField() {
        return this.selectedField;
    }
}