@IsTest
private class DxcCopySectionController_Test {
    private static User createCanvasUser(Boolean withTemplateAccess) {
        List<String> profileNames = withTemplateAccess
            ? new List<String>{ 'Standard User', 'System Administrator' }
            : new List<String>{ 'Minimum Access - Salesforce', 'Standard User' };
        Map<String, Profile> profilesByName = new Map<String, Profile>();
        for (Profile prof : [SELECT Id, Name FROM Profile WHERE Name IN :profileNames]) {
            profilesByName.put(prof.Name, prof);
        }
        Profile p = profilesByName.containsKey(profileNames[0])
            ? profilesByName.get(profileNames[0])
            : profilesByName.get(profileNames[1]);
        String unique = String.valueOf(DateTime.now().getTime()) + String.valueOf(Math.abs(Crypto.getRandomInteger()));
        User u = new User(
            FirstName = 'Copy',
            LastName = 'Tester',
            Email = 'copy.tester.' + unique + '@example.com',
            Username = 'copy.tester.' + unique + '@example.com',
            Alias = ('cp' + unique).left(8),
            TimeZoneSidKey = 'America/Los_Angeles',
            LocaleSidKey = 'en_US',
            EmailEncodingKey = 'UTF-8',
            LanguageLocaleKey = 'en_US',
            ProfileId = p.Id
        );
        insert u;

        if (withTemplateAccess) {
            PermissionSet ps = [
                SELECT Id
                FROM PermissionSet
                WHERE Name = 'Dx_Template_Access'
                LIMIT 1
            ];
            insert new PermissionSetAssignment(AssigneeId = u.Id, PermissionSetId = ps.Id);
        }
        return u;
    }

    private static Rule__c buildRuleWithCondition(String objName, String fieldName, String val) {
        Rule__c r = new Rule__c(
            Evaluation_Object__c = objName,
            Rule_Description__c = 'Rule for ' + fieldName,
            Rule_Expression__c = '1',
            Service__c = 'Filter'
        );
        insert r;
        r.External_Id__c = r.Id;
        update r;

        insert new Rule_Condition__c(
            Name = 'Cond 1',
            Rule__c = r.Id,
            External_Id__c = r.Id,
            ConditionIndex__c = '1',
            Condition_Field__c = fieldName,
            DataType__c = 'STRING',
            Evaluation_Object__c = objName,
            Operator__c = '==',
            Value__c = val
        );
        return r;
    }

    @IsTest
    static void testListTemplatesAndListSections() {
        User u = createCanvasUser(true);
        System.runAs(u) {
            Document_Template__c src = new Document_Template__c(
                Name = 'Active Source',
                Related_To_Type__c = 'Opportunity',
                IsActive__c = true,
                Version_Number__c = 1,
                PDF_Page_Properties__c = '{"pageSetup":{"size":"Letter","orientation":"Landscape"}}'
            );
            Document_Template__c prevActive = new Document_Template__c(
                Name = 'Previously Active',
                Related_To_Type__c = 'Opportunity',
                Previously_Active__c = true,
                Version_Number__c = 2
            );
            Document_Template__c draftTarget = new Document_Template__c(
                Name = 'Draft Target',
                Related_To_Type__c = 'Opportunity',
                Version_Number__c = 1
            );
            insert new List<Document_Template__c>{ src, prevActive, draftTarget };

            Rule__c visRule = buildRuleWithCondition('Opportunity', 'StageName', 'Closed Won');
            Document_Clause__c clause = new Document_Clause__c(Name = 'Standard Terms', Body__c = '<p>Terms</p>', IsActive__c = true);
            insert clause;

            Document_Template_Section__c hdr = new Document_Template_Section__c(
                Document_Template__c = src.Id, Name = 'Header', Type__c = 'Header', Sequence__c = -1,
                Header_Content__c = '<p>Hdr</p>'
            );
            Document_Template_Section__c firstPin = new Document_Template_Section__c(
                Document_Template__c = src.Id, Name = 'First Pin', Type__c = 'Context', Sequence__c = 0,
                Layout_Details__c = '{"kind":"pinned","attach":"first","text":"DRAFT"}'
            );
            Document_Template_Section__c attachedPin = new Document_Template_Section__c(
                Document_Template__c = src.Id, Name = 'Section Badge', Type__c = 'Context', Sequence__c = 1,
                Layout_Details__c = '{"kind":"pinned","attach":"section","text":"Badge"}',
                RuleId__c = visRule.Id
            );
            Document_Template_Section__c bodyWithPin = new Document_Template_Section__c(
                Document_Template__c = src.Id, Name = 'Summary', Type__c = 'Context', Sequence__c = 2,
                Section_Content__c = '<p>Summary body</p>',
                Layout_Details__c = '{"kind":"text"}',
                Document_Clause__c = clause.Id
            );
            insert new List<Document_Template_Section__c>{ hdr, firstPin, attachedPin, bodyWithPin };

            Test.startTest();
            List<DxcCopySectionController.TemplateSummary> templates = DxcCopySectionController.listTemplates();
            List<DxcCopySectionController.SectionPickItem> items = DxcCopySectionController.listSections(src.Id);
            Test.stopTest();

            Map<Id, DxcCopySectionController.TemplateSummary> byId = new Map<Id, DxcCopySectionController.TemplateSummary>();
            for (DxcCopySectionController.TemplateSummary ts : templates) {
                byId.put(ts.id, ts);
            }
            System.assertEquals(true, byId.get(src.Id).locked);
            System.assertEquals(false, byId.get(src.Id).canBeTarget);
            System.assertEquals('Letter', byId.get(src.Id).pageSize);
            System.assertEquals('Landscape', byId.get(src.Id).pageOrientation);
            System.assertEquals(true, byId.get(prevActive.Id).locked);
            System.assertEquals(false, byId.get(prevActive.Id).canBeTarget);
            System.assertEquals(false, byId.get(draftTarget.Id).locked);
            System.assertEquals(true, byId.get(draftTarget.Id).canBeTarget);

            // Section-attached pin must NOT appear on its own; only Header, First Pin, Summary (3 items)
            System.assertEquals(3, items.size(), 'Section-attached pin should not be listed independently');
            System.assertEquals('header-footer', items[0].sectionGroup);
            System.assertEquals('pinned', items[1].sectionGroup);
            System.assertEquals('first', items[1].pinAttach);
            System.assertEquals('body', items[2].sectionGroup);
            System.assertEquals(bodyWithPin.Id, items[2].id);
            System.assertEquals(1, items[2].attachedPinCount);
            System.assertEquals(true, items[2].hasRule, 'Owning section should report rule inherited from attached pin');
            System.assertEquals('Standard Terms', items[2].clauseName);
        }
    }

    @IsTest
    static void testCopyPinsInsertAfterAndGuards() {
        User u = createCanvasUser(true);
        System.runAs(u) {
            Document_Template__c src = new Document_Template__c(Name = 'Src', Related_To_Type__c = 'Opportunity', IsActive__c = true);
            Document_Template__c tgt = new Document_Template__c(Name = 'Tgt', Related_To_Type__c = 'Opportunity');
            Document_Template__c lockedTgt = new Document_Template__c(Name = 'Locked Tgt', Related_To_Type__c = 'Opportunity', Previously_Active__c = true);
            insert new List<Document_Template__c>{ src, tgt, lockedTgt };

            Document_Clause__c clause = new Document_Clause__c(Name = 'Warranty', Body__c = '<p>1 Year</p>', IsActive__c = true);
            insert clause;

            Document_Template_Section__c srcEveryPin = new Document_Template_Section__c(
                Document_Template__c = src.Id, Name = 'Every Pin', Type__c = 'Context', Sequence__c = 0,
                Layout_Details__c = '{"kind":"pinned","attach":"every","text":"CONFIDENTIAL"}'
            );
            Document_Template_Section__c srcAttachedPin = new Document_Template_Section__c(
                Document_Template__c = src.Id, Name = 'Attached Pin', Type__c = 'Context', Sequence__c = 1,
                Layout_Details__c = '{"kind":"pinned","attach":"section","text":"Section Stamp"}',
                ChildObject__c = 'OpportunityLineItem'
            );
            Document_Template_Section__c srcBody = new Document_Template_Section__c(
                Document_Template__c = src.Id, Name = 'Copied Scope', Type__c = 'Clause', Sequence__c = 2,
                Section_Content__c = '<p>Scope</p>',
                Section_Details__c = '{"pad":12}',
                Header_Content__c = '<b>Hdr</b>',
                New_Page__c = true,
                IsActive__c = true,
                DisplaySectionName__c = false,
                IsEditable__c = true,
                ChildObject__c = 'QuoteLineItem',
                Document_Clause__c = clause.Id,
                Layout_Details__c = '{"kind":"text"}'
            );

            Document_Template_Section__c tgtFirst = new Document_Template_Section__c(
                Document_Template__c = tgt.Id, Name = 'Target One', Type__c = 'Context', Sequence__c = 0,
                Section_Content__c = '<p>First</p>', Layout_Details__c = '{"kind":"text"}'
            );
            Document_Template_Section__c tgtSecond = new Document_Template_Section__c(
                Document_Template__c = tgt.Id, Name = 'Target Two', Type__c = 'Context', Sequence__c = 1,
                Section_Content__c = '<p>Second</p>', Layout_Details__c = '{"kind":"text"}'
            );
            insert new List<Document_Template_Section__c>{ srcEveryPin, srcAttachedPin, srcBody, tgtFirst, tgtSecond };

            Test.startTest();
            // Same template and locked target must refuse
            Boolean sameThrew = false;
            try {
                DxcCopySectionController.copy(src.Id, src.Id, new List<Id>{ srcBody.Id }, null, null);
            } catch (AuraHandledException ex) {
                sameThrew = true;
            }
            System.assert(sameThrew, 'copy() into same template must throw');

            Boolean lockedThrew = false;
            try {
                DxcCopySectionController.copy(src.Id, lockedTgt.Id, new List<Id>{ srcBody.Id }, null, null);
            } catch (AuraHandledException ex) {
                lockedThrew = true;
            }
            System.assert(lockedThrew, 'copy() into locked target must throw');

            // Copy srcBody (NOT srcEveryPin) inserted after tgtFirst
            DxcCopySectionController.CopyResult res = DxcCopySectionController.copy(
                src.Id, tgt.Id, new List<Id>{ srcBody.Id }, tgtFirst.Id, null
            );
            Test.stopTest();

            System.assertEquals(2, res.createdSectionIds.size(), 'Should create attached pin + owning body section');
            System.assertEquals(1, res.createdPinIds.size(), 'Should track attached pin ID');

            List<Document_Template_Section__c> tgtAfter = [
                SELECT Id, Name, Sequence__c, Section_Details__c, Header_Content__c, New_Page__c,
                       IsActive__c, DisplaySectionName__c, IsEditable__c, ChildObject__c,
                       Document_Clause__c, Layout_Details__c
                FROM Document_Template_Section__c
                WHERE Document_Template__c = :tgt.Id
                ORDER BY Sequence__c ASC
            ];
            System.assertEquals(4, tgtAfter.size(), 'Unselected every-page pin must not be copied');
            System.assertEquals('Target One', tgtAfter[0].Name);
            System.assertEquals('Attached Pin', tgtAfter[1].Name, 'Attached pin must precede copied body section');
            System.assertEquals('Copied Scope', tgtAfter[2].Name);
            System.assertEquals('Target Two', tgtAfter[3].Name);
            for (Integer i = 0; i < tgtAfter.size(); i++) {
                System.assertEquals(i, tgtAfter[i].Sequence__c, 'Body sequences must be contiguous');
            }
            System.assertEquals(clause.Id, tgtAfter[2].Document_Clause__c);
            System.assertEquals('{"pad":12}', tgtAfter[2].Section_Details__c);
            System.assertEquals('<b>Hdr</b>', tgtAfter[2].Header_Content__c);
            System.assertEquals(true, tgtAfter[2].New_Page__c);
            System.assertEquals(true, tgtAfter[2].IsActive__c);
            System.assertEquals(false, tgtAfter[2].DisplaySectionName__c);
            System.assertEquals(true, tgtAfter[2].IsEditable__c);
            System.assertEquals('QuoteLineItem', tgtAfter[2].ChildObject__c);
        }
    }

    @IsTest
    static void testEmbeddedTableCycleAnd80CharCollisionRename() {
        User u = createCanvasUser(true);
        System.runAs(u) {
            Document_Template__c src = new Document_Template__c(Name = 'Table Src', Related_To_Type__c = 'Opportunity');
            Document_Template__c tgt = new Document_Template__c(Name = 'Table Tgt', Related_To_Type__c = 'Opportunity');
            insert new List<Document_Template__c>{ src, tgt };

            String longName = 'VeryLongSectionNameRepeatedForCollisionTestingBeyondEightyCharactersPaddingXXXXX';
            System.assertEquals(80, longName.length());

            Document_Template_Section__c body = new Document_Template_Section__c(
                Document_Template__c = src.Id, Name = longName, Type__c = 'Context', Sequence__c = 0,
                Section_Content__c = '<p>Main ##PricingTable##</p>', Layout_Details__c = '{"kind":"text"}'
            );
            Document_Template_Section__c t1 = new Document_Template_Section__c(
                Document_Template__c = src.Id, Name = 'PricingTable', Type__c = 'Table', Sequence__c = 1,
                Section_Content__c = '<table><tr><td>##DiscountTable##</td></tr></table>', Layout_Details__c = '{"kind":"text"}'
            );
            Document_Template_Section__c t2 = new Document_Template_Section__c(
                Document_Template__c = src.Id, Name = 'DiscountTable', Type__c = 'Table', Sequence__c = 2,
                Section_Content__c = '<table><tr><td>##PricingTable##</td></tr></table>', Layout_Details__c = '{"kind":"text"}'
            );

            // Pre-existing collisions on target (case-insensitive + existing " (Copy)" for longName)
            Document_Template_Section__c existingTable = new Document_Template_Section__c(
                Document_Template__c = tgt.Id, Name = 'pricingtable', Type__c = 'Table', Sequence__c = 0,
                Section_Content__c = '<table></table>'
            );
            String firstCopy80 = longName.left(80 - 7) + ' (Copy)';
            Document_Template_Section__c existingLong = new Document_Template_Section__c(
                Document_Template__c = tgt.Id, Name = longName, Type__c = 'Context', Sequence__c = 1,
                Section_Content__c = '<p>Orig</p>'
            );
            Document_Template_Section__c existingLongCopy = new Document_Template_Section__c(
                Document_Template__c = tgt.Id, Name = firstCopy80, Type__c = 'Context', Sequence__c = 2,
                Section_Content__c = '<p>Orig Copy</p>'
            );
            insert new List<Document_Template_Section__c>{ body, t1, t2, existingTable, existingLong, existingLongCopy };

            Test.startTest();
            DxcCopySectionController.CheckResult chk = DxcCopySectionController.check(
                src.Id, tgt.Id, new List<Id>{ body.Id }, null
            );
            System.assertEquals(3, chk.sections.size(), 'Check should auto-include PricingTable and DiscountTable without infinite loop');
            System.assertEquals(true, chk.canCopy);

            DxcCopySectionController.CopyResult res = DxcCopySectionController.copy(
                src.Id, tgt.Id, new List<Id>{ body.Id }, null, null
            );
            Test.stopTest();

            System.assertEquals('PricingTable (Copy)', res.renamedTables.get('PricingTable'));

            Map<Id, Document_Template_Section__c> created = new Map<Id, Document_Template_Section__c>([
                SELECT Id, Name, Section_Content__c
                FROM Document_Template_Section__c
                WHERE Id IN :res.createdSectionIds
            ]);
            Boolean sawCopy2 = false;
            Boolean sawRewrittenBody = false;
            Boolean sawRewrittenT2 = false;
            for (Document_Template_Section__c sec : created.values()) {
                System.assert(sec.Name.length() <= 80, 'Name must never exceed 80 chars: ' + sec.Name);
                if (sec.Name.endsWith(' (Copy 2)')) {
                    sawCopy2 = true;
                    sawRewrittenBody = sec.Section_Content__c.contains('##PricingTable (Copy)##');
                }
                if (sec.Name == 'DiscountTable') {
                    sawRewrittenT2 = sec.Section_Content__c.contains('##PricingTable (Copy)##');
                }
            }
            System.assert(sawCopy2, 'Expected 80-char safe " (Copy 2)" rename');
            System.assert(sawRewrittenBody, 'Body section ##PricingTable## ref should be rewritten');
            System.assert(sawRewrittenT2, 'Cyclic DiscountTable ##PricingTable## ref should be rewritten');
        }
    }

    @IsTest
    static void testHeaderFooterKeepReplaceAndTemplateWarnings() {
        User u = createCanvasUser(true);
        System.runAs(u) {
            Document_Template__c src = new Document_Template__c(
                Name = 'Band Src', Related_To_Type__c = 'Opportunity',
                ClassId__c = 'ClassA', FlowId__c = 'FlowA',
                Currency_Settings__c = '{"style":"code","fallback":"USD"}',
                PDF_Page_Properties__c = '{"pageSetup":{"size":"A4","orientation":"Portrait"},"headerProperties":{"normalHeaders":{"height":"25mm"}},"footerProperties":{"height":"15mm"}}'
            );
            Document_Template__c tgt = new Document_Template__c(
                Name = 'Band Tgt', Related_To_Type__c = 'Opportunity',
                ClassId__c = 'ClassB', FlowId__c = 'FlowB',
                Currency_Settings__c = '{"style":"symbol","fallback":"EUR"}',
                PDF_Page_Properties__c = '{"pageSetup":{"size":"Letter","orientation":"Landscape"},"headerProperties":{"normalHeaders":{"height":"40mm"}},"footerProperties":{"height":"30mm"}}'
            );
            insert new List<Document_Template__c>{ src, tgt };

            Rule__c srcHdrRule = buildRuleWithCondition('Opportunity', 'StageName', 'Prospecting');
            Rule__c tgtHdrRule = buildRuleWithCondition('Opportunity', 'StageName', 'Closed Won');

            Document_Template_Section__c srcHdr = new Document_Template_Section__c(
                Document_Template__c = src.Id, Name = 'Header', Type__c = 'Header', Sequence__c = -1,
                Header_Content__c = '<p>Source Hdr</p>', RuleId__c = srcHdrRule.Id
            );
            Document_Template_Section__c srcBody = new Document_Template_Section__c(
                Document_Template__c = src.Id, Name = 'Body Item', Type__c = 'Context', Sequence__c = 0,
                Section_Content__c = '<p>Body</p>'
            );
            Document_Template_Section__c tgtHdr = new Document_Template_Section__c(
                Document_Template__c = tgt.Id, Name = 'Header', Type__c = 'Header', Sequence__c = -1,
                Header_Content__c = '<p>Target Orig Hdr</p>', RuleId__c = tgtHdrRule.Id
            );
            insert new List<Document_Template_Section__c>{ srcHdr, srcBody, tgtHdr };

            Test.startTest();
            // Duplicate Header refuses
            Boolean dupThrew = false;
            try {
                DxcCopySectionController.duplicate(srcHdr.Id);
            } catch (AuraHandledException ex) {
                dupThrew = true;
            }
            System.assert(dupThrew, 'duplicate() must refuse Header');

            // Default options keep target's header
            DxcCopySectionController.CheckResult keepChk = DxcCopySectionController.check(
                src.Id, tgt.Id, new List<Id>{ srcHdr.Id, srcBody.Id }, null
            );
            System.assertEquals(false, keepChk.sections[0].willCopy, 'Header should not overwrite target by default');
            System.assert(keepChk.templateWarnings.size() >= 5, 'Expected class/flow, currency, page size, orientation, header height warnings');

            // Replace Header in place, then undo restores Target Orig Hdr
            DxcCopySectionController.CopyOptions replaceOpts = new DxcCopySectionController.CopyOptions();
            replaceOpts.replaceHeader = true;
            DxcCopySectionController.CopyResult repRes = DxcCopySectionController.copy(
                src.Id, tgt.Id, new List<Id>{ srcHdr.Id }, null, replaceOpts
            );
            System.assertEquals(tgtHdr.Id, repRes.replacedHeaderId);

            Document_Template_Section__c replaced = [
                SELECT Header_Content__c, RuleId__c
                FROM Document_Template_Section__c
                WHERE Id = :tgtHdr.Id
            ];
            System.assertEquals('<p>Source Hdr</p>', replaced.Header_Content__c);
            System.assertNotEquals(srcHdrRule.Id, replaced.RuleId__c);
            System.assertNotEquals(tgtHdrRule.Id, replaced.RuleId__c);

            DxcCopySectionController.UndoResult undoRes = DxcCopySectionController.undo(repRes.undoToken);
            Test.stopTest();

            System.assertEquals(tgtHdr.Id, undoRes.restoredHeaderId);
            Document_Template_Section__c restored = [
                SELECT Header_Content__c, RuleId__c
                FROM Document_Template_Section__c
                WHERE Id = :tgtHdr.Id
            ];
            System.assertEquals('<p>Target Orig Hdr</p>', restored.Header_Content__c);
            System.assertEquals(tgtHdrRule.Id, restored.RuleId__c);
        }
    }

    @IsTest
    static void testCrossObjectRulesMergeFieldsRelatedListsAndDynamicTable() {
        User u = createCanvasUser(true);
        System.runAs(u) {
            Document_Template__c src = new Document_Template__c(Name = 'Opp Src', Related_To_Type__c = 'Opportunity');
            Document_Template__c tgt = new Document_Template__c(Name = 'Acct Tgt', Related_To_Type__c = 'Account');
            insert new List<Document_Template__c>{ src, tgt };

            Rule__c r = buildRuleWithCondition('Opportunity', 'StageName', 'Qualification');

            Document_Template_Section__c ruledBody = new Document_Template_Section__c(
                Document_Template__c = src.Id, Name = 'Ruled Opp Body', Type__c = 'Context', Sequence__c = 0,
                Section_Content__c = '<p>{!Opportunity.Amount} for {!Account.Name}</p>',
                RuleId__c = r.Id
            );
            Document_Template_Section__c roMissingRel = new Document_Template_Section__c(
                Document_Template__c = src.Id, Name = 'Opp Line Items', Type__c = 'Related Objects', Sequence__c = 1,
                Section_Content__c = '{"mainChildObject":"OpportunityLineItem","childLookupfieldAPIname":"OpportunityId"}'
            );
            Document_Template_Section__c dynMissingRel = new Document_Template_Section__c(
                Document_Template__c = src.Id, Name = 'Dynamic OLIs', Type__c = 'Table', Sequence__c = 2,
                Section_Content__c = '<table><tbody><tr><td>Row</td></tr></tbody></table>',
                Section_Details__c = '{"dxTableV1":{"repeat":{"enabled":true,"relationship":"OpportunityLineItems"}}}'
            );
            Document_Template_Section__c roBrokenObj = new Document_Template_Section__c(
                Document_Template__c = src.Id, Name = 'Broken Rel', Type__c = 'Related Objects', Sequence__c = 3,
                Section_Content__c = '{"mainChildObject":"NoSuchSObject__c","childLookupfieldAPIname":"OpportunityId"}'
            );
            insert new List<Document_Template_Section__c>{ ruledBody, roMissingRel, dynMissingRel, roBrokenObj };

            Test.startTest();
            // Without acknowledgement: ruledBody, roMissingRel, dynMissingRel are BLOCKED
            DxcCopySectionController.CheckResult unacked = DxcCopySectionController.check(
                src.Id, tgt.Id, new List<Id>{ ruledBody.Id, roMissingRel.Id, dynMissingRel.Id }, null
            );
            System.assertEquals(false, unacked.canCopy);
            System.assertEquals(true, unacked.canCopyIfAcknowledged);
            System.assertEquals('BLOCKED', unacked.sections[0].status);
            System.assertEquals('BLOCKED', unacked.sections[1].status);
            System.assertEquals('BLOCKED', unacked.sections[2].status);
            System.assert(unacked.sections[0].mergeFields.contains('{!Opportunity.Amount}'));

            // Invalid schema object cannot be copied even with acknowledgement
            DxcCopySectionController.CopyOptions ackOpts = new DxcCopySectionController.CopyOptions();
            ackOpts.acknowledged = true;
            DxcCopySectionController.CheckResult hardChk = DxcCopySectionController.check(
                src.Id, tgt.Id, new List<Id>{ roBrokenObj.Id }, ackOpts
            );
            System.assertEquals(false, hardChk.canCopy);
            System.assertEquals(false, hardChk.canCopyIfAcknowledged);
            System.assertEquals(true, hardChk.sections[0].hardBlocked);

            // With acknowledgement, valid cross-object sections copy without rules
            DxcCopySectionController.CopyResult copied = DxcCopySectionController.copy(
                src.Id, tgt.Id, new List<Id>{ ruledBody.Id, roMissingRel.Id, dynMissingRel.Id }, null, ackOpts
            );
            Test.stopTest();

            System.assertEquals(3, copied.createdSectionIds.size());
            System.assertEquals(0, copied.createdRuleIds.size(), 'Rules must never be copied across objects');
            Document_Template_Section__c copiedBody = [
                SELECT RuleId__c, Section_Visibility_Rule__c
                FROM Document_Template_Section__c
                WHERE Id = :copied.createdSectionIds[0]
            ];
            System.assertEquals(null, copiedBody.RuleId__c);
            System.assertEquals(null, copiedBody.Section_Visibility_Rule__c);
        }
    }

    @IsTest
    static void testTranslationsCopyAndConflicts() {
        User u = createCanvasUser(true);
        System.runAs(u) {
            Document_Template__c src = new Document_Template__c(Name = 'Tr Src', Related_To_Type__c = 'Opportunity');
            Document_Template__c tgt = new Document_Template__c(Name = 'Tr Tgt', Related_To_Type__c = 'Opportunity');
            insert new List<Document_Template__c>{ src, tgt };

            Document_Template_Section__c sec = new Document_Template_Section__c(
                Document_Template__c = src.Id, Name = 'Translated Body', Type__c = 'Context', Sequence__c = 0,
                Section_Content__c = '<p>&lt;&lt;Greeting&gt;&gt; and &lt;&lt;Total&gt;&gt;</p>'
            );
            insert sec;

            insert new List<Translator__c>{
                new Translator__c(Name = 'Greeting', DocumentTemplate__c = src.Id, FieldValue__c = 'Greeting', Language__c = 'fr', Translated_Value__c = '<p>Bonjour</p>'),
                new Translator__c(Name = 'Total', DocumentTemplate__c = src.Id, FieldValue__c = 'Total', Language__c = 'fr', Translated_Value__c = '<p>Montant</p>'),
                new Translator__c(Name = 'Unused', DocumentTemplate__c = src.Id, FieldValue__c = 'Unused', Language__c = 'fr', Translated_Value__c = '<p>Inutilise</p>'),
                new Translator__c(Name = 'Total', DocumentTemplate__c = tgt.Id, FieldValue__c = 'Total', Language__c = 'fr', Translated_Value__c = '<p>Total Target</p>')
            };

            Test.startTest();
            DxcCopySectionController.CopyResult res = DxcCopySectionController.copy(
                src.Id, tgt.Id, new List<Id>{ sec.Id }, null, null
            );
            Test.stopTest();

            System.assertEquals(1, res.createdTranslationIds.size(), 'Only missing Greeting translation should be added');
            System.assertEquals(1, res.translationConflicts.size(), 'Total conflict must be reported');

            List<Translator__c> tgtTrans = [
                SELECT FieldValue__c, Translated_Value__c
                FROM Translator__c
                WHERE DocumentTemplate__c = :tgt.Id
            ];
            System.assertEquals(2, tgtTrans.size());
            for (Translator__c tr : tgtTrans) {
                if (tr.FieldValue__c == 'Total') {
                    System.assertEquals('<p>Total Target</p>', tr.Translated_Value__c, 'Target translation must never be overwritten');
                }
            }
        }
    }

    @IsTest
    static void test25SectionsWithRulesWithinGovernorLimitsAnd26Rejected() {
        User u = createCanvasUser(true);
        System.runAs(u) {
            Document_Template__c src = new Document_Template__c(Name = 'Bulk Src', Related_To_Type__c = 'Opportunity');
            Document_Template__c tgt = new Document_Template__c(Name = 'Bulk Tgt', Related_To_Type__c = 'Opportunity');
            insert new List<Document_Template__c>{ src, tgt };

            // Create 52 rules (26 * 2) and 26 sections in bulk
            List<Rule__c> rules = new List<Rule__c>();
            for (Integer i = 0; i < 52; i++) {
                rules.add(new Rule__c(
                    Evaluation_Object__c = 'Opportunity',
                    Rule_Description__c = 'R' + i,
                    Rule_Expression__c = '1',
                    Service__c = 'Filter'
                ));
            }
            insert rules;

            List<Rule_Condition__c> conds = new List<Rule_Condition__c>();
            for (Rule__c r : rules) {
                conds.add(new Rule_Condition__c(
                    Name = 'C1', Rule__c = r.Id, External_Id__c = r.Id,
                    ConditionIndex__c = '1', Condition_Field__c = 'StageName',
                    DataType__c = 'STRING', Evaluation_Object__c = 'Opportunity',
                    Operator__c = '==', Value__c = 'Prospecting'
                ));
            }
            insert conds;

            List<Document_Template_Section__c> secs = new List<Document_Template_Section__c>();
            for (Integer i = 0; i < 26; i++) {
                secs.add(new Document_Template_Section__c(
                    Document_Template__c = src.Id,
                    Name = 'Bulk Section ' + i,
                    Type__c = 'Context',
                    Sequence__c = i,
                    Section_Content__c = '<p>Section ' + i + '</p>',
                    RuleId__c = rules[i * 2].Id,
                    Section_Visibility_Rule__c = rules[i * 2 + 1].Id
                ));
            }
            insert secs;

            List<Id> ids26 = new List<Id>();
            List<Id> ids25 = new List<Id>();
            for (Integer i = 0; i < 26; i++) {
                ids26.add(secs[i].Id);
                if (i < 25) {
                    ids25.add(secs[i].Id);
                }
            }

            Boolean limitThrew = false;
            try {
                DxcCopySectionController.check(src.Id, tgt.Id, ids26, null);
            } catch (AuraHandledException ex) {
                limitThrew = ex.getMessage().contains('25');
            }
            System.assert(limitThrew, 'Copying more than 25 sections must throw friendly error');

            Test.startTest();
            Integer queriesBefore = Limits.getQueries();
            Integer dmlsBefore = Limits.getDmlStatements();
            DxcCopySectionController.CopyResult res = DxcCopySectionController.copy(
                src.Id, tgt.Id, ids25, null, null
            );
            Integer queriesUsed = Limits.getQueries() - queriesBefore;
            Integer dmlsUsed = Limits.getDmlStatements() - dmlsBefore;
            Test.stopTest();

            System.assertEquals(25, res.createdSectionIds.size());
            System.assertEquals(50, res.createdRuleIds.size(), 'All 50 rules across 25 sections must be deep-cloned');
            System.assert(queriesUsed < 30, 'Expected bulk SOQL well below limit, used: ' + queriesUsed);
            System.assert(dmlsUsed < 20, 'Expected bulk DML well below limit, used: ' + dmlsUsed);

            Integer clonedCondCount = [SELECT COUNT() FROM Rule_Condition__c WHERE Rule__c IN :res.createdRuleIds];
            System.assertEquals(50, clonedCondCount, 'Every cloned rule must preserve its condition');
        }
    }

    @IsTest
    static void testUndoGuardsOwnershipAndDuplicate() {
        User u = createCanvasUser(true);
        System.runAs(u) {
            Document_Template__c src = new Document_Template__c(Name = 'Undo Src', Related_To_Type__c = 'Opportunity');
            Document_Template__c tgt = new Document_Template__c(Name = 'Undo Tgt', Related_To_Type__c = 'Opportunity');
            Document_Template__c third = new Document_Template__c(Name = 'Foreign Tmpl', Related_To_Type__c = 'Opportunity');
            insert new List<Document_Template__c>{ src, tgt, third };

            Rule__c r = buildRuleWithCondition('Opportunity', 'StageName', 'Negotiation');
            Document_Template_Section__c srcPin = new Document_Template_Section__c(
                Document_Template__c = src.Id, Name = 'Dup Pin', Type__c = 'Context', Sequence__c = 0,
                Layout_Details__c = '{"kind":"pinned","attach":"section","text":"Pin"}'
            );
            Document_Template_Section__c srcBody = new Document_Template_Section__c(
                Document_Template__c = src.Id, Name = 'Undoable Body', Type__c = 'Context', Sequence__c = 1,
                Section_Content__c = '<p>&lt;&lt;ClauseWord&gt;&gt;</p>', RuleId__c = r.Id
            );
            Document_Template_Section__c foreignSec = new Document_Template_Section__c(
                Document_Template__c = third.Id, Name = 'Do Not Delete Me', Type__c = 'Context', Sequence__c = 0,
                Section_Content__c = '<p>Foreign</p>'
            );
            insert new List<Document_Template_Section__c>{ srcPin, srcBody, foreignSec };

            insert new Translator__c(
                Name = 'ClauseWord', DocumentTemplate__c = src.Id, FieldValue__c = 'ClauseWord',
                Language__c = 'es', Translated_Value__c = '<p>Palabra</p>'
            );

            // Duplicate on same template places copy + attached pin directly after original with independent rule
            DxcCopySectionController.DuplicateResult dupRes = DxcCopySectionController.duplicate(srcBody.Id);
            System.assertEquals('Undoable Body (Copy)', dupRes.newName);
            System.assertEquals(2, dupRes.createdSectionIds.size());
            System.assertEquals(1, dupRes.createdRuleIds.size());

            // Copy to tgt and test undo guards
            DxcCopySectionController.CopyResult copyRes = DxcCopySectionController.copy(
                src.Id, tgt.Id, new List<Id>{ srcBody.Id }, null, null
            );

            // Guard 1: tampered token rejected
            Boolean badTokenThrew = false;
            try {
                DxcCopySectionController.undo(copyRes.undoToken + 'tamper');
            } catch (AuraHandledException ex) {
                badTokenThrew = true;
            }
            System.assert(badTokenThrew, 'Tampered token must be rejected');

            // Guard 2: even a signed payload claiming a foreign template record must be rejected
            DxcCopySectionController.UndoPayload forged = new DxcCopySectionController.UndoPayload();
            forged.v = 1;
            forged.src = String.valueOf(src.Id);
            forged.tgt = String.valueOf(tgt.Id);
            forged.uid = String.valueOf(UserInfo.getUserId());
            forged.org = String.valueOf(UserInfo.getOrganizationId());
            forged.ts = DateTime.now().getTime();
            DxcCopySectionController.UndoSectionRecord foreignRec = new DxcCopySectionController.UndoSectionRecord();
            foreignRec.id = String.valueOf(foreignSec.Id);
            foreignRec.hash = 'x';
            foreignRec.lastModMs = DateTime.now().getTime();
            forged.secs = new List<DxcCopySectionController.UndoSectionRecord>{ foreignRec };
            forged.rules = new List<String>();
            forged.trs = new List<String>();
            Boolean foreignOwnershipThrew = false;
            try {
                DxcCopySectionController.undo(DxcCopySectionController.signUndoPayload(forged));
            } catch (AuraHandledException ex) {
                foreignOwnershipThrew = ex.getMessage().contains('ownership');
            }
            System.assert(foreignOwnershipThrew, 'Undo must verify template ownership of every ID');

            // Guard 3: locked target rejected
            tgt.IsActive__c = true;
            update tgt;
            Boolean lockedUndoThrew = false;
            try {
                DxcCopySectionController.undo(copyRes.undoToken);
            } catch (AuraHandledException ex) {
                lockedUndoThrew = ex.getMessage().contains('locked');
            }
            System.assert(lockedUndoThrew, 'Undo must refuse if target became locked');
            tgt.IsActive__c = false;
            update tgt;

            // Guard 4: edit copied section -> undo refuses; then test clean undo on a fresh copy
            Document_Template_Section__c edited = [
                SELECT Id, Section_Content__c
                FROM Document_Template_Section__c
                WHERE Id IN :copyRes.createdSectionIds AND Name = 'Undoable Body'
                LIMIT 1
            ];
            edited.Section_Content__c = '<p>Modified by user</p>';
            update edited;

            Boolean editedUndoThrew = false;
            try {
                DxcCopySectionController.undo(copyRes.undoToken);
            } catch (AuraHandledException ex) {
                editedUndoThrew = ex.getMessage().contains('edited');
            }
            System.assert(editedUndoThrew, 'Undo must refuse when a copied section was edited');

            Test.startTest();
            DxcCopySectionController.CopyResult cleanCopy = DxcCopySectionController.copy(
                src.Id, tgt.Id, new List<Id>{ srcBody.Id }, null, null
            );
            DxcCopySectionController.UndoResult cleanUndo = DxcCopySectionController.undo(cleanCopy.undoToken);
            Test.stopTest();

            System.assertEquals(2, cleanUndo.deletedSectionIds.size());
            System.assertEquals(1, cleanUndo.deletedRuleIds.size());
            System.assertEquals(0, [SELECT COUNT() FROM Document_Template_Section__c WHERE Id IN :cleanCopy.createdSectionIds]);
            System.assertEquals(0, [SELECT COUNT() FROM Rule__c WHERE Id IN :cleanCopy.createdRuleIds]);
        }
    }

    @IsTest
    static void testUserModePermissionEnforcement() {
        User restricted = createCanvasUser(false);
        Boolean threw = false;
        System.runAs(restricted) {
            Test.startTest();
            try {
                DxcCopySectionController.listTemplates();
            } catch (AuraHandledException ex) {
                threw = true;
            }
            Test.stopTest();
        }
        System.assert(threw, 'User without Dx_Template_Access should fail WITH USER_MODE check');
    }

    // The designer calls these two with the options as JSON text; a header shows its cell text in the picker.
    @IsTest
    static void testDialogEntryPointsReadOptionsTextAndHeaderPreview() {
        User u = createCanvasUser(true);
        System.runAs(u) {
            Document_Template__c src = new Document_Template__c(Name = 'Entry Src', Related_To_Type__c = 'Opportunity');
            Document_Template__c tgt = new Document_Template__c(Name = 'Entry Tgt', Related_To_Type__c = 'Opportunity');
            insert new List<Document_Template__c>{ src, tgt };
            Document_Template_Section__c body = new Document_Template_Section__c(
                Document_Template__c = src.Id, Name = 'Body', Type__c = 'Context', Sequence__c = 0, Section_Content__c = '<p>Body</p>'
            );
            Document_Template_Section__c header = new Document_Template_Section__c(
                Document_Template__c = src.Id, Name = 'Header', Type__c = 'Header', Sequence__c = -1,
                Section_Content__c = '{"sectionsCount":"1","sectionsContent":[{"value":"<p>Head text</p>"}]}'
            );
            insert new List<Document_Template_Section__c>{ body, header };

            for (DxcCopySectionController.SectionPickItem item : DxcCopySectionController.listSections(src.Id)) {
                if (item.id == header.Id) {
                    System.assertEquals('<p>Head text</p>', item.previewHtml);
                }
            }
            String options = '{"copyTranslations":true,"acknowledged":false,"replaceHeader":false,"replaceFooter":false}';
            System.assertEquals(true, DxcCopySectionController.checkSections(src.Id, tgt.Id, new List<Id>{ body.Id }, options).canCopy);
            System.assertEquals(1, DxcCopySectionController.copySections(src.Id, tgt.Id, new List<Id>{ body.Id }, null, null).createdSectionIds.size());
            Boolean refused = false;
            try {
                DxcCopySectionController.checkSections(src.Id, tgt.Id, new List<Id>{ body.Id }, 'not json');
            } catch (AuraHandledException e) {
                refused = true;
            }
            System.assert(refused, 'unreadable options are refused');
        }
    }
}
