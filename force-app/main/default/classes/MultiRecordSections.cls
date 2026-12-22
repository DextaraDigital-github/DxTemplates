/**
 * What differs from record to record when one run generates for several records: the translations (by the language of each
 * record) and the section visibility rules. Everything is read once for the whole run, so the number of queries does not
 * grow with the number of records. A single record goes through MergeFieldsClass.mergefieldsMethod.
 */
public with sharing class MultiRecordSections {
    private final Map<Id, String> languageByRecord;
    private final Map<String, List<Translator__c>> translationsByLanguage = new Map<String, List<Translator__c>>();
    private final Map<Id, Id> ruleBySection = new Map<Id, Id>();
    private Map<Id, Rule__c> rules = new Map<Id, Rule__c>();
    private final Map<Id, Map<String, Object>> records = new Map<Id, Map<String, Object>>();
    private final Map<Id, Map<String, String>> translationCache = new Map<Id, Map<String, String>>();
    private final DxCurrencyFormat.CurrencySettings currencySettings;

    public MultiRecordSections(List<Document_Template_Section__c> sections, List<String> recordIds) {
        List<Id> ids = new List<Id>();
        for (String recordId : recordIds) { ids.add((Id) recordId); }
        Set<Id> templateIds = new Set<Id>();
        for (Document_Template_Section__c section : [SELECT Id, Document_Template__c, Section_Visibility_Rule__c FROM Document_Template_Section__c WHERE Id IN :sections WITH SECURITY_ENFORCED]) {
            if (section.Document_Template__c != null) {
                templateIds.add(section.Document_Template__c);
            }
            if (section.Section_Visibility_Rule__c != null) { ruleBySection.put(section.Id, section.Section_Visibility_Rule__c); }
        }
        if (templateIds.isEmpty() && sections != null) {
            for (Document_Template_Section__c section : sections) {
                if (section.Document_Template__c != null) {
                    templateIds.add(section.Document_Template__c);
                }
            }
        }
        Id templateId = templateIds.isEmpty() ? null : templateIds.iterator().next();
        this.currencySettings = DxCurrencyFormat.parseSettings(DxCurrencyFormat.loadSettingsJson(templateId));
        for (Translator__c row : [SELECT Name, FieldValue__c, Translated_Value__c, Language__c FROM Translator__c WHERE DocumentTemplate__c IN :templateIds WITH SECURITY_ENFORCED]) {
            if (!translationsByLanguage.containsKey(row.Language__c)) { translationsByLanguage.put(row.Language__c, new List<Translator__c>()); }
            translationsByLanguage.get(row.Language__c).add(row);
        }
        languageByRecord = translationsByLanguage.isEmpty() ? new Map<Id, String>() : LanguageTranslatorClass.getLanguages(ids);
        if (!ruleBySection.isEmpty()) {
            rules = new Map<Id, Rule__c>([SELECT Id, Rule_Expression__c, (SELECT Name, Condition_Field__c, Operator__c, Value__c FROM Rule_Conditions__r) FROM Rule__c WHERE Id IN :ruleBySection.values() WITH SECURITY_ENFORCED]);
            // The same read as for a single record: a rule may look at any field of the record.
            String objectName = ids[0].getSObjectType().getDescribe().getName();
            String fields = String.join(new List<String>(ids[0].getSObjectType().getDescribe().fields.getMap().keySet()), ', ');
            for (SObject record : Database.query('SELECT ' + fields + ' FROM ' + String.escapeSingleQuotes(objectName) + ' WHERE Id IN :ids')) {
                records.put(record.Id, (Map<String, Object>) JSON.deserializeUntyped(JSON.serialize(record)));
            }
        }
    }

    public Boolean isNeeded() {
        return !translationsByLanguage.isEmpty() || !ruleBySection.isEmpty();
    }

    public DxCurrencyFormat.CurrencySettings getCurrencySettings() {
        return currencySettings;
    }

    // Every translated text, so that merge fields written inside a translation are read from the records too.
    public String translatedText() {
        String text = '';
        for (List<Translator__c> rows : translationsByLanguage.values()) {
            for (Translator__c row : rows) { text += ' ' + row.Translated_Value__c; }
        }
        return text;
    }

    // Leaves out the sections hidden for this record and puts the translations of its language into the others.
    public List<Document_Template_Section__c> forRecord(List<Document_Template_Section__c> sections, Id recordId) {
        if (!translationCache.containsKey(recordId)) {
            List<Translator__c> rows = new List<Translator__c>();
            for (String locale : MergeFieldsClass.translationLocales(languageByRecord.get(recordId), UserInfo.getLanguage())) {
                if (translationsByLanguage.containsKey(locale)) { rows.addAll(translationsByLanguage.get(locale)); }
            }
            translationCache.put(recordId, translationMap(rows));
        }
        List<Document_Template_Section__c> shown = new List<Document_Template_Section__c>();
        for (Document_Template_Section__c section : sections) {
            Rule__c rule = rules.get(ruleBySection.get(section.Id));
            Map<String, Object> record = records.containsKey(recordId) ? records.get(recordId) : new Map<String, Object>();
            if (rule != null && !SectionVisibility.isVisible(rule.Rule_Expression__c, rule.Rule_Conditions__r, record)) { continue; }
            section.Section_Content__c = translate(section.Section_Content__c, translationCache.get(recordId));
            shown.add(section);
        }
        return shown;
    }

    // Key to text. Both <<Word>> (Name) and <<Source value>> (FieldValue__c) are mapped; rows later in the list win,
    // and a row without text changes nothing.
    public static Map<String, String> translationMap(List<Translator__c> rows) {
        Map<String, String> translations = new Map<String, String>();
        for (Translator__c row : rows) {
            String value = row.Translated_Value__c;
            if (String.isBlank(value)) { continue; }
            if (value.contains('<') && value.contains('>')) { value = value.replaceAll('<[^>]+>', ''); }
            if (String.isNotBlank(row.Name)) {
                translations.put(row.Name.trim(), value);
            }
            if (String.isNotBlank(row.FieldValue__c)) {
                translations.put(row.FieldValue__c.trim(), value);
            }
        }
        return translations;
    }

    // Replaces <<key>> (as the editors store it) in the text, in one pass over the text (the time grows with the text, not with
    // text times words). A word without a translation prints as the plain word, not as <<word>>. Text that only looks like a marker
    // (a key with a tag in it, or longer than 200 characters) is left as it is.
    public static String translate(String content, Map<String, String> translations) {
        return translate(content, translations, false);
    }

    // keepUnresolved: a first step that puts in the words of one language and leaves the other markers for a later step
    public static String translate(String content, Map<String, String> translations, Boolean keepUnresolved) {
        if (content == null) { return content; }
        String open = '&lt;&lt;';
        String close = '&gt;&gt;';
        Integer start = content.indexOf(open);
        if (start < 0) { return content; }
        List<String> parts = new List<String>();
        Integer copiedUpTo = 0;
        while (start >= 0) {
            Integer closeAt = content.indexOf(close, start + open.length());
            if (closeAt < 0) { break; }
            String key = content.substring(start + open.length(), closeAt);
            if (key.length() <= 200 && !key.contains('<') && !key.contains('&lt;')) {
                parts.add(content.substring(copiedUpTo, start));
                Boolean known = translations != null && translations.containsKey(key);
                if (known) {
                    parts.add(translations.get(key));
                } else if (keepUnresolved == true) {
                    parts.add(open + key + close);
                } else {
                    DxMergeCollector.recordMissingWord(key);
                    parts.add(key);
                }
                copiedUpTo = closeAt + close.length();
                start = content.indexOf(open, copiedUpTo);
            } else {
                start = content.indexOf(open, start + open.length());
            }
        }
        parts.add(content.substring(copiedUpTo));
        return String.join(parts, '');
    }
}
