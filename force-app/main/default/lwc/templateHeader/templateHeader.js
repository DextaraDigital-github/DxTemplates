import { LightningElement, wire, api } from 'lwc';
import { logError } from 'c/dxError';
import saveDocumentTemplateSectionDetails from '@salesforce/apex/SaveDocumentTemplatesection.saveDocumentTemplateSectionDetails';
import deletetemplate from '@salesforce/apex/SaveDocumentTemplatesection.deletetemplate';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import gettemplatesectiondata from '@salesforce/apex/SaveDocumentTemplatesection.gettemplatesectiondata';
import getAllPopupMessages from '@salesforce/apex/PopUpMessageSelector.getAllConstants';
import { NavigationMixin } from 'lightning/navigation';
import { findTallBandCells } from 'c/dxPdfFonts';

export default class TemplateHeader extends NavigationMixin(LightningElement) {

  columnvalue;
  columnfirstvalue;
  @api pdfLinks;
  @api rowcount;
  @api sectiontype;
  columnvalueList = [];
  columnfirstvalueList=[];
  @api selectedObjectName;
  @api sectionrecordid;
  @api isDisabled = false;
  headerMap =[];
  headerSectionsMap = [];
  headerFirstSectionsMap=[];
  @api documenttemplaterecord;
  @api showheaderdetails = false;
  @api hideActionButtons = false;
  @api checkBeforeSave;
  _dirty = false;

  @api
  get dirty() {
    return this._dirty;
  }

  @api
  save() {
    return this.handlesectionsave();
  }

  get showActionButtons() {
    return !this.hideActionButtons;
  }

  emitDataSaved(saved) {
    this._dirty = !saved;
    this.dispatchEvent(new CustomEvent('datasaved', { detail: saved }));
  }
  classvar = 'slds-col slds-size_1-of-3';
  classfirstvar = 'slds-col slds-size_1-of-3';
  showfirstpageheader=false;
  displayOn = 'all';
  pins = null;
  loadedPageProperties = null;
  contentRevision = 0;
  popUpMessage;
  oldHeaderColumnList = {};
  oldHeaderFirstColumnList={};
  whereCondition ="";
  whereClause = " IsActive__c = true";

  Recorddetailsnew = {
    Name: '', DxCPQ__Section_Content__c: '', DxCPQ__DisplaySectionName__c: false,
    DxCPQ__New_Page__c: false,
    DxCPQ__Document_Template__c: '',
    DxCPQ__Sequence__c: 0,
    DxCPQ__Type__c: '',
    Id: '',
    DxCPQ__Document_Clause__c: ''
  };
  countoptions = [{ label: '1', value: '1' }, { label: '2', value: '2' }, { label: '3', value: '3' }];
  displayOnOptions = [
    { label: 'All pages', value: 'all' },
    { label: 'First page only', value: 'first' },
    { label: 'All pages except the first', value: 'notFirst' }
  ];


  @wire(getAllPopupMessages)
  allConstants({ error, data }) {
    if (data) {
      this.popUpMessage = data;
    } else {
      this.error = error;
    }
  }

  connectedCallback() {
    this.whereCondition = "DxCPQ__Document_Template__r.DxCPQ__Related_To_Type__c = " + "\'" + this.selectedObjectName + "\'" + " AND DxCPQ__Type__c = " + "\'" + this.sectiontype + "\'";
    this.whereClause = this.whereCondition;
  }

  handleDiffHeader(event){
    this.showfirstpageheader = event.detail.checked;
    const firstHeaderEvent = new CustomEvent('firstheader', {detail: event.detail.checked });
    this.dispatchEvent(firstHeaderEvent);
  }

  handleDisplayOnChange(event) {
    this.displayOn = event.detail.value;
    this.emitDataSaved(false);
  }

  get pagePropertiesJson() {
    return this.loadedPageProperties || (this.documenttemplaterecord && this.documenttemplaterecord.DxCPQ__PDF_Page_Properties__c) || null;
  }

  get headerHeightWarning() {
    if (this.contentRevision < 0) {
      return '';
    }
    const normal = findTallBandCells(this.headerSectionsMap, this.pagePropertiesJson, 'normalHeader');
    const first = this.showfirstpageheader
      ? findTallBandCells(this.headerFirstSectionsMap, this.pagePropertiesJson, 'firstHeader')
      : null;
    if (!normal && !first) {
      return '';
    }
    if (normal && first) {
      return `Header content may be cut off in the PDF (it looks taller than the ${normal.configuredPx} px header / ${first.configuredPx} px first-page header). Shorten the text or raise the height in Page Settings.`;
    }
    if (first) {
      return `First-page header content may be cut off in the PDF (it looks taller than the ${first.configuredPx} px first-page header). Shorten the text or raise the height in Page Settings.`;
    }
    return `Header content may be cut off in the PDF (it looks taller than the ${normal.configuredPx} px header). Shorten the text or raise the height in Page Settings.`;
  }

  get firstPageConflictWarning() {
    if (this.displayOn === 'notFirst' && this.showfirstpageheader) {
      return 'First-page header will not print because "Show header on" is set to "All pages except the first". Choose "All pages" to print it, or untick "Unique First Page Header".';
    }
    return '';
  }

  handlefirstcolumncomboChange(event){
    this.columnfirstvalueList = [];
    this.columnfirstvalue = event.detail.value;
    this.handlefirstcolumnsClass(this.columnfirstvalue);
    if (this.headerFirstSectionsMap.length > 0) {
      if (this.headerFirstSectionsMap.length < this.columnfirstvalue) {
        for (var i = this.headerFirstSectionsMap.length; i < this.columnfirstvalue; i++) {
          if (this.oldHeaderFirstColumnList[i]) {
            this.headerFirstSectionsMap.push(this.oldHeaderFirstColumnList[i]);
          }
          else {
            this.columnfirstvalueList.push(i);
            this.headerFirstSectionsMap.push({ "value": "", "indexvar": i+3, "columnFirstCount":this.columnfirstvalue, "key": (new Date()).getTime() + ":" + i, "headerVal": "" })
            //this.headerSectionsMap.push({ "value": "", "indexvar": i+3,  "key": (new Date()).getTime() + ":" + i })
          }
        }
      }
      else if (this.headerFirstSectionsMap.length > this.columnfirstvalue) {
        this.handleColumnRemoval();
      }
    }
    else {
      for (var i = 0; i < this.columnfirstvalue; i++) {
        this.columnfirstvalueList.push(i);
        this.headerFirstSectionsMap.push({ "value": "", "indexvar": i+3, "columnFirstCount":this.columnfirstvalue, "key": (new Date()).getTime() + ":" + i, "headerVal": "" })
        //this.headerSectionsMap.push({ "value": "", "indexvar": i+3, "key": (new Date()).getTime() + ":" + i })
      }
    } 
    //this.headerSectionsMap.push (this.headerFirstSectionsMap) 
    let refData = {
      "0":{"0":""},
      "1":{"0":"Left", "1":"Right"},
      "2":{"0":"Left", "1":"Center", "2":"Right"}
    }
    this.headerFirstSectionsMap.forEach(item => {
        item.columnFirstCount = this.columnfirstvalue;
        item.headerVal = refData[this.columnfirstvalue - 1][item.indexvar-3];
    });
    this.contentRevision++;
    this.emitDataSaved(false);
  }

  handlefirstcolumnsClass(columncount) {
    this.classfirstvar = 'slds-col slds-size_1-of-' + columncount;
  }

  handlecolumnsClass(columncount) {
    this.classvar = 'slds-col slds-size_1-of-' + columncount;
  }

  handlecolumncomboChange(event) {
    this.columnvalueList = [];    
    this.columnvalue = event.detail.value;
    this.handlecolumnsClass(this.columnvalue);
    if (this.headerSectionsMap.length > 0) {
      if (this.headerSectionsMap.length < this.columnvalue) {
        for (var i = this.headerSectionsMap.length; i < this.columnvalue; i++) {
          if (this.oldHeaderColumnList[i]) {
            this.headerSectionsMap.push(this.oldHeaderColumnList[i]);
          }
          else {
            this.columnvalueList.push(i);          
            this.headerSectionsMap.push({ "value": "", "indexvar": i, "key": (new Date()).getTime() + ":" + i , "columnCount": this.columnvalue, "headerVal": ''})
          }
        }
      }
      else if (this.headerSectionsMap.length > this.columnvalue) {
        this.handleColumnRemoval();
      }
    }
    else {
      for (var i = 0; i < this.columnvalue; i++) {
        this.columnvalueList.push(i);     
        this.headerSectionsMap.push({ "value": "", "indexvar": i, "key": (new Date()).getTime() + ":" + i , "columnCount": this.columnvalue, "headerVal": '' })
      }
    }
    //adding headval in headerSectionsMap
    let refData = {
      "0":{"0":""},
      "1":{"0":"Left", "1":"Right"},
      "2":{"0":"Left", "1":"Center", "2":"Right"}
    }
    this.headerSectionsMap.forEach(item => {
        item.columnCount = this.columnvalue;
        item.headerVal = refData[this.columnvalue - 1][item.indexvar];
    });
    this.contentRevision++;
    this.emitDataSaved(false);
    //console.log('columnvalueList ---> ', this.columnvalueList);
    console.log('headerSectionsMap after column value changed ---> ', this.headerSectionsMap);
  }

  /* Header Changes Start*/
  handleColumnRemoval() {
    let headerColumnsList = {};
    let headerFirstColumnsList ={};
    let size = 0;
    const tempColumnfirstValue = +this.columnfirstvalue+3;

    for (let i = 0; i < this.headerFirstSectionsMap.length; i++) {
      let tempColumnDetail = this.headerFirstSectionsMap[i];
      // if (tempColumnDetail.indexvar < this.columnvalue && tempColumnDetail.uniqueFirst == null) {
      //   headerColumnsList[tempColumnDetail.indexvar] = tempColumnDetail;
      //   size += 1;
      // }
      if(tempColumnDetail.indexvar < tempColumnfirstValue){
        //headerColumnsList[tempColumnDetail.indexvar] = tempColumnDetail;
        let tempindexvar = +tempColumnDetail.indexvar-3;
        headerFirstColumnsList[tempindexvar] = tempColumnDetail;
        size += 1;
      }
      else {
        let tempindexvar = +tempColumnDetail.indexvar-3;
        this.oldHeaderFirstColumnList[tempindexvar] = tempColumnDetail;
      }
    }

    for (let i = 0; i < this.headerSectionsMap.length; i++) {
      let tempColumnDetail = this.headerSectionsMap[i];
      if (tempColumnDetail.indexvar < this.columnvalue) {
        headerColumnsList[tempColumnDetail.indexvar] = tempColumnDetail;
        size += 1;
      }
      else {
        this.oldHeaderColumnList[tempColumnDetail.indexvar] = tempColumnDetail;
      }
    }
    
    this.headerSectionsMap = [];
    this.headerFirstSectionsMap = [];
    for (let i = 0; i < 6; i++) {
      if (headerColumnsList[i]) {
        this.headerSectionsMap.push(headerColumnsList[i]);
      }
      if (headerFirstColumnsList[i]){
        //this.headerSectionsMap.push(headerColumnsList[i]);
        this.headerFirstSectionsMap.push(headerFirstColumnsList[i]);
      }
    }
    let headerVal='';
    let refData = {
      "0":{"0":""},
      "1":{"0":"Left", "1":"Right"},
      "2":{"0":"Left", "1":"Center", "2":"Right"}
    }
    this.headerSectionsMap.forEach(item => {
        item.columnCount = this.columnvalue;
        item.headerVal = refData[this.columnvalue - 1][item.indexvar];
    });
    this.headerFirstSectionsMap.forEach(item => {
        item.columnFirstCount = this.columnfirstvalue;
        item.headerVal = refData[this.columnfirstvalue - 1][item.indexvar - 3]; // first-page cells are numbered 3 to 5
    });
  }
  /* Header Changes End by Rahul */

  @api
  handleActivateTemplate(isActive) {
    this.isDisabled = isActive;
  }

  //Custom Event Method which will be called from templateHeaderType Child
  saverichtextheader(event) {
    const data = event.detail;
    // Only the text is updated. A new key would rebuild the editor being typed in (the cursor is lost after one
    // character), and moving the column to the end would swap the columns.
    this.headerSectionsMap.forEach((column, index) => {
      if (column.indexvar == data.indexvar) {
        this.headerSectionsMap[index] = { ...column, value: data.value };
      }
    });
    this.headerFirstSectionsMap.forEach((column, index) => {
      if (column.indexvar == data.indexvar) {
        this.headerFirstSectionsMap[index] = { ...column, value: data.value };
      }
    });
    this.contentRevision++;
    this.emitDataSaved(false);
  }

  @api loadsectionsvaluesforCreation() {
    this.showheaderdetails = true;
    this.columnvalue = null;
    this.columnfirstvalue = null;
    this.columnvalueList = [];
    this.columnfirstvalueList = [];
    this.headerSectionsMap = [];
    this.headerFirstSectionsMap = [];
    this.showfirstpageheader = false;
    this.displayOn = 'all';
    this.pins = null;
    this.loadedPageProperties = null;
    this.contentRevision++;

    this.Recorddetailsnew = {
      Name: '', DxCPQ__Section_Content__c: '', DxCPQ__DisplaySectionName__c: false,
      DxCPQ__New_Page__c: false,
      DxCPQ__Document_Template__c: '',
      DxCPQ__Sequence__c: 0,
      DxCPQ__Type__c: '',
      Id: '',
      DxCPQ__Document_Clause__c: ''
    };
    this.emitDataSaved(true);
  }

  @api loadsectionvaluesforedit(recordID) {
    this.emitDataSaved(true);
    this.showheaderdetails = true;
    this.headerSectionsMap = [];
    this.headerFirstSectionsMap = [];
    this.showfirstpageheader = false;
    this.displayOn = 'all';
    this.pins = null;
    this.loadedPageProperties = null;
    gettemplatesectiondata({ editrecordid: recordID })
      .then(result => {
        if (result != null) {
          this.loadedPageProperties = (result.DxCPQ__Document_Template__r && result.DxCPQ__Document_Template__r.DxCPQ__PDF_Page_Properties__c) || null;
          var sectioncontent = JSON.parse(result.DxCPQ__Section_Content__c);
          this.pins = Array.isArray(sectioncontent.pins) ? sectioncontent.pins : null;
          this.columnvalue = sectioncontent.sectionsCount;
          this.translateEnabled = this.columnvalue > 0? false: true;
          this.columnfirstvalue = sectioncontent.sectionsFirstCount;
          this.displayOn = ['all', 'first', 'notFirst'].includes(sectioncontent.displayOn) ? sectioncontent.displayOn : 'all';
          if (sectioncontent.sectionsFirstCount>0){
            this.showfirstpageheader = true;
          }
          //this.showfirstpageheader = true;
          setTimeout(() => { 
            try{
              this.template.querySelector('[data-id="uniqueheader"]').checked = this.showfirstpageheader; 
              // this.columnfirstvalue = sectioncontent.sectionsFirstContent;
              // this.template.querySelector('[data-id="firstcombobox"]').value = this.columnfirstvalue;
              //this.columnfirstvalue = sectioncontent.sectionsFirstContent;
              this.handlefirstcolumnsClass(this.columnfirstvalue);
            }
            catch(error){
              console.log('error in setTimeout for checked error >> ', error.message);
            }
          });

           /* Fix for Header Onload Alignment by Rahul*/
          let sectionsMapTemp = sectioncontent.sectionsContent;
          sectionsMapTemp.sort((a, b) => {
            return a.indexvar - b.indexvar;
          });
          let firstSectionsMap =[];
          let sectionsMap=[];
          sectionsMapTemp.forEach((sectionmap)=>{
            if (sectionmap.indexvar>2){
              firstSectionsMap.push(sectionmap)
            }
            else sectionsMap.push(sectionmap)
          })
          this.headerFirstSectionsMap= firstSectionsMap;
          this.headerSectionsMap = sectionsMap; 
          //this.headerSectionsMap = sectionsMapTemp;
           /* Fix for Header Onload Alignment by Rahul*/
          this.handlecolumnsClass(this.columnvalue);
          this.contentRevision++;
          //this.handlefirstcolumnsClass(this.columnfirstvalue);
        }
      })
      .catch(error => {
        console.log('error loadsectionsectionvaluesforedit header' + JSON.stringify(error));
      })
  }

  //code added by Bhavya to check if the style attribute is present in the Img tag
  identifyStyleTag(str){
    const regex = /<img\b[^>]*\bstyle\s*=\s*["'][^"']*["']/i;
    return regex.test(str);
    
  }

  async handlesectionsave(event) {
    if (this.checkBeforeSave && !(await this.checkBeforeSave())) {
      return undefined;
    }
    if (!this.columnvalue) {
      this.showToast('Column count needed', 'Choose a column count for the header before saving.', 'error');
      return undefined;
    }
    const firstPageHeaderOn = this.showfirstpageheader;
    if (firstPageHeaderOn && !this.columnfirstvalue) {
      this.showToast('First page header incomplete', 'Unique First Page Header is ticked, so choose its column count before saving (or untick it).', 'error');
      return undefined;
    }
    this.Recorddetailsnew.Name = this.sectiontype;
    var currecid = this.sectionrecordid;
    // The PDF shows a separate first-page header whenever sectionsFirstCount is saved, so the first-page header is only
    // saved while "Unique First Page Header" is ticked (its text stays in memory in case the box is ticked again).
    this.headerMap = this.headerSectionsMap.concat(firstPageHeaderOn ? this.headerFirstSectionsMap : []);
    if (this.headerMap.length > 0) {
      this.headerMap.forEach((loopvar) => {

        var sectionval = loopvar.value;
        if (sectionval.includes('img') && !this.identifyStyleTag(sectionval)) {
          // Use explicit height and auto width because Blob.toPdf ignores max-height:100%.
          const styleTag = 'style="height:50px; width:auto; margin:0 50px 0 0;"';
          sectionval = sectionval.replace(/(<img\b[^>]*)(style\s*=\s*["'][^"']*["'])?([^>]*>)/i, (match, p1, p2, p3) => {
              if (p2) {
                  return `${p1}${p2.slice(0, -1)}; ${styleTag.slice(7)}`;
              }
              return `${p1} ${styleTag}${p3}`;
          });

          console.log('Updated sectionVal:', sectionval);
          loopvar.value = sectionval;
        }
      });

      console.log('this.headerMap after adding styles ---> ', this.headerMap);
      var obj = {};
      obj.sectionsCount = this.columnvalue;
      obj.sectionsFirstCount = firstPageHeaderOn ? this.columnfirstvalue : null;
      obj.displayOn = this.displayOn;
      obj.sectionsContent = this.headerMap;
      if (this.pins && this.pins.length > 0) {
        obj.pins = this.pins;
      }
      this.Recorddetailsnew.DxCPQ__Section_Content__c = JSON.stringify(obj);
    }

    if (currecid != '' && this.sectionrecordid.indexOf('NotSaved') == -1) {
      this.Recorddetailsnew.Id = this.sectionrecordid;
    }
    this.Recorddetailsnew.DxCPQ__Sequence__c = this.rowcount;
    this.Recorddetailsnew.DxCPQ__Type__c = this.sectiontype;
    this.Recorddetailsnew.DxCPQ__Document_Template__c = this.documenttemplaterecord.Id;

    if (this.Recorddetailsnew.Name != '' && this.Recorddetailsnew.Name != null) {
      return saveDocumentTemplateSectionDetails({ Recorddetails: this.Recorddetailsnew })
        .then(result => {
          if (result != null) {
            this.savedRecordID = result;
            this.sectionrecordid = this.savedRecordID.Id;
            const event4 = new ShowToastEvent({
              title: 'Success',
              message: 'Section "' + this.Recorddetailsnew.Name + '"' + this.popUpMessage.TEMPLATEHEADER_CREATED,
              variant: 'success',
            });

            this.dispatchEvent(event4);
            this.emitDataSaved(true);
            var firecustomevent = new CustomEvent('savesectiondata', { detail: this.savedRecordID });
            this.dispatchEvent(firecustomevent);
            this.translateEnabled = false;
          } else {
            this.dispatchEvent(new ShowToastEvent({ title: 'Error', message: 'The header was not saved. An administrator can find the reason in the Transaction Logs.', variant: 'error' }));
          }
        })
        .catch(error => {
          const reasonText = logError('templateHeader', 'save', error, { sectionId: this.sectionrecordid });
          this.dispatchEvent(new ShowToastEvent({ title: 'Error', message: `The header was not saved. ${reasonText}`, variant: 'error' }));
        })
    }
    //this.template.querySelector('c-template-designer-cmp').showPreview = true;
  }

  handlehelp(){
    let relatedObjectsMap = this.pdfLinks.find(item => item.MasterLabel === 'Header');
    let pdfUrl = relatedObjectsMap ? relatedObjectsMap.DxCPQ__Section_PDF_URL__c : null;
    const config = {
      type: 'standard__webPage',
      attributes: {
          url: pdfUrl
        }
    };
    this[NavigationMixin.Navigate](config);
  }

    
  async handlesectionDelete() {
    if (this.sectionrecordid.indexOf('NotSaved') !== -1) {
      this.dispatchEvent(new CustomEvent('deletesectiondata', { detail: this.sectionrecordid }));
      return;
    }
    if (this.checkBeforeSave && !(await this.checkBeforeSave())) {
      return;
    }
    try {
      const result = await deletetemplate({ secidtobedeleted: this.sectionrecordid, doctemplateid: this.documenttemplaterecord.Id });
      if (result == null) {
        this.showToast('Error', 'The header was not deleted. An administrator can find the reason in the Transaction Logs.', 'error');
        return;
      }
      this.showToast('Success', 'The header was deleted.', 'success');
      this.dispatchEvent(new CustomEvent('deletesectiondata', { detail: this.sectionrecordid }));
    } catch (error) {
      const reasonText = logError('templateHeader', 'delete', error, { sectionId: this.sectionrecordid });
      this.showToast('Error', `The header was not deleted. ${reasonText}`, 'error');
    }
  }

  showToast(title, message, variant) {
    const toastEvent = new ShowToastEvent({
        title: title,
        message: message,
        variant: variant
    });
    this.dispatchEvent(toastEvent);
  }

}