import { LightningElement, track, api, wire } from 'lwc';
import { logError } from 'c/dxError';
import saveDocumentTemplateSectionDetails from '@salesforce/apex/SaveDocumentTemplatesection.saveDocumentTemplateSectionDetails';
import ClauseBody from '@salesforce/apex/SaveDocumentTemplatesection.ClauseBody';
import deletetemplate from '@salesforce/apex/SaveDocumentTemplatesection.deletetemplate';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import { NavigationMixin } from 'lightning/navigation';
import gettemplatesectiondata from '@salesforce/apex/SaveDocumentTemplatesection.gettemplatesectiondata';
import getSObjectListFiltering from '@salesforce/apex/RelatedObjectsClass.getSObjectListFiltering';
import createRuleCondition from '@salesforce/apex/RelatedObjectsClass.createRuleCondition';
import getConditions from '@salesforce/apex/RelatedObjectsClass.getExistingConditions';
import { getDomainUrl } from 'c/dxApexCache';
import { upgradeEditorFonts, fontOptionsWith, EDITOR_SIZE_OPTIONS, applyEditorFormat, currentSelection, captureSelection, hasTextSelection, formatLinkUrl, formatSelection, insertAtCursor, insertPlainText } from 'c/dxPdfFonts';
import { loadCustomFamilies } from 'c/dxFontList';
import LightningPrompt from 'lightning/prompt';
import deleteContentVersions from '@salesforce/apex/ScreenshotController.deleteContentVersions';
import getOriginalImageIds from '@salesforce/apex/ScreenshotController.getOriginalImageIds';
import getSearchedContentVersions from '@salesforce/apex/FooterClass.getSearchedContentVersions';
import { createRuleConditionHierarcy } from 'c/conditionUtil';
import resetRulesForTemplate from '@salesforce/apex/RelatedObjectsClass.handleTemplateRuleResetCondition';
import getContentVersions from '@salesforce/apex/FooterClass.getContentVersions';
import { copyText } from 'c/dxClipboard';
import DxSectionCss from 'c/dxSectionCss';
export default class TemplateContentDetails extends NavigationMixin(LightningElement) {
  sectioncssval = '';
  cssPrefilled = false;
  clauseGone = false;
  //variables added by Bhavya for Resizing Image in Context Section
  @track showResizeModal = false;
  process = '';
  cvLst = [];
  imagesJSON = [];
  resizedData = '';
  @track showMergeField = false;
  mergeFieldError = '';
  showimages = false;
  imagesfound = false;
  attributes = {};
  styleString = '';
  @track srcs = [];
  reload = false;
  @track key = 0;
  updatedImg = false;
  @track updatedRichTextVal;
  showAddedImages = false;
  @track showPreview = false;
  @track storeRichTextVal;
  @track reloadVar = false;
  domainbaseUrl;
  @track showNoImgErr = false;
  typingTimer;
  doneTypingInterval = 1000;
  updateClicked = 'No';
  imageUrls = [];
  mainimageUrls = [];
  isLoaded = false;
  isModalOpen = false;
  showMergeFields = false;
  newpage = false;
  @api pdfLinks;
  @api documenttemplaterecord;
  @api selectedObjectName;
  @track relatedtoTypeObjChild;
  @api showdetails = false;
  @api recordidtoedit = '';
  @api showclausescreen = false;
  @api disableButton = false;
  @api disabledeleteButton = false;
  @api sectiontype = '';
  @api rowcount;
  @api recordidvalueprop;
  @api sectionrecordid;
  @track showBool = false;
  @track clauseId = '';
  @track richtextVal = 'Hello';
  @track value = [];
  @track mergefieldname;
  @track savedRecordID;
  isDisabled = false;
  lockedFor = null;
  selectedClauseId;
  @track ruleCondition = false;
  @track globalItems;
  @track selectedMergefields = [];
  @api whereCondition ="";
  whereClause = " IsActive__c = true";
  @api hideVisibilityFilter = false;
  @api hideActionButtons = false;
  @api checkBeforeSave;
  _dirty = false;
  @track customFamilies = [];

  @api
  get dirty() {
    return this._dirty;
  }

  @api
  save() {
    return this.handlesectionsave();
  }

  get showVisibilityFilter() {
    return !this.hideVisibilityFilter;
  }

  get showActionButtons() {
    return !this.hideActionButtons;
  }

  emitDataSaved(saved) {
    this._dirty = !saved;
    this.dispatchEvent(new CustomEvent('datasaved', { detail: saved }));
  }

  @api isSaved;
  @track Recorddetailsnew = {
    Name: '',
    DxCPQ__Section_Content__c: '',
    DxCPQ__DisplaySectionName__c: false,
    DxCPQ__New_Page__c: false,
    DxCPQ__Document_Template__c: '',
    DxCPQ__Sequence__c: 0,
    DxCPQ__Type__c: '',
    Id: '',
    DxCPQ__RuleId__c: '',
    DxCPQ__Document_Clause__c: '',
    DxCPQ__Section_Visibility_Rule__c:'',
    DxCPQ__Resized_Images_Data__c : ''
  };
    formats = [
        'font',
        'size',
        'bold',
        'italic',
        'underline',
        'strike',
        'list',
        'indent',
        'align',
        'link',
        'image',
        'table',
        'header',
        'color',
        'code-block',
        'script', 'direction',
        'image'
    ];
 //filter
  @track listOfExistingConditions = [];
  @track fieldWrapper;
  ruleExpression;
  ruleConditions = [];
  ruleExists = false;
  allConditions=[];
  conditionExists=false;
  conditionsArr = [];
  mapOfRC = new Map();

  @wire(getContentVersions) wiredcontentversions({ error, data }) {
    if (data) {
        if (data != null) {
            data.forEach((val) => {
                this.imageUrls.push({ Id: val.Id, URL: '/sfc/servlet.shepherd/version/download/' + val.Id, title: val.Title, width: null, height: null, cvId: val.Id });
            });
            this.showimages = true;
            this.mainimageUrls = this.imageUrls;
            if (this.imageUrls.length > 0) {
                this.imagesfound = true;
            }
            // console.log('this.imageUrls before width and height ---> ', this.imageUrls);
        }
    } else if (error) {
        console.log('error in Content Versions Fetch' + JSON.stringify(error));
    }
  }

  renderedCallback() {
    // Lock an active template once per (template, section, object) key so re-renders do not loop via handleRuleWrapperMaking.
    if (this.documenttemplaterecord && this.documenttemplaterecord.DxCPQ__Previously_Active__c == true) {
      const lockKey = `${this.documenttemplaterecord.Id}|${this.sectionrecordid}|${this.selectedObjectName}`;
      if (this.lockedFor !== lockKey) {
        this.lockedFor = lockKey;
        this.handleActivateTemplate(true, this.selectedObjectName);
      }
    } else {
      this.lockedFor = null;
    }
    const richTextEditor = this.template.querySelector('[data-id="dev-richtext"]');
    // console.log('richtexteditor ---> ', richTextEditor);
    if(richTextEditor && this.reloadVar == false){
      this.reload = true;

      // console.log('call refresh');
    }
  }

  handlename(event) {
    this.Recorddetailsnew.Name = event.detail.value;
    this.emitDataSaved(false);
  }

  selectItemEventHandler(event) {
    this.clauseId = event.detail.selectedRecord.recordId;
    this.selectedClauseId = event.detail.selectedRecord.recordId;
    this.richtextVal = event.detail.selectedRecord.recordObject.DxCPQ__Body__c;
    this.updatedRichTextVal = this.richtextVal;
    this.Recorddetailsnew.Name = event.detail.selectedRecord.recordName;
  }
  /*filter*/

  connectedCallback() {
    loadCustomFamilies().then(list => { this.customFamilies = list; });
    this.reload = true;

      getDomainUrl()
      .then(result => {
        if (result != null) {
          this.domainbaseUrl = result;
          // console.log('domain base url ---> ', this.domainbaseUrl);
        }
      })
      .catch(error => {
        logError('templateContentDetails', 'getDomainUrl', error);
      })
    this.handleRuleWrapperMaking();
    // The clause lookup keeps the filter the class starts with (active clauses only); an old line here replaced it with undefined.
    console.log('sectionrecordid',this.sectionrecordid);
    this.template.addEventListener("closemodal", (evt) => {
      console.log("Notification event", evt);
    });
  }
   handleFiltering() {
      this.ruleCondition = true;
      this.template.querySelector('[data-id="filter"]').show();
  }
   closePreviewModal() {
      this.ruleCondition = false;
      this.template.querySelector('[data-id="filter"]').hide();
  }
  handleRuleWrapperMaking() {
    if (this.selectedObjectName !== undefined) {
      getSObjectListFiltering({
        selectedChildObjectLabel: this.selectedObjectName
        })
      .then((result) => {
          this.fieldWrapper = result;
      })
      .catch((error) => {
          console.log('error while Filtering the Object -> handleRuleWrapperMaking', error);
      });
    }
  }
     async handleCreateRules(event) {
      if (this.checkBeforeSave && !(await this.checkBeforeSave())) {
          return;
      }
      const conditionChild = this.template.querySelector('c-conditioncmp').getConditionDetails();
      this.ruleExpression = conditionChild.expression;
      this.createRuleConditionObjects(conditionChild.listOfConditions);
      let listOfConditions = JSON.stringify(this.ruleConditions);
      let deleteIds = null;
      let ruleExp = JSON.stringify(this.ruleExpression);
      createRuleCondition({
              ruleConditions: listOfConditions,
              ruleExpression: ruleExp,
              deleteIds: deleteIds,
              sectionrecordid: this.sectionrecordid
          })
          .then(result => {
              this.ruleIdCreated = result;
              this.ruleExists = true;
              let event = new Object();
              this.getExistingConditions(event);
          })
          .catch(error => {
              const reasonText = logError('templateContentDetails', 'create rule', error, { sectionId: this.sectionrecordid });
              this.dispatchEvent(new ShowToastEvent({ title: 'Error', message: `The rule was not saved. ${reasonText}`, variant: 'error' }));
          });
      this.template.querySelector('[data-id="filter"]').hide();
  }
   createRuleConditionObjects(arrayList) {
      this.hasSpecialCharacter = false;
      let regExpr = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]+/;
      arrayList.forEach(condition => {
          let tempObj = {};
          tempObj.Id = condition.Id;
          tempObj.conditionName = condition.conditionName;
          tempObj.dataType = condition.dataType;
          if (condition.operator == '==') {
              tempObj.operator = '==';
          } else {
              tempObj.operator = condition.operator;
          }
          tempObj.selectedObject = condition.selectedObject;
          tempObj.selectedField = condition.selectedField;
          tempObj.value = condition.value;
          if (regExpr.test(tempObj.value)) {
              this.hasSpecialCharacter = true;
          }
          tempObj.conditionIndex = condition._index;
          this.ruleConditions.push(tempObj);
          if (condition.children && condition.children.length > 0) {
              condition.children.forEach(child => {
                  if (child.group && child.group.length > 0) {
                      this.createRuleConditionObjects(child.group);
                  }
              })
          }
      })
  }
   async handleRuleUpdates(event) {
      if (this.checkBeforeSave && !(await this.checkBeforeSave())) {
          return;
      }
      this.ruleConditions = [];
      const conditionChild = this.template.querySelector('c-conditioncmp').getConditionDetails();
      this.createRuleConditionObjects(conditionChild.listOfConditions);
      let listOfConditions = JSON.stringify(this.ruleConditions);
      let expression = JSON.stringify(conditionChild.expression);
      let deleteIds = this.removeDeletedConditions(this.ruleConditions, this.conditionsArr);
      if (!this.hasSpecialCharacter) {
          createRuleCondition({
                  ruleConditions: listOfConditions,
                  ruleExpression: expression,
                  deleteIds: deleteIds,
                  sectionrecordid: this.sectionrecordid
              })
              .then(result => {
                  this.ruleExists = true;
                  this.ruleExpression = expression;

                  let event = new Object();
                  this.getExistingConditions(event);
              })
              .catch(error => {
                  console.log('createRuleCondition error occurred' + JSON.stringify(error));
              });
      }
      this.template.querySelector('[data-id="filter"]').hide();
  }
   getExistingConditions(event) {
      this.mapOfRC = new Map();
      this.conditionsArr = [];
      this.conditionExists = false;
      this.allConditions = [];
      this.listOfExistingConditions = [];
      getConditions({ ruleName: this.ruleIdCreated })
        .then(result => {
            if (result.length > 0) {
                this.conditionsArr = JSON.parse(JSON.stringify(result));
                this.lstofactualConditions = this.conditionsArr;
                this.conditionsArr.forEach(con => {
                    this.mapOfRC.set(con.Name, con);
                });
                if (this.fieldWrapper !== undefined) {
                    let conditionResult = createRuleConditionHierarcy(this.ruleExpression, this.mapOfRC, this.fieldWrapper);
                    this.listOfExistingConditions = conditionResult.listOfConditions;
                    this.selectedGlobalValue = conditionResult.selectedGlobalValue;
                    this.conditionExists = true;
                }
            }
        })
        .catch(error => {
            console.log('Apex Call getExistingConditions Erroneous');
            console.log(error);
        })
  }
  removeDeletedConditions(listOfConditions, receivedConditions) {
      let existingIds = [];
      let receivedIds = [];
      listOfConditions.forEach(con => {
          if (con.Id) {
              existingIds.push(con.Id);
          }
      })
      receivedConditions.forEach(con => {
          receivedIds.push(con.Id);
      })
      receivedIds = receivedIds.filter(el => {
          return !existingIds.includes(el);
      });
      return receivedIds;
  }
    handleFilterRuleReset() {

      resetRulesForTemplate({
              templateRuleId: this.ruleIdCreated
          })
          .then(result => {
              if (result == 'Success') {

                  this.ruleIdCreated = null;

                  this.listOfExistingConditions = [];
                  this.conditionsArr = [];
                  this.ruleExists = false;
                  this.filteringCondition = '';
                  this.ruleConditions = [];
                  this.ruleCondition = false;

                  this.handlesectionsave(null);
              } else {
                  const Errormsg = new ShowToastEvent({
                      title: 'Error',
                      message: 'Reset didn\'t work',
                      variant: 'Error'
                  });
                  this.dispatchEvent(Errormsg);
              }
          })
          .catch(error => {
              console.log('reset Rules error occurred' + JSON.stringify(error));
          });
      this.ruleCondition = false;
      this.template.querySelector('c-modal').hide();
  }

  /*filter*/
  updateItemEventHandler(event) {
    this.selectedClauseId = undefined;
    this.clauseGone = false;
    this.clauseId = '';
    this.richtextVal = '';
    this.updatedRichTextVal = this.richtextVal;
    this.Recorddetailsnew.Name = '';
  }

  handleClauseSelection(event) {
    this.clauseId = event.detail.value;
    this.clauseGone = false;
    const clauseIdstring = JSON.stringify(this.clauseId)
    ClauseBody({ inputparam: clauseIdstring })
      .then(result => {
        if (result != null) {
          this.richtextVal = result.DxCPQ__Body__c;
          this.updatedRichTextVal = this.richtextVal;
          this.Recorddetailsnew.Name = result.Name;
        }
      })
      .catch(error => {
          logError('templateContentDetails', 'handleClauseSelection', error);
        });
  }

  @api handleObjectNameSelection(objName) {
    this.selectedObjectName = objName;
    this.handleRuleWrapperMaking();
  }

  @api handleActivateTemplate(isActive, objName) {
    this.selectedObjectName = objName;
    this.isDisabled = isActive;
    this.disableButton = isActive;
    this.disabledeleteButton = isActive;
    this.handleRuleWrapperMaking();
  }

  handlechange(event) {
    this.newpage = event.detail.checked;
    this.emitDataSaved(false);
  }

  handleclauseremoval() {
    this.clauseId = '';
    this.clauseGone = false;
    this.richtextVal = '';
    this.updatedRichTextVal = this.richtextVal;
    this.Recorddetailsnew.Name = '';
  }

  //code added by Bhavya to preserve the spaces in Context section
  handleWhiteSpacesinText(str){
    str = str.replace(/  /g, '&nbsp;&nbsp;');
    return str;
  }  

  // The PDF engine prints a lone lowercase `courier` in Times; a stack ending in a generic name gives Courier.
  upgradeLegacyFonts(str) {
    return upgradeEditorFonts(str);
  }

  // A New Page section is stored inside a page-break div and reopens with that div in the editor, so take the
  // old wrapper(s) off before the save adds one back (otherwise they nest more deeply on every save).
  // The custom section CSS is stored the same way: a div with only a style attribute around the whole text.
  readCssWrapper(str) {
    const match = /^\s*<div style="([^"]*)">([\s\S]*)<\/div>\s*$/i.exec(str || '');
    if (!match || /^\s*page-break-before\s*:/i.test(match[1])) { return null; }
    return { css: match[1], inner: match[2] };
  }

  removePageBreakWrappers(str) {
    const wrapper = /^\s*<div style="page-break-before\s*:\s*always;?">([\s\S]*)<\/div>\s*$/i;
    while (wrapper.test(str)) { str = str.replace(wrapper, '$1'); }
    return str;
  }

  async handlesectionsave(event) {
    if (this.checkBeforeSave && !(await this.checkBeforeSave())) {
      return undefined;
    }
    this.richtextVal = this.removePageBreakWrappers(this.upgradeLegacyFonts(this.handleWhiteSpacesinText(this.richtextVal)));
    if (this.cssPrefilled) {
      const wrapped = this.readCssWrapper(this.richtextVal);
      if (wrapped) { this.richtextVal = wrapped.inner; }
    }
    var richtextvalvar = this.richtextVal;
    this.updatedRichTextVal = this.richtextVal;
    var mergefieldsfinalList = [];

    this.selectedMergefields.forEach(val => {
      if (richtextvalvar.localeCompare(val) == 0) {
        mergefieldsfinalList.push(val);
      }
    });

    var currecid = this.sectionrecordid;
    if (this.richtextVal != '' && this.richtextVal != null) {
      let content = this.richtextVal;
      if (this.sectioncssval) {
        // a double quote would end the style attribute early
        content = `<div style="${this.sectioncssval.replace(/"/g, "'")}">` + content + `</div>`;
      }
      if (this.newpage) {
        content = "<div style=\"page-break-before : always;\">" + content + "</div>";
      }
      this.Recorddetailsnew.DxCPQ__Section_Content__c = content;
      this.Recorddetailsnew.DxCPQ__New_Page__c = this.newpage;
    }
    this.updatedRichTextVal = this.richtextVal;
    if (currecid != '' && this.sectionrecordid.indexOf('NotSaved') == -1) {
      this.Recorddetailsnew.Id = this.sectionrecordid;
    }
    this.Recorddetailsnew.DxCPQ__Sequence__c = this.rowcount;
    this.Recorddetailsnew.DxCPQ__Type__c = this.sectiontype;
    this.Recorddetailsnew.DxCPQ__RuleId__c = '';
    this.Recorddetailsnew.DxCPQ__Section_Visibility_Rule__c = this.ruleIdCreated;
    this.Recorddetailsnew.DxCPQ__Resized_Images_Data__c = JSON.stringify(this.imagesJSON);

    let clauseCheck = true;
    if (this.Recorddetailsnew.DxCPQ__Type__c == 'Clause') {
      if (this.clauseId != '' && this.clauseId != null) {
        this.Recorddetailsnew.DxCPQ__Document_Clause__c = JSON.stringify(this.clauseId);
      }
      else if (!(this.clauseGone && this.richtextVal)) {
        // A clause that was deleted later leaves the section with its own copy of the text; that can still be saved.
        clauseCheck = false;
      }
    }

    this.Recorddetailsnew.DxCPQ__Document_Template__c = this.documenttemplaterecord.Id;
    if (this.Recorddetailsnew.Name != '' && this.Recorddetailsnew.Name != null && clauseCheck) {
      this.clickedfirsttime = true;
      return saveDocumentTemplateSectionDetails({ Recorddetails: this.Recorddetailsnew })
        .then(result => {
          if (result != null) {
            this.savedRecordID = result;
            return this.updatingContentVersions().then(() => {
                const event4 = new ShowToastEvent({
                  title: 'Success',
                  message: 'Section "' + this.Recorddetailsnew.Name + '"' + ' was Saved',
                  variant: 'success',
                });
                this.dispatchEvent(event4);
                var firecustomevent = new CustomEvent('savesectiondata', { detail: this.savedRecordID });
                this.dispatchEvent(firecustomevent);
                this.emitDataSaved(true);
                this.translateEnabled = false;
              })
              .catch(error =>{
                const reasonText = logError('templateContentDetails', 'update section images', error, { sectionId: this.sectionrecordid });
                this.dispatchEvent(new ShowToastEvent({ title: 'Error', message: `The images of the section were not updated. ${reasonText}`, variant: 'error' }));
              });
            
          } else {
            this.dispatchEvent(new ShowToastEvent({ title: 'Error', message: 'The section was not saved. An administrator can find the reason in the Transaction Logs.', variant: 'error' }));
          }
          return undefined;
        })
        .catch(error => {
          const reasonText = logError('templateContentDetails', 'handlesectionsave', error);
          this.dispatchEvent(new ShowToastEvent({ title: 'Error', message: `The section was not saved. ${reasonText}`, variant: 'error' }));
        });
    }
    else {
      var error = 'Please enter the required details to save this section.';
      if(!clauseCheck){ error = 'Please select a pre-defined Clause to save this section.'}
      const Errormsg = new ShowToastEvent({
        title: 'Error',
        message: error,
        variant: 'Error',
      });
      this.dispatchEvent(Errormsg);
      return undefined;
    }
  }
  updatingContentVersions(){
     return new Promise((resolve, reject) => {
      let rCVIDs = this.imagesJSON.map(img => img.rCVID);
      console.log('rCVIDs found inside the updatingContentVersions ----> ',rCVIDs);
      //delete extra contentversions
      deleteContentVersions({rCVIDs : rCVIDs, allCVs: this.cvLst})
      .then(result => {
          console.log('ContentVersions deleted successfully.');    
          resolve();
      })
      .catch(error => {
          console.error('Error deleting ContentVersions:', error);
          reject(error);
      });
    });
  }

  handlecheckboxChange(event) {
    const mystring = JSON.stringify(event.detail.value);

    if (mystring.includes('New Page')) {
      this.Recorddetailsnew.DxCPQ__New_Page__c = true;
    } else {
      this.Recorddetailsnew.DxCPQ__New_Page__c = false;
    }

    if (mystring.includes('Display Section Name')) {
      this.Recorddetailsnew.DxCPQ__DisplaySectionName__c = true;
    } else {
      this.Recorddetailsnew.DxCPQ__DisplaySectionName__c = false;
    }
  }


  handlemergefieldselection(event) {
    this.mergefieldname = '{!' + this.documenttemplaterecord.DxCPQ__Related_To_Type__c + '.' + event.detail.value + '}';
  }

  handlemergefieldadd() {
    this.isTranslateModalOpen = false;
    this.mergeFieldError = '';
    this.template.querySelector('c-modal').show();
    this.showimages = false;
    this.showMergeField = true;
    this.isModalOpen = false;
    this.showAddedImages = false;
  }

  handlerowlevelmerge(event) {
    this.selectedRowIndex = event.currentTarget.dataset.index;
    this.isTranslateModalOpen = false;
    this.mergeFieldError = '';
    this.rowlevelmerge = true;
    this.template.querySelector('c-modal').show();
  }

  handleFieldSelect(event) {
    if (event.detail && event.detail.hasSelection) {
      this.mergeFieldError = '';
    }
  }

  selectedMergeToken() {
    const picker = this.template.querySelector('c-dx-lookup-fields-displaycmp');
    const mergeField = picker && picker.getMergeField();
    if (!mergeField) {
      return null;
    }
    return (typeof picker.getMergeFieldToken === 'function' && picker.getMergeFieldToken())
      || (mergeField.startsWith('Currency.') ? '{!' + mergeField + '}' : '{!' + this.selectedObjectName + '.' + mergeField + '}');
  }

  getMergeFieldCopy() {
    const token = this.selectedMergeToken();
    if (!token) {
      this.mergeFieldError = 'Choose a field first. If you selected a related object, pick a field from its list.';
      return;
    }
    this.mergeFieldError = '';
    this.mergefieldname = token;
    copyText(this.mergefieldname);
    this.selectedMergefields.push(this.mergefieldname);
    this.template.querySelector('c-modal').hide();
    this.showMergeField = false;
  }

  async getMergeField() {
    const token = this.selectedMergeToken();
    if (!token) {
      this.mergeFieldError = 'Choose a field first. If you selected a related object, pick a field from its list.';
      return;
    }
    this.mergeFieldError = '';
    this.mergefieldname = token;
    if(this.rowlevelmerge){
      this.isTranslateModalOpen = true;
      let updatedRecords = [...this.translatedRecords];
      updatedRecords[this.selectedRowIndex] = {
        ...updatedRecords[this.selectedRowIndex],
        Name: this.mergefieldname
      };
      this.translatedRecords = updatedRecords;
      this.rowlevelmerge = false;
    }
    else{
      this.template.querySelector('c-modal').hide();
      this.showMergeField = false;
      const range = this.savedRange;
      this.richtextVal = range ? await insertAtCursor(this.template.querySelector('lightning-input-rich-text'), range, this.mergefieldname, this.richtextVal) : this.richtextVal + this.mergefieldname;
      this.updatedRichTextVal = this.richtextVal;
    }
    this.selectedMergefields.push(this.mergefieldname);
    this.template.querySelector('c-modal').hide();
    this.showMergeField = false;
  }

  handleRichTextArea(event) {
    this.Recorddetailsnew.DxCPQ__Section_Content__c = event.detail.value;
    if(this.richtextVal != event.detail.value){
    this.richtextVal = event.detail.value;
    this.translateEnabled = this.richtextVal != null || this.richtextVal != ''? false: true;
      this.updatedRichTextVal = event.detail.value;
      this.emitDataSaved(false);
    }
  }

  async handlesectionDelete(event) {
    if (this.sectionrecordid.indexOf('NotSaved') !== -1) {
      var firecustomevent = new CustomEvent('deletesectiondata', { detail: this.sectionrecordid });
      this.dispatchEvent(firecustomevent);
    }
    else {
      if (this.checkBeforeSave && !(await this.checkBeforeSave())) {
        return;
      }
      deletetemplate({ secidtobedeleted: this.sectionrecordid, doctemplateid: this.documenttemplaterecord.Id })
        .then(result => {
          if (result != null) {
            var firecustomevent = new CustomEvent('deletesectiondata', { detail: this.sectionrecordid });
            this.dispatchEvent(firecustomevent);
          }
        })
        .catch(error => {
          const reasonText = logError('templateContentDetails', 'handlesectionDelete', error);
          this.dispatchEvent(new ShowToastEvent({ title: 'Error', message: `The section was not deleted. ${reasonText}`, variant: 'error' }));
        });
    }
  }

  @api resetvaluesonchildcmp() {
    this.emitDataSaved(true);
    this.savedRange = null;
    this.showclause = false;
    this.sectioncssval = '';
    this.cssPrefilled = false;
    this.ukey = (new Date()).getTime();
    this.clauseGone = false;
    this.Recorddetailsnew.Id = '';
    this.Recorddetailsnew.Name = '';
    this.richtextVal = '';
    this.updatedRichTextVal = '';
    this.Recorddetailsnew.DxCPQ__DisplaySectionName__c = '';
    this.clauseId = '';
    this.Recorddetailsnew.DxCPQ__New_Page__c = false;
    this.Recorddetailsnew.DxCPQ__Section_Visibility_Rule__c = '';
    this.Recorddetailsnew.DxCPQ__Resized_Images_Data__c = '';
    this.newpage = false;
    this.isTranslateModalOpen = false;
    this.rowlevelmerge = false;
    this.selectedRowIndex;
    this.Recorddetailsnew = {
    Name: '',
    DxCPQ__Section_Content__c: '',
    DxCPQ__DisplaySectionName__c: false,
    DxCPQ__New_Page__c: false,
    DxCPQ__Document_Template__c: '',
    DxCPQ__Sequence__c: 0,
    DxCPQ__Type__c: '',
    Id: '',
    DxCPQ__RuleId__c: '',
    DxCPQ__Document_Clause__c: '',
    DxCPQ__Section_Visibility_Rule__c:''
  };
  this.handleRuleWrapperMaking();
  this.ruleCondition = false;
  this.listOfExistingConditions = [];
  this.fieldWrapper=[];
  this.ruleIdCreated='';
  this.ruleExpression = '';
  this.ruleConditions = [];
  this.ruleExists = false;
  this.allConditions=[];
  this.conditionExists=false;
  this.conditionsArr = [];
  this.mapOfRC = new Map();
    this.template.querySelectorAll('lightning-input-rich-text').forEach(element => {
      if (element.value != null) {
        element.value = '';
      }
    });
    this.updatedRichTextVal = this.richtextVal;
    this.template.querySelectorAll('lightning-checkbox-group ').forEach(element => {
      if (element.value != null) {
        element.value = '';
      }
    });
    setTimeout(() => { 
      try{
        this.template.querySelector('[data-id="newpage"]').checked = this.newpage; 
        this.dispatchEvent(new CustomEvent('datasaved', {detail: true }));
      }
      catch(error){
        console.log('error in setTimeout for checked error >> ', error.message);
      }
      });
  }

  @api loadsectionsectionvaluesforedit(recordID) {
    this._dirty = false;
    this.savedRange = null;
    this.isLoaded = true;
    this.value = [];
    this.sectioncssval = '';
    this.cssPrefilled = false;
    this.ruleExists = false;
    this.sectionrecordid = recordID;
    this.Recorddetailsnew.Id = recordID;
    gettemplatesectiondata({ editrecordid: recordID })
      .then(result => {
        this.isLoaded = false;
        if (result != null) {
          this.Recorddetailsnew.Name = result.Name;
          this.Recorddetailsnew.DxCPQ__Document_Template__c = result.DxCPQ__Document_Template__c;
          this.Recorddetailsnew.DxCPQ__Sequence__c = result.DxCPQ__Sequence__c;
          this.Recorddetailsnew.DxCPQ__Type__c = result.DxCPQ__Type__c;
          this.Recorddetailsnew.DxCPQ__New_Page__c = result.DxCPQ__New_Page__c;
          this.Recorddetailsnew.DxCPQ__DisplaySectionName__c = result.DxCPQ__DisplaySectionName__c;
          this.Recorddetailsnew.DxCPQ__Section_Content__c = result.DxCPQ__Section_Content__c;
          this.Recorddetailsnew.DxCPQ__Section_Visibility_Rule__c = result.DxCPQ__Section_Visibility_Rule__c;
          this.Recorddetailsnew.DxCPQ__Resized_Images_Data__c =  result.DxCPQ__Resized_Images_Data__c;
          if(this.Recorddetailsnew.DxCPQ__Resized_Images_Data__c  != '' || this.Recorddetailsnew.DxCPQ__Resized_Images_Data__c  != null){
            this.resizedData = this.Recorddetailsnew.DxCPQ__Resized_Images_Data__c;
            console.log('this.Recorddetailsnew.DxCPQ__Resized_Images_Data__c ', this.resizedData);
          }
          this.sectiontype = result.DxCPQ__Type__c;
          this.storeRichTextVal = result.DxCPQ__Section_Content__c;
          if (this.Recorddetailsnew.DxCPQ__Type__c == 'Clause' && result.DxCPQ__Document_Clause__c != null) {
            this.clauseId = result.DxCPQ__Document_Clause__c;
            let tempObj = { recordId: result.DxCPQ__Document_Clause__c, recordName: result.DxCPQ__Document_Clause__r.Name }
            this.template.querySelector('c-multi-lookup-component').selectedRecordHandler(tempObj);
            this.ukey = (new Date()).getTime();
          }
          this.clauseGone = this.Recorddetailsnew.DxCPQ__Type__c == 'Clause' && !result.DxCPQ__Document_Clause__c;
          this.newpage = result.DxCPQ__New_Page__c;
          setTimeout(() => { 
            try{
              this.template.querySelector('[data-id="newpage"]').checked = this.newpage; 
            }
            catch(error){
              console.log('error in setTimeout for checked error >> ', error.message);
            }
              
            });

          if (result.DxCPQ__Section_Content__c != null) {
            this.richtextVal = result.DxCPQ__Section_Content__c;
            // The editor drops an outer div from the text it reports, so keep the custom CSS apart from the text.
            const wrapped = this.readCssWrapper(this.removePageBreakWrappers(this.richtextVal));
            if (wrapped) {
              this.sectioncssval = wrapped.css;
              this.richtextVal = wrapped.inner;
            }
            this.translateEnabled = false;
          } else if (result.DxCPQ__Section_Content__c == undefined) {
            this.richtextVal = '';
          }
          this.updatedRichTextVal = this.richtextVal;
          if (result.DxCPQ__Section_Visibility_Rule__c != null && result.DxCPQ__Section_Visibility_Rule__c != '') {
                      this.Recorddetailsnew.DxCPQ__Section_Visibility_Rule__c = result.DxCPQ__Section_Visibility_Rule__c;
                      this.ruleExpression = result.DxCPQ__Section_Visibility_Rule__r.DxCPQ__Rule_Expression__c;
                  } else {
                      this.Recorddetailsnew.DxCPQ__Section_Visibility_Rule__c = '';
                  }
          if (result.DxCPQ__Section_Visibility_Rule__c != null) {
                      this.ruleIdCreated = result.DxCPQ__Section_Visibility_Rule__c;
                      this.ruleExists = true;
                  } else {
                      this.ruleIdCreated = null;
                      this.listOfExistingConditions = [];
                      this.conditionsArr = [];
                      this.ruleExists = false;
                      this.filteringCondition = '';
                  }

                  if (this.ruleIdCreated != null && this.ruleIdCreated != '') {
                      this.handleRuleWrapperMaking();
                      let event = new Object();
                      this.getExistingConditions(event);
                      this.ruleExists = true;
          }
          this.template.querySelectorAll('lightning-checkbox-group ').forEach(element => {
            if (result.DxCPQ__New_Page__c == true) {
              this.value.push('New Page');
            }
            if (result.DxCPQ__DisplaySectionName__c == true) {
              this.value.push('Display Section Name');
            }
          });
        }
      })
      .catch(error => {
        this.isLoaded = false;
        logError('templateContentDetails', 'loadsectionsectionvaluesforedit', error);
      });
  }


  handlehelp(){
    let urlLink;
        if(this.showclausescreen){ //for clause screen
      let relatedObjectsMap = this.pdfLinks.find(item => item.MasterLabel === 'Clause');
      urlLink = relatedObjectsMap ? relatedObjectsMap.DxCPQ__Section_PDF_URL__c : null;
          }
    else{//for context screen
      let relatedObjectsMap = this.pdfLinks.find(item => item.MasterLabel === 'Context');
      urlLink = relatedObjectsMap ? relatedObjectsMap.DxCPQ__Section_PDF_URL__c : null;
          }
    const config = {
        type: 'standard__webPage',
        attributes: {
            url: urlLink
          }
    };
    this[NavigationMixin.Navigate](config);
  }

  
  //code added by Bhavya for adding Custom Font-family list - compatible with VF PDF generation
  get fontFamilies() {
        return fontOptionsWith(this.customFamilies);
    }

    get fontSizes() {
        return EDITOR_SIZE_OPTIONS;
    }

    handleFontFamilySelection(event) {
        applyEditorFormat(this.template.querySelector('lightning-input-rich-text'), 'font', event.target.value, this.savedRange);
        event.target.value = ''; // so that the same choice can be made again
    }

    handleFontSizeSelection(event) {
        applyEditorFormat(this.template.querySelector('lightning-input-rich-text'), 'size', event.target.value, this.savedRange);
        event.target.value = ''; // so that the same choice can be made again
    }

    // Called before a toolbar box takes the focus away from the text or when the cursor moves in the editor.
    handleRememberSelection(event) {
        this.savedRange = captureSelection(this.savedRange, event);
    }

    handleCurrencyPickerOpen(event) {
        if (this.isDisabled) {
            return;
        }
        const picker = this.template.querySelector('c-dx-currency-picker');
        if (!picker) {
            return;
        }
        if (picker.isOpen) {
            picker.close('button');
        } else {
            picker.open(event && event.currentTarget);
        }
    }

    async handleCurrencySelect(event) {
        if (this.isDisabled) {
            return;
        }
        const symbol = event.detail && event.detail.symbol;
        if (!symbol) {
            return;
        }
        const range = this.savedRange;
        const editor = this.template.querySelector('lightning-input-rich-text');
        this.richtextVal = range
            ? await insertPlainText(editor, range, symbol, this.richtextVal)
            : (this.richtextVal || '') + symbol;
        this.updatedRichTextVal = this.richtextVal;
        this.Recorddetailsnew.DxCPQ__Section_Content__c = this.richtextVal;
        this.savedRange = null;
        this.emitDataSaved(false);
        if (editor && typeof editor.focus === 'function') {
            editor.focus();
        }
    }

    handleCurrencyPickerClose(event) {
        if (event.detail && event.detail.reason === 'escape') {
            const editor = this.template.querySelector('lightning-input-rich-text');
            if (editor && typeof editor.focus === 'function') {
                editor.focus();
            }
            if (this.savedRange) {
                const selection = window.getSelection();
                if (selection && (!this.savedRange.startContainer || this.savedRange.startContainer.isConnected !== false)) {
                    selection.removeAllRanges();
                    selection.addRange(this.savedRange);
                }
            }
        }
    }

    async handleAddLink() {
        const now = currentSelection();
        if (now) {
            this.savedRange = now;
        }
        const range = this.savedRange;
        if (!hasTextSelection(range)) {
            this.dispatchEvent(new ShowToastEvent({
                title: 'Select text first',
                message: 'Highlight the text you want to link, then click Add Link.',
                variant: 'warning'
            }));
            return;
        }
        const address = await LightningPrompt.open({ label: 'Add link', message: 'Web address for the selected text' });
        const url = formatLinkUrl(address);
        if (url) {
            // The closing prompt gives the focus back to its button: wait for that before returning to the text.
            await new Promise(resolve => { setTimeout(resolve, 500); }); // eslint-disable-line @lwc/lwc/no-async-operation
            await formatSelection(this.template.querySelector('lightning-input-rich-text'), range, { link: url });
        }
    }

  //code added by Bhavya for images in Rich Text Area
  handleAddImage() {
    this.template.querySelector('[data-id="filter"]').hide();
    this.template.querySelector('c-modal[data-id="images"]').show();
    this.isModalOpen = true;
    this.showmergefield = false;
    this.showimages = true;
  }

  modifyRichTextVal(){
    // console.log('storeRichTextVal ----> ', this.storeRichTextVal);
    // console.log('richtextVal ----> ', this.richtextVal);
    const imgTagRegex = /<img\s+([^>]*?)src="([^"]+)"([^>]*?)>/gi;
    const storeImgMatch = imgTagRegex.exec(this.storeRichTextVal);
    if (storeImgMatch) {
      const storeImgSrc = storeImgMatch[2];
      const storeImgStyleMatch = /style="([^"]*?)"/i.exec(storeImgMatch[0]);

      if (storeImgStyleMatch) {
          const storeImgStyle = storeImgStyleMatch[1];
          
          this.richtextVal = this.richtextVal.replace(imgTagRegex, (match, pre, src, post) => {
              if (src === storeImgSrc) {
                  return `<img ${pre}src="${src}" style="${storeImgStyle}"${post}>`;
              }
              return match;
          });
      }
    }
    //this.reload = false;
    this.reloadVar = false;
  }

  //to update this.ImageURLS list with width and height
  handleImageLoad(event){
    const imgElement = event.target;
    const imageId = imgElement.dataset.id;
    const imageWidth = imgElement.naturalWidth;
    const imageHeight = imgElement.naturalHeight;

    this.imageUrls = this.imageUrls.map(image => {
        if (image.Id === imageId) {
            return {
                ...image,
                width: imageWidth,
                height: imageHeight
            };
        }
        return image;
    });
  }

  handleSearch(event) {
    var searchlabel = event.currentTarget.value;
    if (searchlabel !== '') {
        getSearchedContentVersions({ searchlabel: searchlabel })
            .then(result => {
                this.searchData = result;
                this.imageUrls = [];
                result.forEach((val) => {
                    this.imageUrls.push({ Id: val.Id, URL: '/sfc/servlet.shepherd/version/download/' + val.Id, title: val.Title });
                });
                this.showimages = true;
            })
            .catch(error => {
                this.searchData = undefined;
                if (error) {
                    console.log('templateheadertype handleSearch' + JSON.stringify(error));
                }
            })
    } else {
        this.imageUrls = this.mainimageUrls;
    }
}
    

  async handleselectedImage(event) {
    this.selectedimageid = event.currentTarget.dataset.id;
    this.isModalOpen = false;
    this.imageselected = true;
    this.selectedimageurl = '/sfc/servlet.shepherd/version/download/' + this.selectedimageid;
    this.imagebuttonlabel = 'Change Image';
    this.showImage = true;
    this.template.querySelector('c-modal[data-id="images"]').hide();
    const range = this.savedRange;
    this.richtextVal = range ? await insertAtCursor(this.template.querySelector('lightning-input-rich-text'), range, '<img src="' + this.selectedimageurl + '"/>', this.richtextVal) : this.richtextVal + '<img src="' + this.selectedimageurl + '"/>';
    this.updatedRichTextVal = this.richtextVal;
    this.isModalOpen = false;
this.modifyRichTextVal();
  }

  handleRTAClick(event){
    console.log('this.richtextVal ----> ', this.richtextVal);
    console.log('this.updatedRichTextVal ----> ', this.updatedRichTextVal);
    console.log('event.target.value -----> ', event.target.value);
    //console.log('event.detail.value -----> ', event.detail.value);
    //this.reload = false;
  }


  // Opens the image editor with every image of the text, in the order they appear. An image that is already a
  // resized copy is offered as its full-size original again (the editor resizes from the original, never from a copy).
  handleResizeImage() {
    this.reloadVar = false;
    const found = [];
    const imgTag = /<img\b[^>]*>/gi;
    let tag;
    while ((tag = imgTag.exec(this.updatedRichTextVal)) !== null) {
      const src = /\ssrc="([^"]+)"/i.exec(tag[0]);
      if (!src) { continue; }
      const style = /\sstyle="([^"]*)"/i.exec(tag[0]);
      const width = style && /width:\s*(\d+)px/.exec(style[1]);
      const height = style && /height:\s*(\d+)px/.exec(style[1]);
      found.push({ URL: src[1], cvId: src[1].split('/').pop(), width: width ? Number(width[1]) : null, height: height ? Number(height[1]) : null });
    }
    this.showNoImgErr = found.length === 0;
    if (found.length === 0) {
      this.srcs = [];
      this.showResizeModal = false;
      this.template.querySelector('[data-id="poc"]').show();
      return;
    }

    getOriginalImageIds({ cvIds: found.map(image => image.cvId) })
      .then(originals => {
        this.srcs = found.map((image, index) => {
          const originalId = (originals && originals[image.cvId]) || image.cvId;
          if (originalId === image.cvId) {
            return { id: index, ...image };
          }
          return { id: index, URL: image.URL.replace(/[^/]+$/, originalId), cvId: originalId, rcvid: image.cvId, currentURL: image.URL, width: null, height: null };
        });
        return this.fetchImageDimensions();
      })
      .then(() => {
        // A copy that this edit replaces must be cleaned up when the section is saved.
        this.srcs.filter(image => image.rcvid && !this.cvLst.includes(image.rcvid)).forEach(image => this.cvLst.push(image.rcvid));
        this.showMergeField = false;
        this.isModalOpen = false;
        this.showResizeModal = true;
        this.template.querySelector('[data-id="poc"]').show();
      })
      .catch(error => {
        console.error('Error opening the image editor:', error);
      });
  }

  loadImageSize(url) {
    return new Promise(resolve => {
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = () => resolve({ width: null, height: null });
      img.src = url;
    });
  }

  // width/height: the size to start from (set in the text, or the full-size original); rwidth/rheight: the size of the
  // resized copy that is in the text now.
  fetchImageDimensions() {
    return Promise.all(this.srcs.map(async (image, index) => {
      const next = { ...image };
      if (!next.width || !next.height) {
        const size = await this.loadImageSize(next.URL);
        next.width = size.width;
        next.height = size.height;
      }
      if (next.rcvid) {
        const size = await this.loadImageSize(next.currentURL);
        next.rwidth = size.width;
        next.rheight = size.height;
      }
      this.srcs[index] = next;
    }));
  }

  handleImageProperties(event) {
    const inputElement = event.target;
    const imageUrl = event.currentTarget.dataset.url;
    const label = event.currentTarget.dataset.label;
    let value = event.target.value;
    // Reset value to 0 if it's negative
    if (value < 0) {
        this.showToastMsg('No Negative Number allowed!', 'Please add a positive number. Negative numbers are not allowed!', 'error');
        value = 0;
        inputElement.value = value;
    }

    // Update the srcs list
    this.srcs = this.srcs.map(img => {
        if (img.URL === imageUrl) {
            if (label === 'width') {
                img.width = value;
            } else if (label === 'height') {
                img.height = value;
            }
        }
        return img;
    });

    console.log('this.srcs after updating with the user given width and height -----> ', this.srcs);

    // Update the rich text value
    let updatedRich = this.modifyImageAttributes(this.updatedRichTextVal, imageUrl, label, value);
    this.updatedRichTextVal = updatedRich;
    this.storeRichTextVal = this.updatedRichTextVal;
    this.showPreview = true;
  }


  modifyImageAttributes(htmlString, targetUrl, attributeLabel, attributeValue) {
    let domainStr = this.domainbaseUrl + '/';
    const targetPath = new URL(targetUrl, domainStr).pathname;
    const imgTagRegex = /<img([^>]*src="([^">]+)"[^>]*)>/g;
    let updatedHtmlString = htmlString;
    let matches;

    while ((matches = imgTagRegex.exec(htmlString)) !== null) {
        const fullMatch = matches[0];
        const attributesPart = matches[1];
        const srcValue = matches[2]; 
        const srcPath = new URL(srcValue,domainStr).pathname;

        if (srcPath === targetPath) {
            const attributeRegex = /(\w+)=["']([^"']*)["']/g;
            let attributeMatches;
            const attributes = {};

            while ((attributeMatches = attributeRegex.exec(attributesPart)) !== null) {
                attributes[attributeMatches[1]] = attributeMatches[2];
            }

            attributes[attributeLabel] = attributeValue;
            this.styleString = attributes.style || '';
            const widthRegex = /width:\s*\d+px;/;
            const heightRegex = /height:\s*\d+px;/;

            if (widthRegex.test(this.styleString) && attributes.width > 0) {
                this.styleString = this.styleString.replace(widthRegex, `width:${attributes.width}px;`);
            } else if (attributes.width > 0) {
                this.styleString += `width:${attributes.width}px;`;
            }

            if (heightRegex.test(this.styleString) && attributes.height > 0) {
                this.styleString = this.styleString.replace(heightRegex, `height:${attributes.height}px;`);
            } else if (attributes.height > 0) {
                this.styleString += `height:${attributes.height}px;`;
            }
            let newAttributesPart = `src="${attributes.src}"`;
            if (this.styleString) {
                newAttributesPart += ` style="${this.styleString}"`;
            }

            const newImgTag = `<img ${newAttributesPart}>`;
            updatedHtmlString = updatedHtmlString.replace(fullMatch, newImgTag);
        }
    }
    return updatedHtmlString;
  }



 
  handleResizeUpdate(event){
    this.reload = false;
    this.richtextVal =  JSON.parse(JSON.stringify(this.updatedRichTextVal));
    this.showAddedImages = false;
    this.key++;
    this.template.querySelector('c-modal').hide();
    //this.updatedImg = true;
    this.handlecloseModal();

  }

  hideModal() {
      const modal = this.template.querySelector('c-modal');
      if (modal) {
          return modal.hidePopup();
      } else {
          return Promise.reject(new Error('Modal not found'));
      }
  }


  handlecloseModal(event){
    //this.reload = true;
    this.reloadVar = false;
    this.showAddedImages = false;
    this.mergeFieldError = '';
    this.richtextVal = this.updatedRichTextVal;
    // setTimeout(() => {
        this.reload= true;
      //  }, 4); 
  }

  showToastMsg(title, msg, variant){
    const event4 = new ShowToastEvent({
      title: title,
      message: msg,
      variant: variant,
    });
    this.dispatchEvent(event4);
  }
  
  
  updateImageSrc(str, imagesJSON) {
    const imgTagRegex = /<img\s+[^>]*src=["']([^"']*)["'][^>]*>/g;
    let imgSrcs = [];
    let match;
    while ((match = imgTagRegex.exec(str)) !== null) {
        imgSrcs.push(match[1]);
    }
    imgSrcs.forEach((src, index) => {
        let idRegex = /\/([a-zA-Z0-9]+)$/;
        let idMatch = src.match(idRegex);
        if (idMatch && imagesJSON[index]) {
            let newId = imagesJSON[index].rCVID != null ? imagesJSON[index].rCVID : imagesJSON[index].oCVID;
            let newSrc = src.replace(idMatch[1], newId);
            str = str.replace(src, newSrc);
        }
    });

    return str;
  }

  //poc 

  // handleOpenPoc(event){
  //    this.template.querySelector('[data-id="poc"]').show();
  // }

  //poc crop

  handleCropImage(event){
     this.template.querySelector('[data-id="crop"]').show();
  }

  handleCVIds(){

  }
  
  //code added by Bhavya for gettting the ImagesJSON from pocRTA cmp

  handleModalClose(event) {
    this.process = event.detail? event.detail.process : '';
    if (this.process !== 'Cancel') {
      this.imagesJSON = event.detail ? event.detail.imagesJSON : null;
    }
    let lstData = event.detail ? event.detail.cvLst : null;
    if (lstData) {
        let newSet = new Set(this.cvLst);
        lstData.forEach(item => {
            newSet.add(item); 
        });

        this.cvLst = Array.from(newSet);
    }
    console.log('Received this.cvLst from child:', this.cvLst);
    console.log('Received imagesJSON from child:', this.imagesJSON);
    if (this.imagesJSON.length > 0 && this.process !== 'Cancel') {   
      console.log('printing richtextval inside the handleModalclose --> ', this.richtextVal);
      //code to modify the richTextVal with the updated resized CVIDs
      let modifiedHtml = this.richtextVal;
      // let imgTagRegex = /<img\s+[^>]*src="([^"]+)"[^>]*>/g;
      // let matches = [...modifiedHtml.matchAll(imgTagRegex)];
      // matches.forEach(match => {
      //     let src = match[1];
      //     let imgId = src.substring(src.lastIndexOf('/') + 1);
      //     let image = this.imagesJSON.find(img => img.oCVID === imgId);

      //     if (image && image.rCVID) {
      //         let newSrc = src.replace(imgId, image.rCVID);
      //         modifiedHtml = modifiedHtml.replace(src, newSrc);
      //     }
      // });

      modifiedHtml = this.updateImageSrc(modifiedHtml, this.imagesJSON);
      this.richtextVal = modifiedHtml;
      console.log('richtextVal updated in handleModalClose', this.richtextVal);
    }

    this.template.querySelector('[data-id="poc"]').hide();
  }


    async handleSectionCss(){
        // A saved section reopens with its CSS wrapper in the editor: show that CSS and replace the wrapper on save.
        const wrapped = this.sectioncssval || this.cssPrefilled ? null : this.readCssWrapper(this.removePageBreakWrappers(this.richtextVal));
        if (wrapped) {
            this.sectioncssval = wrapped.css;
            this.cssPrefilled = true;
        }
        // nothing comes back on Cancel, so the section keeps its CSS
        const result = await DxSectionCss.open({ size: 'small', css: this.sectioncssval, readOnly: this.isDisabled });
        if (result && result.css !== this.sectioncssval) {
            this.sectioncssval = result.css;
            this.emitDataSaved(false);
        }
    }

}