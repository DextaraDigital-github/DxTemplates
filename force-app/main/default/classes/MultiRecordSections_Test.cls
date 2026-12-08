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
}
