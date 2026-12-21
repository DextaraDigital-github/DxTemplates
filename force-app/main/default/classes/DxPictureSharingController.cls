/**
 * The review step shown when a template is activated in a designer: which pictures it prints, who can see them, and
 * sharing them as the user chose. Sharing only links a picture to the template record, only for files the user can see,
 * and only adds or widens access.
 */
public with sharing class DxPictureSharingController {
    private static final String ALL = 'ALL';
    private static final String INTERNAL = 'INTERNAL';
    private static final String NONE = 'NONE';

    public class Picture {
        @AuraEnabled public String documentId;
        @AuraEnabled public String versionId;
        @AuraEnabled public String name;
        @AuraEnabled public List<String> places;
        // ALL or INTERNAL: who of the template's users can see it through the template; NONE: not shared with it
        @AuraEnabled public String access;
        @AuraEnabled public Boolean canShare;
    }

    public class Choice {
        @AuraEnabled public String documentId;
        @AuraEnabled public String audience;
    }

    public class Failure {
        @AuraEnabled public String name;
        @AuraEnabled public String message;
    }

    public class Result {
        @AuraEnabled public Document_Template__c template;
        @AuraEnabled public List<Failure> failed = new List<Failure>();
    }

    @AuraEnabled
    public static List<Picture> getPictures(Id templateId) {
        requireTemplate(templateId);
        return pictures(templateId);
    }

    @AuraEnabled
    public static Result activate(Id templateId, String parentId, String choicesJson) {
        requireTemplate(templateId);
        Map<String, Picture> own = new Map<String, Picture>();
        for (Picture picture : pictures(templateId)) {
            if (picture.canShare) { own.put(picture.documentId, picture); }
        }
        // everything is checked before anything changes
        // sent as JSON: as typed parameters the fields of each choice arrive empty from the screen
        List<Choice> wanted = String.isBlank(choicesJson) ? new List<Choice>() : (List<Choice>) JSON.deserialize(choicesJson, List<Choice>.class);
        for (Choice choice : wanted) {
            if (!own.containsKey(choice.documentId) || !(choice.audience == ALL || choice.audience == INTERNAL || choice.audience == NONE)) {
                throw failure('The pictures of this template have changed. Close this window and activate again.');
            }
        }

        Result result = new Result();
        TemplatePictureSharing.reviewed.add(templateId);
        result.template = SaveDocumentTemplate.activateTemplate(templateId, parentId, true);
        TemplatePictureSharing.reviewed.remove(templateId);
        if (result.template == null) {
            throw failure('The template could not be activated.');
        }
        share(templateId, wanted, own, result);
        return result;
    }

    private static void share(Id templateId, List<Choice> choices, Map<String, Picture> own, Result result) {
        Set<Id> documentIds = new Set<Id>();
        for (String documentId : own.keySet()) { documentIds.add(Id.valueOf(documentId)); }
        Map<Id, ContentDocumentLink> existing = links(templateId, documentIds);
        List<ContentDocumentLink> inserts = new List<ContentDocumentLink>();
        List<ContentDocumentLink> updates = new List<ContentDocumentLink>();
        List<String> insertNames = new List<String>();
        List<String> updateNames = new List<String>();
        Set<String> done = new Set<String>();
        // Without Digital Experiences there is no Network object, no outside user, and Salesforce refuses InternalUsers.
        Boolean hasExternalUsers = Schema.getGlobalDescribe().containsKey('Network');
        for (Choice choice : choices) {
            if (choice.audience == NONE || !done.add(choice.documentId)) { continue; }
            Id documentId = Id.valueOf(choice.documentId);
            ContentDocumentLink link = existing.get(documentId);
            if (link == null) {
                inserts.add(new ContentDocumentLink(ContentDocumentId = documentId, LinkedEntityId = templateId, ShareType = 'V',
                    Visibility = choice.audience == ALL || !hasExternalUsers ? 'AllUsers' : 'InternalUsers'));
                insertNames.add(own.get(choice.documentId).name);
            } else if (choice.audience == ALL && link.Visibility != 'AllUsers') {
                updates.add(new ContentDocumentLink(Id = link.Id, Visibility = 'AllUsers'));
                updateNames.add(own.get(choice.documentId).name);
            }
        }
        report(Database.insert(inserts, false, AccessLevel.USER_MODE), insertNames, result);
        report(Database.update(updates, false, AccessLevel.USER_MODE), updateNames, result);
    }

    private static void report(List<Database.SaveResult> saves, List<String> names, Result result) {
        for (Integer i = 0; i < saves.size(); i++) {
            if (saves[i].isSuccess()) { continue; }
            Failure failed = new Failure();
            failed.name = names[i];
            failed.message = saves[i].getErrors()[0].getMessage();
            result.failed.add(failed);
        }
    }

    private static List<Picture> pictures(Id templateId) {
        Map<String, Set<String>> references = TemplatePictureSharing.references(new Set<Id>{ templateId }).get(templateId);
        if (references == null) { return new List<Picture>(); }
        Map<String, ContentVersion> visible = TemplatePictureSharing.visiblePictures(references.keySet());
        Set<Id> documentIds = new Set<Id>();
        for (ContentVersion version : visible.values()) { documentIds.add(version.ContentDocumentId); }
        Map<Id, ContentDocumentLink> existing = links(templateId, documentIds);
        // anything the user can see, picture or not
        Set<Id> readable = new Map<Id, ContentVersion>([SELECT Id FROM ContentVersion WHERE Id IN :references.keySet() WITH USER_MODE]).keySet();

        Map<String, Picture> found = new Map<String, Picture>();
        for (String reference : references.keySet()) {
            Id versionId = toId(reference);
            ContentVersion version = visible.get(reference);
            // text that only looks like a file Id, or a visible file that is not a picture
            if (versionId == null || (version == null && readable.contains(versionId))) { continue; }
            String key = version == null ? String.valueOf(versionId) : String.valueOf(version.ContentDocumentId);
            Picture picture = found.get(key);
            if (picture == null) {
                picture = new Picture();
                picture.places = new List<String>();
                picture.canShare = version != null;
                if (version != null) {
                    picture.documentId = version.ContentDocumentId;
                    picture.versionId = version.Id;
                    picture.name = String.isBlank(version.PathOnClient) ? version.Title : version.PathOnClient;
                    ContentDocumentLink link = existing.get(version.ContentDocumentId);
                    picture.access = link == null ? NONE : (link.Visibility == 'AllUsers' ? ALL : INTERNAL);
                }
                found.put(key, picture);
            }
            for (String place : references.get(reference)) {
                if (!picture.places.contains(place)) { picture.places.add(place); }
            }
        }
        return found.values();
    }

    // null for text that only looks like a file Id
    private static Id toId(String text) {
        try {
            return Id.valueOf(text);
        } catch (Exception e) {
            return null;
        }
    }

    private static Map<Id, ContentDocumentLink> links(Id templateId, Set<Id> documentIds) {
        Map<Id, ContentDocumentLink> found = new Map<Id, ContentDocumentLink>();
        if (documentIds.isEmpty()) { return found; }
        for (ContentDocumentLink link : [SELECT Id, ContentDocumentId, Visibility FROM ContentDocumentLink
                WHERE LinkedEntityId = :templateId AND ContentDocumentId IN :documentIds]) {
            found.put(link.ContentDocumentId, link);
        }
        return found;
    }

    private static void requireTemplate(Id templateId) {
        if ([SELECT Id FROM Document_Template__c WHERE Id = :templateId WITH USER_MODE].isEmpty()) {
            throw failure('You do not have access to this template.');
        }
    }

    private static AuraHandledException failure(String message) {
        AuraHandledException problem = new AuraHandledException(message);
        problem.setMessage(message);
        return problem;
    }
}
