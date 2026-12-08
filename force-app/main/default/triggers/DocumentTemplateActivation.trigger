trigger DocumentTemplateActivation on Document_Template__c (after insert, after update) {
    TemplatePictureSharing.onActivation(Trigger.new, Trigger.oldMap);
}
