@IsTest
private class DxPictureSharingController_Test {
    private static ContentVersion file(String path) {
        ContentVersion version = new ContentVersion(Title = path, PathOnClient = path, VersionData = Blob.valueOf('x' + path));
        insert version;
        return [SELECT Id, ContentDocumentId FROM ContentVersion WHERE Id = :version.Id];
    }

    private static Document_Template__c template(List<String> fileIds) {
        Document_Template__c template = new Document_Template__c(Name = 'Review', Related_To_Type__c = 'Account', IsActive__c = false);
        insert template;
        insert new Document_Template_Section__c(Name = 'Offices', Document_Template__c = template.Id, Sequence__c = 1,
            Layout_Details__c = String.join(fileIds, ' '));
        return template;
    }

    private static Map<Id, String> links(Id templateId) {
        Map<Id, String> found = new Map<Id, String>();
        for (ContentDocumentLink link : [SELECT ContentDocumentId, Visibility FROM ContentDocumentLink WHERE LinkedEntityId = :templateId]) {
            found.put(link.ContentDocumentId, link.Visibility);
        }
        return found;
    }

    private static DxPictureSharingController.Choice choice(Id documentId, String audience) {
        DxPictureSharingController.Choice choice = new DxPictureSharingController.Choice();
        choice.documentId = documentId;
        choice.audience = audience;
        return choice;
    }

    private static Boolean isActive(Id templateId) {
        return [SELECT IsActive__c FROM Document_Template__c WHERE Id = :templateId].IsActive__c;
    }

    @IsTest
    static void listsThePicturesWithTheirAccessAndTheOnesTheUserCannotOpen() {
        ContentVersion shared = file('shared.png');
        ContentVersion fresh = file('fresh.jpg');
        ContentVersion notAPicture = file('prices.pdf');
        Document_Template__c template = template(new List<String>{ shared.Id, fresh.Id, notAPicture.Id, '068000000000001AAA' });
        insert new ContentDocumentLink(ContentDocumentId = shared.ContentDocumentId, LinkedEntityId = template.Id, ShareType = 'V', Visibility = 'AllUsers');

        Map<String, String> access = new Map<String, String>();
        Integer unreachable = 0;
        for (DxPictureSharingController.Picture picture : DxPictureSharingController.getPictures(template.Id)) {
            Assert.areEqual(new List<String>{ 'Section "Offices"' }, picture.places);
            if (picture.canShare) {
                access.put(picture.name, picture.access);
            } else {
                unreachable++;
                Assert.isNull(picture.name);
            }
        }
        Assert.areEqual(new Map<String, String>{ 'shared.png' => 'ALL', 'fresh.jpg' => 'NONE' }, access);
        Assert.areEqual(1, unreachable);
    }

    @IsTest
    static void activatesAndSharesAsChosenWithoutNarrowing() {
        ContentVersion everyone = file('everyone.png');
        ContentVersion staff = file('staff.png');
        ContentVersion skipped = file('skipped.png');
        ContentVersion wide = file('wide.png');
        Document_Template__c template = template(new List<String>{ everyone.Id, staff.Id, skipped.Id, wide.Id });
        insert new ContentDocumentLink(ContentDocumentId = wide.ContentDocumentId, LinkedEntityId = template.Id, ShareType = 'V', Visibility = 'AllUsers');

        DxPictureSharingController.Result result = DxPictureSharingController.activate(template.Id, null, JSON.serialize(new List<DxPictureSharingController.Choice>{
            choice(everyone.ContentDocumentId, 'ALL'), choice(staff.ContentDocumentId, 'INTERNAL'),
            choice(skipped.ContentDocumentId, 'NONE'), choice(wide.ContentDocumentId, 'INTERNAL')
        }));

        Assert.areEqual(0, result.failed.size());
        Assert.isTrue(isActive(template.Id));
        Assert.areEqual(new Map<Id, String>{
            everyone.ContentDocumentId => 'AllUsers', wide.ContentDocumentId => 'AllUsers',
            // an org without Digital Experiences has no internal-only visibility
            staff.ContentDocumentId => Schema.getGlobalDescribe().containsKey('Network') ? 'InternalUsers' : 'AllUsers'
        }, links(template.Id));
    }

    @IsTest
    static void activatingWithoutSharingSharesNothing() {
        ContentVersion picture = file('private.png');
        Document_Template__c template = template(new List<String>{ picture.Id });

        DxPictureSharingController.activate(template.Id, null, JSON.serialize(new List<DxPictureSharingController.Choice>()));

        Assert.isTrue(isActive(template.Id));
        Assert.areEqual(0, links(template.Id).size());
        Assert.isFalse(TemplatePictureSharing.reviewed.contains(template.Id), 'Later activations are automatic again');
    }

    @IsTest
    static void aFileThatIsNotInTheTemplateIsRefusedAndNothingChanges() {
        ContentVersion inside = file('inside.png');
        ContentVersion outside = file('outside.png');
        Document_Template__c template = template(new List<String>{ inside.Id });

        try {
            DxPictureSharingController.activate(template.Id, null, JSON.serialize(new List<DxPictureSharingController.Choice>{
                choice(inside.ContentDocumentId, 'ALL'), choice(outside.ContentDocumentId, 'ALL')
            }));
            Assert.fail('The other file must be refused');
        } catch (AuraHandledException e) {
            Assert.isTrue(e.getMessage().contains('have changed'), e.getMessage());
        }
        Assert.isFalse(isActive(template.Id));
        Assert.areEqual(0, links(template.Id).size());
    }
}
