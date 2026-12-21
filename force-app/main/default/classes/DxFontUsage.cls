// Finds where fonts are used by the stored content of templates: how many templates use a family (Font library), and
// which families a document asks for that cannot be printed (designer banner and pre-flight).
public with sharing class DxFontUsage {
    // Share of the CPU and heap limits after which the scan stops and reports itself incomplete.
    private static final Decimal LIMIT_SHARE = 0.7;
    private static final Integer SPARE_ROWS = 1000;
    private static final Integer MAX_NAMES = 10;

    @TestVisible
    private static Boolean forceIncomplete = false;

    // Font names in the JSON settings of tables, lists and charts ("fontfamily": "..."), which are not CSS declarations.
    private static final Pattern JSON_FONT = Pattern.compile('(?i)"(?:font-?family|catFontFam|headFontFam)"\\s*:\\s*"([^"]{1,300})"');

    // CSS words and system aliases that are never a font the user chose.
    private static final Set<String> CSS_KEYWORDS = new Set<String>{
        'inherit', 'initial', 'unset', 'revert', 'revert-layer', 'system-ui', '-apple-system', 'blinkmacsystemfont',
        'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded', 'null', 'undefined'
    };

    public class UsageScan {
        // lower case family name -> the templates (all versions of one template count as one) that use it
        public Map<String, Set<Id>> templatesByFamily = new Map<String, Set<Id>>();
        public Boolean complete = true;

        public Integer countFor(String family) {
            Set<Id> ids = templatesByFamily.get(family.toLowerCase());
            return ids == null ? 0 : ids.size();
        }
    }

    // Counting has to see every template: a font must not be removed because the person removing it cannot see a template.
    private without sharing class ContentReader {
        public void scan(Set<String> wanted, UsageScan result) {
            for (Document_Template_Section__c row : [
                SELECT Document_Template__c, Document_Template__r.Parent_Template__c, Section_Content__c, Header_Content__c,
                       Section_Details__c, Layout_Details__c, Document_Clause__r.Body__c
                FROM Document_Template_Section__c
                LIMIT :rowBudget()
            ]) {
                if (!hasRoom()) { result.complete = false; return; }
                Id family = familyId(row.Document_Template__c, row.Document_Template__r.Parent_Template__c);
                add(result, wanted, family, new List<String>{
                    row.Section_Content__c, row.Header_Content__c, row.Section_Details__c, row.Layout_Details__c,
                    row.Document_Clause__r == null ? null : row.Document_Clause__r.Body__c
                });
            }
            for (Document_Template__c row : [
                SELECT Parent_Template__c, Watermark_Data__c, PDF_Page_Properties__c
                FROM Document_Template__c
                LIMIT :rowBudget()
            ]) {
                if (!hasRoom()) { result.complete = false; return; }
                add(result, wanted, familyId(row.Id, row.Parent_Template__c),
                    new List<String>{ row.Watermark_Data__c, row.PDF_Page_Properties__c });
            }
            for (Translator__c row : [
                SELECT DocumentTemplate__c, DocumentTemplate__r.Parent_Template__c, Translated_Value__c
                FROM Translator__c
                WHERE DocumentTemplate__c != null
                LIMIT :rowBudget()
            ]) {
                if (!hasRoom()) { result.complete = false; return; }
                add(result, wanted, familyId(row.DocumentTemplate__c, row.DocumentTemplate__r.Parent_Template__c),
                    new List<String>{ row.Translated_Value__c });
            }
            // A query that used up its row budget may have left rows unread.
            if (rowBudget() <= 0) { result.complete = false; }
        }

        public Map<Id, String> names(Set<Id> ids) {
            Map<Id, String> result = new Map<Id, String>();
            for (Document_Template__c row : [SELECT Id, Name FROM Document_Template__c WHERE Id IN :ids]) {
                result.put(row.Id, row.Name);
            }
            return result;
        }

        public Set<String> catalogueFamilies(Set<String> families, Map<String, List<String>> versionsByFamily) {
            Set<String> found = new Set<String>();
            for (Dx_Font__c row : [SELECT Family__c, Source__c, Content_Version_Id__c FROM Dx_Font__c WHERE Family__c IN :families]) {
                String key = row.Family__c.toLowerCase();
                found.add(key);
                if (row.Source__c == 'Uploaded') {
                    if (!versionsByFamily.containsKey(key)) { versionsByFamily.put(key, new List<String>()); }
                    versionsByFamily.get(key).add(row.Content_Version_Id__c);
                }
            }
            return found;
        }
    }

    private static Integer rowBudget() {
        return Math.max(0, Limits.getLimitQueryRows() - Limits.getQueryRows() - SPARE_ROWS);
    }

    private static Boolean hasRoom() {
        return !forceIncomplete
            && Limits.getCpuTime() < Limits.getLimitCpuTime() * LIMIT_SHARE
            && Limits.getHeapSize() < Limits.getLimitHeapSize() * LIMIT_SHARE;
    }

    // Versions of one template point to the first one in Parent_Template__c (a text field).
    private static Id familyId(Id templateId, String parentId) {
        if (String.isNotBlank(parentId)) {
            try {
                return Id.valueOf(parentId);
            } catch (Exception ignore) {
                return templateId;
            }
        }
        return templateId;
    }

    private static void add(UsageScan result, Set<String> wanted, Id templateId, List<String> texts) {
        for (String text : texts) {
            if (String.isBlank(text)) { continue; }
            // Cheap test first: parsing is only needed when the text mentions one of the names at all.
            Boolean mentioned = false;
            for (String name : wanted) {
                if (text.containsIgnoreCase(name)) { mentioned = true; break; }
            }
            if (!mentioned) { continue; }
            for (String family : familiesIn(text)) {
                String key = family.toLowerCase();
                if (!wanted.contains(key)) { continue; }
                if (!result.templatesByFamily.containsKey(key)) { result.templatesByFamily.put(key, new Set<Id>()); }
                result.templatesByFamily.get(key).add(templateId);
            }
        }
    }

    /** Scans every template for the given family names. */
    public static UsageScan scan(Set<String> families) {
        UsageScan result = new UsageScan();
        Set<String> wanted = new Set<String>();
        for (String family : families) {
            if (String.isNotBlank(family)) { wanted.add(family.toLowerCase()); }
        }
        if (!wanted.isEmpty()) { new ContentReader().scan(wanted, result); }
        return result;
    }

    /** Names of the given templates that the running user may see, sorted, at most ten; the last entry counts the rest. */
    public static List<String> templateNames(Set<Id> ids) {
        List<String> names = new List<String>();
        if (ids == null || ids.isEmpty()) { return names; }
        Set<Id> visible = new Map<Id, Document_Template__c>(
            [SELECT Id FROM Document_Template__c WHERE Id IN :ids WITH USER_MODE]
        ).keySet();
        names = new ContentReader().names(visible).values();
        names.sort();
        while (names.size() > MAX_NAMES) { names.remove(names.size() - 1); }
        Integer others = ids.size() - names.size();
        if (others > 0) { names.add(others + ' more'); }
        return names;
    }

    /** Every font family named in a piece of stored content: CSS in HTML, or the font settings in JSON. */
    public static Set<String> familiesIn(String text) {
        Set<String> families = new Set<String>();
        if (String.isBlank(text) || !text.containsIgnoreCase('font')) { return families; }
        String flat = text.replace('\\"', '\'');
        families.addAll(DxFontFaces.extractFamilies(flat));
        Matcher setting = JSON_FONT.matcher(flat);
        while (setting.find()) {
            families.addAll(DxFontFaces.extractFamilies('font-family: ' + setting.group(1)));
        }
        return families;
    }

    /**
     * The fonts named in the content that the PDF cannot use for the running user: removed or unknown fonts, and
     * uploaded fonts whose files this user cannot read (the same test DxFontFaces applies when it embeds them).
     */
    public static List<String> missingFamilies(List<String> texts) {
        Map<String, String> asked = new Map<String, String>(); // lower case -> as written
        for (String text : texts) {
            for (String family : familiesIn(text)) {
                String key = family.toLowerCase();
                if (CSS_KEYWORDS.contains(key) || key.startsWith('var(') || DxIncludedFonts.isIncluded(family)) { continue; }
                if (!asked.containsKey(key)) { asked.put(key, family); }
            }
        }
        List<String> missing = new List<String>();
        if (asked.isEmpty()) { return missing; }

        Map<String, List<String>> versionsByFamily = new Map<String, List<String>>();
        Set<String> known = new ContentReader().catalogueFamilies(asked.keySet(), versionsByFamily);
        Set<String> versionIds = new Set<String>();
        for (List<String> ids : versionsByFamily.values()) { versionIds.addAll(ids); }
        versionIds.remove(null);
        Set<String> readable = new Set<String>();
        if (!versionIds.isEmpty()) {
            for (ContentVersion version : [SELECT Id FROM ContentVersion WHERE Id IN :versionIds]) {
                readable.add(version.Id);
            }
        }
        for (String key : asked.keySet()) {
            Boolean available = known.contains(key);
            if (available && versionsByFamily.containsKey(key)) {
                available = false;
                for (String versionId : versionsByFamily.get(key)) {
                    if (readable.contains(versionId)) { available = true; break; }
                }
            }
            if (!available) { missing.add(asked.get(key)); }
        }
        missing.sort();
        return missing;
    }

    /**
     * The stored content of one template (all its sections, or only the given ones) as a list of texts to read.
     * The template must be readable by the user; the fields are then read without field checks, because people who only
     * generate documents have no access to some of them and only font names ever leave this class.
     */
    public static List<String> templateTexts(Id templateId, Set<Id> sectionIds) {
        List<String> texts = new List<String>();
        if ([SELECT Id FROM Document_Template__c WHERE Id = :templateId WITH USER_MODE].isEmpty()) { return texts; }
        String filter = sectionIds == null ? '' : ' AND Id IN :sectionIds';
        for (Document_Template_Section__c row : Database.query(
            'SELECT Section_Content__c, Header_Content__c, Section_Details__c, Layout_Details__c, Document_Clause__r.Body__c '
            + 'FROM Document_Template_Section__c WHERE Document_Template__c = :templateId' + filter
        )) {
            texts.add(row.Section_Content__c);
            texts.add(row.Header_Content__c);
            texts.add(row.Section_Details__c);
            texts.add(row.Layout_Details__c);
            if (row.Document_Clause__r != null) { texts.add(row.Document_Clause__r.Body__c); }
        }
        for (Document_Template__c row : [
            SELECT Watermark_Data__c, PDF_Page_Properties__c FROM Document_Template__c WHERE Id = :templateId
        ]) {
            texts.add(row.Watermark_Data__c);
            texts.add(row.PDF_Page_Properties__c);
        }
        return texts;
    }
}
