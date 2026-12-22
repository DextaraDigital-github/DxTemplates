/* 
* Class			: PostInstallDataCreation_Test.apxc
* Developer		: Rahul Bejgam        
* Created Date		: 11/09/2023
* Description		: This class is for the test of PostInstallDataCreation.apxc.
* Running Test on Class : PostInstallDataCreation.apxc
* Last Modified Date: 11/09/2023
*/

@IsTest
private class PostInstallDataCreation_Test {
    @IsTest           
    public static void runTestClass() {
        Document__c newDoc = new Document__c(Document_Body__c = '<div>Test</div>');
        insert newDoc;
        insert new Attachment(Name = 'Test Document', Body = Blob.valueOf('<div>Test</div>'),parentId = newDoc.Id);
        
        Test.startTest();
            PostInstallDataCreation myClass = new PostInstallDataCreation();
            Test.testInstall(myClass, null);
            Dx_Runtime_Settings__c orgSettings = Dx_Runtime_Settings__c.getOrgDefaults();
            System.assertEquals(true, orgSettings.Email_Enabled__c, 'new installs may email');
            System.assertEquals(true, orgSettings.New_Builder_Enabled__c, 'new installs get the new builder enabled');
            System.assertEquals(30, orgSettings.Cleanup_After_Days__c, 'new installs delete temporary PDF copies after 30 days, like upgrades');
        Test.stopTest();
    }

    @IsTest
    public static void upgradeCreatesDefaultSettingsWhenMissing() {
        Test.startTest();
            Test.testInstall(new PostInstallDataCreation(), new Version(0, 15, 0));
        Test.stopTest();

        Dx_Runtime_Settings__c orgSettings = Dx_Runtime_Settings__c.getOrgDefaults();
        System.assertNotEquals(null, orgSettings.Id);
        System.assertEquals(false, orgSettings.New_Builder_Enabled__c);
        System.assertEquals('Attachment', orgSettings.Save_As__c);
        System.assertEquals(false, orgSettings.Email_Enabled__c);
        System.assertEquals(30, orgSettings.Cleanup_After_Days__c);
        System.assertEquals(true, orgSettings.Preflight_Enabled__c);
        System.assertEquals(true, orgSettings.Auto_Save__c);
        System.assertEquals(false, orgSettings.Translations_Disabled__c);
    }

    @IsTest
    public static void upgradeNeverModifiesExistingSettings() {
        insert new Dx_Runtime_Settings__c(
            SetupOwnerId = UserInfo.getOrganizationId(),
            New_Builder_Enabled__c = true,
            Save_As__c = 'File',
            Email_Enabled__c = true,
            Cleanup_After_Days__c = 90,
            Preflight_Enabled__c = false,
            Auto_Save__c = false,
            Translations_Disabled__c = true
        );

        Test.startTest();
            Test.testInstall(new PostInstallDataCreation(), new Version(0, 15, 0));
        Test.stopTest();

        Dx_Runtime_Settings__c orgSettings = Dx_Runtime_Settings__c.getOrgDefaults();
        System.assertEquals(true, orgSettings.New_Builder_Enabled__c);
        System.assertEquals('File', orgSettings.Save_As__c);
        System.assertEquals(true, orgSettings.Email_Enabled__c);
        System.assertEquals(90, orgSettings.Cleanup_After_Days__c);
        System.assertEquals(false, orgSettings.Preflight_Enabled__c);
        System.assertEquals(false, orgSettings.Auto_Save__c);
        System.assertEquals(true, orgSettings.Translations_Disabled__c);
    }

    @isTest
    static void aNoticeThatCannotBeSentDoesNotStopTheInstall() {
        new PostInstallDataCreation().statusOfTheInstallation('subject', 'body', null);
        Assert.areEqual(0, Limits.getEmailInvocations(), 'Nothing was sent and nothing was thrown');
    }
}
