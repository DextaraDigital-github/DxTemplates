/**
 * When a template is activated, everyone who can see the template can also see the pictures it prints, including portal
 * users: each picture is linked to the template record. Only image files the activating user can already see are linked.
 * Never blocks the activation: a picture that cannot be linked is skipped.
 *
 * This is the automatic sharing for activations made without a designer (API, data load, import). The designers ask the
 * user first (DxPictureSharingController) and switch it off for that activation.
 */
public with sharing class TemplatePictureSharing {
    private static final Set<String> PICTURE_TYPES = new Set<String>{ 'PNG', 'JPG', 'GIF', 'BMP', 'SVG', 'TIF', 'WEBP' };
    private static final String FILE_ID_PATTERN = '068[A-Za-z0-9]{12}(?:[A-Za-z0-9]{3})?';

    // templates whose pictures the user has reviewed in this transaction: nothing is shared automatically for them
    public static Set<Id> reviewed = new Set<Id>();

    public static void onActivation(List<Document_Template__c> templates, Map<Id, Document_Template__c> before) {
        Set<Id> activated = new Set<Id>();
        for (Document_Template__c template : templates) {
            if (!reviewed.contains(template.Id) && template.IsActive__c && (before == null || !before.get(template.Id).IsActive__c)) {
                activated.add(template.Id);
            }
        }
        if (activated.isEmpty()) { return; }
        try {
            share(activated);
        } catch (Exception e) {
            System.debug(LoggingLevel.WARN, 'Template pictures were not shared: ' + e.getMessage());
        }
    }

    private static void share(Set<Id> templateIds) {
        Map<Id, Map<String, Set<String>>> versionsByTemplate = references(templateIds);
        Set<String> versionIds = new Set<String>();
        for (Map<String, Set<String>> found : versionsByTemplate.values()) { versionIds.addAll(found.keySet()); }
        Map<String, ContentVersion> pictures = visiblePictures(versionIds);
        if (pictures.isEmpty()) { return; }
        Map<String, Id> documentByVersion = new Map<String, Id>();
        for (String versionId : pictures.keySet()) { documentByVersion.put(versionId, pictures.get(versionId).ContentDocumentId); }

        Map<String, ContentDocumentLink> existing = new Map<String, ContentDocumentLink>();
        for (ContentDocumentLink link : [SELECT Id, ContentDocumentId, LinkedEntityId, Visibility FROM ContentDocumentLink
                WHERE LinkedEntityId IN :templateIds AND ContentDocumentId IN :documentByVersion.values()]) {
            existing.put('' + link.LinkedEntityId + link.ContentDocumentId, link);
        }
        Map<String, ContentDocumentLink> changes = new Map<String, ContentDocumentLink>();
        for (Id templateId : versionsByTemplate.keySet()) {
            for (String versionId : versionsByTemplate.get(templateId).keySet()) {
                Id documentId = documentByVersion.get(versionId);
                if (documentId == null) { continue; }
                String key = '' + templateId + documentId;
                ContentDocumentLink link = existing.get(key);
                if (link == null) {
                    changes.put(key, new ContentDocumentLink(ContentDocumentId = documentId, LinkedEntityId = templateId, ShareType = 'V', Visibility = 'AllUsers'));
                } else if (link.Visibility != 'AllUsers') {
                    // A picture uploaded in the designer is already linked to the template, for internal users only.
                    changes.put(key, new ContentDocumentLink(Id = link.Id, Visibility = 'AllUsers'));
                }
            }
        }
        List<ContentDocumentLink> inserts = new List<ContentDocumentLink>();
        List<ContentDocumentLink> updates = new List<ContentDocumentLink>();
        for (ContentDocumentLink link : changes.values()) {
            if (link.Id == null) { inserts.add(link); } else { updates.add(link); }
        }
        Database.insert(inserts, false);
        Database.update(updates, false);
    }

    // The file version Ids each template mentions, each with the places that mention it.
    public static Map<Id, Map<String, Set<String>>> references(Set<Id> templateIds) {
        Map<Id, Map<String, Set<String>>> found = new Map<Id, Map<String, Set<String>>>();
        for (Document_Template__c template : [SELECT Id, Watermark_Data__c, PDF_Page_Properties__c FROM Document_Template__c WHERE Id IN :templateIds]) {
            collect(found, template.Id, 'Watermark', new List<String>{ template.Watermark_Data__c });
            collect(found, template.Id, 'Page settings', new List<String>{ template.PDF_Page_Properties__c });
        }
        for (Document_Template_Section__c section : [SELECT Name, Type__c, Document_Template__c, Section_Content__c, Section_Details__c, Header_Content__c,
                Layout_Details__c, Document_Clause__r.Body__c FROM Document_Template_Section__c WHERE Document_Template__c IN :templateIds]) {
            String place = section.Type__c == 'Header' || section.Type__c == 'Footer' ? section.Type__c : 'Section "' + section.Name + '"';
            collect(found, section.Document_Template__c, place, new List<String>{ section.Section_Content__c, section.Section_Details__c,
                section.Header_Content__c, section.Layout_Details__c, section.Document_Clause__r?.Body__c });
        }
        for (Translator__c translation : [SELECT DocumentTemplate__c, Translated_Value__c FROM Translator__c WHERE DocumentTemplate__c IN :templateIds]) {
            collect(found, translation.DocumentTemplate__c, 'Translation', new List<String>{ translation.Translated_Value__c });
        }
        return found;
    }

    // The image files among these versions that the running user can see, by 15 and 18 character version Id.
    public static Map<String, ContentVersion> visiblePictures(Set<String> versionIds) {
        Map<String, ContentVersion> pictures = new Map<String, ContentVersion>();
        if (versionIds.isEmpty()) { return pictures; }
        for (ContentVersion version : [SELECT Id, ContentDocumentId, FileType, Title, PathOnClient FROM ContentVersion WHERE Id IN :versionIds WITH USER_MODE]) {
            if (!PICTURE_TYPES.contains(version.FileType)) { continue; }
            pictures.put(version.Id, version);
            pictures.put(String.valueOf(version.Id).left(15), version);
        }
        return pictures;
    }

    private static void collect(Map<Id, Map<String, Set<String>>> found, Id templateId, String place, List<String> texts) {
        for (String text : texts) {
            if (String.isBlank(text)) { continue; }
            Matcher matcher = Pattern.compile(FILE_ID_PATTERN).matcher(text);
            while (matcher.find()) {
                if (!found.containsKey(templateId)) { found.put(templateId, new Map<String, Set<String>>()); }
                if (!found.get(templateId).containsKey(matcher.group())) { found.get(templateId).put(matcher.group(), new Set<String>()); }
                found.get(templateId).get(matcher.group()).add(place);
            }
        }
    }
}
