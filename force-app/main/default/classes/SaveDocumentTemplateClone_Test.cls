@isTest
private class SaveDocumentTemplateClone_Test {
    @IsTest
    static void deletingATemplateKeepsTheWatermarkItsCopyUses() {
        Document_Template__c source = new Document_Template__c(Name = 'Source');
        insert source;
        ContentVersion image = new ContentVersion(Title = 'Text', PathOnClient = 'Text.png', VersionData = Blob.valueOf('png'), FirstPublishLocationId = source.Id);
        ContentVersion spare = new ContentVersion(Title = 'spare', PathOnClient = 'spare.png', VersionData = Blob.valueOf('png'), FirstPublishLocationId = source.Id);
        insert new List<ContentVersion>{ image, spare };
        Document_Template__c copy = new Document_Template__c(Name = 'Copy', Watermark_Data__c = '[{"contentVersionID":"' + image.Id + '","isPrimary":true}]');
        insert copy;

        SaveDocumentTemplate.deleteTemplate(source.Id);

        System.assertEquals(1, [SELECT COUNT() FROM ContentVersion WHERE Id = :image.Id], 'the copy still uses it');
        System.assertEquals(0, [SELECT COUNT() FROM ContentVersion WHERE Id = :spare.Id]);
    }


    private static Rule__c insertRuleWithCondition(String expression, String value) {
        Rule__c rule = new Rule__c(Rule_Expression__c = expression, Rule_Description__c = 'Test rule');
        insert rule;
        insert new Rule_Condition__c(Rule__c = rule.Id, Name = 'Condition1', Operator__c = '==', Evaluation_Object__c = 'Account',
            Condition_Field__c = 'name', DataType__c = 'STRING', Value__c = value, ConditionIndex__c = '1');
        return rule;
    }

    // Heavy data: 40 sections with both rules used 164 queries before the rules were copied together, and a copy
    // stopped at about 24 such sections. The whole copy now needs the same few statements however many sections.
    @isTest
    static void cloneTemplateWithFortySectionsAndTwoRulesEachStaysWithinLimits() {
        Document_Template__c original = DexUtilTestDataFactory.createDocumentTemplate(1, true, null)[0];
        Integer count = 40;
        List<Rule__c> rules = new List<Rule__c>();
        for (Integer i = 0; i < count * 2; i++) {
            rules.add(new Rule__c(Rule_Expression__c = '1 AND 2', Rule_Description__c = 'Test rule'));
        }
        insert rules;
        List<Rule_Condition__c> conditions = new List<Rule_Condition__c>();
        for (Integer i = 0; i < rules.size(); i++) {
            for (Integer j = 1; j <= 2; j++) {
                conditions.add(new Rule_Condition__c(Rule__c = rules[i].Id, Name = 'Condition' + j, Operator__c = '==', Evaluation_Object__c = 'Account',
                    Condition_Field__c = 'name', DataType__c = 'STRING', Value__c = 'v' + i + '-' + j, ConditionIndex__c = String.valueOf(j)));
            }
        }
        insert conditions;
        List<Document_Template_Section__c> sections = new List<Document_Template_Section__c>();
        for (Integer i = 0; i < count; i++) {
            sections.add(new Document_Template_Section__c(Name = 'S' + i, Document_Template__c = original.Id, Type__c = 'Related Objects',
                Sequence__c = i + 1, RuleId__c = rules[i].Id, Section_Visibility_Rule__c = rules[count + i].Id));
        }
        insert sections;

        Test.startTest();
        Integer queriesBefore = Limits.getQueries();
        Document_Template__c cloned = SaveDocumentTemplate.cloneDocumentTemplate(
            new Document_Template__c(Name = 'Heavy clone', Related_To_Type__c = original.Related_To_Type__c, Parent_Template__c = original.Id, Version_Number__c = 1), original.Id);
        Integer queriesUsed = Limits.getQueries() - queriesBefore;
        Test.stopTest();

        System.assertNotEquals(null, cloned, 'the template should have been cloned');
        System.assert(queriesUsed < 15, 'the copy should not query once per rule, used ' + queriesUsed);
        List<Document_Template_Section__c> copies = [SELECT Sequence__c, RuleId__c, Section_Visibility_Rule__c FROM Document_Template_Section__c WHERE Document_Template__c = :cloned.Id ORDER BY Sequence__c];
        System.assertEquals(count, copies.size());
        Set<Id> copiedRuleIds = new Set<Id>();
        for (Document_Template_Section__c copy : copies) {
            copiedRuleIds.add(copy.RuleId__c);
            copiedRuleIds.add(copy.Section_Visibility_Rule__c);
        }
        System.assertEquals(count * 2, copiedRuleIds.size(), 'every copied rule is its own record');
        System.assert(!copiedRuleIds.contains(null));
        // the first section keeps its own conditions: its filter rule had v0-1 and v0-2, its visibility rule v40-1 and v40-2
        List<Rule_Condition__c> firstFilter = [SELECT Value__c FROM Rule_Condition__c WHERE Rule__c = :copies[0].RuleId__c ORDER BY ConditionIndex__c];
        System.assertEquals(2, firstFilter.size());
        System.assertEquals('v0-1', firstFilter[0].Value__c);
        List<Rule_Condition__c> firstVisibility = [SELECT Value__c FROM Rule_Condition__c WHERE Rule__c = :copies[0].Section_Visibility_Rule__c ORDER BY ConditionIndex__c];
        System.assertEquals('v40-2', firstVisibility[1].Value__c);
        System.assertEquals(count * 4 * 2, [SELECT COUNT() FROM Rule_Condition__c], 'originals and copies');
    }

    // A source rule used by two sections is copied twice, so that editing one copy does not change the other.
    @isTest
    static void cloneRulesGivesEveryEntryItsOwnCopyAndKeepsNullsInPlace() {
        Rule__c source = insertRuleWithCondition('1', 'shared');
        List<Id> copies = RelatedObjectsClass.cloneRules(new List<Id>{ source.Id, null, source.Id });
        System.assertEquals(3, copies.size());
        System.assertEquals(null, copies[1]);
        System.assertNotEquals(copies[0], copies[2]);
        System.assertNotEquals(source.Id, copies[0]);
        System.assertEquals(1, [SELECT COUNT() FROM Rule_Condition__c WHERE Rule__c = :copies[2] AND Value__c = 'shared']);
        System.assertEquals(new List<Id>{ null }, RelatedObjectsClass.cloneRules(new List<Id>{ null }));
    }

    // Cloning a template must copy both rules of a section: the data filter (RuleId__c) and the section visibility rule.
    // Each copy is its own Rule record with its own conditions, so editing the clone does not change the original.
    @isTest
    static void cloneTemplateCopiesFilterAndVisibilityRulesOfASection() {
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us) {
            Document_Template__c original = DexUtilTestDataFactory.createDocumentTemplate(1, true, null)[0];
            Rule__c filterRule = insertRuleWithCondition('1', 'filterValue');
            Rule__c visibilityRule = insertRuleWithCondition('1', 'visibilityValue');
            insert new Document_Template_Section__c(Name = 'RO', Document_Template__c = original.Id, Type__c = 'Related Objects',
                Sequence__c = 1, RuleId__c = filterRule.Id, Section_Visibility_Rule__c = visibilityRule.Id);

            Test.startTest();
            Document_Template__c cloneRequest = new Document_Template__c(Name = 'Clone of test', Related_To_Type__c = original.Related_To_Type__c,
                Parent_Template__c = original.Id, Version_Number__c = 1);
            Document_Template__c cloned = SaveDocumentTemplate.cloneDocumentTemplate(cloneRequest, original.Id);
            Test.stopTest();

            System.assertNotEquals(null, cloned, 'the template should have been cloned');
            List<Document_Template_Section__c> sections = [SELECT RuleId__c, Section_Visibility_Rule__c FROM Document_Template_Section__c WHERE Document_Template__c = :cloned.Id];
            System.assertEquals(1, sections.size());

            System.assertNotEquals(null, sections[0].RuleId__c, 'the filter rule should be copied');
            System.assertNotEquals(filterRule.Id, sections[0].RuleId__c, 'the filter rule should be a separate record');
            System.assertNotEquals(null, sections[0].Section_Visibility_Rule__c, 'the visibility rule should be copied');
            System.assertNotEquals(visibilityRule.Id, sections[0].Section_Visibility_Rule__c, 'the visibility rule should be a separate record');
            System.assertNotEquals(sections[0].RuleId__c, sections[0].Section_Visibility_Rule__c, 'the two copies should not be mixed up');

            List<Rule_Condition__c> visibilityCopy = [SELECT Value__c FROM Rule_Condition__c WHERE Rule__c = :sections[0].Section_Visibility_Rule__c];
            System.assertEquals(1, visibilityCopy.size());
            System.assertEquals('visibilityValue', visibilityCopy[0].Value__c, 'the visibility copy keeps its own condition, not the filter condition');
            List<Rule_Condition__c> filterCopy = [SELECT Value__c FROM Rule_Condition__c WHERE Rule__c = :sections[0].RuleId__c];
            System.assertEquals('filterValue', filterCopy[0].Value__c);
        }
    }

    @isTest
    static void cloneTemplateKeepsSectionsWithoutRulesWithoutRules() {
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us) {
            Document_Template__c original = DexUtilTestDataFactory.createDocumentTemplate(1, true, null)[0];
            insert new Document_Template_Section__c(Name = 'Plain', Document_Template__c = original.Id, Type__c = 'Context', Sequence__c = 1);

            Test.startTest();
            Document_Template__c cloneRequest = new Document_Template__c(Name = 'Clone of plain', Related_To_Type__c = original.Related_To_Type__c,
                Parent_Template__c = original.Id, Version_Number__c = 1);
            Document_Template__c cloned = SaveDocumentTemplate.cloneDocumentTemplate(cloneRequest, original.Id);
            Test.stopTest();

            List<Document_Template_Section__c> sections = [SELECT RuleId__c, Section_Visibility_Rule__c FROM Document_Template_Section__c WHERE Document_Template__c = :cloned.Id];
            System.assertEquals(1, sections.size());
            System.assertEquals(null, sections[0].RuleId__c);
            System.assertEquals(null, sections[0].Section_Visibility_Rule__c);
        }
    }

    @isTest
    static void cloneTemplateCopiesLayoutDetailsOfASection() {
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us) {
            Document_Template__c original = DexUtilTestDataFactory.createDocumentTemplate(1, true, null)[0];
            String layout = '{"kind":"pinned","attach":"first","xMm":10,"yMm":20,"widthMm":40,"text":"Pin"}';
            insert new Document_Template_Section__c(
                Name = 'Canvas Pin',
                Document_Template__c = original.Id,
                Type__c = 'Context',
                Sequence__c = 0,
                Section_Content__c = '<div style="position:relative; height:0;"><div style="position:absolute; left:10mm; top:20mm; width:40mm;">Pin</div></div>',
                Layout_Details__c = layout
            );

            Test.startTest();
            Document_Template__c cloneRequest = new Document_Template__c(
                Name = 'Clone with layout',
                Related_To_Type__c = original.Related_To_Type__c,
                Parent_Template__c = original.Id,
                Version_Number__c = 1
            );
            Document_Template__c cloned = SaveDocumentTemplate.cloneDocumentTemplate(cloneRequest, original.Id);
            Test.stopTest();

            List<Document_Template_Section__c> sections = [
                SELECT Layout_Details__c
                FROM Document_Template_Section__c
                WHERE Document_Template__c = :cloned.Id
            ];
            System.assertEquals(1, sections.size());
            System.assertEquals(layout, sections[0].Layout_Details__c, 'clone must preserve Layout_Details__c');
        }
    }
}
