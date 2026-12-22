import { LightningElement, api, track } from 'lwc';
import retrieveRecords from '@salesforce/apex/MultiSelectLookupController.retrieveRecords';
import { logError } from 'c/dxError';

export default class DxMultiLookupComponent extends LightningElement {
    //code added by Bhavya for default template
    @api defaultTemplateName;

    @api objectApiName;
    @api labelName;
    @api fieldApiNames;
    @api filterFieldApiName;
    @api iconName;
    @api whereClause;
    @api whereClauseTwo;
    @api readOnly = false;
    @api isSectionClone = false;
    searchInput = "";
    @track
    selectedRecord;
    @api globalItems;
    @track globalSelectedItems = [];
    @track lstResult = [];
    @api placeholder = 'Search here...';
    isDisplayErrorMessage = false;
    isDialogDisplay = false;
    isDisplayMessage = false;
    @api hasMultiSelect;
    searchTimer;
    searchSeq = 0;

    disconnectedCallback() {
        if (this.searchTimer) {
            clearTimeout(this.searchTimer);
            this.searchTimer = undefined;
        }
        this.searchSeq++;
    }

    connectedCallback() {
        this.hasMultiSelect = this.hasMultiSelect !== undefined ? (this.hasMultiSelect === "true" ? true : false) : true;
        if (this.globalItems !== undefined && this.globalItems !== null) {
            if (this.globalItems instanceof Array) {
                this.globalSelectedItems = JSON.parse(JSON.stringify(this.globalItems));
            } else {
                this.selectedRecord = JSON.parse(JSON.stringify(this.globalItems));
            }
        }
    
        //console.log('The multi select feature is: ' + this.hasMultiSelect);
    
        if (this.defaultTemplateName) {
            const customEvent = {
                target: {
                    value: this.defaultTemplateName,
                }
            };
    
            // Call handleKeyChange and wait for it to complete using .then()
            Promise.resolve(this.handleKeyChange(customEvent))
                .then(() => {
                    // Now that lstResult is populated, call handleSelectedRecord for the first record
                    if (this.lstResult && this.lstResult.length > 0) {
                        const simulatedEvent = {
                            target: {
                                getAttribute: function(attr) {
                                    if (attr === 'data-recid') {
                                        return this.lstResult[0].recordId; // Get first record's id
                                    }
                                    return null;
                                }.bind(this)
                            }
                        };
                        
                        // Call handleSelectedRecord with the simulated event
                        this.handleSelectedRecord(simulatedEvent);
                    }
                })
                .catch((error) => {
                    console.error('Error in handleKeyChange: ', error);
                });
        }
    }
    

    @api
    selectedRecordHandler(record) {
        this.selectedRecord = record;
    }

    toggleResult(event) {
        this.lstResult = [];
        this.isDisplayErrorMessage = false;
        const lookupInputContainer = this.template.querySelector('.lookupInputContainer');
        const clsList = lookupInputContainer.classList;
        const whichEvent = event.target.getAttribute('data-source');
        switch (whichEvent) {
            case 'searchInputField':
                clsList.add('slds-is-open');
                break;
            case 'lookupContainer':
                clsList.remove('slds-is-open');
                break;
        }
    }

    handleKeyChange(event) {
        const value = (event && event.target && event.target.value) || '';
        this.searchInput = value;

        if (this.isSectionClone) {
            // a quote or a backslash in the text would end the quoted value of the query early
            const text = this.searchInput.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
            this.whereClauseTwo = 'Name Like \'%' + text + '%\' OR ' + 'DxCPQ__Document_Template__r.Name Like \'%' + text + '%\'';
            this.filterFieldApiName = "";
        }

        if (this.searchTimer) {
            clearTimeout(this.searchTimer);
            this.searchTimer = undefined;
        }

        const seq = ++this.searchSeq;
        if (this.searchInput.trim().length === 0) {
            this.lstResult = [];
            this.isDisplayErrorMessage = false;
            this.isDialogDisplay = false;
            return Promise.resolve();
        }

        return new Promise((resolve, reject) => {
            // eslint-disable-next-line @lwc/lwc/no-async-operation
            this.searchTimer = setTimeout(() => {
                this.searchTimer = undefined;
                if (seq !== this.searchSeq) {
                    resolve();
                    return;
                }
                const queryInput = this.searchInput;
                retrieveRecords({
                    objectName: this.objectApiName,
                    fieldAPINames: this.fieldApiNames,
                    filterFieldAPIName: this.filterFieldApiName,
                    strInput: queryInput,
                    whereClauseTwo: this.whereClauseTwo ? this.whereClauseTwo : "",
                    whereClause: this.whereClause ? this.whereClause : "",
                    isSectionClone: this.isSectionClone
                })
                    .then(result => {
                        if (seq !== this.searchSeq || queryInput !== this.searchInput) {
                            resolve();
                            return;
                        }
                        if (result.length > 0) {
                            this.lstResult = this.isSectionClone ? this.constructSectionLabel(result) : result;
                            this.isDialogDisplay = true;
                            this.isDisplayErrorMessage = false;
                        } else {
                            this.isDialogDisplay = false;
                            this.isDisplayErrorMessage = true;
                            this.lstResult = undefined;
                        }
                        resolve();  // Ensure promise resolves when done
                    })
                    .catch(error => {
                        if (seq !== this.searchSeq || queryInput !== this.searchInput) {
                            resolve();
                            return;
                        }
                        this.error = error;
                        this.lstResult = undefined;
                        this.isDialogDisplay = false;
                        logError('multiLookupComponent', 'search', error, { sectionId: this.templatesectionid });

                        reject(error);  // Ensure promise rejects if there is an error
                    });
            }, 300);
        });
    }

    constructSectionLabel(inputJson) {
        const records = inputJson;
        
        records.forEach(record => {
            const docTemplate = record.recordObject.DxCPQ__Document_Template__r;
            record.sectionName = record.recordName;
            const newRecordName = `${docTemplate.Name}-V${docTemplate.DxCPQ__Version_Number__c}: ${record.recordName} (${record.recordObject.DxCPQ__Type__c})`;
            record.recordName = newRecordName;
            
        });
        
        return records;
    }

    cancelPendingSearch() {
        if (this.searchTimer) {
            clearTimeout(this.searchTimer);
            this.searchTimer = undefined;
        }
        this.searchSeq++;
    }

    handleSelectedRecord(event) {
        this.cancelPendingSearch();
        this.isDialogDisplay = false;
        var objId = event.target.getAttribute('data-recid');
        this.selectedRecord = this.lstResult.find(data => data.recordId === objId);
        const selectedRecord = this.selectedRecord;
        const singleRecordevt = new CustomEvent('singlepill', {
            detail: { selectedRecord }
        });
        this.dispatchEvent(singleRecordevt);
        // this.globalSelectedItems.push(this.selectedRecord);
        if (this.globalSelectedItems.some(action => action.recordId === this.selectedRecord.recordId)) {
            //alert("Object found inside the array.");
        } else {
            this.globalSelectedItems.push(this.selectedRecord);
        }
        this.searchInput = '';
        const updatedRows = this.globalSelectedItems;
        const evt = new CustomEvent('selectpill', {
            detail: { updatedRows }
        });
        this.dispatchEvent(evt);

    }

    handleRemoveRecord(event) {
        this.cancelPendingSearch();
        this.searchInput = '';
        this.selectedRecord = null;
        this.isDialogDisplay = false;
        const removeItem = event.target.dataset.item;
        this.globalSelectedItems = this.globalSelectedItems.filter(item => item.recordName != removeItem);
        const updatedRows = this.globalSelectedItems;
        const evt = new CustomEvent('removepill', {
            detail: { updatedRows }
        });
        this.dispatchEvent(evt);
    }

    @api
    updateWhereClause(updateCheck) {
        this.whereClause = updateCheck;
    }
    
    @api
    clearPills() {
        this.cancelPendingSearch();
        this.globalSelectedItems = [];
        this.searchInput = '';
        this.selectedRecord = null;
        this.isDialogDisplay = false;
    }

    @api
    existingRecords(globalSelecteddata) {
        this.globalSelectedItems = [];
        this.globalSelectedItems = globalSelecteddata;
    }

    @api
    existingSingleRecords(globalSelecteddata) {
        this.selectedRecord = [];
        this.selectedRecord = globalSelecteddata;
    }
}