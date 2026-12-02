// Phase A script 2: verify MergeFieldsClass and DisplayPDFController.getTemplateSectionsForRecord
// preserve positioned HTML (positions, inline styles) on Context sections while merging fields.
Account a = new Account(Name = 'ZZ_G2_Acme');
insert a;

Document_Template__c t = new Document_Template__c(
    Name = 'ZZ_G2_MergeTest',
    Related_To_Type__c = 'Account'
);
insert t;

String firstPinHtml = '<div style="position:relative; height:0;"><div style="position:absolute; left:10mm; top:20mm; width:50mm;">PIN-FIRST {!Account.Name}</div></div>';
String everyPinHtml = '<div style="position:fixed; left:100mm; margin-left:38px; top:0mm; width:40mm;">PIN-EVERY {!Account.Name}</div>';
String blockPinHtml = '<div style="position:relative;"><div style="position:absolute; left:5mm; top:3mm; width:30mm;">PIN-BLOCK {!Account.Name}</div><p>Body</p></div>';

List<Document_Template_Section__c> secs = new List<Document_Template_Section__c>{
    new Document_Template_Section__c(Name = 'Pin First', Document_Template__c = t.Id, Type__c = 'Context', Sequence__c = 0, Section_Content__c = firstPinHtml),
    new Document_Template_Section__c(Name = 'Pin Every', Document_Template__c = t.Id, Type__c = 'Context', Sequence__c = 1, Section_Content__c = everyPinHtml),
    new Document_Template_Section__c(Name = 'Pin Block', Document_Template__c = t.Id, Type__c = 'Context', Sequence__c = 2, Section_Content__c = blockPinHtml)
};
insert secs;

List<Document_Template_Section__c> merged = MergeFieldsClass.mergefieldsMethod(secs, a.Id, new Map<String, Object>());
for (Document_Template_Section__c s : merged) {
    System.debug('MERGED_SECTION=' + s.Name + ' => ' + s.Section_Content__c);
}

List<Document_Template_Section__c> genSections = DisplayPDFController.getTemplateSectionsForRecord(t.Id, a.Id);
for (Document_Template_Section__c s : genSections) {
    System.debug('GEN_SECTION=' + s.Name + ' => ' + s.Section_Content__c);
}

System.assert(genSections[0].Section_Content__c.contains('style="position:relative; height:0;"'), 'first wrapper lost');
System.assert(genSections[0].Section_Content__c.contains('style="position:absolute; left:10mm; top:20mm; width:50mm;"'), 'first pin style lost');
System.assert(genSections[0].Section_Content__c.contains('PIN-FIRST ZZ_G2_Acme'), 'first merge failed');
System.assert(genSections[1].Section_Content__c.contains('style="position:fixed; left:100mm; margin-left:38px; top:0mm; width:40mm;"'), 'every pin style lost');
System.assert(genSections[2].Section_Content__c.contains('style="position:relative;"'), 'block wrapper lost');
System.assert(genSections[2].Section_Content__c.contains('style="position:absolute; left:5mm; top:3mm; width:30mm;"'), 'block pin style lost');
System.debug('ALL_ASSERTIONS_PASSED=true');

delete secs;
delete t;
delete a;
