/* The watermark code below is a copy of the current designer's (same behaviour on purpose), so it keeps its lint findings: loose equality, unused names, else after return. */
/* eslint-disable eqeqeq, no-unused-vars, no-else-return, no-shadow */
// PROOF OF CONCEPT (canvas/, never packaged): the template's WATERMARK (text and image) in a popup, CLONED from the current designer (templateDesignerCMP, "Watermark
// Settings"): the same fields, canvas drawing, Apex (saveContentVersion, getOriginalImageCVID, getDocumentTemplateData) and the same saved Watermark_Data__c JSON,
// so the PDF page prints the watermark exactly as before. Changes from the original: it hosts itself in a popup (close() instead of hiding the designer's modal),
// reads the template from templateInfo, and asks the canvas to show toasts (a popup cannot dispatch events in the browser).
import { api, track } from 'lwc';
import LightningModal from 'lightning/modal';
import { updateRecord } from 'lightning/uiRecordApi';
import DOCUMENTTEMPLATEID_FIELD from '@salesforce/schema/Document_Template__c.Id';
import WATERMARKDATA_FIELD from '@salesforce/schema/Document_Template__c.Watermark_Data__c';
import saveContentVersion from '@salesforce/apex/DisplayPDFController.saveContentVersion';
import getDocumentTemplateData from '@salesforce/apex/DisplayPDFController.getDocumentTemplateData';
import getOriginalImageCVID from '@salesforce/apex/ProductSetupCtrl.getOriginalImageCVID';
import { fitWatermarkFont } from 'c/dxPdfFonts';

export default class DxcWatermark extends LightningModal {
    @api templateInfo; // id, active, previouslyActive
    @api notify; // function(title, message, variant): shows a toast
    @api whenSaved; // function: the watermark was saved, read the template again

    // a template that was active is read only
    get readonlyVal() {
        return !!(this.templateInfo.previouslyActive || this.templateInfo.active);
    }
    get recordId() {
        return this.templateInfo.id;
    }
    get documenttemplaterecordid() {
        return this.templateInfo.id;
    }
    showwatermarkbtn = true;

    connectedCallback() {
        this.getSavedDocTempWatermarkData();
    }

  imageUrl = ''; // it stores the data of the uploaded image
  originalImageCvId; //stores the contenversion Id of the original image uploaded
  contentVersion; //stores the Image watermark - Original Image ContentVersion Information
  @track activeTab = ''; // It stores the active tab value
  @track outerContainer = ''; //The styling of the container which holds the canvas
  @track watermarkText = ''; // The input text value with which text watermark is being created
  @track fontSizeValue = '22'; // Default Font Size = 22
  @track rotationValue = '0'; // Default Text Rotation Value = 0
  @track rotationImagevalue = '0'; // Default Image Rotation Value = 0
  previousRotationValue = '0'; // This variable stores the previous text rotation value, used for comparing with the current userinput text rotation value
  previousImgRotationValue = '0'; // This variable stores the previous image rotation value, used for comparing with the current userinput image rotation value
  @track colorValue = '#000000'; // Default watermark text color #000000
  @track opacityImageValue = '1.0'; // Default Image Opacity = 1
  @track checkedValText = true; // Default text watermark checkbox (isPrimary) is checked, true
  @track checkedValImage = false; // Default Image watermark checkbox (isPrimary) is unchecked, false
  @track imageScalingValue = 100; // Default Image scaling = 100
  @track opacityValue = '1.0'; // Default text Opacity = 1
  @track pageTextOption = 'All Pages - Text'; // Default text page Option for watermark is selected as "ALL PAGES"
  @track pageImageOption = 'All Pages - Image'; // Default Image page Option for watermark is selected as "ALL PAGES"
    baseDataLst = []; //list that stores the dataURl of Watermark Images
  hasOriginalImage = false; // Boolean to show if the watermark is new one or edit on previous one
  prevoriginalImageCvId;//stores the previously saved original watermark Content Version ID
  callImage = 0;
  //watermarkPageOptionsText combobox options for Text Watermark
  watermarkPageOptionsText = [
    { label: 'All Pages', value: 'All Pages - Text', checked: true },
    { label: 'All Pages Except First Page', value: 'All Pages Except First Page - Text', checked: false },
    { label: 'Only First Page', value: 'Only First Page - Text', checked: false },
  ];
  //watermarkPageOptionsImage combobox options for Image Watermark
  watermarkPageOptionsImage = [
    { label: 'All Pages', value: 'All Pages - Image', checked: true },
    { label: 'All Pages Except First Page', value: 'All Pages Except First Page - Image', checked: false },
    { label: 'Only First Page', value: 'Only First Page - Image', checked: false },
  ];
  //fontSizeOptions combobox options for Text Watermark
  get fontSizeOptions() {
    const options = [];
    for (let i = 8; i <= 28; i += 2) {
      options.push({
        label: i.toString(),
        value: i.toString()
      });
    }
    return options;
  }
  //opacityOptions combobox options for both Text & Image Watermark
  get opacityOptions() {
    const options = [];
    for (let i = 1; i >= 0; i -= 0.1) {
      options.push({
        label: i.toFixed(1),
        value: i.toFixed(1)
      });
    }
    return options;
  }

  handleWatermarkChange(event) {
    const fieldName = event.target.dataset.label;
    const value = event.target.value;
    const fieldMap = {
      watermarkText: 'watermarkText',
      color: 'colorValue',
      fontSize: 'fontSizeValue',
      alignment: 'alignmentValue',
      direction: 'directionValue',
      rotation: 'rotationValue',
      opacity: 'opacityValue',
      autofit: 'autofit',
      imagescaling: 'imageScalingValue',
      textPrimary: "checkedValText",
      imagePrimary: "checkedValImage",
      opacityImage: "opacityImageValue"
    };

    if (fieldMap[fieldName]) {
      this[fieldMap[fieldName]] = value;
    }
        if (this.activeTab == 'Text') {
      this.generateCanvas();
    }
    else {
      this.drawOnCanvas(this.imageUrl);
    }
  }

  /**
    * Method to store the clicked tab name in the variable called "activeTab"
    * @param {Object} event
    */
  handleTabChange(event) {
    this.activeTab = event.currentTarget.dataset.name;
    if (this.activeTab == 'Image' && this.imageOriginalImage != '' && this.callImage == 0) {
      this.getSavedDocTempWatermarkData();
      this.callImage++;
    }
  }

  /**
    * Method to create the image of the text watermark for the given user inputs
    * @param {Object} event
    */
  generateCanvas() {
    try{
        const canvas = this.template.querySelector('canvas');
        const context = canvas.getContext('2d');
        context.clearRect(0, 0, canvas.width, canvas.height);
        if (this.rotationValue !== this.previousRotationValue) {
          context.translate(canvas.width / 2, canvas.height / 2);
          context.rotate((this.rotationValue - this.previousRotationValue) * Math.PI / 180);
          context.translate(-canvas.width / 2, -canvas.height / 2);
          this.previousRotationValue = this.rotationValue;
        }
        context.globalAlpha = this.opacityValue;
        const { textWidth, maxWidth } = fitWatermarkFont(
            context,
            this.watermarkText,
            this.fontSizeValue,
            canvas.width,
            canvas.height,
            this.rotationValue
        );
        context.fillStyle = this.colorValue;
        const x = canvas.width / 2 - Math.min(textWidth, maxWidth) / 2;
        if (textWidth > maxWidth) {
            context.fillText(this.watermarkText, x, canvas.height / 2, maxWidth);
        } else {
            context.fillText(this.watermarkText, x, canvas.height / 2);
        }
    } catch(error){
      console.log('error while getting canvas line 1193 templatedesignerCMP --> ', error);
    } 
  }

  /**
  * Method to handle rotation values for Text and Image Watermarks seperately
  * Once the rotation values are captured then the respective canvas drawing methods are called to update the final output for the captured rotation values
  * @param {Object} event
  */
  handleRotationChange(event) {
        let slectedRotation = event.currentTarget.dataset.type;
    if (slectedRotation == 'Text') {
      this.rotationValue = event.target.value;
      this.outerDabba = `transform: rotate(${this.rotationValue}deg);`;
      this.generateCanvas();
    }
    else if (slectedRotation == 'Image') {
      this.rotationImagevalue = event.target.value;
      this.outerDabba = `transform: rotate(${this.rotationImagevalue}deg);`;
      this.drawOnCanvas(this.imageUrl);
    }
  }

  /**
   * Method to save the created Text & Image watermarks for the user given inputs
   * Once the images drawn in both cases - text & image are saved then their contentversion IDs are captured and using the updateRecord the Watermark_Data__c field on Document_Template__c object is updated based on the selected ID
   */

  handleWaterMarkSave() {
    try{
      let canvasText = this.template.querySelector('.canvasText');
      if (canvasText && this.watermarkText !== '') {
        let dataURLText = canvasText.toDataURL();
        this.baseDataLst.push({ 'text': dataURLText.split(',')[1], title:'Text' });
      }

      let canvasImage = this.template.querySelector('.canvasImage');
      if (canvasImage && this.imageUrl) {
        let dataURLImage = canvasImage.toDataURL();
        this.baseDataLst.push({ 'Image': dataURLImage.split(',')[1], title:'Image' });
      }
    }
    catch(error){
      console.log('error while getting canvas line 1230 templatedesignerCMP --> ', error);
    }

    const originalImageMap = this.baseDataLst.find(entry => entry.title === 'OriginalImg');
    this.hasOriginalImage = originalImageMap != undefined ? true : false;
    if(this.baseDataLst.length > 0){
      saveContentVersion({ title: "WatermarkImage", base64DataList: this.baseDataLst, templateId: this.documenttemplaterecordid, wtImage : this.hasOriginalImage })
      .then(result => {
                this.imageSavedId = result;
        const fields = {};
        this.baseDataLst =[];
        let watermarkText = (result.filter(obj => Object.keys(obj).some(key => key.includes('Text'))) || [])[0];
        let watermarkImage = (result.filter(obj => Object.keys(obj).some(key => key.includes('Image'))) || [])[0];
        watermarkText = watermarkText ? watermarkText[Object.keys(watermarkText)[0]] : null;
        watermarkImage = watermarkImage? watermarkImage[Object.keys(watermarkImage)[0]] : null;
        let wtOriginalImage = (result.filter(obj => Object.keys(obj).some(key => key.includes('OriginalImg'))) || [])[0];
        wtOriginalImage = wtOriginalImage ? wtOriginalImage[Object.keys(wtOriginalImage)[0]] : null;
        this.originalImageCvId = wtOriginalImage? wtOriginalImage : this.prevoriginalImageCvId;

        const watermarkImageIdText = {
          name: 'Text',
          isPrimary: this.checkedValText,
          contentVersionID: watermarkText,
          pageOption: this.pageTextOption,
          fontsize: this.fontSizeValue,
          opacity: this.opacityValue,
          color: this.colorValue,
          rotation: this.rotationValue,
          textVal: this.watermarkText,
          pageTextOption: this.pageTextOption

        };

        const watermarkImageIdImage = {
          name: 'Image',
          isPrimary: this.checkedValImage,
          contentVersionID: watermarkImage,
          pageOption: this.pageImageOption,
          opacity: this.opacityImageValue,
          rotation: this.rotationImagevalue,
          pageImageOption: this.pageImageOption,
          imageScale: this.imageScalingValue,
          originalImageCVId: this.originalImageCvId
        };
        fields[DOCUMENTTEMPLATEID_FIELD.fieldApiName] = this.documenttemplaterecordid;
        let jsonDataLst = [watermarkImageIdText, watermarkImageIdImage];
        fields[WATERMARKDATA_FIELD.fieldApiName] = JSON.stringify(jsonDataLst);
        const recordInput = { fields };
        
        updateRecord(recordInput)
          .then(() => {
            this.tell('Success!', 'Watermark saved successfully', 'success');
            this.previousImgRotationValue = '0';
            //resetting previous Text Totation & Image Rotation values
            this.previousRotationValue = '0';
            this.showwatermarkbtn = false;
            this.fontSizeValue = '22';
            this.opacityValue = '1.0';
            this.watermarkText = '';
            this.colorValue = '#000000';
            this.rotationValue = '0';
            this.checkedValText = true;
            this.checkedValImage = false;
            this.pageTextOption = 'All Pages - Text';
            this.pageImageOption = 'All Pages - Image';
            this.imageScalingValue = '100';
            this.rotationImagevalue = '0';
            this.opacityImageValue = '1.0';
            this.callImage = 0;
            this.updateCheckedValue(this.pageTextOption, this.watermarkPageOptionsText);
            this.updateCheckedValue(this.pageImageOption, this.watermarkPageOptionsImage);
            this.imageUrl =  '';
            this.finish(true);
          })
          .catch(error => {
            this.tell('Error!', 'Cannot save watermark Image', 'error');
            this.showwatermarkbtn = false;
            this.finish(false);
          });
      })
      .catch(error => {
        console.error('Error saving file:', error);
      });
    }
    else{
      this.showwatermarkbtn = false;
      this.finish(false);
      this.resetWatermarkValues();
      this.baseDataLst = [];
      this.imageUrl = '';
    }
  }
  
  /**
  * Method to hide the Watermark Screen from UI
  */
  handleWaterMarkCancel() {
    this.showwatermarkbtn = false;
    this.previousImgRotationValue = '0';
    this.fontSizeValue = '22';
    this.colorValue = '#000000';
    this.watermarkText = '';
    this.opacityValue = '1.0';
    this.rotationValue = '0';
    this.checkedValText = true;
    this.checkedValImage = false;
    this.rotationImagevalue = '0';
    this.opacityImageValue = '1.0';
    this.imageScalingValue = '100';
    this.activeTab = '';
    this.previousRotationValue = '0';
    this.previousImgRotationValue = '0';
    this.callImage = 0;
    this.close(); // in the designer the modal closed because showwatermarkbtn became false; here the popup must be closed
  }

  /**
  * Method to catch the data of the uploaded image files
  * @param {Object} event
  */
  handleUploadFinished(event) {
this.previousRotationValue = '0';
    this.previousImgRotationValue = '0';
    this.imageScalingValue = '0';
    const file = event.target.files[0];
this.resetImageWatermarkFields();
    const reader = new FileReader();
    reader.onload = () => {
      this.imageUrl = reader.result;
      try {
        this.drawOnCanvas(this.imageUrl).then(() => {
          this.baseDataLst = [];
          let canvasImage = this.template.querySelector('.canvasImage');
          if (canvasImage && this.imageUrl) {
            let dataURLImage = canvasImage.toDataURL();
            this.baseDataLst.push({ 'OriginalImg': dataURLImage.split(',')[1], title: 'OriginalImg' });
          }
        });
      }
      catch (error) {
        console.log(error);
      }
    };
    reader.readAsDataURL(file);
  }

  /**
  * Method to create the image of the Image watermark for the given user inputs
  * @param {Object} imageUrl
  */
  drawOnCanvas(imageUrl) {
    return new Promise((resolve, reject) => {
      try {
        const canvas = this.template.querySelector('.canvasImage');
        const ctx = canvas.getContext('2d');
        const image = new Image();
        image.src = imageUrl;
        image.onload = () => {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          if (this.rotationImagevalue !== this.previousImgRotationValue) {
            ctx.translate(canvas.width / 2, canvas.height / 2);
            ctx.rotate((this.rotationImagevalue - this.previousImgRotationValue) * Math.PI / 180);
            ctx.translate(-canvas.width / 2, -canvas.height / 2);
            this.previousImgRotationValue = this.rotationImagevalue;
          }
          ctx.globalAlpha = this.opacityImageValue;
          let imgwidth = this.imageScalingValue == 0 ? image.width : image.width * (this.imageScalingValue / 100);
          let imgheight = this.imageScalingValue == 0 ? image.height : image.height * (this.imageScalingValue / 100);
          ctx.drawImage(image, (canvas.width - imgwidth) / 2, (canvas.height - imgheight) / 2, this.imageScalingValue == 0 ? image.width : image.width * (this.imageScalingValue / 100), this.imageScalingValue == 0 ? image.height : image.height * (this.imageScalingValue / 100));
          resolve();
        };
      }
      catch (error) {
        console.log('error while getting canvas line 1387 templatedesignerCMP --> ', error);
      }

    });
  }


  /**
  * Method to store the Watermark Page Option i.e., on what pages the watermark should be visible is handled with the following method
  * @param {Object} event
  */
  handleWatermarkPageChange(event) {
    if (this.activeTab === "Text") {
      this.pageTextOption = event.target.value;
      this.updateCheckedValue(this.pageTextOption, this.watermarkPageOptionsText);
    } else if (this.activeTab === "Image") {
      this.pageImageOption = event.target.value;
      this.updateCheckedValue(this.pageImageOption, this.watermarkPageOptionsImage);
    }
  }

  /**
   * Method to update the checked value in the respective lists based on selected values
   * @param optionValue Either pageTextOption/ pageImageOption
   * @param optionsList Either watermarkPageOptionsText/ watermarkPageOptionsImage
   */
  updateCheckedValue(optionValue, optionsList) {
    optionsList = optionsList.map(option => {
      if (option.value === optionValue) {
        return { ...option, checked: true };
      } else {
        return { ...option, checked: false };
      }
    });
    if (optionValue.includes('Text')) {
      this.watermarkPageOptionsText = optionsList;
    } else if (optionValue.includes('Image')) {
      this.watermarkPageOptionsImage = optionsList;
    }
  }

  /**
  * Method to store the information about which type of watermark should be used for displaying on the final PDF
  * By Default, the text watermark is made primary with option show on "All Pages"
  * @param {Object} event
  */
  handleWatermarkPrimary(event) {
    const isChecked = event.target.checked;
    if (this.activeTab === "Text") {
      this.checkedValText = isChecked;
      this.checkedValImage = !this.checkedValText;
    } else if (this.activeTab === "Image") {
      this.checkedValImage = isChecked;
      this.checkedValText = !this.checkedValImage;
    }
  }

  /**
  * Method to get the already saved watermark data from apex and assign them to the respective variables
  */
  getSavedDocTempWatermarkData() {
    try{
      getDocumentTemplateData({ templateId: this.recordId }).then(result => {
        if (result != null) {
          
          let savedWaterMarkData = JSON.parse(result.DxCPQ__Watermark_Data__c);
        if(this.activeTab == ''){
          this.fontSizeValue = savedWaterMarkData[0].fontsize;
          this.opacityValue = savedWaterMarkData[0].opacity;
          this.checkedValText = savedWaterMarkData[0].isPrimary;
          this.pageTextOption = savedWaterMarkData[0].pageTextOption;
          this.watermarkText = savedWaterMarkData[0].textVal;
          this.colorValue = savedWaterMarkData[0].color;
          this.rotationValue = savedWaterMarkData[0].rotation;
          this.updateCheckedValue(this.pageTextOption, this.watermarkPageOptionsText);
          this.rotationImagevalue = savedWaterMarkData[1].rotation;
          this.imageScalingValue = savedWaterMarkData[1].imageScale;
          this.pageImageOption = savedWaterMarkData[1].pageImageOption;
          this.checkedValImage = savedWaterMarkData[1].isPrimary;
          this.opacityImageValue = savedWaterMarkData[1].opacity;
          let imageOriginalImage = savedWaterMarkData[1].originalImageCVId;
          this.prevoriginalImageCvId = savedWaterMarkData[1].originalImageCVId;
          this.updateCheckedValue(this.pageImageOption, this.watermarkPageOptionsImage);
          }
          if(this.activeTab == 'Text'){
            this.fontSizeValue = savedWaterMarkData[0].fontsize;
            this.opacityValue = savedWaterMarkData[0].opacity;
            this.checkedValText = savedWaterMarkData[0].isPrimary;
            this.checkedValImage = !this.checkedValText;
            this.pageTextOption = savedWaterMarkData[0].pageTextOption;
            this.watermarkText = savedWaterMarkData[0].textVal;
            this.colorValue = savedWaterMarkData[0].color;
            this.rotationValue = savedWaterMarkData[0].rotation;
            this.updateCheckedValue(this.pageTextOption, this.watermarkPageOptionsText);
          this.generateCanvas();
}
          else if(this.activeTab == 'Image'){
            this.rotationImagevalue = savedWaterMarkData[1].rotation;
            this.imageScalingValue = savedWaterMarkData[1].imageScale;
            this.pageImageOption = savedWaterMarkData[1].pageImageOption;
            this.checkedValImage = savedWaterMarkData[1].isPrimary;
            this.checkedValText = !this.checkedValImage;
            this.opacityImageValue = savedWaterMarkData[1].opacity;
            let imageOriginalImage = savedWaterMarkData[1].originalImageCVId;
            this.prevoriginalImageCvId = savedWaterMarkData[1].originalImageCVId;
            this.updateCheckedValue(this.pageImageOption, this.watermarkPageOptionsImage);
            //displaying the image watermark - original image on canvas
            if(imageOriginalImage != ''){
              getOriginalImageCVID({ contentVersionId : imageOriginalImage }).then(result => {
                if (result != null) {
                  this.contentVersion = result;
                  this.imageUrl = 'data:image/png;base64,' + this.contentVersion;
                  this.drawOnCanvas(this.imageUrl).then(() => {});
                }
              }).catch(error => {
                console.log('error activation', error);
              })
            }
          }
        }
      }).catch(error => {
        console.log('error activation', error);
      })
    } catch(error) {
      console.log('error' + error);
    }
  }
  resetWatermarkValues(){
    this.fontSizeValue = '22';
    this.opacityValue = '1.0';
    this.colorValue = '#000000';
    this.rotationValue = '0';
    this.watermarkText = '';
    this.checkedValText = true;
    this.checkedValImage = false;
    this.pageTextOption = 'All Pages - Text';
    this.imageScalingValue = '100';
    this.opacityImageValue = '1.0';
    this.rotationImagevalue = '0';
    this.pageImageOption = 'All Pages - Image';
    this.callImage = 0;
    this.imageUrl =  '';
    this.updateCheckedValue(this.pageTextOption, this.watermarkPageOptionsText);
    this.updateCheckedValue(this.pageImageOption, this.watermarkPageOptionsImage);
  }

    resetImageWatermarkFields() {
        this.rotationImagevalue = '0';
        this.imageScalingValue = '100';
        this.opacityImageValue = '1.0';
        this.callImage = 0;
    }

    handleClose() {
        this.close();
    }

    // A popup cannot dispatch events (not even a toast) in the browser: the canvas shows the toast and is told about a save.
    tell(title, message, variant) {
        if (this.notify) {
            this.notify(title, message, variant);
        }
    }
    finish(saved) {
        if (saved && this.whenSaved) {
            this.whenSaved();
        }
        this.close();
    }
    get editable() {
        return !this.readonlyVal;
    }
}
