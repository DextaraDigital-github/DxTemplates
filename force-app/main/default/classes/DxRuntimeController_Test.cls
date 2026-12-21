@IsTest
private class DxRuntimeController_Test {

    private static Account account() {
        Account a = new Account(Name = 'ZZ Runtime Account');
        insert a;
        return a;
    }

    private static Attachment tempPdf(Id parentId) {
        Document__c doc = new Document__c(Document_Body__c = 'body');
        insert doc;
        Attachment att = new Attachment(Name = 'tmp.pdf', ParentId = parentId == null ? doc.Id : parentId, Body = Blob.valueOf('pdf bytes'));
        insert att;
        return att;
    }

    private static void setting(String saveAs, Boolean autoSave) {
        insert new Dx_Runtime_Settings__c(SetupOwnerId = UserInfo.getOrganizationId(), Save_As__c = saveAs, Auto_Save__c = autoSave);
    }

    @IsTest
    static void noSettingsRowKeepsTheClassicAttachment() {
        Map<String, String> s = DxRuntimeController.readSettings();
        System.assertEquals('Attachment', s.get('saveAs'));
        System.assertEquals('true', s.get('autoSave'));
    }

    @IsTest
    static void settingsRowIsRead() {
        setting(' file ', false);
        Map<String, String> s = DxRuntimeController.readSettings();
        System.assertEquals('File', s.get('saveAs'));
        System.assertEquals('false', s.get('autoSave'));
    }

    @IsTest
    static void unknownSaveAsValueFallsBackToAttachment() {
        setting('Cloud', true);
        System.assertEquals('Attachment', DxRuntimeController.readSettings().get('saveAs'));
    }

    @IsTest
    static void runtimeInfoListsActiveTemplatesOfTheObject() {
        Account a = account();
        insert new List<Document_Template__c>{
            new Document_Template__c(Name = 'ZZ Active', IsActive__c = true, Related_To_Type__c = 'Account', Version_Number__c = 2),
            new Document_Template__c(Name = 'ZZ Off', IsActive__c = false, Related_To_Type__c = 'Account'),
            new Document_Template__c(Name = 'ZZ Other', IsActive__c = true, Related_To_Type__c = 'Opportunity')
        };
        DxRuntimeController.RuntimeInfo info = DxRuntimeController.getRuntimeInfo(a.Id, null);
        System.assertEquals('Account', info.objectName);
        System.assertEquals('ZZ Runtime Account', info.recordName);
        System.assertEquals('Attachment', info.saveAs);
        System.assertEquals(true, info.autoSave);
        System.assertEquals(false, info.isSite);
        System.assertEquals(1, info.templates.size());
        System.assertEquals('ZZ Active', info.templates[0].name);
        System.assertEquals(2, info.templates[0].version);
    }

    @IsTest
    static void attachmentModeIsTheClassicSave() {
        Account a = account();
        Attachment tmp = tempPdf(null);
        DxRuntimeController.SaveResult r = DxRuntimeController.saveDocument(tmp.Id, a.Id, 'ZZ Name', null, 'en');
        System.assertEquals('Attachment', r.savedAs);
        System.assertEquals(true, r.linked);
        System.assertEquals('en', r.language);
        System.assertEquals(UserInfo.getUserId(), r.generatedById);
        List<Attachment> saved = [SELECT Name, ParentId FROM Attachment WHERE Id = :r.attachmentId];
        System.assertEquals('ZZ Name.pdf', saved[0].Name);
        System.assertEquals(a.Id, saved[0].ParentId);
        System.assertEquals(0, [SELECT COUNT() FROM Attachment WHERE Id = :tmp.Id], 'the temporary attachment goes, as before');
        System.assertEquals(0, [SELECT COUNT() FROM ContentVersion]);
    }

    @IsTest
    static void portalUserWhoMayAttachKeepsTheClassicSave() {
        DxRuntimeController.portalUserInTest = true;
        Account a = account();
        Attachment tmp = tempPdf(null);
        DxRuntimeController.SaveResult r = DxRuntimeController.saveDocument(tmp.Id, a.Id, 'ZZ Portal', null, null);
        System.assertEquals('Attachment', r.savedAs);
        System.assertEquals(a.Id, [SELECT ParentId FROM Attachment WHERE Id = :r.attachmentId].ParentId);
        System.assertEquals(0, [SELECT COUNT() FROM ContentVersion]);
    }

    @IsTest
    static void portalUserWhoseAttachmentIsRefusedGetsAFile() {
        DxRuntimeController.portalUserInTest = true;
        Account gone = account();
        Id goneId = gone.Id;
        delete gone;
        Attachment tmp = tempPdf(null);
        DxRuntimeController.SaveResult r = DxRuntimeController.saveDocument(tmp.Id, goneId, 'ZZ Portal', null, null);
        System.assertEquals('File', r.savedAs);
        System.assertEquals(false, r.linked);
        System.assertEquals(null, r.attachmentId);
        System.assertNotEquals(null, r.contentDocumentId);
        System.assertEquals(1, [SELECT COUNT() FROM Attachment WHERE Id = :tmp.Id], 'the temporary PDF is still there to download');
    }

    @IsTest
    static void internalUserWhoseAttachmentIsRefusedGetsNoFile() {
        DxRuntimeController.portalUserInTest = false;
        Account gone = account();
        Id goneId = gone.Id;
        delete gone;
        Attachment tmp = tempPdf(null);
        try {
            DxRuntimeController.saveDocument(tmp.Id, goneId, 'ZZ', null, null);
            System.assert(false, 'should have failed');
        } catch (AuraHandledException ex) {
            System.assertEquals(0, [SELECT COUNT() FROM ContentVersion]);
        }
    }

    @IsTest
    static void fileModeCreatesAFileLinkedToTheRecord() {
        setting('File', true);
        Account a = account();
        Attachment tmp = tempPdf(null);
        Document_Template__c t = new Document_Template__c(Name = 'ZZ T', Version_Number__c = 3);
        insert t;
        DxRuntimeController.SaveResult r = DxRuntimeController.saveDocument(tmp.Id, a.Id, 'ZZ/Name:1', t.Id, null);
        System.assertEquals('File', r.savedAs);
        System.assertEquals(true, r.linked);
        System.assertEquals('ZZ-Name-1.pdf', r.fileName);
        System.assertEquals('ZZ T', r.templateName);
        System.assertEquals(3, r.templateVersion);
        System.assertNotEquals(null, r.contentDocumentId);
        System.assertNotEquals(null, r.contentVersionId);
        List<ContentDocumentLink> links = [SELECT ShareType FROM ContentDocumentLink WHERE ContentDocumentId = :r.contentDocumentId AND LinkedEntityId = :a.Id];
        System.assertEquals(1, links.size());
        System.assertEquals('V', links[0].ShareType);
        System.assertEquals(1, [SELECT COUNT() FROM Attachment WHERE Id = :tmp.Id], 'the preview keeps working; the monthly clean-up removes it');
    }

    @IsTest
    static void fileStaysPrivateWhenItCannotBeLinked() {
        setting('File', true);
        Account gone = account();
        Id goneId = gone.Id;
        delete gone;
        Attachment tmp = tempPdf(null);
        DxRuntimeController.SaveResult r = DxRuntimeController.saveDocument(tmp.Id, goneId, '   ', null, null);
        System.assertEquals('File', r.savedAs);
        System.assertEquals(false, r.linked);
        System.assertNotEquals(null, r.contentDocumentId);
        System.assertEquals(goneId + '.pdf', r.fileName);
    }

    @IsTest
    static void fileModeRefusesAnAttachmentThatIsNotAGeneratedDocument() {
        setting('File', true);
        Account a = account();
        Attachment other = tempPdf(a.Id);
        try {
            DxRuntimeController.saveDocument(other.Id, a.Id, 'x', null, null);
            System.assert(false, 'should have failed');
        } catch (AuraHandledException ex) {
            System.assertEquals(0, [SELECT COUNT() FROM ContentVersion]);
        }
    }

    @IsTest
    static void fileModeFailsClearlyWhenTheDocumentIsGone() {
        setting('File', true);
        Account a = account();
        try {
            DxRuntimeController.saveDocument(a.Id, a.Id, 'x', null, null);
            System.assert(false, 'should have failed');
        } catch (AuraHandledException ex) {
            System.assertEquals(0, [SELECT COUNT() FROM ContentVersion]);
        }
    }
}
