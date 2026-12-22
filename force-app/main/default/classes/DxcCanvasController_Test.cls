// Tests of the canvas proof of concept's server side: reading a template for the canvas, and turning the canvas layout into a printable Document__c.
@IsTest
private class DxcCanvasController_Test {
    private static Document_Template__c template() {
        Document_Template__c t = new Document_Template__c(Name = 'Canvas Test', Related_To_Type__c = 'Account', Description__c = 'for the canvas');
        insert t;
        t.Parent_Template__c = t.Id; t.Version_Number__c = 1; t.External_ID__c = t.Id;
        update t;
        insert new List<Document_Template_Section__c>{
            new Document_Template_Section__c(Name = 'Header', Document_Template__c = t.Id, Type__c = 'Header', Sequence__c = -1,
                Section_Content__c = '{"sectionsCount":"1","sectionsContent":[{"value":"<p>HDR</p>","indexvar":0}]}'),
            new Document_Template_Section__c(Name = 'Footer', Document_Template__c = t.Id, Type__c = 'Footer', Sequence__c = 99,
                Section_Content__c = '{"sectionsCount":"1","sectionsContent":[{"value":"<p>FTR</p>","indexvar":0}]}'),
            new Document_Template_Section__c(Name = 'First', Document_Template__c = t.Id, Type__c = 'Context', Sequence__c = 0, Section_Content__c = '<p>FIRST {!Account.Name}</p>'),
            new Document_Template_Section__c(Name = 'Second', Document_Template__c = t.Id, Type__c = 'Context', Sequence__c = 1, Section_Content__c = '<p>SECOND</p>')
        };
        return t;
    }

    @IsTest
    static void theCanvasGetsTheTemplatePropertiesSectionsAndVersions() {
        Document_Template__c t = template();
        DxcCanvasController.CanvasData data = DxcCanvasController.getCanvas(t.Id);
        System.assertEquals('Canvas Test', data.template.name);
        System.assertEquals('for the canvas', data.template.description);
        System.assertEquals(1, data.template.versionNumber);
        System.assertEquals(t.Id, data.template.parentTemplateId, 'the section editors need the family of the template');
        System.assertEquals(false, data.template.previouslyActive);
        System.assertEquals(null, data.template.classId);
        System.assertEquals(null, data.template.flowId);
        System.assertEquals(null, data.template.pageProperties, 'a template never opened in the designer has none saved');
        System.assertEquals(4, data.sections.size());
        System.assertEquals('Header', data.sections[0].type, 'in sequence order');
        System.assertEquals(1, data.versions.size());
        System.assert(DxcCanvasController.getTemplates().size() >= 1);
        for (DxcCanvasController.TemplateInfo listed : DxcCanvasController.getTemplates()) {
            System.assertNotEquals(null, listed.lastModified, 'the list carries the last changed time');
            System.assertEquals(UserInfo.getName(), listed.lastModifiedBy, 'and the name of the user who changed it');
        }
        System.assertEquals(DxcCanvasController.getTemplates().size(), DxcCanvasController.getCurrentTemplates().size());
    }

    @IsTest
    static void childRelationshipPickerReturnsReadableAccountChildRelationships() {
        List<DxcCanvasController.ChildRelationshipChoice> choices =
            DxcCanvasController.getTableChildRelationships('Account');
        Boolean foundOpportunities = false;
        for (DxcCanvasController.ChildRelationshipChoice choice : choices) {
            if (choice.value == 'Opportunities') {
                foundOpportunities = true;
                System.assertEquals('Opportunity', choice.childObjectApiName);
                System.assert(choice.label.contains('Opportunities'));
            }
        }
        System.assert(foundOpportunities, 'Account should offer its Opportunity child relationship.');

        try {
            DxcCanvasController.getTableChildRelationships('NotAnObject');
            System.assert(false, 'An unknown template object must be rejected.');
        } catch (AuraHandledException e) {
            System.assert(true);
        }
    }

    @IsTest
    static void canvasTranslationsAreTemplateAndLanguageScopedAndCanBeEdited() {
        Document_Template__c t = template();
        DxcCanvasController.TranslationRow row = new DxcCanvasController.TranslationRow();
        row.name = 'Greeting';
        row.fieldValue = 'Greeting';
        row.translatedValue = 'Bonjour';

        List<DxcCanvasController.TranslationRow> saved =
            DxcCanvasController.saveCanvasTranslations(t.Id, 'fr', JSON.serialize(new List<DxcCanvasController.TranslationRow>{ row }));
        System.assertEquals(1, saved.size());
        System.assertEquals('Bonjour', saved[0].translatedValue);
        System.assertEquals('Greeting', saved[0].fieldValue);
        System.assertEquals(1, DxcCanvasController.getCanvasTranslations(t.Id, 'fr').size());
        System.assertEquals(0, DxcCanvasController.getCanvasTranslations(t.Id, 'de').size());

        saved[0].translatedValue = 'Salut';
        List<DxcCanvasController.TranslationRow> updated =
            DxcCanvasController.saveCanvasTranslations(t.Id, 'fr', JSON.serialize(saved));
        System.assertEquals(1, updated.size(), 'editing a saved row must not create another record');
        System.assertEquals(saved[0].id, updated[0].id);
        System.assertEquals('Salut', updated[0].translatedValue);

        Document_Template__c other = template();
        try {
            DxcCanvasController.saveCanvasTranslations(other.Id, 'fr', JSON.serialize(updated));
            System.assert(false, 'a translation id from another template must be rejected');
        } catch (AuraHandledException e) {
            System.assert(true);
        }

        updated[0].deleted = true;
        try {
            DxcCanvasController.saveCanvasTranslations(other.Id, 'fr', JSON.serialize(updated));
            System.assert(false, 'another template cannot delete this translation');
        } catch (AuraHandledException e) {
            System.assert(true);
        }
        System.assertEquals(1, DxcCanvasController.getCanvasTranslations(t.Id, 'fr').size());
        System.assertEquals(0, DxcCanvasController.saveCanvasTranslations(t.Id, 'fr', JSON.serialize(updated)).size(), 'the deleted word is gone');
    }

    @IsTest
    static void selectedCanvasPreviewLanguageUsesTheSameTranslatorRowsAsRuntimePdf() {
        Document_Template__c t = template();
        Document_Template_Section__c second = [
            SELECT Id, Section_Content__c
            FROM Document_Template_Section__c
            WHERE Document_Template__c = :t.Id AND Name = 'Second'
            LIMIT 1
        ];
        second.Section_Content__c = '<p>&lt;&lt;Greeting&gt;&gt;</p>';
        update second;
        insert new List<Translator__c>{
            new Translator__c(Name = 'Greeting FR', DocumentTemplate__c = t.Id, DxCPQ__FieldValue__c = 'Greeting', Language__c = 'fr', Translated_Value__c = 'Bonjour'),
            new Translator__c(Name = 'Greeting EN', DocumentTemplate__c = t.Id, DxCPQ__FieldValue__c = 'Greeting', Language__c = 'en_US', Translated_Value__c = 'Hello')
        };
        Account account = new Account(Name = 'Canvas Translation Test');
        insert account;
        String payload = JSON.serialize(new Map<String, Object>{
            'blocks' => new List<Object>{ new Map<String, Object>{ 'key' => 'second', 'sectionId' => second.Id, 'text' => null, 'newPage' => false } },
            'pinned' => new List<Object>()
        });

        DxcCanvasController.LivePreview live = DxcCanvasController.getLivePreviewForLanguage(
            t.Id, account.Id, new List<String>{ '<<Greeting>>' }, 'fr'
        );
        System.assert(live.sections.get(second.Id).contains('Bonjour'), live.sections.get(second.Id));
        System.assert(live.texts[0].contains('Bonjour'), live.texts[0]);

        Id frenchPreviewId = DxcCanvasController.createPreviewForLanguage(t.Id, account.Id, payload, 'fr');
        String frenchBody = [SELECT Document_Body__c FROM Document__c WHERE Id = :frenchPreviewId].Document_Body__c;
        System.assert(frenchBody.contains('Bonjour'), frenchBody);

        Id runtimePreviewId = DxcCanvasController.createPreview(t.Id, account.Id, payload);
        String runtimeBody = [SELECT Document_Body__c FROM Document__c WHERE Id = :runtimePreviewId].Document_Body__c;
        System.assert(runtimeBody.contains('Hello'), runtimeBody);
        System.assert(!runtimeBody.contains('Bonjour'), runtimeBody);
    }

    // Heavy data: every typed text and pin text used to be merged with its own call (about 8 queries each), so a preview
    // of ten blocks and ten pins stopped at the limit of 100 queries. All texts are now merged together.
    @IsTest
    static void aPreviewWithManyTextsAndPinsMergesThemTogetherWithinTheQueryLimit() {
        Document_Template__c t = template();
        Document_Template_Section__c first = [SELECT Id FROM Document_Template_Section__c WHERE Document_Template__c = :t.Id AND Name = 'Second' LIMIT 1];
        Account account = new Account(Name = 'Acme Bulk');
        insert account;
        List<Object> blocks = new List<Object>{ new Map<String, Object>{ 'key' => 'b0', 'sectionId' => first.Id, 'text' => null, 'newPage' => false } };
        List<Object> pins = new List<Object>();
        for (Integer i = 0; i < 40; i++) {
            blocks.add(new Map<String, Object>{ 'key' => 't' + i, 'sectionId' => null, 'text' => 'Text ' + i + ' for {!Account.Name}', 'newPage' => false });
            pins.add(new Map<String, Object>{ 'key' => 'p' + i, 'attach' => 'first', 'xMm' => 10, 'yMm' => 10 + i, 'widthMm' => 40, 'text' => 'Pin ' + i + ' of {!Account.Name}' });
        }
        // the same words twice, and a text without merge fields, must also come out right
        blocks.add(new Map<String, Object>{ 'key' => 'tx', 'sectionId' => null, 'text' => 'Text 0 for {!Account.Name}', 'newPage' => false });
        blocks.add(new Map<String, Object>{ 'key' => 'ty', 'sectionId' => null, 'text' => 'Plain & simple', 'newPage' => false });

        Test.startTest();
        Integer before = Limits.getQueries();
        Id previewId = DxcCanvasController.createPreview(t.Id, account.Id, JSON.serialize(new Map<String, Object>{ 'blocks' => blocks, 'pinned' => pins }));
        Integer used = Limits.getQueries() - before;
        Test.stopTest();

        System.assert(used < 40, 'merging must not cost queries per text, used ' + used);
        String body = [SELECT Document_Body__c FROM Document__c WHERE Id = :previewId].Document_Body__c;
        System.assert(body.contains('Text 0 for Acme Bulk'), body.left(400));
        System.assert(body.contains('Text 39 for Acme Bulk'));
        System.assert(body.contains('Pin 39 of Acme Bulk'));
        System.assert(body.contains('Plain &amp; simple'));
        System.assert(!body.contains('{!Account.Name}'), 'no merge field is left unmerged');
        System.assertEquals(2, body.countMatches('Text 0 for Acme Bulk'), 'a repeated text is merged for each place it is used');
    }

    // A Clause section keeps its text in Section_Content__c and points at its clause; the language preview must show that
    // text, translated, and must not drop the section.
    @IsTest
    static void aClauseSectionKeepsItsTextInALanguagePreview() {
        Document_Template__c t = template();
        Document_Clause__c clause = new Document_Clause__c(Name = 'Payment terms', Body__c = '<p>&lt;&lt;Greeting&gt;&gt; Payment within 30 days</p>');
        insert clause;
        Document_Template_Section__c clauseSection = new Document_Template_Section__c(Name = 'Clause', Document_Template__c = t.Id, Type__c = 'Clause', Sequence__c = 5,
            Document_Clause__c = clause.Id, Section_Content__c = '<p>&lt;&lt;Greeting&gt;&gt; Payment within 30 days</p>');
        insert clauseSection;
        insert new Translator__c(Name = 'Greeting FR', DocumentTemplate__c = t.Id, DxCPQ__FieldValue__c = 'Greeting', Language__c = 'fr', Translated_Value__c = 'Bonjour');
        Account account = new Account(Name = 'Clause Test');
        insert account;

        DxcCanvasController.LivePreview french = DxcCanvasController.getLivePreviewForLanguage(t.Id, account.Id, new List<String>(), 'fr');
        DxcCanvasController.LivePreview plain = DxcCanvasController.getLivePreviewForLanguage(t.Id, account.Id, new List<String>(), null);

        System.assert(french.sections.containsKey(clauseSection.Id), 'the clause section is still shown');
        System.assert(french.sections.get(clauseSection.Id).contains('Bonjour Payment within 30 days'), french.sections.get(clauseSection.Id));
        System.assert(plain.sections.get(clauseSection.Id).contains('Payment within 30 days'), plain.sections.get(clauseSection.Id));
        System.assertEquals(plain.sections.keySet(), french.sections.keySet(), 'a language changes the words, not which sections are shown');
        System.assert(!french.hiddenSectionIds.contains(clauseSection.Id));
    }

    @IsTest
    static void theCanvasGetsThePageSetupAndTheHeadingsOfARelatedList() {
        Document_Template__c t = template();
        insert new Document_Template_Section__c(Name = 'Contacts', Document_Template__c = t.Id, Type__c = 'Related Objects', Sequence__c = 2,
            Section_Content__c = '{"childObject":"Contact"}', Header_Content__c = '<table><tr><th>Email</th></tr></table>');

        // a template never opened in the designer has no saved page properties: the designer's defaults are used
        DxcCanvasController.CanvasData data = DxcCanvasController.getCanvas(t.Id);

        Map<String, Object> setup = (Map<String, Object>) JSON.deserializeUntyped(data.pageSetup);
        System.assertEquals('80px', ((Map<String, Object>) setup.get('margins')).get('margin-bottom'));
        System.assertEquals('100px', setup.get('headerHeight'));
        System.assertEquals('100px', setup.get('headerHeight'));
        System.assertEquals('100px', setup.get('firstHeaderHeight'));
        Map<String, Object> styles = (Map<String, Object>) setup.get('styles');
        System.assert(((String) styles.get('header_left')).contains('running(header_left)'), String.valueOf(styles.get('header_left')));
        System.assert(styles.containsKey('footer_left') && styles.containsKey('first_header_left'), String.valueOf(styles.keySet()));
        System.assertEquals('<tr><th>Email</th></tr>', data.sections[3].content, 'the headings instead of the settings: ' + data.sections);
    }

    @IsTest
    static void aRelatedListWithNewPageStartsOnANewPageAsGenerationDoes() {
        Document_Template__c t = template();
        Account a = new Account(Name = 'Acme');
        insert a;
        Document_Template_Section__c related = new Document_Template_Section__c(Name = 'Contacts', Document_Template__c = t.Id, Type__c = 'Related Objects', Sequence__c = 2,
            New_Page__c = true, Header_Content__c = '<table><tr><th>Email</th></tr></table>');
        insert related;
        String payload = JSON.serialize(new Map<String, Object>{
            'blocks' => new List<Object>{ new Map<String, Object>{ 'key' => 'r', 'sectionId' => related.Id, 'text' => null, 'newPage' => true } },
            'pinned' => new List<Object>()
        });

        Id documentId = DxcCanvasController.createPreview(t.Id, a.Id, payload);

        String body = [SELECT Document_Body__c FROM Document__c WHERE Id = :documentId].Document_Body__c;
        System.assert(body.startsWith('<table class="newPagetableMainClass">'), body);
    }

    @IsTest
    static void thePreviewDocumentFollowsTheCanvasOrderAndPlacesPinnedItems() {
        Document_Template__c t = template();
        Account a = new Account(Name = 'Acme & Co');
        insert a;
        Map<String, Id> byName = new Map<String, Id>();
        for (Document_Template_Section__c s : [SELECT Id, Name FROM Document_Template_Section__c WHERE Document_Template__c = :t.Id]) { byName.put(s.Name, s.Id); }
        String payload = JSON.serialize(new Map<String, Object>{
            'blocks' => new List<Object>{
                new Map<String, Object>{ 'key' => 'b2', 'sectionId' => byName.get('Second'), 'text' => null, 'newPage' => false },
                new Map<String, Object>{ 'key' => 'b9', 'sectionId' => null, 'text' => 'Typed <b> for {!Account.Name}\nsecond line', 'newPage' => true },
                new Map<String, Object>{ 'key' => 'b1', 'sectionId' => byName.get('First'), 'text' => null, 'newPage' => false }
            },
            'pinned' => new List<Object>{
                new Map<String, Object>{ 'key' => 'p1', 'text' => 'PIN-FIRST', 'xMm' => 10, 'yMm' => 20, 'widthMm' => 40, 'attach' => 'first', 'blockKey' => null },
                new Map<String, Object>{ 'key' => 'p2', 'text' => 'PIN-EVERY', 'xMm' => 100, 'yMm' => 0, 'widthMm' => 40, 'attach' => 'every', 'blockKey' => null },
                new Map<String, Object>{ 'key' => 'p3', 'text' => 'PIN-BLOCK', 'xMm' => 5, 'yMm' => 3, 'widthMm' => 30, 'attach' => 'section', 'blockKey' => 'b1' }
            }
        });

        Test.startTest();
        Id documentId = DxcCanvasController.createPreview(t.Id, a.Id, payload);
        Test.stopTest();

        Document__c doc = [SELECT Document_Body__c, Document_Content__c, Document_Template__c FROM Document__c WHERE Id = :documentId];
        String body = doc.Document_Body__c;
        System.assert(body.indexOf('SECOND') < body.indexOf('Typed') && body.indexOf('Typed') < body.indexOf('FIRST Acme'), 'canvas order: ' + body);
        System.assert(body.contains('FIRST Acme &amp; Co') || body.contains('FIRST Acme & Co'), 'merge fields of a section: ' + body);
        System.assert(body.contains('Typed &lt;b&gt; for Acme'), 'typed text is printed as text, merge fields applied: ' + body);
        System.assert(body.contains('<br/>second line'), body);
        System.assert(body.contains('page-break-before: always'), body);
        System.assert(body.contains('position:absolute; left:10mm; top:20mm; width:40mm;'), 'first page pin: ' + body);
        System.assert(body.contains('position:fixed; left:100mm; margin-left:38px; top:0mm; width:40mm;'), 'every page pin, moved right by the inset of the page body: ' + body);
        // a first page pin is measured from the start of the text area, as it is drawn on the canvas, so it sits in a box of no height at the start of the body
        Integer origin = body.indexOf('<div style="position:relative; height:0;">');
        System.assertEquals(0, origin, 'first page pins have their own origin: ' + body);
        System.assert(body.indexOf('PIN-FIRST') < body.indexOf('position:fixed') && body.indexOf('position:fixed') < body.indexOf('SECOND'), 'first page pin inside it: ' + body);
        Integer blockStart = body.indexOf('<div style="position:relative;">');
        System.assert(blockStart > 0 && body.indexOf('PIN-BLOCK') > blockStart && body.indexOf('PIN-BLOCK') < body.indexOf('FIRST Acme'), 'block pin sits with its block: ' + body);
        System.assert(doc.Document_Content__c.contains('"header":') && doc.Document_Content__c.contains('HDR') && doc.Document_Content__c.contains('FTR'), doc.Document_Content__c);
    }

    @IsTest
    static void aSectionTellsTheCanvasItsSavedLayoutDetails() {
        Document_Template__c t = template();
        String layout = '{"kind":"pinned","attach":"first","xMm":10,"yMm":5,"widthMm":40,"text":"PIN"}';
        insert new Document_Template_Section__c(Name = 'Canvas Pin (first)', Document_Template__c = t.Id, Type__c = 'Context', Sequence__c = 5, Section_Content__c = '<div>PIN</div>', Layout_Details__c = layout);

        DxcCanvasController.CanvasData data = DxcCanvasController.getCanvas(t.Id);

        Integer withLayout = 0;
        for (DxcCanvasController.SectionInfo s : data.sections) {
            if (s.layoutDetails != null) { withLayout++; System.assertEquals(layout, s.layoutDetails); }
        }
        System.assertEquals(1, withLayout, 'only the canvas item has layout details');
    }

    @IsTest
    static void aPreviewNeedsARecordOfTheTemplatesObject() {
        Document_Template__c t = template();
        Contact c = new Contact(LastName = 'Wrong');
        insert c;
        try {
            DxcCanvasController.createPreview(t.Id, c.Id, '{"blocks":[],"pinned":[]}');
            System.assert(false, 'expected an error');
        } catch (AuraHandledException e) {
            System.assert(true);
        }
    }

    @IsTest
    static void renderingAPreviewReturnsTheEngineResult() {
        // in a test the Visualforce route returns a placeholder
        System.assertEquals(EncodingUtil.base64Encode(Blob.valueOf('Test')), DxcCanvasController.renderPreview('a00000000000000'));
    }

    @IsTest
    static void theCanvasFitsHeaderAndFooterImagesWithoutChangingStoredContent() {
        String pageProps = JSON.serialize(new Map<String, Object>{
            'pageMargins' => new Map<String, Object>{ 'margin-top' => '0px', 'margin-bottom' => '80px', 'margin-left' => '0px', 'margin-right' => '0px' },
            'headerJSONVal' => new Map<String, Object>(),
            'footerJSONVal' => new Map<String, Object>(),
            'headerProperties' => new Map<String, Object>{
                'normalHeaders' => new Map<String, Object>{ 'height' => '60px', 'paddingtop' => '5px', 'paddingbottom' => '5px' },
                'firstPageHeaders' => new Map<String, Object>{ 'height' => '30px', 'paddingtop' => '0px', 'paddingbottom' => '0px' }
            },
            'footerProperties' => new Map<String, Object>{ 'height' => '40px', 'paddingtop' => '0px', 'paddingbottom' => '0px' }
        });
        Document_Template__c t = new Document_Template__c(Name = 'Image Fit Canvas', Related_To_Type__c = 'Account', PDF_Page_Properties__c = pageProps);
        insert t;
        String imgTag = '<img src="/sfc/servlet.shepherd/version/download/068X" style="max-height:100%; max-width:100%; width:80%; margin:0 50px 0 0;">';
        String rawHeader = JSON.serialize(new Map<String, Object>{
            'sectionsCount' => '1',
            'sectionsFirstCount' => '1',
            'sectionsContent' => new List<Object>{
                new Map<String, Object>{ 'indexvar' => 0, 'value' => imgTag },
                new Map<String, Object>{ 'indexvar' => 3, 'value' => imgTag }
            }
        });
        String rawFooter = JSON.serialize(new Map<String, Object>{
            'sectionsCount' => '1',
            'sectionsContent' => new List<Object>{
                new Map<String, Object>{ 'indexvar' => 0, 'value' => imgTag }
            }
        });
        Document_Template_Section__c hdr = new Document_Template_Section__c(
            Name = 'Header', Document_Template__c = t.Id, Type__c = 'Header', Sequence__c = -1, Section_Content__c = rawHeader
        );
        Document_Template_Section__c ftr = new Document_Template_Section__c(
            Name = 'Footer', Document_Template__c = t.Id, Type__c = 'Footer', Sequence__c = 99, Section_Content__c = rawFooter
        );
        insert new List<Document_Template_Section__c>{ hdr, ftr };

        DxcCanvasController.CanvasData data = DxcCanvasController.getCanvas(t.Id);

        String headerOut = data.sections[0].content;
        String footerOut = data.sections[1].content;
        System.assert(headerOut.contains('height:50px; width:auto; margin:0 50px 0 0;'), headerOut);
        System.assert(headerOut.contains('height:30px; width:auto; margin:0 50px 0 0;'), headerOut);
        System.assert(footerOut.contains('height:40px; width:auto; margin:0 50px 0 0;'), footerOut);

        // Stored section content remains unchanged
        Document_Template_Section__c storedHdr = [SELECT Section_Content__c FROM Document_Template_Section__c WHERE Id = :hdr.Id];
        System.assertEquals(rawHeader, storedHdr.Section_Content__c);
    }

    @IsTest
    static void getCanvasUsesSavedPagePropertiesProcessAndVersions() {
        ApexClass anyClass = [SELECT Id, Name FROM ApexClass LIMIT 1];
        String savedProps = JSON.serialize(new Map<String, Object>{
            'pageMargins' => new Map<String, Object>{ 'margin-bottom' => '42px', 'margin-top' => '10px' },
            'headerProperties' => new Map<String, Object>{
                'normalHeaders' => new Map<String, Object>{ 'height' => '60px' },
                'firstPageHeaders' => new Map<String, Object>{ 'height' => '120px' }
            },
            'headerJSONVal' => new Map<String, Object>{
                'header_left' => 'div.header_left { position: running(header_left); }'
            },
            'footerJSONVal' => null
        });

        Document_Template__c v1 = new Document_Template__c(
            Name = 'Saved Props Test',
            Related_To_Type__c = 'Account',
            PDF_Page_Properties__c = savedProps,
            ClassId__c = anyClass.Id,
            Watermark_Data__c = '{"text":"DRAFT"}'
        );
        insert v1;
        v1.Parent_Template__c = v1.Id;
        v1.Version_Number__c = 1;
        v1.External_ID__c = v1.Id;
        update v1;

        Document_Template__c v2 = new Document_Template__c(
            Name = 'Saved Props Test',
            Related_To_Type__c = 'Account',
            Parent_Template__c = v1.Id,
            Version_Number__c = 2,
            FlowId__c = '300000000000000AAA',
            Watermark_Data__c = '{}'
        );
        insert v2;

        DxcCanvasController.CanvasData dataV1 = DxcCanvasController.getCanvas(v1.Id);
        System.assertEquals(savedProps, dataV1.template.pageProperties);
        System.assertEquals(true, dataV1.template.hasWatermark);
        System.assertEquals('Apex class', dataV1.template.processType);
        System.assertEquals(anyClass.Name, dataV1.template.processName);
        Map<String, Object> setup = (Map<String, Object>) JSON.deserializeUntyped(dataV1.pageSetup);
        System.assertEquals('42px', ((Map<String, Object>) setup.get('margins')).get('margin-bottom'));
        System.assertEquals('60px', setup.get('headerHeight'));
        System.assertEquals('120px', setup.get('firstHeaderHeight'));
        System.assertEquals(2, dataV1.versions.size(), 'all versions in family should be returned');
        System.assertEquals(2, dataV1.versions[0].versionNumber, 'versions should be ordered descending');

        DxcCanvasController.CanvasData dataV2 = DxcCanvasController.getCanvas(v2.Id);
        System.assertEquals(false, dataV2.template.hasWatermark, 'empty JSON object should not count as watermark');
        System.assertEquals('Flow', dataV2.template.processType);
        System.assertEquals('300000000000000AAA', dataV2.template.processName);
    }

    @IsTest
    static void getTemplatesOrdersByNameThenVersionNumber() {
        String prefix = 'ZZ_Order_' + String.valueOf(Crypto.getRandomInteger());
        Document_Template__c zeta = new Document_Template__c(Name = prefix + '_Zeta', Related_To_Type__c = 'Account', Version_Number__c = 1);
        Document_Template__c alphaV2 = new Document_Template__c(Name = prefix + '_Alpha', Related_To_Type__c = 'Account', Version_Number__c = 2);
        Document_Template__c alphaV1 = new Document_Template__c(Name = prefix + '_Alpha', Related_To_Type__c = 'Account', Version_Number__c = 1);
        insert new List<Document_Template__c>{ zeta, alphaV2, alphaV1 };

        List<DxcCanvasController.TemplateInfo> all = DxcCanvasController.getTemplates();
        List<DxcCanvasController.TemplateInfo> mine = new List<DxcCanvasController.TemplateInfo>();
        for (DxcCanvasController.TemplateInfo info : all) {
            if (info.name != null && info.name.startsWith(prefix)) {
                mine.add(info);
            }
        }
        System.assertEquals(3, mine.size());
        System.assertEquals(prefix + '_Alpha', mine[0].name);
        System.assertEquals(1, mine[0].versionNumber);
        System.assertEquals(prefix + '_Alpha', mine[1].name);
        System.assertEquals(2, mine[1].versionNumber);
        System.assertEquals(prefix + '_Zeta', mine[2].name);
    }

    @IsTest
    static void createPreviewKeepsABodyLargerThanOneRecordInChunks() {
        Document_Template__c t = template();
        Account a = new Account(Name = 'Large Doc');
        insert a;

        String hugeText = 'x'.repeat(131100);
        String payload = JSON.serialize(new Map<String, Object>{
            'blocks' => new List<Object>{
                new Map<String, Object>{ 'key' => 'b1', 'sectionId' => null, 'text' => hugeText, 'newPage' => false }
            },
            'pinned' => new List<Object>()
        });

        Id parentId = DxcCanvasController.createPreview(t.Id, a.Id, payload);

        List<Document__c> chunks = [SELECT Document_Body__c, Sequence__c FROM Document__c WHERE External_Id__c = :parentId ORDER BY Sequence__c];
        Integer total = 0;
        for (Document__c chunk : chunks) { total += chunk.Document_Body__c.length(); }
        System.assertEquals(2, chunks.size(), 'A body of 131100+ characters needs two chunks');
        System.assert(total >= 131100, 'Nothing is cut off: ' + total);
    }

    @IsTest
    static void createPreviewHandlesStandardRelatedListHiddenSectionAndNullPinned() {
        Document_Template__c t = template();
        Account a = new Account(Name = 'Edge Cases');
        insert a;
        Document_Template_Section__c related = new Document_Template_Section__c(
            Name = 'Contacts',
            Document_Template__c = t.Id,
            Type__c = 'Related Objects',
            Sequence__c = 2,
            New_Page__c = false,
            Header_Content__c = '<table><tr><th>Email</th></tr></table>'
        );
        insert related;

        // Also test a sectionId not in merged (skipped) and null recordId rejection
        try {
            DxcCanvasController.createPreview(t.Id, null, '{"blocks":[],"pinned":null}');
            System.assert(false, 'expected AuraHandledException for null recordId');
        } catch (AuraHandledException e) {
            System.assert(e.getMessage().contains('Account'), e.getMessage());
        }

        String payload = JSON.serialize(new Map<String, Object>{
            'blocks' => new List<Object>{
                new Map<String, Object>{ 'key' => 'r', 'sectionId' => related.Id, 'text' => null, 'newPage' => false },
                new Map<String, Object>{ 'key' => 'missing', 'sectionId' => t.Id, 'text' => null, 'newPage' => false }
            },
            'pinned' => null
        });

        Id docId = DxcCanvasController.createPreview(t.Id, a.Id, payload);
        String body = [SELECT Document_Body__c FROM Document__c WHERE Id = :docId].Document_Body__c;
        System.assert(body.startsWith('<table class="tableMainClass">'), body);

        // Empty blocks produces blank body (Salesforce trims single-space string on insert)
        Id blankDocId = DxcCanvasController.createPreview(t.Id, a.Id, '{"blocks":[],"pinned":[]}');
        String blankBody = [SELECT Document_Body__c FROM Document__c WHERE Id = :blankDocId].Document_Body__c;
        System.assert(String.isBlank(blankBody), 'expected blank body, got: ' + blankBody);
    }

    @IsTest
    static void restrictedUserWithoutObjectAccessIsRejected() {
        Document_Template__c t = template();
        Account a = new Account(Name = 'Restricted');
        insert a;

        Profile minProfile = [SELECT Id FROM Profile WHERE Name = 'Minimum Access - Salesforce' LIMIT 1];
        String unique = String.valueOf(Crypto.getRandomInteger()).replace('-', '');
        User restricted = new User(
            Alias = 'restr',
            Email = 'restricted.' + unique + '@example.com',
            EmailEncodingKey = 'UTF-8',
            LastName = 'Restricted',
            LanguageLocaleKey = 'en_US',
            LocaleSidKey = 'en_US',
            ProfileId = minProfile.Id,
            TimeZoneSidKey = 'America/Los_Angeles',
            UserName = 'restricted.' + unique + '@dxtemplates.test'
        );
        insert restricted;

        System.runAs(restricted) {
            try {
                DxcCanvasController.getTemplates();
                System.assert(false, 'expected QueryException in getTemplates for restricted user');
            } catch (System.QueryException e) {
                System.assert(true);
            }

            try {
                DxcCanvasController.getCanvas(t.Id);
                System.assert(false, 'expected QueryException in getCanvas for restricted user');
            } catch (System.QueryException e) {
                System.assert(true);
            }

            try {
                DxcCanvasController.createPreview(t.Id, a.Id, '{"blocks":[],"pinned":[]}');
                System.assert(false, 'expected QueryException in createPreview for restricted user');
            } catch (System.QueryException e) {
                System.assert(true);
            }
        }
    }

    @IsTest
    static void getCanvasFitsDefaultBandImagesWithoutChangingStoredSectionContent() {
        String defaultImg = '<p><img src="/sfc/servlet.shepherd/version/download/068X" style="max-height:100%; max-width:100%; width:80%; margin:0 50px 0 0;"></p>';
        String customImg = '<p><img src="/sfc/servlet.shepherd/version/download/068Y" style="height:24px; width:80px;"></p>';
        String savedProps = JSON.serialize(new Map<String, Object>{
            'pageMargins' => new Map<String, Object>{ 'margin-bottom' => '80px', 'margin-top' => '0px' },
            'headerProperties' => new Map<String, Object>{
                'normalHeaders' => new Map<String, Object>{ 'height' => '60px', 'paddingtop' => '10px', 'paddingbottom' => '0px' },
                'firstPageHeaders' => new Map<String, Object>{ 'height' => '90px', 'paddingtop' => '5px', 'paddingbottom' => '5px' }
            },
            'footerProperties' => new Map<String, Object>{ 'height' => '40px', 'paddingtop' => '4px', 'paddingbottom' => '6px' },
            'headerJSONVal' => new Map<String, Object>{ 'header_left' => 'div.header_left { position: running(header_left); }' },
            'footerJSONVal' => new Map<String, Object>{ 'footer_left' => 'div.footer_left { position: running(footer_left); }' }
        });

        Document_Template__c t = new Document_Template__c(Name = 'Canvas Band Image Test', Related_To_Type__c = 'Account', PDF_Page_Properties__c = savedProps);
        insert t;
        String storedHeader = JSON.serialize(new Map<String, Object>{
            'sectionsCount' => '2',
            'sectionsFirstCount' => '1',
            'sectionsContent' => new List<Object>{
                new Map<String, Object>{ 'indexvar' => 0, 'value' => defaultImg },
                new Map<String, Object>{ 'indexvar' => 1, 'value' => customImg },
                new Map<String, Object>{ 'indexvar' => 3, 'value' => defaultImg }
            }
        });
        String storedFooter = JSON.serialize(new Map<String, Object>{
            'sectionsCount' => '1',
            'sectionsContent' => new List<Object>{
                new Map<String, Object>{ 'indexvar' => 0, 'value' => defaultImg }
            }
        });
        Document_Template_Section__c hdr = new Document_Template_Section__c(
            Name = 'Header', Document_Template__c = t.Id, Type__c = 'Header', Sequence__c = -1, Section_Content__c = storedHeader
        );
        Document_Template_Section__c ftr = new Document_Template_Section__c(
            Name = 'Footer', Document_Template__c = t.Id, Type__c = 'Footer', Sequence__c = 99, Section_Content__c = storedFooter
        );
        insert new List<Document_Template_Section__c>{ hdr, ftr };

        DxcCanvasController.CanvasData data = DxcCanvasController.getCanvas(t.Id);

        Map<String, Object> hdrJson = (Map<String, Object>) JSON.deserializeUntyped(data.sections[0].content);
        List<Object> hdrCells = (List<Object>) hdrJson.get('sectionsContent');
        String normalVal = (String) ((Map<String, Object>) hdrCells[0]).get('value');
        String customVal = (String) ((Map<String, Object>) hdrCells[1]).get('value');
        String firstVal = (String) ((Map<String, Object>) hdrCells[2]).get('value');
        System.assert(normalVal.contains('height:50px; width:auto; margin:0 50px 0 0;'), normalVal);
        System.assertEquals(customImg, customVal);
        System.assert(firstVal.contains('height:80px; width:auto; margin:0 50px 0 0;'), firstVal);

        Map<String, Object> ftrJson = (Map<String, Object>) JSON.deserializeUntyped(data.sections[1].content);
        List<Object> ftrCells = (List<Object>) ftrJson.get('sectionsContent');
        String ftrVal = (String) ((Map<String, Object>) ftrCells[0]).get('value');
        System.assert(ftrVal.contains('height:30px; width:auto; margin:0 50px 0 0;'), ftrVal);

        // Stored Section_Content__c in the database must remain untouched
        System.assertEquals(storedHeader, [SELECT Section_Content__c FROM Document_Template_Section__c WHERE Id = :hdr.Id].Section_Content__c);
        System.assertEquals(storedFooter, [SELECT Section_Content__c FROM Document_Template_Section__c WHERE Id = :ftr.Id].Section_Content__c);
    }

    @IsTest
    static void createPreviewRendersPinnedImagesAndRejectsInvalidImageIds() {
        Document_Template__c t = template();
        Account a = new Account(Name = 'Preview Image Co');
        insert a;
        ContentVersion cv = new ContentVersion(
            Title = 'Preview Pin Image',
            PathOnClient = 'preview.png',
            VersionData = Blob.valueOf('imgdata')
        );
        insert cv;

        String payload = JSON.serialize(new Map<String, Object>{
            'blocks' => new List<Object>(),
            'pinned' => new List<Object>{
                new Map<String, Object>{ 'key' => 'p1', 'text' => '', 'imageId' => cv.Id, 'xMm' => 15, 'yMm' => 25, 'widthMm' => 45, 'heightMm' => 30, 'attach' => 'first', 'blockKey' => null },
                new Map<String, Object>{ 'key' => 'p2', 'text' => 'For {!Account.Name}', 'imageId' => cv.Id, 'xMm' => 80, 'yMm' => 5, 'widthMm' => 30, 'attach' => 'every', 'blockKey' => null }
            }
        });
        Id docId = DxcCanvasController.createPreview(t.Id, a.Id, payload);
        String body = [SELECT Document_Body__c FROM Document__c WHERE Id = :docId].Document_Body__c;
        System.assert(body.contains('<img src="/sfc/servlet.shepherd/version/download/' + cv.Id + '" style="width:45mm; height:30mm;">'), body);
        System.assert(body.contains('<img src="/sfc/servlet.shepherd/version/download/' + cv.Id + '" style="width:30mm; height:auto;"><br/>For Preview Image Co'), body);

        // Out-of-range heightMm (< 5 or > 400)
        for (Integer badHeight : new List<Integer>{ 2, 450 }) {
            try {
                DxcCanvasController.createPreview(t.Id, a.Id, JSON.serialize(new Map<String, Object>{
                    'blocks' => new List<Object>(),
                    'pinned' => new List<Object>{
                        new Map<String, Object>{ 'key' => 'p1', 'text' => '', 'imageId' => cv.Id, 'xMm' => 10, 'yMm' => 10, 'widthMm' => 30, 'heightMm' => badHeight, 'attach' => 'first', 'blockKey' => null }
                    }
                }));
                System.assert(false, 'expected AuraHandledException for heightMm ' + badHeight);
            } catch (AuraHandledException e) {
                System.assert(String.isNotBlank(e.getMessage()));
            }
        }

        // Bad id
        try {
            DxcCanvasController.createPreview(t.Id, a.Id, JSON.serialize(new Map<String, Object>{
                'blocks' => new List<Object>(),
                'pinned' => new List<Object>{
                    new Map<String, Object>{ 'key' => 'p1', 'text' => '', 'imageId' => 'not-an-id', 'xMm' => 10, 'yMm' => 10, 'widthMm' => 30, 'attach' => 'first', 'blockKey' => null }
                }
            }));
            System.assert(false, 'expected AuraHandledException for bad imageId');
        } catch (AuraHandledException e) {
            System.assert(String.isNotBlank(e.getMessage()));
        }

        // Id of another object (Account)
        try {
            DxcCanvasController.createPreview(t.Id, a.Id, JSON.serialize(new Map<String, Object>{
                'blocks' => new List<Object>(),
                'pinned' => new List<Object>{
                    new Map<String, Object>{ 'key' => 'p1', 'text' => '', 'imageId' => a.Id, 'xMm' => 10, 'yMm' => 10, 'widthMm' => 30, 'attach' => 'first', 'blockKey' => null }
                }
            }));
            System.assert(false, 'expected AuraHandledException for non-ContentVersion imageId');
        } catch (AuraHandledException e) {
            System.assert(String.isNotBlank(e.getMessage()));
        }
    }

    @IsTest
    static void getCanvasReportsVisibilityFilterAndExpression() {
        Document_Template__c t = template();
        Rule__c rule = new Rule__c(Rule_Expression__c = 'Condition1 && Condition2', Rule_Description__c = 'Visibility');
        insert rule;
        Document_Template_Section__c first = [SELECT Id FROM Document_Template_Section__c WHERE Document_Template__c = :t.Id AND Name = 'First' LIMIT 1];
        first.Section_Visibility_Rule__c = rule.Id;
        update first;

        DxcCanvasController.CanvasData data = DxcCanvasController.getCanvas(t.Id);

        Map<Id, DxcCanvasController.SectionInfo> byId = new Map<Id, DxcCanvasController.SectionInfo>();
        for (DxcCanvasController.SectionInfo s : data.sections) {
            byId.put(s.id, s);
        }
        System.assertEquals(true, byId.get(first.Id).hasFilter);
        System.assertEquals('Condition1 && Condition2', byId.get(first.Id).filterExpression);
        Document_Template_Section__c second = [SELECT Id FROM Document_Template_Section__c WHERE Document_Template__c = :t.Id AND Name = 'Second' LIMIT 1];
        System.assertEquals(false, byId.get(second.Id).hasFilter);
        System.assertEquals(null, byId.get(second.Id).filterExpression);
    }

    @IsTest
    static void getCanvasReportsRelatedObjectForRelatedLists() {
        Document_Template__c t = template();
        Document_Template_Section__c oppProducts = new Document_Template_Section__c(
            Name = 'Products', Document_Template__c = t.Id, Type__c = 'Related Objects', Sequence__c = 2,
            Section_Content__c = '{"mainChildObject":"OpportunityLineItem"}', Header_Content__c = '<table><tr><th>Name</th></tr></table>'
        );
        Document_Template_Section__c contacts = new Document_Template_Section__c(
            Name = 'Contacts', Document_Template__c = t.Id, Type__c = 'Related Objects', Sequence__c = 3,
            Section_Content__c = '{"childObject":"Contact"}', Header_Content__c = '<table><tr><th>Email</th></tr></table>'
        );
        insert new List<Document_Template_Section__c>{ oppProducts, contacts };

        DxcCanvasController.CanvasData data = DxcCanvasController.getCanvas(t.Id);

        Map<Id, DxcCanvasController.SectionInfo> byId = new Map<Id, DxcCanvasController.SectionInfo>();
        for (DxcCanvasController.SectionInfo s : data.sections) {
            byId.put(s.id, s);
        }
        System.assertEquals('OpportunityLineItem', byId.get(oppProducts.Id).relatedObject);
        System.assertEquals('Contact', byId.get(contacts.Id).relatedObject);
        Document_Template_Section__c first = [SELECT Id FROM Document_Template_Section__c WHERE Document_Template__c = :t.Id AND Name = 'First' LIMIT 1];
        System.assertEquals(null, byId.get(first.Id).relatedObject);
    }

    @IsTest
    static void getCanvasExtractsPrimaryWatermarkAndPageOption() {
        // No watermark
        Document_Template__c noneT = new Document_Template__c(Name = 'WM None', Related_To_Type__c = 'Account');
        // Bad JSON
        Document_Template__c badJsonT = new Document_Template__c(Name = 'WM Bad', Related_To_Type__c = 'Account', Watermark_Data__c = '{not valid json');
        // Text-only entry (primary, All Pages)
        Document_Template__c textOnlyT = new Document_Template__c(
            Name = 'WM Text Only',
            Related_To_Type__c = 'Account',
            Watermark_Data__c = JSON.serialize(new List<Object>{
                new Map<String, Object>{ 'name' => 'Text', 'isPrimary' => true, 'contentVersionID' => '068000000000001AAA', 'pageOption' => 'All Pages - Text' }
            })
        );
        // Image entry primary (Only First Page)
        Document_Template__c imageOnlyT = new Document_Template__c(
            Name = 'WM Image Only',
            Related_To_Type__c = 'Account',
            Watermark_Data__c = JSON.serialize(new List<Object>{
                new Map<String, Object>{ 'name' => 'Image', 'isPrimary' => true, 'contentVersionID' => '068000000000002AAA', 'pageOption' => 'Only First Page - Text' }
            })
        );
        // Both entries, second is primary (All Pages Except First Page)
        Document_Template__c secondPrimaryT = new Document_Template__c(
            Name = 'WM Both Second',
            Related_To_Type__c = 'Account',
            Watermark_Data__c = JSON.serialize(new List<Object>{
                new Map<String, Object>{ 'name' => 'Text', 'isPrimary' => false, 'contentVersionID' => '068000000000001AAA', 'pageOption' => 'All Pages - Text' },
                new Map<String, Object>{ 'name' => 'Image', 'isPrimary' => true, 'contentVersionID' => '068000000000003AAA', 'pageOption' => 'All Pages Except First Page - Image' }
            })
        );
        // No primary / blank id
        Document_Template__c noPrimaryT = new Document_Template__c(
            Name = 'WM No Primary',
            Related_To_Type__c = 'Account',
            Watermark_Data__c = JSON.serialize(new List<Object>{
                new Map<String, Object>{ 'name' => 'Text', 'isPrimary' => false, 'contentVersionID' => '068000000000001AAA', 'pageOption' => 'All Pages - Text' },
                new Map<String, Object>{ 'name' => 'Image', 'isPrimary' => true, 'contentVersionID' => '', 'pageOption' => 'All Pages - Image' }
            })
        );
        // Page option without suffix
        Document_Template__c plainOptionT = new Document_Template__c(
            Name = 'WM Plain Opt',
            Related_To_Type__c = 'Account',
            Watermark_Data__c = JSON.serialize(new List<Object>{
                new Map<String, Object>{ 'name' => 'Text', 'isPrimary' => true, 'contentVersionID' => '068000000000004AAA', 'pageOption' => 'All Pages' }
            })
        );
        insert new List<Document_Template__c>{ noneT, badJsonT, textOnlyT, imageOnlyT, secondPrimaryT, noPrimaryT, plainOptionT };

        DxcCanvasController.CanvasData noneData = DxcCanvasController.getCanvas(noneT.Id);
        System.assertEquals(false, noneData.template.hasWatermark);
        System.assertEquals(null, noneData.template.watermarkVersionId);
        System.assertEquals(null, noneData.template.watermarkPages);

        DxcCanvasController.CanvasData badData = DxcCanvasController.getCanvas(badJsonT.Id);
        System.assertEquals(null, badData.template.watermarkVersionId);
        System.assertEquals(null, badData.template.watermarkPages);

        DxcCanvasController.CanvasData textData = DxcCanvasController.getCanvas(textOnlyT.Id);
        System.assertEquals(true, textData.template.hasWatermark);
        System.assertEquals('068000000000001AAA', textData.template.watermarkVersionId);
        System.assertEquals('all', textData.template.watermarkPages);

        DxcCanvasController.CanvasData imgData = DxcCanvasController.getCanvas(imageOnlyT.Id);
        System.assertEquals('068000000000002AAA', imgData.template.watermarkVersionId);
        System.assertEquals('onlyFirst', imgData.template.watermarkPages);

        DxcCanvasController.CanvasData secondData = DxcCanvasController.getCanvas(secondPrimaryT.Id);
        System.assertEquals('068000000000003AAA', secondData.template.watermarkVersionId);
        System.assertEquals('exceptFirst', secondData.template.watermarkPages);

        DxcCanvasController.CanvasData noPrimaryData = DxcCanvasController.getCanvas(noPrimaryT.Id);
        System.assertEquals(null, noPrimaryData.template.watermarkVersionId);
        System.assertEquals(null, noPrimaryData.template.watermarkPages);

        DxcCanvasController.CanvasData plainOptData = DxcCanvasController.getCanvas(plainOptionT.Id);
        System.assertEquals('068000000000004AAA', plainOptData.template.watermarkVersionId);
        System.assertEquals('all', plainOptData.template.watermarkPages);
    }

    @IsTest
    static void createPreviewValidatesPinCoordinateRanges() {
        Document_Template__c t = template();
        Account a = new Account(Name = 'Range Co');
        insert a;
        Id firstId = [SELECT Id FROM Document_Template_Section__c WHERE Document_Template__c = :t.Id AND Name = 'First' LIMIT 1].Id;

        // Accepted boundaries: section (-8, 0), (-8, 400), (250, 400), first (-8, 292), every (-8, 292)
        String okPayload = JSON.serialize(new Map<String, Object>{
            'blocks' => new List<Object>{
                new Map<String, Object>{ 'key' => 'b1', 'sectionId' => firstId, 'text' => null, 'newPage' => false }
            },
            'pinned' => new List<Object>{
                new Map<String, Object>{ 'key' => 'p1', 'text' => 'SEC', 'xMm' => -8, 'yMm' => 400, 'widthMm' => 30, 'attach' => 'section', 'blockKey' => 'b1' },
                new Map<String, Object>{ 'key' => 'p2', 'text' => 'FST', 'xMm' => -8, 'yMm' => 292, 'widthMm' => 30, 'attach' => 'first', 'blockKey' => null },
                new Map<String, Object>{ 'key' => 'p3', 'text' => 'EVR', 'xMm' => 250, 'yMm' => 292, 'widthMm' => 30, 'attach' => 'every', 'blockKey' => null }
            }
        });
        Id docId = DxcCanvasController.createPreview(t.Id, a.Id, okPayload);
        System.assertNotEquals(null, docId);

        // Rejected: xMm = -9, yMm = -1, section yMm = 401, first yMm = 293, every yMm = 293
        List<Map<String, Object>> badPins = new List<Map<String, Object>>{
            new Map<String, Object>{ 'key' => 'b', 'text' => 'X', 'xMm' => -9, 'yMm' => 0, 'widthMm' => 30, 'attach' => 'section', 'blockKey' => 'b1' },
            new Map<String, Object>{ 'key' => 'b', 'text' => 'X', 'xMm' => 0, 'yMm' => -1, 'widthMm' => 30, 'attach' => 'section', 'blockKey' => 'b1' },
            new Map<String, Object>{ 'key' => 'b', 'text' => 'X', 'xMm' => 0, 'yMm' => 401, 'widthMm' => 30, 'attach' => 'section', 'blockKey' => 'b1' },
            new Map<String, Object>{ 'key' => 'b', 'text' => 'X', 'xMm' => 0, 'yMm' => 293, 'widthMm' => 30, 'attach' => 'first', 'blockKey' => null },
            new Map<String, Object>{ 'key' => 'b', 'text' => 'X', 'xMm' => 0, 'yMm' => 293, 'widthMm' => 30, 'attach' => 'every', 'blockKey' => null }
        };
        for (Map<String, Object> bad : badPins) {
            try {
                DxcCanvasController.createPreview(t.Id, a.Id, JSON.serialize(new Map<String, Object>{
                    'blocks' => new List<Object>{ new Map<String, Object>{ 'key' => 'b1', 'sectionId' => firstId, 'text' => null, 'newPage' => false } },
                    'pinned' => new List<Object>{ bad }
                }));
                System.assert(false, 'expected AuraHandledException for out-of-range pin: ' + bad);
            } catch (AuraHandledException e) {
                System.assert(String.isNotBlank(e.getMessage()));
            }
        }
    }

    @IsTest
    static void getCanvasAndPreviewUseTemplatePageSizeAndOrientation() {
        Document_Template__c defaultTmpl = template();
        DxcCanvasController.CanvasData defaultData = DxcCanvasController.getCanvas(defaultTmpl.Id);
        System.assertEquals('A4', defaultData.template.pageSize);
        System.assertEquals('Portrait', defaultData.template.pageOrientation);
        Map<String, Object> defaultSetup = (Map<String, Object>) JSON.deserializeUntyped(defaultData.pageSetup);
        System.assertEquals('A4', defaultSetup.get('pageSize'));
        System.assertEquals('Portrait', defaultSetup.get('pageOrientation'));

        Map<String, Object> props = (Map<String, Object>) JSON.deserializeUntyped(DefaultPageProperties.JSON_TEXT);
        props.put('pageSetup', new Map<String, Object>{ 'size' => 'A3', 'orientation' => 'Landscape' });
        defaultTmpl.PDF_Page_Properties__c = JSON.serialize(props);
        update defaultTmpl;

        DxcCanvasController.CanvasData customData = DxcCanvasController.getCanvas(defaultTmpl.Id);
        System.assertEquals('A3', customData.template.pageSize);
        System.assertEquals('Landscape', customData.template.pageOrientation);
        Map<String, Object> customSetup = (Map<String, Object>) JSON.deserializeUntyped(customData.pageSetup);
        System.assertEquals('A3', customSetup.get('pageSize'));
        System.assertEquals('Landscape', customSetup.get('pageOrientation'));

        Account a = new Account(Name = 'A3 Landscape Co');
        insert a;
        Id firstId = [SELECT Id FROM Document_Template_Section__c WHERE Document_Template__c = :defaultTmpl.Id AND Name = 'First' LIMIT 1].Id;
        String payload = JSON.serialize(new Map<String, Object>{
            'blocks' => new List<Object>{
                new Map<String, Object>{ 'key' => 'b1', 'sectionId' => firstId, 'text' => null, 'newPage' => false }
            },
            'pinned' => new List<Object>{
                new Map<String, Object>{ 'key' => 'p1', 'text' => 'WIDE', 'xMm' => 380, 'yMm' => 250, 'widthMm' => 30, 'attach' => 'first', 'blockKey' => null }
            }
        });
        Id docId = DxcCanvasController.createPreview(defaultTmpl.Id, a.Id, payload);
        String pdfBase64 = DxcCanvasController.renderPreview(docId);
        System.assert(String.isNotBlank(pdfBase64));
    }

    @IsTest
    static void renderPreviewFallsBackToA4PortraitWhenDocumentOrTemplateMissing() {
        String expected = EncodingUtil.base64Encode(Blob.valueOf('Test'));
        System.assertEquals(expected, DxcCanvasController.renderPreview('a00000000000000'));

        Document__c noTemplateDoc = new Document__c(Document_Body__c = '<p>No template</p>', Document_Content__c = '{}');
        insert noTemplateDoc;
        System.assertEquals(expected, DxcCanvasController.renderPreview(noTemplateDoc.Id));
    }

    @IsTest
    static void renderPreviewFileKeepsOneCopyOnThePreviewDocument() {
        Document__c doc = new Document__c(Document_Body__c = '<p>Preview</p>', Document_Content__c = '{}');
        insert doc;
        Map<String, Object> first = DxcCanvasController.renderPreviewFile(doc.Id);
        Map<String, Object> second = DxcCanvasController.renderPreviewFile(doc.Id);
        System.assertNotEquals(null, first.get('attachmentId'));
        System.assert((Integer) second.get('size') > 0);
        List<Attachment> copies = [SELECT Id, ContentType FROM Attachment WHERE ParentId = :doc.Id];
        System.assertEquals(1, copies.size(), 'the earlier copy is replaced');
        System.assertEquals(second.get('attachmentId'), copies[0].Id);
        System.assertEquals('application/pdf', copies[0].ContentType);
    }

    @IsTest
    static void getLivePreviewRejectsRecordOfWrongObject() {
        Document_Template__c t = template();
        Contact c = new Contact(LastName = 'Wrong');
        insert c;
        try {
            DxcCanvasController.getLivePreview(t.Id, c.Id, new List<String>{ 'Hello {!Account.Name}' });
            System.assert(false, 'expected AuraHandledException for wrong object');
        } catch (AuraHandledException e) {
            System.assert(e.getMessage().contains('Account'), e.getMessage());
        }
    }

    @IsTest
    static void getLivePreviewMergesSectionsHeaderFooterRelatedListsTextsAndReportsHiddenSections() {
        Document_Template__c t = template();
        Account a = new Account(Name = 'Acme & Live', Type = 'Prospect', AnnualRevenue = 1234567);
        insert a;
        insert new Contact(LastName = 'Smith', Email = 'smith@acme.example', AccountId = a.Id);

        List<Document_Template_Section__c> existing = [
            SELECT Id, Name, Type__c, Section_Content__c
            FROM Document_Template_Section__c
            WHERE Document_Template__c = :t.Id
        ];
        Map<String, Document_Template_Section__c> byName = new Map<String, Document_Template_Section__c>();
        for (Document_Template_Section__c s : existing) {
            byName.put(s.Name, s);
        }

        // Update Header, Footer, and First to include merge fields and formatted currency
        byName.get('Header').Section_Content__c = '{"sectionsCount":"1","sectionsContent":[{"value":"<p>HDR {!Account.Name}</p>","indexvar":0}]}';
        byName.get('Footer').Section_Content__c = '{"sectionsCount":"1","sectionsContent":[{"value":"<p>FTR {!Account.Name}</p>","indexvar":0}]}';
        byName.get('First').Section_Content__c = '<p>FIRST {!Account.Name} - {!Account.AnnualRevenue}</p>';

        // Hide Second behind a visibility rule that does not match Prospect
        Rule__c rule = new Rule__c(Rule_Expression__c = 'Condition1');
        insert rule;
        insert new Rule_Condition__c(Name = 'Condition1', Rule__c = rule.Id, Condition_Field__c = 'type', Operator__c = '==', Value__c = 'Customer - Direct');
        byName.get('Second').Section_Visibility_Rule__c = rule.Id;
        update byName.values();

        Document_Template_Section__c related = new Document_Template_Section__c(
            Name = 'Contacts',
            Document_Template__c = t.Id,
            Type__c = 'Related Objects',
            Sequence__c = 2,
            Section_Content__c = JSON.serialize(new Map<String, Object>{
                'mainChildObject' => 'Contact',
                'childObject' => 'Contact',
                'childLookupfieldAPIname' => 'AccountId',
                'tablelistValues' => new List<Object>{ 'Email' },
                'tablelistLabels' => new List<Object>{ 'Email' },
                'subTotal' => new List<Object>(),
                'SerialNumber' => false,
                'displayChart' => false,
                'style' => new Map<String, Object>{
                    'category' => new Map<String, Object>{
                        'backgroundColor' => '#ffffff',
                        'fontcolor' => '#000000',
                        'fontsize' => '12px',
                        'fontfamily' => 'Arial'
                    }
                }
            }),
            Header_Content__c = '<table><tr><th>Email</th></tr></table>'
        );
        insert related;

        List<String> texts = new List<String>{
            'Hello {!Account.Name}\nLine 2 & <tag>',
            'Revenue: {!Account.AnnualRevenue}'
        };

        Test.startTest();
        DxcCanvasController.LivePreview live = DxcCanvasController.getLivePreview(t.Id, a.Id, texts);
        Test.stopTest();

        System.assertEquals('Acme & Live', live.recordLabel);
        System.assert(live.sections.containsKey(byName.get('First').Id), 'visible section should be in sections');
        String firstHtml = live.sections.get(byName.get('First').Id);
        System.assert(firstHtml.contains('Acme &amp; Live') || firstHtml.contains('Acme & Live'), firstHtml);
        System.assert(firstHtml.contains('1,234,567'), 'formatted AnnualRevenue expected in: ' + firstHtml);

        System.assertEquals(false, live.sections.containsKey(byName.get('Second').Id), 'hidden section should not be in sections');
        System.assertEquals(new List<Id>{ byName.get('Second').Id }, live.hiddenSectionIds);

        String relatedHtml = live.sections.get(related.Id);
        System.assert(relatedHtml != null && relatedHtml.startsWith('<table class="tableMainClass">'), relatedHtml);
        System.assert(relatedHtml.contains('smith@acme.example'), relatedHtml);

        System.assert(live.header != null && (live.header.contains('HDR Acme &amp; Live') || live.header.contains('HDR Acme & Live')), live.header);
        System.assert(live.footer != null && (live.footer.contains('FTR Acme &amp; Live') || live.footer.contains('FTR Acme & Live')), live.footer);

        System.assertEquals(2, live.texts.size());
        System.assert(live.texts[0].contains('Hello Acme') && live.texts[0].contains('<br/>Line 2 &amp; &lt;tag&gt;'), live.texts[0]);
        System.assert(live.texts[1].contains('1,234,567'), live.texts[1]);
    }

    @IsTest
    static void getLivePreviewHandlesBulkTextsWithinGovernorLimits() {
        Document_Template__c t = template();
        Account a = new Account(Name = 'Bulk Co');
        insert a;
        List<String> manyTexts = new List<String>();
        for (Integer i = 0; i < 60; i++) {
            manyTexts.add('Item ' + i + ': {!Account.Name}');
        }

        Test.startTest();
        DxcCanvasController.LivePreview live = DxcCanvasController.getLivePreview(t.Id, a.Id, manyTexts);
        Integer queriesUsed = Limits.getQueries();
        Test.stopTest();

        System.assertEquals(60, live.texts.size());
        System.assert(live.texts[0].contains('Item 0: Bulk Co'), live.texts[0]);
        System.assert(live.texts[59].contains('Item 59: Bulk Co'), live.texts[59]);
        System.assert(queriesUsed < Limits.getLimitQueries(), 'expected well within SOQL limits, used: ' + queriesUsed);
    }

    // ----- N1: New template from the canvas -----
    @IsTest
    static void aNewTemplateIsMadeLikeTheClassicDesignerMakesIt() {
        Id newId = DxcCanvasController.createTemplate('  Brand New  ', 'Account', 'a description');
        Document_Template__c t = [SELECT Name, Related_To_Type__c, Description__c, Version_Number__c, Parent_Template__c, External_ID__c, IsActive__c FROM Document_Template__c WHERE Id = :newId];
        System.assertEquals('Brand New', t.Name, 'the name is trimmed');
        System.assertEquals('Account', t.Related_To_Type__c);
        System.assertEquals('a description', t.Description__c);
        System.assertEquals(1, t.Version_Number__c);
        System.assertEquals(newId, t.Parent_Template__c, 'the family of a first version is itself');
        System.assertEquals(newId, t.External_ID__c);
        System.assertEquals(false, t.IsActive__c, 'a new template is a draft until it is activated');
        DxcCanvasController.CanvasData data = DxcCanvasController.getCanvas(newId);
        System.assertEquals(0, data.sections.size(), 'an empty page: sections are added on the canvas');
    }

    @IsTest
    static void aNewTemplateNeedsANameAndAKnownObject() {
        try {
            DxcCanvasController.createTemplate('   ', 'Account', null);
            System.assert(false, 'a blank name must be refused');
        } catch (AuraHandledException e) {
            System.assert(e.getMessage().contains('name'), e.getMessage());
        }
        try {
            DxcCanvasController.createTemplate('Nameless Type', '', null);
            System.assert(false, 'a missing object must be refused');
        } catch (AuraHandledException e) {
            System.assert(e.getMessage().toLowerCase().contains('object'), e.getMessage());
        }
        try {
            DxcCanvasController.createTemplate('Bad Type', 'NoSuchObject__c', null);
            System.assert(false, 'a value that is not allowed by the field must be refused');
        } catch (AuraHandledException e) {
            System.assert(String.isNotBlank(e.getMessage()));
        }
    }

    @IsTest
    static void theNewTemplateDialogOffersTheObjectsTheFieldAllows() {
        List<DxcCanvasController.Choice> options = DxcCanvasController.getRelatedToChoices();
        Set<String> values = new Set<String>();
        for (DxcCanvasController.Choice c : options) {
            values.add(c.value);
            System.assert(!c.label.endsWith('__kav'), 'The label is a readable name: ' + c.label);
        }
        System.assert(values.contains('Account'), 'Account is one of the standard choices: ' + values);
        System.assert(options.size() >= 1);
    }

    @IsTest
    static void canvasTranslationsRoundTripSpecialCharactersAndMatchWordAndSourceTokens() {
        Document_Template__c t = template();
        Document_Template_Section__c sec = [
            SELECT Id, Section_Content__c
            FROM Document_Template_Section__c
            WHERE Document_Template__c = :t.Id AND Name = 'Second'
            LIMIT 1
        ];
        sec.Section_Content__c = '<p>&lt;&lt;ZZHELLO&gt;&gt; / &lt;&lt;Hello&gt;&gt;</p>';
        update sec;
        Account a = new Account(Name = 'Trans Co');
        insert a;

        DxcCanvasController.TranslationRow row = new DxcCanvasController.TranslationRow();
        row.name = 'ZZHELLO';
        row.fieldValue = 'Hello';
        row.translatedValue = 'Namaste & <b> "q"';
        List<DxcCanvasController.TranslationRow> saved =
            DxcCanvasController.saveCanvasTranslations(t.Id, 'fr', JSON.serialize(new List<DxcCanvasController.TranslationRow>{ row }));
        System.assertEquals('Namaste & <b> "q"', saved[0].translatedValue);

        DxcCanvasController.LivePreview live = DxcCanvasController.getLivePreviewForLanguage(
            t.Id, a.Id, new List<String>{ '<<ZZHELLO>>' }, 'fr'
        );
        System.assert(live.sections.get(sec.Id).contains('Namaste &amp; &lt;b&gt; &quot;q&quot;'), live.sections.get(sec.Id));
        System.assert(!live.sections.get(sec.Id).contains('<<ZZHELLO>>'), live.sections.get(sec.Id));
        System.assert(!live.sections.get(sec.Id).contains('<<Hello>>'), live.sections.get(sec.Id));
        System.assert(live.texts[0].contains('Namaste &amp; &lt;b&gt; &quot;q&quot;'), live.texts[0]);
    }

    @IsTest
    static void canvasGetCanvasSucceedsAndLivePreviewReturnsWarningsWithoutChangingHtml() {
        Document_Template__c t = template();
        t.Currency_Settings__c = '{"field":"AccountNumber","fallback":"CAD","style":"country"}';
        update t;
        Document_Template_Section__c sec = [
            SELECT Id, Section_Content__c
            FROM Document_Template_Section__c
            WHERE Document_Template__c = :t.Id AND Name = 'Second'
            LIMIT 1
        ];
        sec.Section_Content__c = '<p>{!Account.AnnualRevenue}</p>';
        update sec;
        Account a = new Account(Name = 'Preview Currency', AccountNumber = 'BAD_ISO', AnnualRevenue = 1250);
        insert a;

        DxCurrencyFormat.multiCurrencyTestOverride = false;
        try {
            DxcCanvasController.CanvasData canvasData = DxcCanvasController.getCanvas(t.Id);
            System.assertEquals(t.Name, canvasData.template.name);

            DxcCanvasController.LivePreview live = DxcCanvasController.getLivePreviewForLanguage(t.Id, a.Id, null, null);
            System.assert(live.sections.get(sec.Id).contains('C$1,250<'), live.sections.get(sec.Id));
            System.assertNotEquals(null, live.warnings);
            System.assert(!live.warnings.isEmpty(), 'Invalid currency field value should surface in LivePreview.warnings');
        } finally {
            DxCurrencyFormat.multiCurrencyTestOverride = null;
            DxCurrencyFormat.clearWarnings();
        }
    }

    @IsTest
    static void livePreviewRaisesMixedCurrencyChartWarningForDynamicTableWhenMultiCurrencyAvailable() {
        if (!UserInfo.isMultiCurrencyOrganization()) {
            return;
        }
        List<SObject> activeCurrencies = Database.query('SELECT IsoCode FROM CurrencyType WHERE IsActive = true ORDER BY IsoCode');
        if (activeCurrencies.size() < 2) {
            return;
        }
        String codeA = String.valueOf(activeCurrencies[0].get('IsoCode'));
        String codeB = String.valueOf(activeCurrencies[1].get('IsoCode'));

        Account acc = new Account(Name = 'Mixed Chart Preview');
        insert acc;
        Opportunity opp1 = new Opportunity(AccountId = acc.Id, Name = 'Deal A', StageName = 'Prospecting', CloseDate = Date.today().addDays(1), Amount = 100);
        opp1.put('CurrencyIsoCode', codeA);
        Opportunity opp2 = new Opportunity(AccountId = acc.Id, Name = 'Deal B', StageName = 'Qualification', CloseDate = Date.today().addDays(2), Amount = 200);
        opp2.put('CurrencyIsoCode', codeB);
        insert new List<Opportunity>{ opp1, opp2 };

        Document_Template__c t = template();
        String tableHtml = '<table><tbody><tr data-rowvalue="1"><td>{!Opportunity.Name}</td><td>{!Opportunity.Amount}</td></tr></tbody></table>';
        String tableDetails = JSON.serialize(new Map<String, Object>{
            'dxTableV1' => new Map<String, Object>{
                'version' => 1,
                'repeat' => new Map<String, Object>{
                    'enabled' => true,
                    'relationship' => 'Opportunities',
                    'templateRowId' => 'row1',
                    'sortField' => 'Name',
                    'sortDirection' => 'ASC'
                }
            },
            'dxChartV1' => new Map<String, Object>{
                'version' => 1,
                'enabled' => true,
                'type' => 'verticalBar',
                'title' => 'Mixed Deals',
                'categoryField' => 'StageName',
                'series' => new List<Object>{
                    new Map<String, Object>{ 'field' => 'Amount', 'label' => 'Amount' }
                }
            }
        });
        Document_Template_Section__c tableSec = new Document_Template_Section__c(
            Name = 'Mixed Table',
            Document_Template__c = t.Id,
            Type__c = 'Table',
            Sequence__c = 2,
            Section_Content__c = tableHtml,
            Section_Details__c = tableDetails
        );
        insert tableSec;

        DxcCanvasController.LivePreview live = DxcCanvasController.getLivePreviewForLanguage(t.Id, acc.Id, null, null);
        System.assertNotEquals(null, live.warnings);
        System.assert(live.warnings.contains('Mixed currencies in chart rows; chart omitted.'), 'Expected mixed currency chart warning: ' + live.warnings);
        System.assert(!live.sections.get(tableSec.Id).contains('Mixed Deals'), 'Mixed-currency chart should be omitted');
    }

    @IsTest
    static void livePreviewAndCreatePreviewResolveCurrencyTokensInSectionsBandsTextsAndEmptyTemplates() {
        Document_Template__c t = template();
        t.Currency_Settings__c = '{"field":"AccountNumber","fallback":"EUR","style":"country"}';
        update t;

        Account a = new Account(Name = 'Canvas Currency Co', AccountNumber = 'cad', AnnualRevenue = 2500);
        insert a;

        List<Document_Template_Section__c> existing = [
            SELECT Id, Name, Type__c, Section_Content__c
            FROM Document_Template_Section__c
            WHERE Document_Template__c = :t.Id
        ];
        Map<String, Document_Template_Section__c> byName = new Map<String, Document_Template_Section__c>();
        for (Document_Template_Section__c s : existing) {
            byName.put(s.Name, s);
        }
        // Currency-only sections (no {!Account.*} fields)
        byName.get('Header').Section_Content__c = '{"sectionsCount":"1","sectionsContent":[{"value":"<p>{!Currency.Code}:{!Currency.Symbol}</p>","indexvar":0}]}';
        byName.get('Footer').Section_Content__c = '{"sectionsCount":"1","sectionsContent":[{"value":"<p>{!currency.symbol} {!currency.code}</p>","indexvar":0}]}';
        byName.get('First').Section_Content__c = '<p>{!Currency.Code}|{!Currency.Symbol}</p>';
        byName.get('Second').Section_Content__c = '<p>&lt;&lt;CUR&gt;&gt;</p>';
        update byName.values();

        DxcCanvasController.TranslationRow tr = new DxcCanvasController.TranslationRow();
        tr.name = 'CUR';
        tr.fieldValue = 'CUR';
        tr.translatedValue = 'Sym {!Currency.Symbol} Code {!Currency.Code}';
        DxcCanvasController.saveCanvasTranslations(t.Id, 'fr', JSON.serialize(new List<DxcCanvasController.TranslationRow>{ tr }));

        DxCurrencyFormat.multiCurrencyTestOverride = false;
        try {
            DxcCanvasController.LivePreview live = DxcCanvasController.getLivePreviewForLanguage(
                t.Id,
                a.Id,
                new List<String>{ 'Text {!Currency.Code} ({! Currency . Symbol })' },
                'fr'
            );
            System.assert(live.header.contains('CAD:C$'), live.header);
            System.assert(!live.header.contains('{!Currency.'), live.header);
            System.assert(live.footer.contains('C$ CAD'), live.footer);
            System.assert(live.sections.get(byName.get('First').Id).contains('CAD|C$'), live.sections.get(byName.get('First').Id));
            System.assert(live.sections.get(byName.get('Second').Id).contains('Sym C$ Code CAD'), live.sections.get(byName.get('Second').Id));
            System.assertEquals(1, live.texts.size());
            System.assert(live.texts[0].contains('Text CAD (C$)'), live.texts[0]);

            // Create PDF preview with freeform text block and pinned item containing Currency tokens
            String payload = JSON.serialize(new Map<String, Object>{
                'blocks' => new List<Object>{
                    new Map<String, Object>{ 'key' => 'b1', 'sectionId' => null, 'text' => 'Block {!Currency.Code} {!Currency.Symbol}', 'newPage' => false },
                    new Map<String, Object>{ 'key' => 'b2', 'sectionId' => byName.get('First').Id, 'text' => null, 'newPage' => false }
                },
                'pinned' => new List<Object>{
                    new Map<String, Object>{ 'key' => 'p1', 'text' => 'Pin {!Currency.Symbol}', 'xMm' => 10, 'yMm' => 10, 'widthMm' => 30, 'attach' => 'first', 'blockKey' => null }
                }
            });
            Id docId = DxcCanvasController.createPreviewForLanguage(t.Id, a.Id, payload, 'fr');
            Document__c doc = [SELECT Document_Body__c, Document_Content__c FROM Document__c WHERE Id = :docId];
            System.assert(doc.Document_Body__c.contains('Pin C$'), doc.Document_Body__c);
            System.assert(doc.Document_Body__c.contains('Block CAD C$'), doc.Document_Body__c);
            System.assert(doc.Document_Body__c.contains('CAD|C$'), doc.Document_Body__c);
            System.assert(doc.Document_Content__c.contains('CAD:C$'), doc.Document_Content__c);

            // Template with NO saved sections: texts batch still resolves Currency tokens
            Document_Template__c emptyTpl = new Document_Template__c(
                Name = 'Empty Canvas Template',
                Related_To_Type__c = 'Account',
                Currency_Settings__c = '{"field":"","fallback":"INR","style":"symbol"}'
            );
            insert emptyTpl;
            DxcCanvasController.LivePreview emptyLive = DxcCanvasController.getLivePreview(
                emptyTpl.Id,
                a.Id,
                new List<String>{ 'Freeform {!Currency.Code} {!Currency.Symbol}' }
            );
            System.assertEquals(1, emptyLive.texts.size());
            System.assert(emptyLive.texts[0].contains('Freeform INR ₹'), emptyLive.texts[0]);
            System.assert(!emptyLive.texts[0].contains('{!Currency.'), emptyLive.texts[0]);
        } finally {
            DxCurrencyFormat.multiCurrencyTestOverride = null;
        }
    }

    // Salesforce tidies stored rich text (adds link targets, closes tags), so check the parts.
    private static void assertKeepsFormatting(String value) {
        for (String part : new List<String>{ '<b>Bonjour</b>', 'href="https://example.com"', '>link</a>', 'src="/img.png"', '{!Account.Name}' }) {
            System.assert(value.contains(part), 'Lost ' + part + ' in ' + value);
        }
    }

    @IsTest
    static void canvasTranslationsPreserveRichTextHtmlAndKeepPlainEscaping() {
        Document_Template__c t = template();
        String richHtml = '<p><b>Bonjour</b> <a href="https://example.com">link</a> <img src="/img.png"/> {!Account.Name}</p>';
        insert new List<Translator__c>{
            new Translator__c(Name = 'A_Rich', DocumentTemplate__c = t.Id, DxCPQ__FieldValue__c = 'A_Rich', Language__c = 'fr', Translated_Value__c = richHtml),
            new Translator__c(Name = 'B_Plain', DocumentTemplate__c = t.Id, DxCPQ__FieldValue__c = 'B_Plain', Language__c = 'fr', Translated_Value__c = 'Plain &amp; &lt;text&gt;')
        };

        List<DxcCanvasController.TranslationRow> loaded = DxcCanvasController.getCanvasTranslations(t.Id, 'fr');
        System.assertEquals(2, loaded.size());
        System.assertEquals(true, loaded[0].isRichText);
        assertKeepsFormatting(loaded[0].translatedValue);
        System.assertEquals(false, loaded[1].isRichText);
        System.assertEquals('Plain & <text>', loaded[1].translatedValue);

        List<DxcCanvasController.TranslationRow> saved = DxcCanvasController.saveCanvasTranslations(t.Id, 'fr', JSON.serialize(loaded));
        assertKeepsFormatting(saved[0].translatedValue);
        System.assertEquals('Plain & <text>', saved[1].translatedValue);

        Map<String, Translator__c> stored = new Map<String, Translator__c>();
        for (Translator__c rec : [SELECT DxCPQ__FieldValue__c, Translated_Value__c FROM Translator__c WHERE DocumentTemplate__c = :t.Id AND Language__c = 'fr']) {
            stored.put(rec.DxCPQ__FieldValue__c, rec);
        }
        assertKeepsFormatting(stored.get('A_Rich').Translated_Value__c);
        System.assertEquals('Plain &amp; &lt;text&gt;', stored.get('B_Plain').Translated_Value__c);
    }

    @IsTest
    static void importCanvasTranslationsImportsMultipleLanguagesWithoutOverwritingUnlistedRows() {
        Document_Template__c t = template();
        insert new List<Translator__c>{
            new Translator__c(Name = 'KeepEn', DocumentTemplate__c = t.Id, DxCPQ__FieldValue__c = 'KeepEn', Language__c = 'en_US', Translated_Value__c = 'Stay EN'),
            new Translator__c(Name = 'Greeting', DocumentTemplate__c = t.Id, DxCPQ__FieldValue__c = 'Greeting', Language__c = 'en_US', Translated_Value__c = 'Old EN'),
            new Translator__c(Name = 'KeepFr', DocumentTemplate__c = t.Id, DxCPQ__FieldValue__c = 'KeepFr', Language__c = 'fr', Translated_Value__c = 'Stay FR'),
            new Translator__c(Name = 'Greeting', DocumentTemplate__c = t.Id, DxCPQ__FieldValue__c = 'Greeting', Language__c = 'fr', Translated_Value__c = 'Old FR'),
            new Translator__c(Name = 'KeepDe', DocumentTemplate__c = t.Id, DxCPQ__FieldValue__c = 'KeepDe', Language__c = 'de', Translated_Value__c = 'Stay DE')
        };

        List<DxcCanvasController.TranslationRow> payload = new List<DxcCanvasController.TranslationRow>();
        DxcCanvasController.TranslationRow r1 = new DxcCanvasController.TranslationRow();
        r1.language = 'en_US';
        r1.name = 'Greeting';
        r1.fieldValue = 'Greeting';
        r1.translatedValue = '<b>Hi</b>';
        r1.isRichText = true;
        payload.add(r1);

        DxcCanvasController.TranslationRow r2 = new DxcCanvasController.TranslationRow();
        r2.language = 'en_US';
        r2.name = 'NewEn';
        r2.fieldValue = 'NewEn';
        r2.translatedValue = 'Added';
        r2.isRichText = false;
        payload.add(r2);

        DxcCanvasController.TranslationRow r3 = new DxcCanvasController.TranslationRow();
        r3.language = 'fr';
        r3.name = 'Greeting';
        r3.fieldValue = 'Greeting';
        r3.translatedValue = 'Salut & "bonjour"';
        r3.isRichText = false;
        payload.add(r3);

        Map<String, Integer> counts = DxcCanvasController.importCanvasTranslations(t.Id, JSON.serialize(payload));
        System.assertEquals(2, counts.get('en_US'));
        System.assertEquals(1, counts.get('fr'));

        Map<String, String> byKey = new Map<String, String>();
        for (Translator__c rec : [SELECT Language__c, DxCPQ__FieldValue__c, Translated_Value__c FROM Translator__c WHERE DocumentTemplate__c = :t.Id]) {
            byKey.put(rec.Language__c + ':' + rec.DxCPQ__FieldValue__c, rec.Translated_Value__c);
        }
        System.assertEquals('Stay EN', byKey.get('en_US:KeepEn'));
        System.assertEquals('<b>Hi</b>', byKey.get('en_US:Greeting'));
        System.assertEquals('Added', byKey.get('en_US:NewEn'));
        System.assertEquals('Stay FR', byKey.get('fr:KeepFr'));
        System.assertEquals('Salut &amp; &quot;bonjour&quot;', byKey.get('fr:Greeting'));
        System.assertEquals('Stay DE', byKey.get('de:KeepDe'));

        try {
            DxcCanvasController.importCanvasTranslations(t.Id, JSON.serialize(new List<DxcCanvasController.TranslationRow>{ r1, r1 }));
            System.assert(false, 'expected AuraHandledException for duplicate row in same language');
        } catch (AuraHandledException e) {
            System.assert(String.isNotBlank(e.getMessage()));
        }
    }
}
