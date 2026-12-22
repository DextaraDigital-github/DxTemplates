/**
 * @description Pre-flight check shown before a document is generated. It never blocks: it only tells the user what
 *              will print empty or be left out. It runs the same code the generation uses
 *              (DisplayPDFController.getTemplateSectionsForRecord, the same merge, visibility rules and related lists)
 *              with the DxMergeCollector switched on to see what came out empty. The Preflight_Enabled__c switch of
 *              Dx_Runtime_Settings__c turns it off (on by default).
 */
public with sharing class DxPreflight {

    public class Result {
        @AuraEnabled public Boolean enabled = true;
        @AuraEnabled public List<HiddenSection> hiddenSections = new List<HiddenSection>();
        @AuraEnabled public List<BlankField> blankFields = new List<BlankField>();
        @AuraEnabled public List<EmptyList> emptyLists = new List<EmptyList>();
        @AuraEnabled public List<String> missingTranslations = new List<String>();
        @AuraEnabled public List<MissingImage> missingImages = new List<MissingImage>();
        @AuraEnabled public List<String> warnings = new List<String>();
        @AuraEnabled public List<String> errors = new List<String>();
    }
    public class HiddenSection {
        @AuraEnabled public Id id;
        @AuraEnabled public String name;
        @AuraEnabled public String reason;
    }
    public class BlankField {
        @AuraEnabled public String token;
        @AuraEnabled public String sectionName;
    }
    public class EmptyList {
        @AuraEnabled public String sectionName;
    }
    public class MissingImage {
        @AuraEnabled public Id versionId;
        @AuraEnabled public String sectionName;
    }

    private static final Pattern IMAGE_ID = Pattern.compile('[/=](068[A-Za-z0-9]{12}(?:[A-Za-z0-9]{3})?)(?![A-Za-z0-9])');
    private static final Pattern TRANSLATION_WORD = Pattern.compile('&lt;&lt;([^<>&]{1,100}?)&gt;&gt;');

    /** The admin switch: on unless an administrator turned it off in DXTemplates Runtime Settings. */
    public static Boolean isEnabled() {
        Dx_Runtime_Settings__c settings = Dx_Runtime_Settings__c.getOrgDefaults();
        // A checkbox is never empty in Apex: with no saved setting the value reads false, so only a saved setting can switch it off.
        return settings == null || settings.Id == null || settings.Preflight_Enabled__c == true;
    }

    /**
     * @param templateId the template to generate
     * @param recordId   the record to generate it for
     * @param language   optional translation language (as the canvas preview); blank = the language of the record / user
     */
    @AuraEnabled(cacheable=false)
    public static Result check(Id templateId, Id recordId, String language) {
        Result result = new Result();
        if (!isEnabled()) {
            result.enabled = false;
            return result;
        }
        try {
            run(result, templateId, recordId, language);
        } catch (Exception e) {
            result.errors.add('The check could not be completed (' + e.getMessage() + '). You can still generate the document.');
        } finally {
            DxMergeCollector.stop();
        }
        return result;
    }

    private static void run(Result result, Id templateId, Id recordId, String language) {
        Document_Template__c template = [SELECT Id, Related_To_Type__c, Watermark_Data__c FROM Document_Template__c WHERE Id = :templateId WITH USER_MODE];
        String recordType = recordId.getSObjectType().getDescribe().getName();
        if (recordType != template.Related_To_Type__c) {
            result.errors.add('This template is for ' + template.Related_To_Type__c + ' records, but the chosen record is a ' + recordType + '.');
            return;
        }
        List<Document_Template_Section__c> allSections = [
            SELECT Id, Name FROM Document_Template_Section__c WHERE Document_Template__c = :templateId WITH USER_MODE ORDER BY Sequence__c
        ];
        Map<Id, String> nameById = new Map<Id, String>();
        for (Document_Template_Section__c section : allSections) { nameById.put(section.Id, section.Name); }

        DxCurrencyFormat.clearWarnings();
        DxMergeCollector.start();
        List<Document_Template_Section__c> visible = DisplayPDFController.getTemplateSectionsForRecord(templateId, recordId);
        if (String.isNotBlank(language)) { visible = mergeForLanguage(templateId, recordId, visible, language); }

        Set<Id> visibleIds = new Set<Id>();
        for (Document_Template_Section__c section : visible) { visibleIds.add(section.Id); }
        for (Document_Template_Section__c section : allSections) {
            if (visibleIds.contains(section.Id)) { continue; }
            HiddenSection hidden = new HiddenSection();
            hidden.id = section.Id;
            hidden.name = section.Name;
            hidden.reason = 'Its visibility rule is not met for this record.';
            result.hiddenSections.add(hidden);
        }

        // Related Objects lists are built by their own class; running it with the collector on notes the lists with no rows.
        Map<Id, String> pictureText = new Map<Id, String>();
        for (Document_Template_Section__c section : visible) {
            String text = section.Section_Content__c;
            if (section.Type__c == 'Related Objects') {
                text = ROsectionAutomationController.getSectionDataAsHTML(recordId, section.Id);
            }
            pictureText.put(section.Id, text);
        }

        if (!DxMergeCollector.getErrors().isEmpty()) {
            // The whole merge failed (for example a field the user may not read): blank-field results would be wrong.
            result.errors.add('Some fields used by this template are not accessible to you, so parts of the document may print without values.');
        } else {
            for (DxMergeCollector.Item item : DxMergeCollector.getBlanks()) {
                BlankField blank = new BlankField();
                blank.token = item.token;
                blank.sectionName = item.sectionName;
                result.blankFields.add(blank);
            }
        }
        for (DxMergeCollector.Item item : DxMergeCollector.getEmptyLists()) {
            EmptyList empty = new EmptyList();
            empty.sectionName = item.sectionName != null ? item.sectionName : nameById.get(item.sectionId);
            result.emptyLists.add(empty);
        }

        Set<String> words = new Set<String>();
        Map<Id, Set<Id>> imagesBySection = new Map<Id, Set<Id>>();
        Set<Id> allImages = new Set<Id>();
        for (Document_Template_Section__c section : visible) {
            String text = pictureText.get(section.Id);
            if (String.isBlank(text)) { continue; }
            Matcher wordMatcher = TRANSLATION_WORD.matcher(text);
            while (wordMatcher.find()) { words.add(wordMatcher.group(1).trim()); }
            Matcher imageMatcher = IMAGE_ID.matcher(text);
            while (imageMatcher.find()) { addImage(imagesBySection, allImages, section.Id, imageMatcher.group(1)); }
        }
        if (String.isNotBlank(template.Watermark_Data__c)) {
            Matcher imageMatcher = IMAGE_ID.matcher(template.Watermark_Data__c.replace('"contentVersionID":"', '"contentVersionID":"/'));
            while (imageMatcher.find()) { addImage(imagesBySection, allImages, null, imageMatcher.group(1)); }
        }
        words.addAll(DxMergeCollector.getMissingWords());
        result.missingTranslations.addAll(words);
        result.missingTranslations.sort();

        if (!allImages.isEmpty()) {
            Set<Id> readable = new Set<Id>();
            for (ContentVersion version : [SELECT Id FROM ContentVersion WHERE Id IN :allImages WITH USER_MODE]) { readable.add(version.Id); }
            for (Id sectionId : imagesBySection.keySet()) {
                for (Id versionId : imagesBySection.get(sectionId)) {
                    if (readable.contains(versionId)) { continue; }
                    MissingImage missing = new MissingImage();
                    missing.versionId = versionId;
                    missing.sectionName = sectionId == null ? 'Watermark' : nameById.get(sectionId);
                    result.missingImages.add(missing);
                }
            }
        }
        result.warnings = new List<String>(DxCurrencyFormat.getWarnings());

        List<String> fontTexts = DxFontUsage.templateTexts(templateId, visibleIds);
        fontTexts.addAll(pictureText.values());
        List<String> missingFonts = DxFontUsage.missingFamilies(fontTexts);
        if (!missingFonts.isEmpty()) {
            result.warnings.add(missingFonts.size() + (missingFonts.size() == 1 ? ' font' : ' fonts') + ' not available: '
                + String.join(missingFonts, ', ') + ' (Arial used instead)');
        }
    }

    private static void addImage(Map<Id, Set<Id>> bySection, Set<Id> all, Id sectionId, String rawId) {
        Id versionId;
        try { versionId = Id.valueOf(rawId); } catch (Exception e) { return; }
        if (versionId.getSObjectType() != ContentVersion.SObjectType) { return; }
        if (!bySection.containsKey(sectionId)) { bySection.put(sectionId, new Set<Id>()); }
        bySection.get(sectionId).add(versionId);
        all.add(versionId);
    }

    // The same two steps as the canvas preview for a chosen language: its words are put in, then the visible sections are merged again.
    private static List<Document_Template_Section__c> mergeForLanguage(Id templateId, Id recordId, List<Document_Template_Section__c> visible, String language) {
        if (visible.isEmpty()) { return visible; }
        List<String> locales = MergeFieldsClass.translationLocales(language, null);
        Map<String, String> translations = MultiRecordSections.translationMap(MergeFieldsClass.inLocaleOrder([
            SELECT Name, FieldValue__c, Translated_Value__c, Language__c FROM Translator__c
            WHERE DocumentTemplate__c = :templateId AND Language__c IN :locales WITH USER_MODE
        ], locales));
        if (translations.isEmpty()) { return visible; }
        Set<Id> visibleIds = new Map<Id, Document_Template_Section__c>(visible).keySet();
        List<Document_Template_Section__c> sources = [
            SELECT Id, Name, Section_Content__c, Section_Details__c, Type__c, New_Page__c, Sequence__c, Section_Visibility_Rule__c
            FROM Document_Template_Section__c
            WHERE Document_Template__c = :templateId AND Id IN :visibleIds
            WITH USER_MODE ORDER BY Sequence__c ASC
        ];
        for (Document_Template_Section__c section : sources) {
            section.Section_Content__c = MultiRecordSections.translate(section.Section_Content__c, translations, true);
        }
        DxMergeCollector.start();   // only the final merge counts
        return MergeFieldsClass.mergefieldsMethod(sources, recordId, DisplayPDFController.runTemplateProcess(templateId, recordId));
    }
}
