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
            System.assertEquals(true, Dx_Runtime_Settings__c.getOrgDefaults().Email_Enabled__c, 'new installs may email');
        Test.stopTest();
    }
}