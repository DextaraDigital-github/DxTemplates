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
}
