/* Which translations a document uses (see MergeFieldsClass.translationLocales). */
@IsTest
private class MergeFieldsLanguage_Test {

    @IsTest
    static void usesTheLanguageOfTheRecordAndEnglishFillsTheGaps() {
        System.assertEquals(new List<String>{ 'en_US', 'fr' }, MergeFieldsClass.translationLocales('fr', 'de'));
        System.assertEquals(new List<String>{ 'en_US', 'zh', 'zh_CN' }, MergeFieldsClass.translationLocales(' zh_CN ', 'en_US'));
        System.assertEquals(new List<String>{ 'en_US' }, MergeFieldsClass.translationLocales('en_US', 'fr'));
    }

    @IsTest
    static void aRegionalLanguageIsFilledFromItsBaseLanguage() {
        System.assertEquals(new List<String>{ 'en_US', 'fr', 'fr_CA' }, MergeFieldsClass.translationLocales('fr_CA', null));
    }

    @IsTest
    static void usesTheLanguageOfTheUserWhenTheRecordHasNone() {
        System.assertEquals(new List<String>{ 'en_US', 'fr' }, MergeFieldsClass.translationLocales(null, 'fr'));
        System.assertEquals(new List<String>{ 'en_US' }, MergeFieldsClass.translationLocales('  ', 'en_US'));
        System.assertEquals(new List<String>{ 'en_US' }, MergeFieldsClass.translationLocales('', null));
    }

    @IsTest
    static void aFrenchUserGetsFrenchAndEnglishFillsTheGaps() {
        User french = new User(LastName = 'French', Alias = 'zzfr', Email = 'french@example.com',
            Username = 'french' + Crypto.getRandomLong() + '@example.com', LanguageLocaleKey = 'fr', LocaleSidKey = 'fr_FR',
            TimeZoneSidKey = 'Europe/Paris', EmailEncodingKey = 'UTF-8',
            ProfileId = [SELECT ProfileId FROM User WHERE Id = :UserInfo.getUserId()].ProfileId);
        insert french;
        // The translations are read with field security, so the user needs the app's access, as a real user does.
        System.runAs(new User(Id = UserInfo.getUserId())) {
            insert new PermissionSetAssignment(AssigneeId = french.Id,
                PermissionSetId = [SELECT Id FROM PermissionSet WHERE Name = 'Dx_Template_User_Access' LIMIT 1].Id);
        }

        String merged;
        System.runAs(french) {
            Document_Template__c template = new Document_Template__c(Name = 'Languages', Related_To_Type__c = 'Account');
            insert template;
            Document_Template_Section__c section = new Document_Template_Section__c(Name = 'Text', Document_Template__c = template.Id,
                Sequence__c = 1, Section_Content__c = '<p>&lt;&lt;hello&gt;&gt; / &lt;&lt;thanks&gt;&gt;</p>');
            insert section;
            insert new List<Translator__c>{
                new Translator__c(Name = 'hello', FieldValue__c = 'hello', Language__c = 'en_US', Translated_Value__c = 'Hello', DocumentTemplate__c = template.Id),
                new Translator__c(Name = 'thanks', FieldValue__c = 'thanks', Language__c = 'en_US', Translated_Value__c = 'Thank you', DocumentTemplate__c = template.Id),
                new Translator__c(Name = 'hello', FieldValue__c = 'hello', Language__c = 'fr', Translated_Value__c = 'Bonjour', DocumentTemplate__c = template.Id)
            };
            Account account = new Account(Name = 'Languages');
            insert account;
            merged = MergeFieldsClass.mergefieldsMethod(new List<Document_Template_Section__c>{ section }, account.Id, null)[0].Section_Content__c;
        }

        System.assert(merged.contains('Bonjour / Thank you'), merged);
    }
}
