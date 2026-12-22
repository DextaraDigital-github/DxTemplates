// PROOF OF CONCEPT of the canvas designer (folder canvas/, never packaged). It only READS existing data and CALLS existing product code (merge fields,
// rules, Related Objects, the PDF engine); no existing class is changed. See docs/roadmap/canvas-requirements.md and feature-inventory.md.
public with sharing class DxcCanvasController {
    private static final Integer CHUNK_SIZE = 100000;
    private static final Integer MAX_BODY = 131072;   // size of Document__c.Document_Body__c; the proof of concept does not split a larger document
    // renderAsPdfLWC insets the text by the body's default margin (8px) plus the padding of its content box (30px). A fixed box ignores both
    // (it is measured from the page area), so an "every page" pin is moved right by this much. Measured: docs/experiments/canvas-poc/.
    private static final Integer BODY_INSET_LEFT_PX = 38;
    private static final Integer MIN_SIZE_MM = 5;
    private static final Integer MAX_SIZE_MM = 400;
    private static final Integer MIN_X_MM = -8;
    private static final Integer MAX_X_MM = 250;
    private static final Integer MIN_Y_MM = 0;
    private static final Integer MAX_PAGE_Y_MM = 292;
    private static final Integer MAX_SECTION_Y_MM = 400;

    public class TemplateInfo {
        @AuraEnabled public String id;
        @AuraEnabled public String name;
        @AuraEnabled public String relatedTo;
        @AuraEnabled public String description;
        @AuraEnabled public Integer versionNumber;
        @AuraEnabled public Boolean active;
        @AuraEnabled public String lastModifiedBy; // only filled by getTemplates: the name of the user who last changed it
        @AuraEnabled public Datetime lastModified; // only filled by getTemplates; reaches the page as an ISO text
        @AuraEnabled public String processType;
        @AuraEnabled public String processName;
        @AuraEnabled public Boolean hasWatermark;
        @AuraEnabled public String watermarkData;
        @AuraEnabled public String watermarkVersionId; // ContentVersion id of the primary watermark PNG, or null
        @AuraEnabled public String watermarkPages;     // 'all', 'exceptFirst', 'onlyFirst', or null when none
        @AuraEnabled public String parentTemplateId;   // the family of the template (all its versions); the section editors save with it
        @AuraEnabled public Boolean previouslyActive;  // once active, a template stays locked for editing
        @AuraEnabled public String classId;            // the Apex class (id) or the Flow (durable id) that supplies values at generation, if any
        @AuraEnabled public String flowId;
        @AuraEnabled public String pageProperties;     // the saved page properties as they are (a clone gets a copy)
        @AuraEnabled public String pageSize;
        @AuraEnabled public String pageOrientation;
    }
    public class SectionInfo {
        @AuraEnabled public String id;
        @AuraEnabled public String name;
        @AuraEnabled public String type;
        @AuraEnabled public Integer sequence;
        @AuraEnabled public Boolean newPage;
        @AuraEnabled public String content;
        @AuraEnabled public String layoutDetails;   // JSON of a canvas item (text block or pinned item) saved on the section, else null
        @AuraEnabled public Boolean hasFilter;
        @AuraEnabled public String filterExpression;
        @AuraEnabled public String relatedObject;
    }
    public class CanvasData {
        @AuraEnabled public TemplateInfo template;
        @AuraEnabled public List<SectionInfo> sections;
        @AuraEnabled public List<TemplateInfo> versions;
        @AuraEnabled public String pageSetup;   // JSON: page margins, first page header height, header and footer style rules
    }
    public class LivePreview {
        @AuraEnabled public String recordLabel;
        @AuraEnabled public Map<String, String> sections;
        @AuraEnabled public List<Id> hiddenSectionIds;
        @AuraEnabled public String header;
        @AuraEnabled public String footer;
        @AuraEnabled public List<String> texts;
        @AuraEnabled public List<String> warnings;
    }
    public class TranslationRow {
        @AuraEnabled public String id;
        @AuraEnabled public String name;
        @AuraEnabled public String fieldValue;
        @AuraEnabled public String translatedValue;
        @AuraEnabled public String language;
        @AuraEnabled public Boolean isRichText;
        @AuraEnabled public Boolean deleted;
    }

    // Not cacheable: the dialog reads this again right after saving or deleting.
    @AuraEnabled
    public static List<TranslationRow> getCanvasTranslations(Id templateId, String language) {
        requireTranslationScope(templateId, language);
        List<TranslationRow> result = new List<TranslationRow>();
        for (Translator__c translation : [
            SELECT Id, Name, DxCPQ__FieldValue__c, Translated_Value__c
            FROM Translator__c
            WHERE DocumentTemplate__c = :templateId AND Language__c = :language
            WITH USER_MODE
            ORDER BY Name
        ]) {
            TranslationRow row = new TranslationRow();
            row.id = translation.Id;
            row.name = translation.Name;
            row.fieldValue = translation.DxCPQ__FieldValue__c;
            row.isRichText = hasHtmlMarkup(translation.Translated_Value__c);
            row.translatedValue = decodeTranslationText(translation.Translated_Value__c);
            result.add(row);
        }
        return result;
    }

    @AuraEnabled
    public static List<TranslationRow> saveCanvasTranslations(Id templateId, String language, String rowsJson) {
        requireTranslationScope(templateId, language);
        // Rows travel as JSON text: a List of an inner class arrived with blank fields from LWC in the namespaced org.
        List<TranslationRow> rows = String.isBlank(rowsJson) ? null : (List<TranslationRow>) JSON.deserialize(rowsJson, List<TranslationRow>.class);
        if (rows == null) {
            throw handled('Translation rows are required.');
        }
        Map<Id, Translator__c> existing = new Map<Id, Translator__c>([
            SELECT Id
            FROM Translator__c
            WHERE DocumentTemplate__c = :templateId AND Language__c = :language
            WITH USER_MODE
        ]);
        List<Translator__c> records = new List<Translator__c>();
        Set<String> seenValues = new Set<String>();
        List<Translator__c> removed = new List<Translator__c>();
        for (TranslationRow row : rows) {
            if (row != null && row.deleted == true) {
                Translator__c gone = existing.get(row.id);
                if (gone == null) {
                    throw handled('A translation row does not belong to this template and language.');
                }
                removed.add(gone);
                continue;
            }
            if (row == null || String.isBlank(row.fieldValue)) {
                throw handled('Every translation needs a source word or token.');
            }
            String sourceValue = row.fieldValue.trim();
            if (seenValues.contains(sourceValue)) {
                throw handled('Each source word or token can only appear once per language.');
            }
            seenValues.add(sourceValue);
            Boolean isRichText = row.isRichText == true;
            Translator__c translation = new Translator__c(
                Name = (String.isBlank(row.name) ? sourceValue : row.name.trim()).left(80),
                DxCPQ__FieldValue__c = sourceValue,
                Translated_Value__c = row.translatedValue == null
                    ? null
                    : (isRichText ? row.translatedValue : row.translatedValue.escapeHtml4()),
                Language__c = language,
                DocumentTemplate__c = templateId
            );
            if (String.isNotBlank(row.id)) {
                Id rowId;
                try {
                    rowId = (Id) row.id;
                } catch (TypeException e) {
                    throw handled('A translation row has an invalid record id.');
                }
                if (!existing.containsKey(rowId)) {
                    throw handled('A translation row does not belong to this template and language.');
                }
                translation.Id = rowId;
            }
            records.add(translation);
        }
        if (!removed.isEmpty()) {
            delete as user removed;
        }
        if (!records.isEmpty()) {
            upsert as user records;
        }
        return getCanvasTranslations(templateId, language);
    }

    // Imports translation rows across one or more languages without touching other rows or other languages.
    @AuraEnabled
    public static Map<String, Integer> importCanvasTranslations(Id templateId, String rowsJson) {
        if (templateId == null) {
            throw handled('Choose a template.');
        }
        List<Document_Template__c> templates = [
            SELECT Id FROM Document_Template__c WHERE Id = :templateId WITH USER_MODE LIMIT 1
        ];
        if (templates.isEmpty()) {
            throw handled('The selected template is unavailable.');
        }
        List<TranslationRow> rows = String.isBlank(rowsJson) ? null : (List<TranslationRow>) JSON.deserialize(rowsJson, List<TranslationRow>.class);
        if (rows == null || rows.isEmpty()) {
            throw handled('Translation rows are required.');
        }
        Set<String> targetLanguages = new Set<String>();
        for (TranslationRow row : rows) {
            if (row == null || String.isBlank(row.language)) {
                throw handled('Every imported translation needs a language.');
            }
            if (String.isBlank(row.fieldValue)) {
                throw handled('Every translation needs a source word or token.');
            }
            targetLanguages.add(row.language.trim());
        }
        Map<String, Map<String, Translator__c>> existingByLangAndField = new Map<String, Map<String, Translator__c>>();
        for (Translator__c existing : [
            SELECT Id, Language__c, DxCPQ__FieldValue__c
            FROM Translator__c
            WHERE DocumentTemplate__c = :templateId AND Language__c IN :targetLanguages
            WITH USER_MODE
        ]) {
            if (String.isBlank(existing.Language__c) || String.isBlank(existing.DxCPQ__FieldValue__c)) {
                continue;
            }
            String langKey = existing.Language__c.trim();
            if (!existingByLangAndField.containsKey(langKey)) {
                existingByLangAndField.put(langKey, new Map<String, Translator__c>());
            }
            existingByLangAndField.get(langKey).put(existing.DxCPQ__FieldValue__c.trim(), existing);
        }
        List<Translator__c> records = new List<Translator__c>();
        Set<String> seenKeys = new Set<String>();
        Map<String, Integer> countsByLanguage = new Map<String, Integer>();
        for (TranslationRow row : rows) {
            String lang = row.language.trim();
            String sourceValue = row.fieldValue.trim();
            String uniqueKey = lang + '\n' + sourceValue;
            if (seenKeys.contains(uniqueKey)) {
                throw handled('Each source word or token can only appear once per language.');
            }
            seenKeys.add(uniqueKey);
            Boolean isRichText = row.isRichText == true;
            Translator__c translation = new Translator__c(
                Name = (String.isBlank(row.name) ? sourceValue : row.name.trim()).left(80),
                DxCPQ__FieldValue__c = sourceValue,
                Translated_Value__c = row.translatedValue == null
                    ? null
                    : (isRichText ? row.translatedValue : row.translatedValue.escapeHtml4()),
                Language__c = lang,
                DocumentTemplate__c = templateId
            );
            Map<String, Translator__c> langMap = existingByLangAndField.get(lang);
            if (langMap != null && langMap.containsKey(sourceValue)) {
                translation.Id = langMap.get(sourceValue).Id;
            }
            records.add(translation);
            countsByLanguage.put(lang, (countsByLanguage.containsKey(lang) ? countsByLanguage.get(lang) : 0) + 1);
        }
        if (!records.isEmpty()) {
            upsert as user records;
        }
        return countsByLanguage;
    }

    private static Boolean hasHtmlMarkup(String raw) {
        return raw != null && Pattern.compile('<[a-zA-Z!/][^>]*>').matcher(raw).find();
    }

    // Preserves HTML markup stored in Translated_Value__c (Rich Text Area); decodes entities for plain-text rows.
    private static String decodeTranslationText(String raw) {
        if (raw == null) {
            return null;
        }
        return hasHtmlMarkup(raw) ? raw : raw.unescapeHtml4();
    }

    private static void requireTranslationScope(Id templateId, String language) {
        if (templateId == null || String.isBlank(language)) {
            throw handled('Choose a template and language.');
        }
        // Confirm template access before exposing or changing its translation rows.
        List<Document_Template__c> templates = [
            SELECT Id FROM Document_Template__c WHERE Id = :templateId WITH USER_MODE LIMIT 1
        ];
        if (templates.isEmpty()) {
            throw handled('The selected template is unavailable.');
        }
    }

    /** The same list, never from the browser's cache: for the screens that have just imported, copied or deleted templates. */
    @AuraEnabled
    public static List<TemplateInfo> getCurrentTemplates() {
        return getTemplates();
    }

    @AuraEnabled(cacheable=true)
    public static List<TemplateInfo> getTemplates() {
        List<TemplateInfo> result = new List<TemplateInfo>();
        for (Document_Template__c t : [SELECT Id, Name, Related_To_Type__c, Version_Number__c, IsActive__c, LastModifiedDate, LastModifiedBy.Name FROM Document_Template__c WITH USER_MODE ORDER BY Name, Version_Number__c LIMIT 500]) {
            TemplateInfo listed = info(t);
            listed.lastModified = t.LastModifiedDate;
            listed.lastModifiedBy = t.LastModifiedBy == null ? null : t.LastModifiedBy.Name;
            result.add(listed);
        }
        return result;
    }

    @AuraEnabled
    public static CanvasData getCanvas(Id templateId) {
        Document_Template__c t = [SELECT Id, Name, Related_To_Type__c, Description__c, Version_Number__c, IsActive__c, ClassId__c, FlowId__c, Watermark_Data__c, Parent_Template__c, Previously_Active__c, PDF_Page_Properties__c
                                  FROM Document_Template__c WHERE Id = :templateId WITH USER_MODE];
        CanvasData data = new CanvasData();
        Map<String, Object> properties = (Map<String, Object>) JSON.deserializeUntyped(
            String.isBlank(t.PDF_Page_Properties__c) ? DefaultPageProperties.JSON_TEXT : t.PDF_Page_Properties__c
        );
        Map<String, String> resolvedSetup = DisplayPDFController.resolvePageSetup(null, null, t.PDF_Page_Properties__c);
        data.pageSetup = pageSetupFromProperties(properties, resolvedSetup);
        data.template = info(t);
        data.template.pageSize = resolvedSetup.get('size');
        data.template.pageOrientation = resolvedSetup.get('orientation');
        data.template.parentTemplateId = t.Parent_Template__c;
        data.template.previouslyActive = t.Previously_Active__c == true;
        data.template.classId = String.isBlank(t.ClassId__c) ? null : t.ClassId__c;
        data.template.flowId = String.isBlank(t.FlowId__c) ? null : t.FlowId__c;
        data.template.pageProperties = String.isBlank(t.PDF_Page_Properties__c) ? null : t.PDF_Page_Properties__c;
        data.template.description = t.Description__c;
        data.template.hasWatermark = String.isNotBlank(t.Watermark_Data__c) && t.Watermark_Data__c != '{}';
        data.template.watermarkData = String.isBlank(t.Watermark_Data__c) ? null : t.Watermark_Data__c;
        readWatermark(t.Watermark_Data__c, data.template);
        if (String.isNotBlank(t.ClassId__c)) {
            data.template.processType = 'Apex class';
            List<ApexClass> classes = [SELECT Name FROM ApexClass WHERE Id = :t.ClassId__c WITH USER_MODE];
            data.template.processName = classes.isEmpty() ? t.ClassId__c : classes[0].Name;
        } else if (String.isNotBlank(t.FlowId__c)) {
            data.template.processType = 'Flow';
            List<FlowDefinitionView> flows = [SELECT Label FROM FlowDefinitionView WHERE DurableId = :t.FlowId__c WITH USER_MODE];
            data.template.processName = flows.isEmpty() ? t.FlowId__c : flows[0].Label;
        }
        data.sections = new List<SectionInfo>();
        for (Document_Template_Section__c s : [SELECT Id, Name, Type__c, Sequence__c, New_Page__c, Section_Content__c, Header_Content__c, Layout_Details__c,
                                                      Section_Visibility_Rule__c, Section_Visibility_Rule__r.Rule_Expression__c
                                               FROM Document_Template_Section__c
                                               WHERE Document_Template__c = :templateId WITH USER_MODE ORDER BY Sequence__c]) {
            SectionInfo item = new SectionInfo();
            item.id = s.Id; item.name = s.Name; item.type = s.Type__c; item.sequence = s.Sequence__c == null ? 0 : s.Sequence__c.intValue();
            item.newPage = s.New_Page__c;
            item.layoutDetails = String.isBlank(s.Layout_Details__c) ? null : s.Layout_Details__c;
            item.hasFilter = s.Section_Visibility_Rule__c != null;
            item.filterExpression = s.Section_Visibility_Rule__c == null ? null : s.Section_Visibility_Rule__r.Rule_Expression__c;
            // a related list's content is its settings; the page shows its saved column headings
            if (s.Type__c == 'Related Objects') {
                item.content = withoutTableTags(s.Header_Content__c);
                item.relatedObject = relatedObjectName(s.Section_Content__c);
            } else if (s.Type__c == 'Header' || s.Type__c == 'Footer') {
                item.content = fitBandSectionContent(s.Section_Content__c, s.Type__c, properties);
            } else {
                item.content = s.Section_Content__c;
            }
            data.sections.add(item);
        }
        data.versions = new List<TemplateInfo>();
        if (String.isNotBlank(t.Parent_Template__c)) {
            for (Document_Template__c v : [SELECT Id, Name, Related_To_Type__c, Version_Number__c, IsActive__c FROM Document_Template__c
                                           WHERE Parent_Template__c = :t.Parent_Template__c WITH USER_MODE ORDER BY Version_Number__c DESC]) {
                data.versions.add(info(v));
            }
        }
        return data;
    }

    // Reads the primary watermark entry (ContentVersion id and which pages it prints on) from Document_Template__c.Watermark_Data__c.
    private static void readWatermark(String raw, TemplateInfo info) {
        if (String.isBlank(raw) || raw == '{}') {
            return;
        }
        try {
            Object parsed = JSON.deserializeUntyped(raw);
            if (!(parsed instanceof List<Object>)) {
                return;
            }
            for (Object item : (List<Object>) parsed) {
                if (!(item instanceof Map<String, Object>)) { continue; }
                Map<String, Object> entry = (Map<String, Object>) item;
                if (entry.get('isPrimary') != true) { continue; }
                Object rawId = entry.get('contentVersionID');
                String versionId = rawId == null ? null : String.valueOf(rawId);
                if (String.isBlank(versionId)) { continue; }
                info.watermarkVersionId = versionId;
                Object rawOption = entry.get('pageOption');
                info.watermarkPages = watermarkPagesOf(rawOption == null ? null : String.valueOf(rawOption));
                return;
            }
        } catch (Exception e) {
            // Ignore malformed JSON; the canvas simply shows no watermark.
        }
    }

    private static String watermarkPagesOf(String pageOption) {
        if (String.isBlank(pageOption)) {
            return 'all';
        }
        String before = pageOption.split(' - ')[0].trim();
        if (before == 'All Pages Except First Page') {
            return 'exceptFirst';
        }
        if (before == 'Only First Page') {
            return 'onlyFirst';
        }
        return 'all';
    }

    private static TemplateInfo info(Document_Template__c t) {
        TemplateInfo i = new TemplateInfo();
        i.id = t.Id; i.name = t.Name; i.relatedTo = t.Related_To_Type__c; i.active = t.IsActive__c;
        i.versionNumber = t.Version_Number__c == null ? null : t.Version_Number__c.intValue();
        return i;
    }

    // Step 1 of a preview: prints the canvas layout into a Document__c (a save, so step 2 runs in its own transaction).
    @AuraEnabled
    public static Id createPreview(Id templateId, Id recordId, String payloadJson) {
        return createPreviewWithLanguage(templateId, recordId, payloadJson, null);
    }

    @AuraEnabled
    public static Id createPreviewForLanguage(Id templateId, Id recordId, String payloadJson, String previewLanguage) {
        return createPreviewWithLanguage(templateId, recordId, payloadJson, previewLanguage);
    }

    // The typed texts and pin texts of the preview being built, merged together in one call: key is the text as html.
    // Merging each text on its own cost about 8 queries every time and stopped a preview at roughly ten of them.
    private static Map<String, String> mergedTexts;

    private static Id createPreviewWithLanguage(Id templateId, Id recordId, String payloadJson, String previewLanguage) {
        mergedTexts = null;
        Document_Template__c t = [SELECT Id, Related_To_Type__c, PDF_Page_Properties__c FROM Document_Template__c WHERE Id = :templateId WITH USER_MODE];
        validateRecordForTemplate(t, recordId);
        Map<String, Object> payload = (Map<String, Object>) JSON.deserializeUntyped(payloadJson);
        Map<String, Integer> bounds = sheetBoundsMm(t.PDF_Page_Properties__c);

        // the template's sections exactly as generation prepares them for this record (class/flow values, translations, merge fields, rules)
        Map<Id, Document_Template_Section__c> merged = new Map<Id, Document_Template_Section__c>(
            DisplayPDFController.getTemplateSectionsForRecord(templateId, recordId)
        );
        Map<String, Object> processValues = DisplayPDFController.runTemplateProcess(templateId, recordId);
        Map<String, String> previewTranslations = getPreviewTranslations(templateId, previewLanguage);
        if (!previewTranslations.isEmpty()) {
            merged = new Map<Id, Document_Template_Section__c>(
                mergeCanvasSectionsForLanguage(templateId, recordId, processValues, merged.values(), previewTranslations)
            );
        }

        // the product's merge function finds the template through the id of the first section it is given, so typed text travels with one
        List<Document_Template_Section__c> anchorRows = [SELECT Id FROM Document_Template_Section__c WHERE Document_Template__c = :templateId WITH USER_MODE LIMIT 1];
        Id anchor = anchorRows.isEmpty() ? null : anchorRows[0].Id;
        List<Object> pinned = (List<Object>) payload.get('pinned');
        Set<Id> validImages = validatePinImages(pinned);
        mergedTexts = mergeAllTexts((List<Object>) payload.get('blocks'), pinned, anchor, templateId, recordId, processValues, previewTranslations);
        // First page pins are measured from the start of the text area (as drawn on the canvas), so they get a box of no height there as their origin.
        String firstPage = pinnedHtml(pinned, 'first', null, anchor, templateId, recordId, processValues, validImages, bounds, previewTranslations);
        String body = (String.isBlank(firstPage) ? '' : '<div style="position:relative; height:0;">' + firstPage + '</div>')
            + pinnedHtml(pinned, 'every', null, anchor, templateId, recordId, processValues, validImages, bounds, previewTranslations);
        for (Object item : (List<Object>) payload.get('blocks')) {
            Map<String, Object> block = (Map<String, Object>) item;
            String content;
            String sectionId = (String) block.get('sectionId');
            if (sectionId == null && block.get('spaceMm') != null) {
                content = DxcCanvasLayoutController.spaceHtml(block.get('spaceMm'));
            } else if (sectionId == null) {
                content = '<div><p>' + mergeFields(toHtml((String) block.get('text')), anchor, templateId, recordId, processValues, previewTranslations) + '</p></div>';
            } else {
                Document_Template_Section__c section = merged.get(sectionId);
                if (section == null) { continue; }   // hidden by its rule for this record
                content = section.Type__c == 'Related Objects' ? relatedList(section, recordId) : section.Section_Content__c;
            }
            String own = pinnedHtml(pinned, 'section', (String) block.get('key'), anchor, templateId, recordId, processValues, validImages, bounds, previewTranslations);
            if (String.isNotBlank(own)) { content = '<div style="position:relative;">' + own + content + '</div>'; }
            if (block.get('newPage') == true && sectionId == null) { content = '<div style="page-break-before: always;">' + content + '</div>'; }
            body += content;
        }
        Map<String, String> headerFooter = new Map<String, String>();
        for (Document_Template_Section__c section : merged.values()) {
            if (section.Type__c == 'Header') { headerFooter.put('header', section.Section_Content__c); }
            if (section.Type__c == 'Footer') { headerFooter.put('footer', section.Section_Content__c); }
        }
        List<String> parts = new List<String>();
        for (String key : headerFooter.keySet()) { parts.add('"' + key + '":' + headerFooter.get(key)); }

        String content = '{' + String.join(parts, ',') + '}';
        if (body.length() <= MAX_BODY) {
            Document__c document = new Document__c(Document_Template__c = templateId, Document_Body__c = String.isBlank(body) ? ' ' : body, Document_Content__c = content);
            insert as user document;
            return document.Id;
        }
        // a larger document is stored as the generation stores it: a parent record and the body in chunks that point to it
        Document__c parent = new Document__c(Document_Template__c = templateId, Document_Content__c = content, Sequence__c = -1);
        insert as user parent;
        List<Document__c> chunks = new List<Document__c>();
        Integer index = 0;
        for (Integer start = 0; start < body.length(); start += CHUNK_SIZE) {
            chunks.add(new Document__c(Sequence__c = index, Document_Body__c = body.substring(start, Math.min(body.length(), start + CHUNK_SIZE)), External_Id__c = parent.Id));
            index++;
        }
        insert as user chunks;
        return parent.Id;
    }

    // Live data preview for the canvas: merges sections, header/footer, related lists, and canvas texts for a record without saving a Document__c.
    @AuraEnabled(cacheable=false)
    public static LivePreview getLivePreview(Id templateId, Id recordId, List<String> texts) {
        return getLivePreviewForLanguageInternal(templateId, recordId, texts, null);
    }

    @AuraEnabled(cacheable=false)
    public static LivePreview getLivePreviewForLanguage(Id templateId, Id recordId, List<String> texts, String previewLanguage) {
        return getLivePreviewForLanguageInternal(templateId, recordId, texts, previewLanguage);
    }

    private static LivePreview getLivePreviewForLanguageInternal(Id templateId, Id recordId, List<String> texts, String previewLanguage) {
        DxCurrencyFormat.clearWarnings();
        Document_Template__c t = [SELECT Id, Related_To_Type__c, PDF_Page_Properties__c FROM Document_Template__c WHERE Id = :templateId WITH USER_MODE];
        validateRecordForTemplate(t, recordId);

        Map<String, Object> properties = (Map<String, Object>) JSON.deserializeUntyped(
            String.isBlank(t.PDF_Page_Properties__c) ? DefaultPageProperties.JSON_TEXT : t.PDF_Page_Properties__c
        );
        List<Document_Template_Section__c> allSections = [
            SELECT Id
            FROM Document_Template_Section__c
            WHERE Document_Template__c = :templateId
            WITH USER_MODE
            ORDER BY Sequence__c
        ];
        Map<Id, Document_Template_Section__c> merged = new Map<Id, Document_Template_Section__c>(
            DisplayPDFController.getTemplateSectionsForRecord(templateId, recordId)
        );
        Map<String, Object> processValues = DisplayPDFController.runTemplateProcess(templateId, recordId);
        Map<String, String> previewTranslations = getPreviewTranslations(templateId, previewLanguage);
        if (!previewTranslations.isEmpty()) {
            merged = new Map<Id, Document_Template_Section__c>(
                mergeCanvasSectionsForLanguage(templateId, recordId, processValues, merged.values(), previewTranslations)
            );
        }

        LivePreview result = new LivePreview();
        result.recordLabel = recordLabelFor(recordId);
        result.sections = new Map<String, String>();
        result.hiddenSectionIds = new List<Id>();
        for (Document_Template_Section__c s : allSections) {
            if (!merged.containsKey(s.Id)) {
                result.hiddenSectionIds.add(s.Id);
            }
        }
        for (Document_Template_Section__c section : merged.values()) {
            if (section.Type__c == 'Header') {
                result.header = fitBandSectionContent(section.Section_Content__c, 'Header', properties);
            } else if (section.Type__c == 'Footer') {
                result.footer = fitBandSectionContent(section.Section_Content__c, 'Footer', properties);
            } else {
                result.sections.put(
                    section.Id,
                    section.Type__c == 'Related Objects' ? relatedList(section, recordId) : section.Section_Content__c
                );
            }
        }

        Id anchor = allSections.isEmpty() ? null : allSections[0].Id;
        result.texts = mergeTextsBatch(texts, anchor, templateId, recordId, processValues, previewTranslations);
        result.warnings = DxCurrencyFormat.getWarnings();
        return result;
    }

    private static List<Document_Template_Section__c> mergeCanvasSectionsForLanguage(
        Id templateId,
        Id recordId,
        Map<String, Object> processValues,
        List<Document_Template_Section__c> visibleSections,
        Map<String, String> translations
    ) {
        Set<Id> visibleIds = new Set<Id>();
        for (Document_Template_Section__c section : visibleSections) {
            visibleIds.add(section.Id);
        }
        if (visibleIds.isEmpty()) {
            return new List<Document_Template_Section__c>();
        }
        List<Document_Template_Section__c> sourceSections = [
            SELECT Id, Name, Section_Content__c, Section_Details__c, Type__c, New_Page__c, Sequence__c, Section_Visibility_Rule__c
            FROM Document_Template_Section__c
            WHERE Document_Template__c = :templateId AND Id IN :visibleIds
            WITH USER_MODE
            ORDER BY Sequence__c ASC
        ];
        for (Document_Template_Section__c section : sourceSections) {
            section.Section_Content__c = applyPreviewTranslations(section.Section_Content__c, translations);
        }
        return MergeFieldsClass.mergefieldsMethod(sourceSections, recordId, processValues);
    }

    private static Map<String, String> getPreviewTranslations(Id templateId, String language) {
        if (String.isBlank(language)) {
            return new Map<String, String>();
        }
        List<String> locales = MergeFieldsClass.translationLocales(language, null);
        return MultiRecordSections.translationMap(MergeFieldsClass.inLocaleOrder([
            SELECT Name, DxCPQ__FieldValue__c, Translated_Value__c, Language__c
            FROM Translator__c
            WHERE DocumentTemplate__c = :templateId AND Language__c IN :locales
            WITH USER_MODE
        ], locales));
    }

    private static String applyPreviewTranslations(String content, Map<String, String> translations) {
        if (content == null || translations == null || translations.isEmpty()) {
            return content;
        }
        return MultiRecordSections.translate(content, translations, true);
    }

    private static void validateRecordForTemplate(Document_Template__c t, Id recordId) {
        if (recordId == null || recordId.getSObjectType().getDescribe().getName() != t.Related_To_Type__c) {
            throw handled('Choose a ' + t.Related_To_Type__c + ' record for the preview.');
        }
    }

    private static String recordLabelFor(Id recordId) {
        Schema.DescribeSObjectResult dsr = recordId.getSObjectType().getDescribe();
        String fallback = dsr.getLabel() + ' ' + String.valueOf(recordId);
        String nameField = null;
        for (Schema.SObjectField f : dsr.fields.getMap().values()) {
            Schema.DescribeFieldResult dfr = f.getDescribe();
            if (dfr.isNameField() && dfr.isAccessible()) {
                nameField = dfr.getName();
                break;
            }
        }
        if (nameField == null) {
            return fallback;
        }
        try {
            List<SObject> rows = Database.query('SELECT ' + nameField + ' FROM ' + dsr.getName() + ' WHERE Id = :recordId WITH USER_MODE LIMIT 1');
            if (!rows.isEmpty()) {
                Object val = rows[0].get(nameField);
                if (val != null && String.isNotBlank(String.valueOf(val))) {
                    return String.valueOf(val);
                }
            }
        } catch (Exception e) {
            return fallback;
        }
        return fallback;
    }

    private static List<String> mergeTextsBatch(List<String> texts, Id anchor, Id templateId, Id recordId, Map<String, Object> processValues, Map<String, String> translations) {
        List<String> out = new List<String>();
        if (texts == null || texts.isEmpty()) {
            return out;
        }
        if (anchor == null && templateId == null) {
            for (String text : texts) {
                out.add(toHtml(text));
            }
            return out;
        }
        Document_Template_Section__c carrierAnchor = new Document_Template_Section__c(
            Document_Template__c = templateId,
            Type__c = 'Context',
            Section_Content__c = ''
        );
        if (anchor != null) {
            carrierAnchor.Id = anchor;
        }
        List<Document_Template_Section__c> carriers = new List<Document_Template_Section__c>{
            carrierAnchor
        };
        for (String text : texts) {
            carriers.add(new Document_Template_Section__c(Type__c = 'Context', Section_Content__c = toHtml(text)));
        }
        for (Document_Template_Section__c carrier : carriers) {
            carrier.Section_Content__c = applyPreviewTranslations(carrier.Section_Content__c, translations);
        }
        List<Document_Template_Section__c> merged = MergeFieldsClass.mergefieldsMethod(carriers, recordId, processValues);
        for (Integer i = 1; i < merged.size(); i++) {
            out.add(merged[i].Section_Content__c);
        }
        return out;
    }

    // Step 2: the PDF of that document, made by the product's engine (Visualforce, or Blob.toPdf when the admin switched it on).
    @AuraEnabled
    public static String renderPreview(String documentId) {
        List<Document__c> docs = [
            SELECT Document_Template__c, Document_Template__r.PDF_Page_Properties__c
            FROM Document__c
            WHERE Id = :documentId
            WITH USER_MODE
            LIMIT 1
        ];
        String templatePropertiesJson = (docs.isEmpty() || docs[0].Document_Template__r == null)
            ? null
            : docs[0].Document_Template__r.PDF_Page_Properties__c;
        Map<String, String> setup = DisplayPDFController.resolvePageSetup(null, null, templatePropertiesJson);
        Blob pdf = PdfEngine.render(documentId, setup.get('size'), setup.get('orientation'));
        if (!docs.isEmpty()) {
            PdfChartService.removeImages(docs[0].Id);
        }
        return EncodingUtil.base64Encode(pdf);
    }

    // The same PDF kept on the preview Document so that the popup can show it from a relative address. Lightning Web Security refuses an iframe
    // whose address is a blob: URL, so the popup cannot show the PDF from memory in orgs that use it. The copy goes when the preview Document goes.
    @AuraEnabled
    public static Map<String, Object> renderPreviewFile(String documentId) {
        Blob pdf = EncodingUtil.base64Decode(renderPreview(documentId));
        List<Attachment> old = [SELECT Id FROM Attachment WHERE ParentId = :documentId AND Name = :PREVIEW_FILE_NAME WITH USER_MODE LIMIT 50];
        if (!old.isEmpty()) {
            Database.delete(old, AccessLevel.USER_MODE);
        }
        Attachment copy = new Attachment(Name = PREVIEW_FILE_NAME, ParentId = documentId, Body = pdf, ContentType = 'application/pdf');
        Database.insert(copy, AccessLevel.USER_MODE);
        return new Map<String, Object>{ 'attachmentId' => copy.Id, 'size' => pdf.size() };
    }

    private static final String PREVIEW_FILE_NAME = 'DxPreview.pdf';

    // The page properties generation uses (the saved ones, else the designer's defaults), reduced to what page 1 of the canvas needs. The header
    // and footer rules go through the product's own clean-up, so the canvas shows the spacing the PDF gets.
    private static String pageSetupFromProperties(Map<String, Object> properties, Map<String, String> resolvedSetup) {
        Map<String, String> rules = new Map<String, String>();
        for (String part : new List<String>{ 'headerJSONVal', 'footerJSONVal' }) {
            Map<String, Object> byName = (Map<String, Object>) properties.get(part);
            if (byName == null) { continue; }
            for (String name : byName.keySet()) { rules.put(name, (String) byName.get(name)); }
        }
        Map<String, Object> headers = (Map<String, Object>) properties.get('headerProperties');
        Map<String, Object> normal = headers == null ? null : (Map<String, Object>) headers.get('normalHeaders');
        Map<String, Object> firstPage = headers == null ? null : (Map<String, Object>) headers.get('firstPageHeaders');
        return JSON.serialize(new Map<String, Object>{
            'margins' => properties.get('pageMargins'),
            'headerHeight' => normal == null ? null : normal.get('height'),
            'firstHeaderHeight' => firstPage == null ? null : firstPage.get('height'),
            'styles' => DisplayPDFController.getSanitizedHeaderJSON(rules),
            'pageSize' => resolvedSetup.get('size'),
            'pageOrientation' => resolvedSetup.get('orientation')
        });
    }

    // Fits editor-default images in header/footer cells to the band height at read time without changing stored Section_Content__c.
    private static String fitBandSectionContent(String content, String type, Map<String, Object> properties) {
        if (String.isBlank(content) || !content.toLowerCase().contains('<img')) {
            return content;
        }
        Map<String, Object> parsed;
        try {
            parsed = (Map<String, Object>) JSON.deserializeUntyped(content);
        } catch (Exception e) {
            return content;
        }
        List<Object> cells = parsed == null ? null : (List<Object>) parsed.get('sectionsContent');
        if (cells == null || cells.isEmpty()) {
            return content;
        }
        String normalH;
        String firstH;
        String footerH;
        Boolean hasFirst = false;
        if (type == 'Header') {
            Map<String, Object> headers = (Map<String, Object>) properties.get('headerProperties');
            normalH = DisplayPDFController.bandImageHeight(headers == null ? null : (Map<String, Object>) headers.get('normalHeaders'));
            firstH = DisplayPDFController.bandImageHeight(headers == null ? null : (Map<String, Object>) headers.get('firstPageHeaders'));
            Object rawFirstCount = parsed.get('sectionsFirstCount');
            hasFirst = rawFirstCount != null && String.isNotBlank(String.valueOf(rawFirstCount)) && Decimal.valueOf(String.valueOf(rawFirstCount)) > 0;
        } else {
            footerH = DisplayPDFController.bandImageHeight((Map<String, Object>) properties.get('footerProperties'));
        }
        for (Object obj : cells) {
            Map<String, Object> cell = (Map<String, Object>) obj;
            String val = (String) cell.get('value');
            if (String.isBlank(val)) { continue; }
            String h;
            if (type == 'Header') {
                Integer idx = cell.get('indexvar') == null ? 0 : Integer.valueOf(String.valueOf(cell.get('indexvar')));
                h = (hasFirst && idx >= 3) ? firstH : normalH;
            } else {
                h = footerH;
            }
            cell.put('value', DisplayPDFController.fitBandImages(val, h));
        }
        return JSON.serialize(parsed);
    }

    private static String withoutTableTags(String html) {
        return ROsectionAutomationController.unwrapHeaderTable(html);
    }

    // Extracts the child object API name from a Related Objects section's JSON settings.
    private static String relatedObjectName(String sectionContent) {
        if (String.isBlank(sectionContent)) {
            return null;
        }
        try {
            Map<String, Object> parsed = (Map<String, Object>) JSON.deserializeUntyped(sectionContent);
            if (parsed == null) {
                return null;
            }
            Object name = parsed.containsKey('mainChildObject') ? parsed.get('mainChildObject') : parsed.get('childObject');
            return name == null ? null : String.valueOf(name);
        } catch (Exception e) {
            return null;
        }
    }

    // A related list as generation builds it (documentAutomationController): saved headings, the record's rows, and the New Page table class.
    private static String relatedList(Document_Template_Section__c section, Id recordId) {
        String tableClass = section.New_Page__c == true ? 'newPagetableMainClass' : 'tableMainClass';
        return '<table class="' + tableClass + '">' + withoutTableTags(ROsectionAutomationController.getHeaderContent(section.Id))
            + ROsectionAutomationController.getSectionDataAsHTML(recordId, section.Id) + '</table>';
    }

    // Typed text is printed as text: markup characters are escaped, line breaks kept; merge fields stay as they are.
    private static String toHtml(String text) {
        return String.valueOf(text == null ? '' : text).escapeHtml4().replace('\r', '').replace('\n', '<br/>');
    }

    // Merges every typed text and pin text of a preview with a single call of the product's merge function.
    private static Map<String, String> mergeAllTexts(List<Object> blocks, List<Object> pinned, Id anchor, Id templateId, Id recordId, Map<String, Object> processValues, Map<String, String> translations) {
        List<String> raw = new List<String>();
        Set<String> seen = new Set<String>();
        List<Object> items = new List<Object>();
        if (blocks != null) {
            for (Object item : blocks) {
                Map<String, Object> block = (Map<String, Object>) item;
                if (block.get('sectionId') == null && block.get('spaceMm') == null) { items.add(block.get('text')); }
            }
        }
        if (pinned != null) {
            for (Object item : pinned) { items.add(((Map<String, Object>) item).get('text')); }
        }
        for (Object text : items) {
            String html = toHtml((String) text);
            if (String.isNotBlank(html) && seen.add(html)) { raw.add((String) text); }
        }
        Map<String, String> result = new Map<String, String>();
        List<String> done = mergeTextsBatch(raw, anchor, templateId, recordId, processValues, translations);
        for (Integer i = 0; i < raw.size(); i++) { result.put(toHtml(raw[i]), done[i]); }
        return result;
    }

    private static String mergeFields(String html, Id anchor, Id templateId, Id recordId, Map<String, Object> processValues, Map<String, String> translations) {
        if (String.isBlank(html)) { return html; }
        if (mergedTexts != null && mergedTexts.containsKey(html)) { return mergedTexts.get(html); }
        Document_Template_Section__c first = new Document_Template_Section__c(
            Document_Template__c = templateId,
            Type__c = 'Context',
            Section_Content__c = ''
        );
        if (anchor != null) {
            first.Id = anchor;
        }
        Document_Template_Section__c carrier = new Document_Template_Section__c(
            Type__c = 'Context', Section_Content__c = applyPreviewTranslations(html, translations)
        );
        List<Document_Template_Section__c> result = MergeFieldsClass.mergefieldsMethod(
            new List<Document_Template_Section__c>{ first, carrier }, recordId, processValues
        );
        return result[result.size() - 1].Section_Content__c;
    }

    // Validates any ContentVersion image ids on pinned items once per preview with USER_MODE access checks.
    private static Set<Id> validatePinImages(List<Object> pinned) {
        Set<Id> candidateIds = new Set<Id>();
        if (pinned == null) {
            return candidateIds;
        }
        for (Object item : pinned) {
            Map<String, Object> p = (Map<String, Object>) item;
            String rawId = (String) p.get('imageId');
            if (String.isBlank(rawId)) { continue; }
            try {
                Id cvId = Id.valueOf(rawId);
                if (cvId.getSObjectType() != ContentVersion.SObjectType) {
                    throw handled('Pin image must be a ContentVersion.');
                }
                candidateIds.add(cvId);
            } catch (StringException e) {
                throw handled('Invalid pin image Id.');
            }
        }
        if (candidateIds.isEmpty()) {
            return candidateIds;
        }
        Set<Id> readableIds = new Set<Id>();
        for (ContentVersion cv : [SELECT Id FROM ContentVersion WHERE Id IN :candidateIds WITH USER_MODE]) {
            readableIds.add(cv.Id);
        }
        if (readableIds.size() != candidateIds.size()) {
            throw handled('Image not found or not accessible.');
        }
        return readableIds;
    }

    private static final Map<String, List<Decimal>> SHEET_MM = new Map<String, List<Decimal>>{
        'A3' => new List<Decimal>{ 297, 420 },
        'A4' => new List<Decimal>{ 210, 297 },
        'A5' => new List<Decimal>{ 148, 210 },
        'B4' => new List<Decimal>{ 250, 353 },
        'B5' => new List<Decimal>{ 176, 250 },
        'Letter' => new List<Decimal>{ 215.9, 279.4 },
        'Legal' => new List<Decimal>{ 215.9, 355.6 },
        'Ledger' => new List<Decimal>{ 279.4, 431.8 }
    };

    // Pin coordinate upper bounds in mm for the template's sheet, preserving A4 defaults while allowing larger/landscape sheets.
    public static Map<String, Integer> sheetBoundsMm(String templatePropertiesJson) {
        Map<String, String> setup = DisplayPDFController.resolvePageSetup(null, null, templatePropertiesJson);
        List<Decimal> dims = SHEET_MM.get(setup.get('size'));
        Decimal widthMm = setup.get('orientation') == 'Landscape' ? dims[1] : dims[0];
        Decimal heightMm = setup.get('orientation') == 'Landscape' ? dims[0] : dims[1];
        return new Map<String, Integer>{
            'maxX' => widthMm > 250 ? (Integer) Math.ceil(widthMm) : MAX_X_MM,
            'maxPageY' => heightMm > 297 ? (Integer) Math.ceil(heightMm) : MAX_PAGE_Y_MM,
            'maxBandX' => widthMm > 210 ? (Integer) Math.ceil(widthMm) : 210
        };
    }

    private static String pinnedHtml(List<Object> pinned, String attach, String blockKey, Id anchor, Id templateId, Id recordId, Map<String, Object> processValues, Set<Id> validImages, Map<String, Integer> bounds, Map<String, String> translations) {
        String html = '';
        if (pinned == null) { return html; }
        Integer maxX = bounds == null ? MAX_X_MM : bounds.get('maxX');
        Integer maxPageY = bounds == null ? MAX_PAGE_Y_MM : bounds.get('maxPageY');
        for (Object item : pinned) {
            Map<String, Object> p = (Map<String, Object>) item;
            if (p.get('attach') != attach || (attach == 'section' && p.get('blockKey') != blockKey)) { continue; }
            String position = attach == 'every' ? 'fixed' : 'absolute';
            String inset = attach == 'every' ? ' margin-left:' + BODY_INSET_LEFT_PX + 'px;' : '';
            Integer xMm = validateX(p.get('xMm'), maxX);
            Integer yMm = validateY(p.get('yMm'), attach, maxPageY);
            Integer widthMm = number(p.get('widthMm'));
            Integer heightMm = validateHeight(p.get('heightMm'));
            String imageIdStr = (String) p.get('imageId');
            String text = (String) p.get('text');
            String innerBody = '';
            if (String.isNotBlank(imageIdStr)) {
                Id cvId = Id.valueOf(imageIdStr);
                if (!validImages.contains(cvId)) {
                    throw handled('Image not found or not accessible.');
                }
                String heightStyle = heightMm == null ? 'auto' : heightMm + 'mm';
                innerBody += '<img src="/sfc/servlet.shepherd/version/download/' + cvId + '" style="width:' + widthMm + 'mm; height:' + heightStyle + ';">';
            }
            if (String.isNotBlank(text) || String.isBlank(imageIdStr)) {
                if (String.isNotBlank(innerBody)) {
                    innerBody += '<br/>';
                }
                innerBody += mergeFields(toHtml(text), anchor, templateId, recordId, processValues, translations);
            }
            html += '<div style="position:' + position + '; left:' + xMm + 'mm;' + inset + ' top:' + yMm + 'mm; width:' + widthMm + 'mm;">'
                + innerBody + '</div>';
        }
        return html;
    }

    private static Integer number(Object value) {
        return value == null ? 0 : Decimal.valueOf(String.valueOf(value)).intValue();
    }

    // Validates pin xMm: null/blank defaults to 0, otherwise must be within -8..maxX mm.
    private static Integer validateX(Object value, Integer maxX) {
        if (value == null || String.isBlank(String.valueOf(value))) {
            return 0;
        }
        Integer xMm;
        try {
            xMm = Decimal.valueOf(String.valueOf(value)).intValue();
        } catch (TypeException e) {
            throw handled('Horizontal offset must be between ' + MIN_X_MM + ' and ' + maxX + ' mm.');
        }
        if (xMm < MIN_X_MM || xMm > maxX) {
            throw handled('Horizontal offset must be between ' + MIN_X_MM + ' and ' + maxX + ' mm.');
        }
        return xMm;
    }

    // Validates pin yMm: null/blank defaults to 0, otherwise 0..400 mm for section pins or 0..maxPageY mm for first/every pins.
    private static Integer validateY(Object value, String attach, Integer maxPageY) {
        Integer maxY = attach == 'section' ? MAX_SECTION_Y_MM : maxPageY;
        if (value == null || String.isBlank(String.valueOf(value))) {
            return 0;
        }
        Integer yMm;
        try {
            yMm = Decimal.valueOf(String.valueOf(value)).intValue();
        } catch (TypeException e) {
            throw handled('Vertical offset must be between ' + MIN_Y_MM + ' and ' + maxY + ' mm.');
        }
        if (yMm < MIN_Y_MM || yMm > maxY) {
            throw handled('Vertical offset must be between ' + MIN_Y_MM + ' and ' + maxY + ' mm.');
        }
        return yMm;
    }

    // Validates optional pin heightMm: null/blank means automatic, otherwise must be within 5..400 mm.
    private static Integer validateHeight(Object value) {
        if (value == null || String.isBlank(String.valueOf(value))) {
            return null;
        }
        Integer heightMm;
        try {
            heightMm = Decimal.valueOf(String.valueOf(value)).intValue();
        } catch (TypeException e) {
            throw handled('Height must be between ' + MIN_SIZE_MM + ' and ' + MAX_SIZE_MM + ' mm.');
        }
        if (heightMm < MIN_SIZE_MM || heightMm > MAX_SIZE_MM) {
            throw handled('Height must be between ' + MIN_SIZE_MM + ' and ' + MAX_SIZE_MM + ' mm.');
        }
        return heightMm;
    }

    public class Choice {
        @AuraEnabled public String value;
        @AuraEnabled public String label;
    }

    public class ChildRelationshipChoice {
        @AuraEnabled public String value;
        @AuraEnabled public String label;
        @AuraEnabled public String childObjectApiName;
    }

    @AuraEnabled(cacheable=true)
    public static List<ChildRelationshipChoice> getTableChildRelationships(String parentObjectApiName) {
        Schema.SObjectType parentType = Schema.getGlobalDescribe().get(parentObjectApiName);
        if (parentType == null || !parentType.getDescribe().isAccessible()) {
            throw handled('The template object is unavailable or not readable.');
        }

        List<ChildRelationshipChoice> choices = new List<ChildRelationshipChoice>();
        for (Schema.ChildRelationship relationship : parentType.getDescribe().getChildRelationships()) {
            String relationshipName = relationship.getRelationshipName();
            Schema.SObjectType childType = relationship.getChildSObject();
            Schema.SObjectField lookupField = relationship.getField();
            if (String.isBlank(relationshipName) || childType == null || lookupField == null ||
                !childType.getDescribe().isAccessible() || !lookupField.getDescribe().isAccessible()) {
                continue;
            }
            ChildRelationshipChoice choice = new ChildRelationshipChoice();
            choice.value = relationshipName;
            choice.childObjectApiName = childType.getDescribe().getName();
            choice.label = childType.getDescribe().getLabel() + ' (' + relationshipName + ')';
            choices.add(choice);
        }
        return choices;
    }

    // The values the "Related To Type" field of a template allows (an admin adds the API name of any object there), for the New template dialog.
    @AuraEnabled(cacheable=true)
    public static List<Choice> getRelatedToChoices() {
        List<Choice> choices = new List<Choice>();
        for (Schema.PicklistEntry entry : Document_Template__c.Related_To_Type__c.getDescribe().getPicklistValues()) {
            if (!entry.isActive()) { continue; }
            Choice choice = new Choice();
            choice.value = entry.getValue();
            // Knowledge is listed under its technical name in the picklist
            choice.label = entry.getLabel().removeEnd('__kav');
            choices.add(choice);
        }
        return choices;
    }

    // A new empty template (first version, a draft), made like the classic designer makes it (SaveDocumentTemplate.createDocumentTemplate):
    // the family (Parent_Template__c) and External_ID__c of a first version are the template itself. Sections are added on the canvas.
    @AuraEnabled
    public static Id createTemplate(String name, String relatedTo, String description) {
        String cleanName = name == null ? '' : name.trim();
        if (String.isBlank(cleanName)) {
            throw handled('Enter a template name.');
        }
        if (String.isBlank(relatedTo)) {
            throw handled('Choose the object the template is for.');
        }
        Savepoint sp = Database.setSavepoint();
        try {
            Document_Template__c template = new Document_Template__c(Name = cleanName, Related_To_Type__c = relatedTo, Description__c = description, IsActive__c = false);
            insert as user template;
            template.Parent_Template__c = template.Id;
            template.Version_Number__c = 1;
            template.External_ID__c = template.Id;
            update as user template;
            return template.Id;
        } catch (Exception e) {
            Database.rollback(sp);
            throw handled('The template could not be created: ' + e.getMessage());
        }
    }

    private static AuraHandledException handled(String message) {
        AuraHandledException e = new AuraHandledException(message);
        e.setMessage(message);
        return e;
    }
}
