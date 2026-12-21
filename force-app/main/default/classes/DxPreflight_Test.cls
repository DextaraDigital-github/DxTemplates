@IsTest
private class DxPreflight_Test {

    private static Document_Template__c makeTemplate() {
        Document_Template__c template = new Document_Template__c(Name = 'Preflight', Related_To_Type__c = 'Account');
        insert template;
        return template;
    }

    private static Document_Template_Section__c makeSection(Document_Template__c template, String name, Integer sequence, String html) {
        Document_Template_Section__c section = new Document_Template_Section__c(
            Name = name, Document_Template__c = template.Id, Type__c = 'Context', Sequence__c = sequence, Section_Content__c = html
        );
        insert section;
        return section;
    }

    private static Boolean hasBlank(DxPreflight.Result result, String token, String sectionName) {
        for (DxPreflight.BlankField blank : result.blankFields) {
            if (blank.token == token && blank.sectionName == sectionName) { return true; }
        }
        return false;
    }

    @IsTest
    static void reportsBlankFieldsWithTheirSection() {
        Document_Template__c template = makeTemplate();
        makeSection(template, 'Intro', 1, '<p>{!Account.Name} / {!Account.Description}</p>');
        Account account = new Account(Name = 'Preflight Co');
        insert account;
        DxPreflight.Result result = DxPreflight.check(template.Id, account.Id, null);
        System.assertEquals(true, result.enabled);
        System.assertEquals(1, result.blankFields.size(), JSON.serialize(result));
        System.assert(hasBlank(result, '{!Account.Description}', 'Intro'), JSON.serialize(result));
        System.assertEquals(0, result.errors.size(), JSON.serialize(result));
        System.assertEquals(false, DxMergeCollector.isActive(), 'The collector is switched off again');
    }

    @IsTest
    static void reportsSectionsHiddenByTheirRule() {
        Document_Template__c template = makeTemplate();
        Rule__c rule = new Rule__c(Rule_Expression__c = 'C1');
        insert rule;
        insert new Rule_Condition__c(Name = 'C1', Rule__c = rule.Id, Condition_Field__c = 'Name', Operator__c = '==', Value__c = 'Something else');
        makeSection(template, 'Always', 1, '<p>Always</p>');
        Document_Template_Section__c conditional = makeSection(template, 'Special', 2, '<p>Special</p>');
        conditional.Section_Visibility_Rule__c = rule.Id;
        update conditional;
        Account account = new Account(Name = 'Preflight Co');
        insert account;
        DxPreflight.Result result = DxPreflight.check(template.Id, account.Id, null);
        System.assertEquals(1, result.hiddenSections.size(), JSON.serialize(result));
        System.assertEquals(conditional.Id, result.hiddenSections[0].id);
        System.assertEquals('Special', result.hiddenSections[0].name);
        System.assert(String.isNotBlank(result.hiddenSections[0].reason));
    }

    @IsTest
    static void reportsListsWithNoRows() {
        Document_Template__c template = makeTemplate();
        String tableHtml = '<table><tbody><tr data-rowvalue="1"><td>{!Opportunity.Name}</td></tr></tbody></table>';
        String details = JSON.serialize(new Map<String, Object>{
            'dxTableV1' => new Map<String, Object>{
                'version' => 1,
                'repeat' => new Map<String, Object>{ 'enabled' => true, 'relationship' => 'Opportunities', 'templateRowId' => 'row1', 'sortField' => 'Name', 'sortDirection' => 'ASC' }
            }
        });
        insert new Document_Template_Section__c(Name = 'Deals table', Document_Template__c = template.Id, Type__c = 'Table', Sequence__c = 1, Section_Content__c = tableHtml, Section_Details__c = details);
        String listContent = JSON.serialize(new Map<String, Object>{
            'whereClause' => '()', 'mainChildObject' => 'Opportunity', 'childLookupfieldAPIname' => 'AccountId', 'mainparentObject' => 'Account',
            'SerialNumber' => false, 'subTotal' => new List<String>(), 'displayChart' => false, 'newPage' => false,
            'tablelistValues' => new List<String>{ 'Name' }, 'tablelistLabels' => new List<String>{ 'Name' }, 'grouping' => 'StageName',
            'dateFormat' => '564/', 'timeFormat' => '124', 'numberFormat' => '2', 'currencyFormat' => '2',
            'style' => new Map<String, Object>{
                'category' => new Map<String, Object>{ 'fontcolor' => '#000000', 'backgroundColor' => '#ffffff', 'fontfamily' => 'Verdana', 'fontsize' => '10px' },
                'header' => new Map<String, Object>{ 'fontcolor' => '#000000', 'backgroundColor' => '#ffffff', 'fontfamily' => 'Verdana', 'fontsize' => '10px' }
            }
        });
        insert new Document_Template_Section__c(Name = 'Deals list', Document_Template__c = template.Id, Type__c = 'Related Objects', Sequence__c = 2, Section_Content__c = listContent);
        Account account = new Account(Name = 'No deals');
        insert account;
        DxPreflight.Result result = DxPreflight.check(template.Id, account.Id, null);
        Set<String> names = new Set<String>();
        for (DxPreflight.EmptyList empty : result.emptyLists) { names.add(empty.sectionName); }
        System.assert(names.contains('Deals table'), JSON.serialize(result));
        System.assert(names.contains('Deals list'), JSON.serialize(result));
        System.assertEquals(0, result.blankFields.size(), 'The repeated row tokens are not reported one by one: ' + JSON.serialize(result));

        insert new Opportunity(AccountId = account.Id, Name = 'Deal', StageName = 'Prospecting', CloseDate = Date.today().addDays(3));
        System.assertEquals(0, DxPreflight.check(template.Id, account.Id, null).emptyLists.size());
    }

    @IsTest
    static void reportsMissingTranslationsForTheChosenLanguage() {
        Document_Template__c template = makeTemplate();
        makeSection(template, 'Words', 1, '<p>&lt;&lt;hello&gt;&gt; &lt;&lt;bye&gt;&gt;</p>');
        insert new Translator__c(Name = 'hello', FieldValue__c = 'hello', Language__c = 'fr', Translated_Value__c = 'Bonjour', DocumentTemplate__c = template.Id);
        Account account = new Account(Name = 'Preflight Co');
        insert account;
        DxPreflight.Result french = DxPreflight.check(template.Id, account.Id, 'fr');
        System.assertEquals(new List<String>{ 'bye' }, french.missingTranslations, JSON.serialize(french));
        DxPreflight.Result none = DxPreflight.check(template.Id, account.Id, null);
        System.assertEquals(new List<String>{ 'bye', 'hello' }, none.missingTranslations, JSON.serialize(none));
    }

    @IsTest
    static void reportsPicturesThatCannotBeRead() {
        Document_Template__c template = makeTemplate();
        ContentVersion good = new ContentVersion(Title = 'good', PathOnClient = 'good.png', VersionData = Blob.valueOf('x'));
        insert good;
        makeSection(template, 'Pictures', 1, '<img src="/sfc/servlet.shepherd/version/download/' + good.Id + '"><img src="/sfc/servlet.shepherd/version/download/068000000000077">');
        Account account = new Account(Name = 'Preflight Co');
        insert account;
        DxPreflight.Result result = DxPreflight.check(template.Id, account.Id, null);
        System.assertEquals(1, result.missingImages.size(), JSON.serialize(result));
        System.assertEquals(Id.valueOf('068000000000077'), result.missingImages[0].versionId);
        System.assertEquals('Pictures', result.missingImages[0].sectionName);
    }

    @IsTest
    static void reportsWrongRecordTypeAndCurrencyWarningsAsText() {
        Document_Template__c template = makeTemplate();
        makeSection(template, 'Intro', 1, '<p>Hi</p>');
        Contact contact = new Contact(LastName = 'Wrong');
        insert contact;
        DxPreflight.Result result = DxPreflight.check(template.Id, contact.Id, null);
        System.assertEquals(1, result.errors.size(), JSON.serialize(result));
        System.assert(result.errors[0].contains('Account') && result.errors[0].contains('Contact'), result.errors[0]);
    }

    @IsTest
    static void reportsAnErrorInsteadOfBlanksWhenThereIsNoAccess() {
        Document_Template__c template = makeTemplate();
        makeSection(template, 'Intro', 1, '<p>{!Account.Description}</p>');
        Account account = new Account(Name = 'Preflight Co');
        insert account;
        Profile standard = [SELECT Id FROM Profile WHERE Name = 'Standard User' LIMIT 1];
        User limited = new User(Alias = 'pfl', Email = 'pfl@testorg.com', EmailEncodingKey = 'UTF-8', LastName = 'Limited', LanguageLocaleKey = 'en_US',
            LocaleSidKey = 'en_US', ProfileId = standard.Id, TimeZoneSidKey = 'America/Los_Angeles', UserName = 'pfl' + DateTime.now().getTime() + '@testorg.com');
        insert limited;
        DxPreflight.Result result;
        System.runAs(limited) {
            result = DxPreflight.check(template.Id, account.Id, null);
        }
        System.assertEquals(1, result.errors.size(), JSON.serialize(result));
        System.assertEquals(0, result.blankFields.size(), 'No blank list is shown when the check itself failed');
        System.assertEquals(false, DxMergeCollector.isActive());
    }

    @IsTest
    static void aFailedMergeIsRecordedByTheCollector() {
        DxMergeCollector.start();
        List<Document_Template_Section__c> sections = new List<Document_Template_Section__c>{
            new Document_Template_Section__c(Name = 'S', Section_Content__c = '<p>{!Account.Name}</p>')
        };
        MergeFieldsClass.mergefieldsMethod(sections, null, null);   // no record: the merge fails and is only logged
        System.assertEquals(1, DxMergeCollector.getErrors().size());
        DxMergeCollector.stop();
        System.assertEquals(0, DxMergeCollector.getErrors().size());
    }

    @IsTest
    static void collectorOffAndOnGiveTheSameDocument() {
        Document_Template__c template = makeTemplate();
        Document_Template_Section__c section = makeSection(template, 'Intro', 1, '<p>{!Account.Name} {!Account.Description} &lt;&lt;word&gt;&gt;</p>');
        Account account = new Account(Name = 'Parity Co');
        insert account;
        List<Document_Template_Section__c> withoutCollector = MergeFieldsClass.mergefieldsMethod(new List<Document_Template_Section__c>{ section.clone(true, true, true, true) }, account.Id, null);
        System.assertEquals(0, DxMergeCollector.getBlanks().size(), 'Nothing is collected while the collector is off');
        DxMergeCollector.start();
        List<Document_Template_Section__c> withCollector = MergeFieldsClass.mergefieldsMethod(new List<Document_Template_Section__c>{ section.clone(true, true, true, true) }, account.Id, null);
        Integer blanks = DxMergeCollector.getBlanks().size();
        DxMergeCollector.stop();
        System.assertEquals(withoutCollector[0].Section_Content__c, withCollector[0].Section_Content__c);
        System.assertEquals(1, blanks);
    }

    @IsTest
    static void whenSwitchedOffNothingIsDone() {
        insert new Dx_Runtime_Settings__c(SetupOwnerId = UserInfo.getOrganizationId(), Preflight_Enabled__c = false);
        System.assertEquals(false, DxPreflight.isEnabled());
        Integer before = Limits.getQueries();
        DxPreflight.Result result = DxPreflight.check(null, null, null);
        System.assertEquals(false, result.enabled);
        System.assertEquals(before, Limits.getQueries(), 'No query is run');
        System.assertEquals(0, result.errors.size());
    }

    @IsTest
    static void isOnWhenNoSettingExists() {
        System.assertEquals(true, DxPreflight.isEnabled());
    }
}
