@IsTest
private class MultiRecordSections_Test {

    private static Document_Template__c template(Boolean repeatingRows) {
        Document_Template__c template = new Document_Template__c(Name = 'Many', Related_To_Type__c = 'Account');
        insert template;
        Rule__c rule = new Rule__c(Rule_Expression__c = 'C1');
        insert rule;
        insert new Rule_Condition__c(Name = 'C1', Rule__c = rule.Id, Condition_Field__c = 'Name', Operator__c = '==', Value__c = 'First');
        List<Document_Template_Section__c> sections = new List<Document_Template_Section__c>{
            new Document_Template_Section__c(Name = 'Text', Document_Template__c = template.Id, Sequence__c = 1, Type__c = 'Context',
                Section_Content__c = '<p>&lt;&lt;hello&gt;&gt;</p>'),
            new Document_Template_Section__c(Name = 'First only', Document_Template__c = template.Id, Sequence__c = 2, Type__c = 'Context',
                Section_Visibility_Rule__c = rule.Id, Section_Content__c = '<p>ONLY-FIRST</p>')
        };
        if (repeatingRows) {
            sections.add(new Document_Template_Section__c(Name = 'Rows', Document_Template__c = template.Id, Sequence__c = 3, Type__c = 'Table',
                Section_Content__c = '<table><tbody><tr data-rowvalue="1"><td>{!Contact.LastName}</td></tr></tbody></table>',
                Section_Details__c = '{"dxTableV1":{"version":1,"repeat":{"enabled":true,"relationship":"Contacts","templateRowId":"row1"}}}'));
        }
        insert sections;
        // the translation holds a merge field of its own
        insert new Translator__c(Name = 'hello', FieldValue__c = 'hello', Language__c = 'en_US', Translated_Value__c = 'Hello {!Account.Name}',
            DocumentTemplate__c = template.Id);
        return template;
    }

    private static List<String> accounts() {
        List<Account> accounts = new List<Account>{ new Account(Name = 'First'), new Account(Name = 'Second') };
        insert accounts;
        return new List<String>{ accounts[0].Id, accounts[1].Id };
    }

    private static String text(List<Document_Template_Section__c> sections) {
        String all = '';
        for (Document_Template_Section__c section : sections) { all += section.Section_Content__c; }
        return all;
    }

    private static void check(Boolean repeatingRows) {
        Document_Template__c template = template(repeatingRows);
        List<String> ids = accounts();

        Map<Id, List<Document_Template_Section__c>> each = DisplayPDFController.getTemplateSectionsMulRecordsPDFs(template.Id, ids, null);
        String first = text(each.get(ids[0]));
        String second = text(each.get(ids[1]));
        String combined = text(DisplayPDFController.getTemplateSectionsMulRecords(template.Id, ids, null));

        Assert.isTrue(first.contains('Hello First') && first.contains('ONLY-FIRST'), first);
        Assert.isTrue(second.contains('Hello Second') && !second.contains('ONLY-FIRST'), second);
        Assert.isTrue(combined.contains('Hello First') && combined.contains('Hello Second'), combined);
        Assert.areEqual(1, combined.countMatches('ONLY-FIRST'), combined);
    }

    @IsTest
    static void severalRecordsGetTheirTranslationsAndVisibilityRules() {
        check(false);
    }

    @IsTest
    static void theSameWithRepeatingTableRows() {
        check(true);
    }

    // Two related lists used to ask for a second record that was not there (no PDF), and the lists of a combined
    // document were matched to the records in another order than the text around them.
    @IsTest
    static void twoRelatedListsAndTheGivenRecordOrder() {
        Account one = new Account(Name = 'Order One');
        Account two = new Account(Name = 'Order Two');
        insert new List<Account>{ one, two };
        Document_Template__c template = new Document_Template__c(Name = 'Two lists', Related_To_Type__c = 'Account');
        insert template;
        insert new List<Document_Template_Section__c>{
            new Document_Template_Section__c(Document_Template__c = template.Id, Name = 'text', Type__c = 'Context', Sequence__c = 0, Section_Content__c = '<p>{!Account.Name}</p>'),
            new Document_Template_Section__c(Document_Template__c = template.Id, Name = 'list 1', Type__c = 'Related Objects', Sequence__c = 1),
            new Document_Template_Section__c(Document_Template__c = template.Id, Name = 'list 2', Type__c = 'Related Objects', Sequence__c = 2)
        };
        List<String> reversed = new List<String>{ two.Id, one.Id };
        List<Document_Template_Section__c> sections = DisplayPDFController.getTemplateSectionsMulRecords(template.Id, reversed, null);
        System.assertEquals(6, sections.size());
        System.assert(sections[0].Section_Content__c.contains('Order Two'), sections[0].Section_Content__c);

        documentAutomationController.generateDocument(template.Id, new List<String>{ one.Id }, 'Two lists');
        System.assertEquals(1, [SELECT COUNT() FROM Document__c WHERE Document_Template__c = :template.Id], 'the document is made');
    }

    @IsTest
    static void translationMapReplacesBothWordNameAndSourceFieldValue() {
        Translator__c row = new Translator__c(
            Name = 'ZZHELLO',
            FieldValue__c = 'Hello',
            Language__c = 'fr',
            Translated_Value__c = 'Bonjour'
        );
        Map<String, String> mapped = MultiRecordSections.translationMap(new List<Translator__c>{ row });
        System.assertEquals('Bonjour', mapped.get('ZZHELLO'));
        System.assertEquals('Bonjour', mapped.get('Hello'));
        System.assertEquals('<p>Bonjour and Bonjour</p>', MultiRecordSections.translate('<p>&lt;&lt;ZZHELLO&gt;&gt; and &lt;&lt;Hello&gt;&gt;</p>', mapped));
        System.assertEquals('<p>Total and Bonjour</p>', MultiRecordSections.translate('<p>&lt;&lt;Total&gt;&gt; and &lt;&lt;Hello&gt;&gt;</p>', mapped), 'a word without a translation prints as the plain word');
        System.assertEquals('<p>a &lt;&lt;b</p>', MultiRecordSections.translate('<p>a &lt;&lt;b</p>', mapped), 'an unclosed marker is left alone');
        System.assertEquals('x &lt;&lt;<b>Hello</b>&gt;&gt; y', MultiRecordSections.translate('x &lt;&lt;<b>Hello</b>&gt;&gt; y', mapped), 'a marker with a tag inside is left alone');
        System.assertEquals('<p>&lt;&lt;Total&gt;&gt; and Bonjour</p>', MultiRecordSections.translate('<p>&lt;&lt;Total&gt;&gt; and &lt;&lt;Hello&gt;&gt;</p>', mapped, true), 'a first step keeps the markers it cannot fill');
        DxMergeCollector.start();
        MultiRecordSections.translate('<p>&lt;&lt;Total&gt;&gt;</p>', mapped);
        System.assertEquals(new Set<String>{ 'Total' }, DxMergeCollector.getMissingWords());
        DxMergeCollector.stop();
        System.assertEquals('', MultiRecordSections.translate('', mapped));
        List<Translator__c> rows = new List<Translator__c>{ new Translator__c(Name = 'a', Language__c = 'fr'), new Translator__c(Name = 'b', Language__c = 'en_US') };
        System.assertEquals('b', MergeFieldsClass.inLocaleOrder(rows, new List<String>{ 'en_US', 'fr' })[0].Name, 'English first, the stronger language last');
        System.assertEquals(null, MultiRecordSections.translate(null, mapped));
    }
}
