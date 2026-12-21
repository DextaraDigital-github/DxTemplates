/**
 * @description Server side of the admin settings screen of the designer. getFeatures is open to every designer user; every
 *              other method needs the DxTemplates Administration custom permission.
 */
public with sharing class DxAdminController {

    private static final Integer MAX_CLEANUP_DAYS = 36500;
    private static final List<String> USUAL_OBJECTS = new List<String>{ 'Account', 'Contact', 'Opportunity', 'Lead' };

    public class Features {
        @AuraEnabled public Boolean isAdmin;
        @AuraEnabled public Boolean translationsEnabled;
    }

    public class Option {
        @AuraEnabled public String label;
        @AuraEnabled public String value;
        public Option(String label, String value) {
            this.label = label;
            this.value = value;
        }
    }

    public class LanguageField {
        @AuraEnabled public String objectName;
        @AuraEnabled public String fieldName;
    }

    public class Settings {
        @AuraEnabled public Boolean translationsEnabled;
        @AuraEnabled public Boolean emailEnabled;
        @AuraEnabled public Boolean preflightEnabled;
        @AuraEnabled public String saveAs;
        @AuraEnabled public Boolean autoSave;
        @AuraEnabled public Integer cleanupAfterDays; // null = never delete
        @AuraEnabled public List<LanguageField> languageFields;
        @AuraEnabled public List<Option> objectOptions;
    }

    @AuraEnabled
    public static Features getFeatures() {
        Features features = new Features();
        features.isAdmin = DxAccess.isAdmin();
        features.translationsEnabled = translationsEnabled();
        return features;
    }

    /** @description Translation tools are shown unless an administrator switched them off. */
    public static Boolean translationsEnabled() {
        Dx_Runtime_Settings__c row = Dx_Runtime_Settings__c.getInstance();
        if (row == null || row.Id == null) {
            row = Dx_Runtime_Settings__c.getOrgDefaults();
        }
        return row == null || row.Translations_Disabled__c != true;
    }

    @AuraEnabled
    public static Settings getSettings() {
        DxAccess.requireAdmin();
        Dx_Runtime_Settings__c row = orgRow();
        Settings result = new Settings();
        result.translationsEnabled = row.Translations_Disabled__c != true;
        result.emailEnabled = row.Email_Enabled__c == true;
        result.preflightEnabled = row.Preflight_Enabled__c == true;
        result.saveAs = DxRuntimeController.SAVE_AS_FILE.equalsIgnoreCase(row.Save_As__c) ? DxRuntimeController.SAVE_AS_FILE : DxRuntimeController.SAVE_AS_ATTACHMENT;
        result.autoSave = row.Auto_Save__c == true;
        result.cleanupAfterDays = row.Cleanup_After_Days__c == null || row.Cleanup_After_Days__c < 1 ? null : row.Cleanup_After_Days__c.intValue();
        result.languageFields = languageFields();
        result.objectOptions = objectOptions();
        return result;
    }

    /** @param settingsJson a Settings object; languageFields and objectOptions are ignored (they have their own methods). */
    @AuraEnabled
    public static void saveSettings(String settingsJson) {
        DxAccess.requireAdmin();
        Settings wanted = (Settings) JSON.deserialize(settingsJson, Settings.class);
        if (wanted.saveAs != DxRuntimeController.SAVE_AS_FILE && wanted.saveAs != DxRuntimeController.SAVE_AS_ATTACHMENT) {
            throw handled('Choose File or Attachment.');
        }
        if (wanted.cleanupAfterDays != null && (wanted.cleanupAfterDays < 1 || wanted.cleanupAfterDays > MAX_CLEANUP_DAYS)) {
            throw handled('Enter a number of days from 1 to ' + MAX_CLEANUP_DAYS + ', or leave it empty to never delete.');
        }
        Dx_Runtime_Settings__c row = orgRow();
        row.Translations_Disabled__c = wanted.translationsEnabled == false;
        row.Email_Enabled__c = wanted.emailEnabled == true;
        row.Preflight_Enabled__c = wanted.preflightEnabled == true;
        row.Save_As__c = wanted.saveAs;
        row.Auto_Save__c = wanted.autoSave == true;
        row.Cleanup_After_Days__c = wanted.cleanupAfterDays;
        upsert row;
    }

    @AuraEnabled
    public static List<Option> getFieldOptions(String objectName) {
        DxAccess.requireAdmin();
        List<Option> options = new List<Option>();
        Map<String, Schema.SObjectField> fields = describe(objectName).fields.getMap();
        for (Schema.SObjectField field : fields.values()) {
            Schema.DescribeFieldResult result = field.getDescribe();
            if (isLanguageType(result) && result.isAccessible()) {
                options.add(new Option(result.getLabel() + ' (' + result.getName() + ')', result.getName()));
            }
        }
        return options;
    }

    @AuraEnabled
    public static List<LanguageField> saveLanguageField(String objectName, String fieldName) {
        DxAccess.requireAdmin();
        Schema.DescribeSObjectResult objectInfo = describe(objectName);
        Schema.SObjectField field = String.isBlank(fieldName) ? null : objectInfo.fields.getMap().get(fieldName);
        if (field == null || !isLanguageType(field.getDescribe())) {
            throw handled('Choose a text or picklist field of the object.');
        }
        String name = objectInfo.getName();
        List<Dx_Language_Field__c> rows = [SELECT Id FROM Dx_Language_Field__c WHERE Object_API_Name__c = :name LIMIT 1];
        Dx_Language_Field__c row = rows.isEmpty() ? new Dx_Language_Field__c(Object_API_Name__c = name) : rows[0];
        row.Name = name.left(80);
        row.Field_API_Name__c = field.getDescribe().getName();
        upsert row;
        return languageFields();
    }

    @AuraEnabled
    public static List<LanguageField> removeLanguageField(String objectName) {
        DxAccess.requireAdmin();
        delete [SELECT Id FROM Dx_Language_Field__c WHERE Object_API_Name__c = :objectName];
        return languageFields();
    }

    // The org-wide row. A new one keeps what is in effect without a row, so that saving one switch changes nothing else.
    private static Dx_Runtime_Settings__c orgRow() {
        Dx_Runtime_Settings__c row = Dx_Runtime_Settings__c.getOrgDefaults();
        if (row == null || row.Id == null) {
            row = new Dx_Runtime_Settings__c(
                SetupOwnerId = UserInfo.getOrganizationId(),
                Save_As__c = DxRuntimeController.SAVE_AS_ATTACHMENT,
                Auto_Save__c = true,
                Preflight_Enabled__c = true
            );
        }
        return row;
    }

    private static List<LanguageField> languageFields() {
        List<LanguageField> result = new List<LanguageField>();
        for (Dx_Language_Field__c row : [SELECT Object_API_Name__c, Field_API_Name__c FROM Dx_Language_Field__c ORDER BY Object_API_Name__c LIMIT 200]) {
            LanguageField item = new LanguageField();
            item.objectName = row.Object_API_Name__c;
            item.fieldName = row.Field_API_Name__c;
            result.add(item);
        }
        return result;
    }

    // The usual objects and every object that has a template: the language is read from the record a document is made for.
    private static List<Option> objectOptions() {
        List<String> names = new List<String>(USUAL_OBJECTS);
        for (AggregateResult row : [SELECT Related_To_Type__c objectName FROM Document_Template__c WHERE Related_To_Type__c != NULL GROUP BY Related_To_Type__c LIMIT 200]) {
            names.add((String) row.get('objectName'));
        }
        Map<String, Schema.SObjectType> types = Schema.getGlobalDescribe();
        Set<String> seen = new Set<String>();
        List<Option> options = new List<Option>();
        for (String name : names) {
            Schema.SObjectType type = types.get(name);
            if (type == null) {
                continue;
            }
            Schema.DescribeSObjectResult info = type.getDescribe();
            if (info.isAccessible() && seen.add(info.getName())) {
                options.add(new Option(info.getLabel() + ' (' + info.getName() + ')', info.getName()));
            }
        }
        return options;
    }

    private static Schema.DescribeSObjectResult describe(String objectName) {
        Schema.SObjectType type = String.isBlank(objectName) ? null : Schema.getGlobalDescribe().get(objectName);
        if (type == null || !type.getDescribe().isAccessible()) {
            throw handled('This object is not available.');
        }
        return type.getDescribe();
    }

    private static Boolean isLanguageType(Schema.DescribeFieldResult field) {
        return field.getType() == Schema.DisplayType.STRING || field.getType() == Schema.DisplayType.PICKLIST;
    }

    private static AuraHandledException handled(String message) {
        AuraHandledException refused = new AuraHandledException(message);
        refused.setMessage(message);
        return refused;
    }
}
