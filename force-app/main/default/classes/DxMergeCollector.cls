/**
 * @description Optional collector used by the pre-flight check. It is OFF unless DxPreflight switches it on,
 *              so the normal generation paths only pay a Boolean test and their output never changes.
 */
public with sharing class DxMergeCollector {
    public class Item {
        @AuraEnabled public String token;
        @AuraEnabled public String sectionId;
        @AuraEnabled public String sectionName;
    }

    private static Boolean active = false;
    private static String currentId;
    private static String currentName;
    private static List<Item> blanks = new List<Item>();
    private static List<Item> emptyLists = new List<Item>();
    private static List<String> errors = new List<String>();
    private static Set<String> seen = new Set<String>();
    private static Set<String> missingWords = new Set<String>();

    public static Boolean isActive() { return active; }

    public static void start() {
        active = true;
        reset();
    }

    public static void stop() {
        active = false;
        reset();
    }

    private static void reset() {
        currentId = null;
        currentName = null;
        blanks = new List<Item>();
        emptyLists = new List<Item>();
        errors = new List<String>();
        seen = new Set<String>();
        missingWords = new Set<String>();
    }

    /** The section the merge is working on (only set around the record merge of a section). Pass null to clear. */
    public static void setSection(Id sectionId, String sectionName) {
        if (!active) { return; }
        currentId = sectionId == null ? null : String.valueOf(sectionId);
        currentName = sectionName;
    }

    public static Boolean hasSection() { return active && currentId != null; }

    public static void recordBlank(String token) {
        if (!active || currentId == null || String.isBlank(token) || !seen.add('b|' + currentId + '|' + token)) { return; }
        blanks.add(item(token));
    }

    /** A list or child table of the section came back with no rows. */
    public static void recordEmptyList(Id sectionId, String sectionName) {
        if (!active || (sectionId == null && currentId == null)) { return; }
        String key = 'l|' + (sectionId == null ? currentId : String.valueOf(sectionId));
        if (!seen.add(key)) { return; }
        Item found = item(null);
        if (sectionId != null) { found.sectionId = String.valueOf(sectionId); found.sectionName = sectionName; }
        emptyLists.add(found);
    }

    /** A <<word>> of the template that no translation covers (it then prints as the plain word). */
    public static void recordMissingWord(String word) {
        if (!active || String.isBlank(word)) { return; }
        missingWords.add(word.trim());
    }

    public static void recordError(String message) {
        if (!active || String.isBlank(message)) { return; }
        errors.add(message);
    }

    private static Item item(String token) {
        Item found = new Item();
        found.token = token;
        found.sectionId = currentId;
        found.sectionName = currentName;
        return found;
    }

    public static List<Item> getBlanks() { return blanks.clone(); }
    public static List<Item> getEmptyLists() { return emptyLists.clone(); }
    public static List<String> getErrors() { return errors.clone(); }
    public static Set<String> getMissingWords() { return missingWords.clone(); }
}
