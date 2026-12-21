/**
 * @description The field of an object that holds the document language: the one the administrator chose in the admin
 *              settings, else the one named by the custom metadata Document_Translation__mdt (the earlier way).
 *              Without sharing: it reads configuration only, which every user who generates a document needs.
 */
public without sharing class DxLanguageFields {

    public static String forObject(String objectName) {
        for (Dx_Language_Field__c row : [SELECT Field_API_Name__c FROM Dx_Language_Field__c WHERE Object_API_Name__c = :objectName LIMIT 1]) {
            if (exists(objectName, row.Field_API_Name__c)) {
                return row.Field_API_Name__c;
            }
        }
        List<Document_Translation__mdt> fallback = [SELECT Field_API_Name__c FROM Document_Translation__mdt WHERE Object_API_Name__c = :objectName];
        return fallback.isEmpty() ? null : fallback[0].Field_API_Name__c;
    }

    // A chosen field that was deleted later must not break the language of a document.
    private static Boolean exists(String objectName, String fieldName) {
        Schema.SObjectType type = Schema.getGlobalDescribe().get(objectName);
        return type != null && String.isNotBlank(fieldName) && type.getDescribe().fields.getMap().get(fieldName) != null;
    }
}
