@IsTest
private class TemplatePictureSharing_Test {
    private static ContentVersion file(String path) {
        ContentVersion version = new ContentVersion(Title = path, PathOnClient = path, VersionData = Blob.valueOf('x' + path));
        insert version;
        return [SELECT Id, ContentDocumentId FROM ContentVersion WHERE Id = :version.Id];
    }

    private static Map<Id, String> links(Id templateId) {
        Map<Id, String> found = new Map<Id, String>();
        for (ContentDocumentLink link : [SELECT ContentDocumentId, Visibility FROM ContentDocumentLink WHERE LinkedEntityId = :templateId]) {
            found.put(link.ContentDocumentId, link.Visibility);
        }
        return found;
    }

    @IsTest
    static void activatingSharesThePicturesOfTheTemplate() {
        ContentVersion pinned = file('pin.png');
        ContentVersion mark = file('mark.jpg');
        ContentVersion inClause = file('clause.png');
        ContentVersion notAPicture = file('prices.pdf');
        ContentVersion unused = file('unused.png');

        Document_Template__c template = new Document_Template__c(Name = 'Pictures', Related_To_Type__c = 'Account', IsActive__c = false,
            Watermark_Data__c = '{"id":"' + mark.Id + '"}');
        insert template;
        Document_Clause__c clause = new Document_Clause__c(Name = 'Clause', Body__c = '<img src="/sfc/servlet.shepherd/version/download/' + inClause.Id + '">');
        insert clause;
        insert new List<Document_Template_Section__c>{
            new Document_Template_Section__c(Name = 'Pins', Document_Template__c = template.Id, Sequence__c = 1,
                Layout_Details__c = '{"pins":["' + pinned.Id + '","' + notAPicture.Id + '"]}'),
            new Document_Template_Section__c(Name = 'Clause', Document_Template__c = template.Id, Sequence__c = 2, Document_Clause__c = clause.Id)
        };
        Assert.areEqual(0, links(template.Id).size(), 'Nothing is shared before activation');

        Test.startTest();
        template.IsActive__c = true;
        update template;
        Test.stopTest();

        Map<Id, String> shared = links(template.Id);
        Assert.areEqual(new Set<Id>{ pinned.ContentDocumentId, mark.ContentDocumentId, inClause.ContentDocumentId }, shared.keySet(),
            'The pictures the template prints, not other files');
        Assert.areEqual(new List<String>{ 'AllUsers', 'AllUsers', 'AllUsers' }, shared.values());
        Assert.isFalse(shared.containsKey(unused.ContentDocumentId));

        template.IsActive__c = false;
        update template;
        template.IsActive__c = true;
        update template;
        Assert.areEqual(3, links(template.Id).size(), 'Activating again adds no second link');
    }

    @IsTest
    static void aPictureUploadedToTheTemplateBecomesVisibleToPortalUsers() {
        Document_Template__c template = new Document_Template__c(Name = 'Uploaded', Related_To_Type__c = 'Account', IsActive__c = false);
        insert template;
        ContentVersion upload = new ContentVersion(Title = 'logo.png', PathOnClient = 'logo.png', VersionData = Blob.valueOf('logo'),
            FirstPublishLocationId = template.Id);
        insert upload;
        insert new Document_Template_Section__c(Name = 'Logo', Document_Template__c = template.Id, Sequence__c = 1, Layout_Details__c = upload.Id);

        template.IsActive__c = true;
        update template;

        Id documentId = [SELECT ContentDocumentId FROM ContentVersion WHERE Id = :upload.Id].ContentDocumentId;
        Assert.areEqual('AllUsers', links(template.Id).get(documentId));
    }
}
