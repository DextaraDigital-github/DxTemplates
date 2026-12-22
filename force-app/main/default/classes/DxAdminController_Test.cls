@isTest
private class DxAdminController_Test {

    private static String settingsJson(Boolean translations, Integer days) {
        return JSON.serialize(new Map<String, Object>{
            'translationsEnabled' => translations, 'emailEnabled' => false, 'preflightEnabled' => true,
            'saveAs' => 'File', 'autoSave' => true, 'cleanupAfterDays' => days
        });
    }

    private static void assertRefused(Integer call) {
        try {
            if (call == 0) { DxAdminController.getSettings(); }
            if (call == 1) { DxAdminController.saveSettings(settingsJson(true, null)); }
            if (call == 2) { DxAdminController.getFieldOptions('Account'); }
            if (call == 3) { DxAdminController.saveLanguageField('Account', 'Site'); }
            if (call == 4) { DxAdminController.removeLanguageField('Account'); }
            if (call == 5) { DxFontController.saveFont('a.ttf', 'AAEAAA==', '{}'); }
            if (call == 6) { DxFontController.deleteFont(UserInfo.getUserId()); }
            System.assert(false, 'call ' + call + ' should be refused');
        } catch (AuraHandledException ex) {
            System.assert(ex.getMessage().contains('administrator'), ex.getMessage());
        }
    }

    @isTest
    static void refusesEveryAdminWriteWithoutThePermission() {
        DxAccess.adminInTest = false;
        for (Integer call = 0; call < 7; call++) {
            assertRefused(call);
        }
        System.assertEquals(false, DxAdminController.getFeatures().isAdmin);
        System.assertEquals(true, DxAdminController.getFeatures().translationsEnabled);
    }

    @isTest
    static void savesSettingsWithoutChangingWhatWasNotAsked() {
        DxAccess.adminInTest = true;
        DxAdminController.Settings before = DxAdminController.getSettings();
        System.assertEquals('Attachment', before.saveAs);
        System.assertEquals(true, before.preflightEnabled);
        System.assertEquals(true, before.translationsEnabled);
        System.assertEquals(null, before.cleanupAfterDays);

        DxAdminController.saveSettings(settingsJson(false, 90));
        DxAdminController.Settings after = DxAdminController.getSettings();
        System.assertEquals(false, after.translationsEnabled);
        System.assertEquals(90, after.cleanupAfterDays);
        System.assertEquals('File', after.saveAs);
        System.assertEquals(false, DxAdminController.getFeatures().translationsEnabled);

        try {
            DxAdminController.saveSettings(settingsJson(true, 0));
            System.assert(false);
        } catch (AuraHandledException ex) {
            System.assert(ex.getMessage().contains('days'), ex.getMessage());
        }
    }

    @isTest
    static void storesTheLanguageFieldOfAnObject() {
        DxAccess.adminInTest = true;
        System.assert(!DxAdminController.getFieldOptions('Account').isEmpty());
        DxAdminController.saveLanguageField('Account', 'Site');
        List<DxAdminController.LanguageField> rows = DxAdminController.saveLanguageField('Account', 'AccountNumber');
        System.assertEquals(1, rows.size());
        System.assertEquals('AccountNumber', DxLanguageFields.forObject('Account'));

        Account account = new Account(Name = 'Acme', AccountNumber = 'fr');
        insert account;
        System.assertEquals('fr', LanguageTranslatorClass.getLanguageSelected(account.Id));
        System.assertEquals('fr', LanguageTranslatorClass.getLanguages(new List<Id>{ account.Id }).get(account.Id));

        System.assertEquals(0, DxAdminController.removeLanguageField('Account').size());
        // the custom metadata record is the fallback again, but it names a field Account does not have: no language, and no failed query
        System.assertEquals(null, DxLanguageFields.forObject('Account'));
    }

    @isTest
    static void theAdminPermissionSetGrantsAdministration() {
        User user;
        System.runAs(new User(Id = UserInfo.getUserId())) {
            user = new User(
                ProfileId = [SELECT Id FROM Profile WHERE Name = 'Standard User' LIMIT 1].Id,
                LastName = 'AdminUser', Alias = 'dxadm', Email = 'dx.admin@example.com',
                Username = 'dx.admin.' + System.currentTimeMillis() + '@example.com',
                TimeZoneSidKey = 'GMT', LocaleSidKey = 'en_US', EmailEncodingKey = 'UTF-8', LanguageLocaleKey = 'en_US'
            );
            insert user;
        }
        System.runAs(user) {
            System.assertEquals(false, DxAccess.isAdmin());
        }
        System.runAs(new User(Id = UserInfo.getUserId())) {
            insert new PermissionSetAssignment(AssigneeId = user.Id, PermissionSetId = [SELECT Id FROM PermissionSet WHERE Name = 'Dx_Template_Access' LIMIT 1].Id);
        }
        System.runAs(user) {
            System.assertEquals(true, DxAccess.isAdmin());
        }
    }

    private static Id temporaryPdf() {
        Document__c doc = new Document__c();
        insert doc;
        insert new Attachment(ParentId = doc.Id, Name = 't.pdf', Body = Blob.valueOf('x'));
        return doc.Id;
    }

    private static void runCleanup(Integer daysChosen, Integer daysLater) {
        if (daysChosen != null) {
            insert new Dx_Runtime_Settings__c(SetupOwnerId = UserInfo.getOrganizationId(), Cleanup_After_Days__c = daysChosen);
        }
        AttachmentDeletionBatch.nowInTest = System.now().addDays(daysLater);
        Test.startTest();
        Database.executeBatch(new AttachmentDeletionBatch());
        Test.stopTest();
    }

    @isTest
    static void cleanupDeletesNothingByDefault() {
        Id docId = temporaryPdf();
        runCleanup(null, 4000);
        System.assertEquals(1, [SELECT COUNT() FROM Attachment WHERE ParentId = :docId]);
    }

    @isTest
    static void cleanupKeepsRecentCopies() {
        Id docId = temporaryPdf();
        runCleanup(30, 10);
        System.assertEquals(1, [SELECT COUNT() FROM Attachment WHERE ParentId = :docId]);
    }

    @isTest
    static void cleanupDeletesCopiesOlderThanTheChosenAge() {
        Id docId = temporaryPdf();
        runCleanup(30, 31);
        System.assertEquals(0, [SELECT COUNT() FROM Attachment WHERE ParentId = :docId]);
    }
}
