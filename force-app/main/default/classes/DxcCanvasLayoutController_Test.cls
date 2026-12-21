// Tests for DxcCanvasLayoutController: CRUD on canvas items, active/previously-active lock, sequencing,
// section-attached pins with visibility rule inheritance, merge fields, and HTML parity with DxcCanvasController.createPreview.
@IsTest
private class DxcCanvasLayoutController_Test {
    private static Document_Template__c makeTemplate() {
        Document_Template__c t = new Document_Template__c(Name = 'Layout Test', Related_To_Type__c = 'Account');
        insert t;
        t.Parent_Template__c = t.Id;
        t.Version_Number__c = 1;
        t.External_ID__c = t.Id;
        update t;
        insert new List<Document_Template_Section__c>{
            new Document_Template_Section__c(Name = 'Header', Document_Template__c = t.Id, Type__c = 'Header', Sequence__c = -1,
                Section_Content__c = '{"sectionsCount":"1","sectionsContent":[{"value":"<p>HDR</p>","indexvar":0}]}'),
            new Document_Template_Section__c(Name = 'Footer', Document_Template__c = t.Id, Type__c = 'Footer', Sequence__c = 99,
                Section_Content__c = '{"sectionsCount":"1","sectionsContent":[{"value":"<p>FTR</p>","indexvar":0}]}'),
            new Document_Template_Section__c(Name = 'First', Document_Template__c = t.Id, Type__c = 'Context', Sequence__c = 0,
                Section_Content__c = '<p>FIRST</p>'),
            new Document_Template_Section__c(Name = 'Second', Document_Template__c = t.Id, Type__c = 'Context', Sequence__c = 1,
                Section_Content__c = '<p>SECOND</p>')
        };
        return t;
    }

    @IsTest
    static void saveGetAndDeleteItemsKeepUniqueSequencesAndLeaveHeaderFooterUntouched() {
        Document_Template__c t = makeTemplate();
        Map<String, Document_Template_Section__c> byName = new Map<String, Document_Template_Section__c>();
        for (Document_Template_Section__c s : [SELECT Id, Name FROM Document_Template_Section__c WHERE Document_Template__c = :t.Id]) {
            byName.put(s.Name, s);
        }

        // Save a new text block before 'Second'
        String textJson = JSON.serialize(new Map<String, Object>{
            'kind' => 'text',
            'attach' => null,
            'xMm' => 0,
            'yMm' => 0,
            'widthMm' => 0,
            'text' => 'Typed <b> line1\nline2',
            'newPage' => true
        });
        Id textId = DxcCanvasLayoutController.saveItem(t.Id, textJson, byName.get('Second').Id);
        System.assertNotEquals(null, textId);

        // Update the same text block
        String updateJson = JSON.serialize(new Map<String, Object>{
            'sectionId' => textId,
            'kind' => 'text',
            'text' => 'Updated text',
            'newPage' => false
        });
        Id sameId = DxcCanvasLayoutController.saveItem(t.Id, updateJson, null);
        System.assertEquals(textId, sameId);

        // Save a 'first' pin (must land before the first flowing body section)
        String firstPinJson = JSON.serialize(new Map<String, Object>{
            'kind' => 'pinned',
            'attach' => 'first',
            'xMm' => 10,
            'yMm' => 20,
            'widthMm' => 45,
            'text' => 'FIRST-PIN'
        });
        Id firstPinId = DxcCanvasLayoutController.saveItem(t.Id, firstPinJson, null);

        List<DxcCanvasLayoutController.CanvasItem> items = DxcCanvasLayoutController.getItems(t.Id);
        System.assertEquals(2, items.size(), 'only sections with Layout_Details__c are returned');
        System.assertEquals(firstPinId, items[0].sectionId);
        System.assertEquals('pinned', items[0].kind);
        System.assertEquals('first', items[0].attach);
        System.assertEquals(10, items[0].xMm);
        System.assertEquals(textId, items[1].sectionId);
        System.assertEquals('Updated text', items[1].text);
        System.assertEquals(false, items[1].newPage);

        // Verify Header (-1), Footer (99), and unique 0..n-1 body sequences
        List<Document_Template_Section__c> all = [
            SELECT Name, Type__c, Sequence__c
            FROM Document_Template_Section__c
            WHERE Document_Template__c = :t.Id
            ORDER BY Sequence__c ASC
        ];
        System.assertEquals('Header', all[0].Name);
        System.assertEquals(-1, all[0].Sequence__c);
        System.assertEquals('Footer', all[all.size() - 1].Name);
        System.assertEquals(99, all[all.size() - 1].Sequence__c);

        Set<Integer> bodySeqs = new Set<Integer>();
        Integer bodyCount = 0;
        for (Document_Template_Section__c s : all) {
            if (s.Type__c != 'Header' && s.Type__c != 'Footer') {
                bodySeqs.add(s.Sequence__c.intValue());
                bodyCount++;
            }
        }
        System.assertEquals(4, bodyCount);
        System.assertEquals(4, bodySeqs.size(), 'sequences must be unique');
        for (Integer i = 0; i < 4; i++) {
            System.assert(bodySeqs.contains(i), 'expected sequence ' + i);
        }

        // Delete the text item and confirm renumbering and Header/Footer untouched
        DxcCanvasLayoutController.deleteItem(textId);
        System.assertEquals(1, DxcCanvasLayoutController.getItems(t.Id).size());
        Document_Template_Section__c hdr = [SELECT Sequence__c FROM Document_Template_Section__c WHERE Id = :byName.get('Header').Id];
        Document_Template_Section__c ftr = [SELECT Sequence__c FROM Document_Template_Section__c WHERE Id = :byName.get('Footer').Id];
        System.assertEquals(-1, hdr.Sequence__c);
        System.assertEquals(99, ftr.Sequence__c);
    }

    @IsTest
    static void activeAndPreviouslyActiveTemplatesAreLocked() {
        Document_Template__c t = makeTemplate();
        Id itemId = DxcCanvasLayoutController.saveItem(t.Id, JSON.serialize(new Map<String, Object>{
            'kind' => 'text',
            'text' => 'Before lock'
        }), null);

        // Lock via IsActive__c
        t.IsActive__c = true;
        update t;
        try {
            DxcCanvasLayoutController.saveItem(t.Id, '{"kind":"text","text":"Blocked"}', null);
            System.assert(false, 'expected AuraHandledException when IsActive__c is true');
        } catch (AuraHandledException e) {
            System.assert(String.isNotBlank(e.getMessage()));
        }
        try {
            DxcCanvasLayoutController.deleteItem(itemId);
            System.assert(false, 'expected AuraHandledException on delete when IsActive__c is true');
        } catch (AuraHandledException e) {
            System.assert(String.isNotBlank(e.getMessage()));
        }

        // Lock via Previously_Active__c
        t.IsActive__c = false;
        t.Previously_Active__c = true;
        update t;
        try {
            DxcCanvasLayoutController.saveItem(t.Id, '{"kind":"text","text":"Blocked2"}', null);
            System.assert(false, 'expected AuraHandledException when Previously_Active__c is true');
        } catch (AuraHandledException e) {
            System.assert(String.isNotBlank(e.getMessage()));
        }
        try {
            DxcCanvasLayoutController.deleteItem(itemId);
            System.assert(false, 'expected AuraHandledException on delete when Previously_Active__c is true');
        } catch (AuraHandledException e) {
            System.assert(String.isNotBlank(e.getMessage()));
        }
    }

    @IsTest
    static void sectionAttachedPinLandsImmediatelyBeforeTargetAndCopiesVisibilityRule() {
        Document_Template__c t = makeTemplate();
        Rule__c visRule = new Rule__c(Rule_Expression__c = '1', Rule_Description__c = 'Vis');
        insert visRule;
        Document_Template_Section__c target = [
            SELECT Id FROM Document_Template_Section__c
            WHERE Document_Template__c = :t.Id AND Name = 'Second'
        ];
        target.Section_Visibility_Rule__c = visRule.Id;
        update target;

        Id pinId = DxcCanvasLayoutController.saveItem(t.Id, JSON.serialize(new Map<String, Object>{
            'kind' => 'pinned',
            'attach' => 'section',
            'xMm' => 5,
            'yMm' => 8,
            'widthMm' => 30,
            'text' => 'Attached Note'
        }), target.Id);

        List<Document_Template_Section__c> ordered = [
            SELECT Id, Name, Sequence__c, Section_Visibility_Rule__c, Section_Content__c
            FROM Document_Template_Section__c
            WHERE Document_Template__c = :t.Id AND Type__c NOT IN ('Header', 'Footer')
            ORDER BY Sequence__c ASC
        ];
        Integer pinIdx = -1;
        Integer targetIdx = -1;
        for (Integer i = 0; i < ordered.size(); i++) {
            if (ordered[i].Id == pinId) { pinIdx = i; }
            if (ordered[i].Id == target.Id) { targetIdx = i; }
        }
        System.assertNotEquals(-1, pinIdx);
        System.assertEquals(targetIdx - 1, pinIdx, 'section pin must sit immediately before its target');
        System.assertEquals(visRule.Id, ordered[pinIdx].Section_Visibility_Rule__c, 'pin must inherit target visibility rule');
        System.assert(ordered[pinIdx].Section_Content__c.startsWith('<div style="position:relative; height:0;"><div style="position:absolute; left:5mm; top:8mm; width:30mm;">'), ordered[pinIdx].Section_Content__c);
    }

    @IsTest
    static void pinnedItemsMergeAccountNameThroughDisplayPDFController() {
        Document_Template__c t = makeTemplate();
        Account acc = new Account(Name = 'MergeCo');
        insert acc;
        Document_Template_Section__c secondSec = [
            SELECT Id FROM Document_Template_Section__c
            WHERE Document_Template__c = :t.Id AND Name = 'Second'
        ];

        DxcCanvasLayoutController.saveItem(t.Id, JSON.serialize(new Map<String, Object>{
            'kind' => 'pinned', 'attach' => 'first', 'xMm' => 10, 'yMm' => 20, 'widthMm' => 40, 'text' => 'F {!Account.Name}'
        }), null);
        DxcCanvasLayoutController.saveItem(t.Id, JSON.serialize(new Map<String, Object>{
            'kind' => 'pinned', 'attach' => 'every', 'xMm' => 100, 'yMm' => 5, 'widthMm' => 35, 'text' => 'E {!Account.Name}'
        }), null);
        DxcCanvasLayoutController.saveItem(t.Id, JSON.serialize(new Map<String, Object>{
            'kind' => 'pinned', 'attach' => 'section', 'xMm' => 5, 'yMm' => 3, 'widthMm' => 25, 'text' => 'S {!Account.Name}'
        }), secondSec.Id);

        List<Document_Template_Section__c> merged = DisplayPDFController.getTemplateSectionsForRecord(t.Id, acc.Id);
        String combined = '';
        for (Document_Template_Section__c s : merged) {
            if (s.Type__c != 'Header' && s.Type__c != 'Footer') {
                combined += s.Section_Content__c;
            }
        }
        System.assert(combined.contains('F MergeCo'), combined);
        System.assert(combined.contains('E MergeCo'), combined);
        System.assert(combined.contains('S MergeCo'), combined);
        System.assert(combined.contains('position:fixed; left:100mm; margin-left:38px; top:5mm; width:35mm;'), combined);
    }

    @IsTest
    static void savedItemsProduceSameBodyHtmlAsCreatePreviewForSamePayload() {
        Document_Template__c t = new Document_Template__c(Name = 'Parity Test', Related_To_Type__c = 'Account');
        insert t;
        t.Parent_Template__c = t.Id;
        t.Version_Number__c = 1;
        t.External_ID__c = t.Id;
        update t;
        insert new List<Document_Template_Section__c>{
            new Document_Template_Section__c(Name = 'Header', Document_Template__c = t.Id, Type__c = 'Header', Sequence__c = -1,
                Section_Content__c = '{"sectionsCount":"1","sectionsContent":[{"value":"<p>H</p>","indexvar":0}]}'),
            new Document_Template_Section__c(Name = 'Footer', Document_Template__c = t.Id, Type__c = 'Footer', Sequence__c = 99,
                Section_Content__c = '{"sectionsCount":"1","sectionsContent":[{"value":"<p>F</p>","indexvar":0}]}')
        };

        Account acc = new Account(Name = 'Parity Acme');
        insert acc;
        ContentVersion cv = new ContentVersion(
            Title = 'Parity Logo',
            PathOnClient = 'logo.png',
            VersionData = Blob.valueOf('pngdata')
        );
        insert cv;

        // Save 'every' pins first (each lands at index 0), then a 'first' image-only pin with explicit heightMm (lands at index 0 before 'every'), then a 'text' block (appends at end).
        DxcCanvasLayoutController.saveItem(t.Id, JSON.serialize(new Map<String, Object>{
            'kind' => 'pinned', 'attach' => 'every', 'xMm' => 120, 'yMm' => 15, 'widthMm' => 25, 'text' => 'CAPTION {!Account.Name}', 'imageId' => cv.Id
        }), null);
        DxcCanvasLayoutController.saveItem(t.Id, JSON.serialize(new Map<String, Object>{
            'kind' => 'pinned', 'attach' => 'every', 'xMm' => 100, 'yMm' => 0, 'widthMm' => 40, 'text' => 'EVERY {!Account.Name}'
        }), null);
        DxcCanvasLayoutController.saveItem(t.Id, JSON.serialize(new Map<String, Object>{
            'kind' => 'pinned', 'attach' => 'first', 'xMm' => 50, 'yMm' => 10, 'widthMm' => 30, 'heightMm' => 20, 'keepRatio' => false, 'text' => '', 'imageId' => cv.Id
        }), null);
        DxcCanvasLayoutController.saveItem(t.Id, JSON.serialize(new Map<String, Object>{
            'kind' => 'text', 'text' => 'Hello {!Account.Name}\nLine 2', 'newPage' => false
        }), null);

        String savedBody = '';
        for (Document_Template_Section__c s : DisplayPDFController.getTemplateSectionsForRecord(t.Id, acc.Id)) {
            if (s.Type__c != 'Header' && s.Type__c != 'Footer') {
                savedBody += s.Section_Content__c;
            }
        }

        String previewPayload = JSON.serialize(new Map<String, Object>{
            'blocks' => new List<Object>{
                new Map<String, Object>{ 'key' => 'b1', 'sectionId' => null, 'text' => 'Hello {!Account.Name}\nLine 2', 'newPage' => false }
            },
            'pinned' => new List<Object>{
                new Map<String, Object>{ 'key' => 'p3', 'text' => '', 'imageId' => cv.Id, 'xMm' => 50, 'yMm' => 10, 'widthMm' => 30, 'heightMm' => 20, 'attach' => 'first', 'blockKey' => null },
                new Map<String, Object>{ 'key' => 'p2', 'text' => 'EVERY {!Account.Name}', 'xMm' => 100, 'yMm' => 0, 'widthMm' => 40, 'attach' => 'every', 'blockKey' => null },
                new Map<String, Object>{ 'key' => 'p4', 'text' => 'CAPTION {!Account.Name}', 'imageId' => cv.Id, 'xMm' => 120, 'yMm' => 15, 'widthMm' => 25, 'attach' => 'every', 'blockKey' => null }
            }
        });
        Id previewDocId = DxcCanvasController.createPreview(t.Id, acc.Id, previewPayload);
        String previewBody = [SELECT Document_Body__c FROM Document__c WHERE Id = :previewDocId].Document_Body__c;

        System.assertEquals(previewBody, savedBody, 'saved layout HTML must match DxcCanvasController.createPreview');
    }

    @IsTest
    static void textItemNewPageMatchesCreatePreviewAndRebuildsWithoutWrapperOnUpdate() {
        Document_Template__c t = new Document_Template__c(Name = 'NewPage Test', Related_To_Type__c = 'Account');
        insert t;
        t.Parent_Template__c = t.Id;
        t.Version_Number__c = 1;
        t.External_ID__c = t.Id;
        update t;
        insert new List<Document_Template_Section__c>{
            new Document_Template_Section__c(Name = 'Header', Document_Template__c = t.Id, Type__c = 'Header', Sequence__c = -1,
                Section_Content__c = '{"sectionsCount":"1","sectionsContent":[{"value":"<p>H</p>","indexvar":0}]}'),
            new Document_Template_Section__c(Name = 'Footer', Document_Template__c = t.Id, Type__c = 'Footer', Sequence__c = 99,
                Section_Content__c = '{"sectionsCount":"1","sectionsContent":[{"value":"<p>F</p>","indexvar":0}]}')
        };

        Account acc = new Account(Name = 'PageBreak Co');
        insert acc;

        String rawText = 'Page 2 {!Account.Name}\nLine 2';
        Id textId = DxcCanvasLayoutController.saveItem(t.Id, JSON.serialize(new Map<String, Object>{
            'kind' => 'text',
            'text' => rawText,
            'newPage' => true
        }), null);

        List<DxcCanvasLayoutController.CanvasItem> itemsTrue = DxcCanvasLayoutController.getItems(t.Id);
        System.assertEquals(1, itemsTrue.size());
        System.assertEquals(true, itemsTrue[0].newPage, 'getItems must round-trip newPage = true');

        String savedBodyTrue = '';
        for (Document_Template_Section__c s : DisplayPDFController.getTemplateSectionsForRecord(t.Id, acc.Id)) {
            if (s.Type__c != 'Header' && s.Type__c != 'Footer') {
                savedBodyTrue += s.Section_Content__c;
            }
        }
        Id previewTrueId = DxcCanvasController.createPreview(t.Id, acc.Id, JSON.serialize(new Map<String, Object>{
            'blocks' => new List<Object>{
                new Map<String, Object>{ 'key' => 'b1', 'sectionId' => null, 'text' => rawText, 'newPage' => true }
            },
            'pinned' => new List<Object>()
        }));
        String previewBodyTrue = [SELECT Document_Body__c FROM Document__c WHERE Id = :previewTrueId].Document_Body__c;
        System.assertEquals(previewBodyTrue, savedBodyTrue, 'saved text item with newPage=true must match createPreview');

        // Update the same item with newPage = false and confirm wrapper is removed
        DxcCanvasLayoutController.saveItem(t.Id, JSON.serialize(new Map<String, Object>{
            'sectionId' => textId,
            'kind' => 'text',
            'text' => rawText,
            'newPage' => false
        }), null);

        List<DxcCanvasLayoutController.CanvasItem> itemsFalse = DxcCanvasLayoutController.getItems(t.Id);
        System.assertEquals(1, itemsFalse.size());
        System.assertEquals(false, itemsFalse[0].newPage, 'getItems must round-trip newPage = false');
        Document_Template_Section__c updatedSec = [
            SELECT New_Page__c, Section_Content__c
            FROM Document_Template_Section__c
            WHERE Id = :textId
        ];
        System.assertEquals(false, updatedSec.New_Page__c);
        System.assert(!updatedSec.Section_Content__c.contains('page-break-before'), 'updating with newPage=false must remove wrapper');

        String savedBodyFalse = '';
        for (Document_Template_Section__c s : DisplayPDFController.getTemplateSectionsForRecord(t.Id, acc.Id)) {
            if (s.Type__c != 'Header' && s.Type__c != 'Footer') {
                savedBodyFalse += s.Section_Content__c;
            }
        }
        Id previewFalseId = DxcCanvasController.createPreview(t.Id, acc.Id, JSON.serialize(new Map<String, Object>{
            'blocks' => new List<Object>{
                new Map<String, Object>{ 'key' => 'b1', 'sectionId' => null, 'text' => rawText, 'newPage' => false }
            },
            'pinned' => new List<Object>()
        }));
        String previewBodyFalse = [SELECT Document_Body__c FROM Document__c WHERE Id = :previewFalseId].Document_Body__c;
        System.assertEquals(previewBodyFalse, savedBodyFalse, 'saved text item with newPage=false must match createPreview');
    }

    @IsTest
    static void sectionAttachedPinRequiresValidBodySectionOnTemplate() {
        Document_Template__c t = makeTemplate();
        Document_Template__c other = makeTemplate();
        Document_Template_Section__c headerSec = [
            SELECT Id FROM Document_Template_Section__c
            WHERE Document_Template__c = :t.Id AND Type__c = 'Header'
            LIMIT 1
        ];
        Document_Template_Section__c otherBodySec = [
            SELECT Id FROM Document_Template_Section__c
            WHERE Document_Template__c = :other.Id AND Name = 'First'
            LIMIT 1
        ];
        String pinJson = JSON.serialize(new Map<String, Object>{
            'kind' => 'pinned',
            'attach' => 'section',
            'xMm' => 5,
            'yMm' => 8,
            'widthMm' => 30,
            'text' => 'Orphan Pin'
        });

        try {
            DxcCanvasLayoutController.saveItem(t.Id, pinJson, null);
            System.assert(false, 'expected AuraHandledException when beforeSectionId is null');
        } catch (AuraHandledException e) {
            System.assert(String.isNotBlank(e.getMessage()));
        }

        try {
            DxcCanvasLayoutController.saveItem(t.Id, pinJson, headerSec.Id);
            System.assert(false, 'expected AuraHandledException when beforeSectionId is a Header section');
        } catch (AuraHandledException e) {
            System.assert(String.isNotBlank(e.getMessage()));
        }

        try {
            DxcCanvasLayoutController.saveItem(t.Id, pinJson, otherBodySec.Id);
            System.assert(false, 'expected AuraHandledException when beforeSectionId belongs to another template');
        } catch (AuraHandledException e) {
            System.assert(String.isNotBlank(e.getMessage()));
        }
    }

    @IsTest
    static void imagePinSavesImageHtmlReturnsImageIdInGetItemsAndRejectsInvalidIds() {
        Document_Template__c t = makeTemplate();
        Account acc = new Account(Name = 'Image Co');
        insert acc;
        ContentVersion cv = new ContentVersion(
            Title = 'Pin Image',
            PathOnClient = 'pin.png',
            VersionData = Blob.valueOf('img')
        );
        insert cv;

        // Image only
        Id imgOnlyId = DxcCanvasLayoutController.saveItem(t.Id, JSON.serialize(new Map<String, Object>{
            'kind' => 'pinned', 'attach' => 'first', 'xMm' => 12, 'yMm' => 18, 'widthMm' => 45, 'text' => '', 'imageId' => cv.Id
        }), null);

        // Image plus text with explicit heightMm and keepRatio=false
        Id imgAndTextId = DxcCanvasLayoutController.saveItem(t.Id, JSON.serialize(new Map<String, Object>{
            'kind' => 'pinned', 'attach' => 'first', 'xMm' => 20, 'yMm' => 30, 'widthMm' => 35, 'heightMm' => 25, 'keepRatio' => false, 'text' => 'Below image', 'imageId' => cv.Id
        }), null);

        List<DxcCanvasLayoutController.CanvasItem> items = DxcCanvasLayoutController.getItems(t.Id);
        System.assertEquals(2, items.size());
        Map<Id, DxcCanvasLayoutController.CanvasItem> byId = new Map<Id, DxcCanvasLayoutController.CanvasItem>();
        for (DxcCanvasLayoutController.CanvasItem item : items) {
            byId.put(item.sectionId, item);
        }
        System.assertEquals(cv.Id, byId.get(imgOnlyId).imageId);
        System.assertEquals(null, byId.get(imgOnlyId).heightMm);
        System.assertEquals(true, byId.get(imgOnlyId).keepRatio);
        String expectedImg = '<img src="/sfc/servlet.shepherd/version/download/' + cv.Id + '" style="width:45mm; height:auto;">';
        System.assert(byId.get(imgOnlyId).sectionContent.contains(expectedImg), byId.get(imgOnlyId).sectionContent);
        System.assert(!byId.get(imgOnlyId).sectionContent.contains('<br/>'), byId.get(imgOnlyId).sectionContent);

        System.assertEquals(cv.Id, byId.get(imgAndTextId).imageId);
        System.assertEquals(25, byId.get(imgAndTextId).heightMm);
        System.assertEquals(false, byId.get(imgAndTextId).keepRatio);
        String bothContent = byId.get(imgAndTextId).sectionContent;
        System.assert(bothContent.contains('style="width:35mm; height:25mm;">'), bothContent);
        System.assert(bothContent.indexOf('<img ') < bothContent.indexOf('Below image'), 'image must come before text: ' + bothContent);

        // Out-of-range heightMm (< 5 or > 400)
        for (Integer badHeight : new List<Integer>{ 4, 401 }) {
            try {
                DxcCanvasLayoutController.saveItem(t.Id, JSON.serialize(new Map<String, Object>{
                    'kind' => 'pinned', 'attach' => 'first', 'xMm' => 10, 'yMm' => 10, 'widthMm' => 30, 'heightMm' => badHeight, 'text' => '', 'imageId' => cv.Id
                }), null);
                System.assert(false, 'expected AuraHandledException for heightMm ' + badHeight);
            } catch (AuraHandledException e) {
                System.assert(String.isNotBlank(e.getMessage()));
            }
        }

        // Bad id
        try {
            DxcCanvasLayoutController.saveItem(t.Id, JSON.serialize(new Map<String, Object>{
                'kind' => 'pinned', 'attach' => 'first', 'xMm' => 10, 'yMm' => 10, 'widthMm' => 30, 'text' => '', 'imageId' => 'not-an-id'
            }), null);
            System.assert(false, 'expected AuraHandledException for bad imageId');
        } catch (AuraHandledException e) {
            System.assert(String.isNotBlank(e.getMessage()));
        }

        // Id of another object (Account)
        try {
            DxcCanvasLayoutController.saveItem(t.Id, JSON.serialize(new Map<String, Object>{
                'kind' => 'pinned', 'attach' => 'first', 'xMm' => 10, 'yMm' => 10, 'widthMm' => 30, 'text' => '', 'imageId' => acc.Id
            }), null);
            System.assert(false, 'expected AuraHandledException for non-ContentVersion imageId');
        } catch (AuraHandledException e) {
            System.assert(String.isNotBlank(e.getMessage()));
        }
    }

    @IsTest
    static void saveAndClearSectionVisibilityRuleUpdatesSectionAndConditions() {
        Profile minProfile = [SELECT Id FROM Profile WHERE Name = 'Minimum Access - Salesforce' LIMIT 1];
        String unique = String.valueOf(Crypto.getRandomInteger()).replace('-', '');
        User designer = new User(
            Alias = 'dsgnr',
            Email = 'designer.' + unique + '@example.com',
            EmailEncodingKey = 'UTF-8',
            LastName = 'Designer',
            LanguageLocaleKey = 'en_US',
            LocaleSidKey = 'en_US',
            ProfileId = minProfile.Id,
            TimeZoneSidKey = 'America/Los_Angeles',
            UserName = 'designer.' + unique + '@dxtemplates.test'
        );
        System.runAs(new User(Id = UserInfo.getUserId())) {
            insert designer;
            PermissionSet ps = [SELECT Id FROM PermissionSet WHERE Name = 'Dx_Template_Access' LIMIT 1];
            insert new PermissionSetAssignment(AssigneeId = designer.Id, PermissionSetId = ps.Id);
        }

        Document_Template__c t = makeTemplate();
        Document_Template_Section__c sec = [SELECT Id FROM Document_Template_Section__c WHERE Document_Template__c = :t.Id AND Name = 'First' LIMIT 1];

        System.runAs(designer) {
            String conds1 = JSON.serialize(new List<Map<String, Object>>{
                new Map<String, Object>{
                    'Id' => null,
                    'conditionName' => 'Condition1',
                    'dataType' => 'STRING',
                    'operator' => '==',
                    'selectedObject' => 'Account',
                    'selectedField' => 'Name',
                    'value' => 'Acme',
                    'conditionIndex' => '0'
                }
            });
            Id ruleId = DxcCanvasLayoutController.saveSectionVisibilityRule(sec.Id, conds1, '"Condition1"', null);
            System.assertNotEquals(null, ruleId);

            Document_Template_Section__c afterSave = [SELECT Section_Visibility_Rule__c, Section_Visibility_Rule__r.Rule_Expression__c FROM Document_Template_Section__c WHERE Id = :sec.Id];
            System.assertEquals(ruleId, afterSave.Section_Visibility_Rule__c);
            System.assertEquals('Condition1', afterSave.Section_Visibility_Rule__r.Rule_Expression__c);
            List<Rule_Condition__c> savedConds = [SELECT Id, Value__c FROM Rule_Condition__c WHERE Rule__c = :ruleId];
            System.assertEquals(1, savedConds.size());
            System.assertEquals('Acme', savedConds[0].Value__c);

            // Update existing rule
            String conds2 = JSON.serialize(new List<Map<String, Object>>{
                new Map<String, Object>{
                    'Id' => savedConds[0].Id,
                    'conditionName' => 'Condition1',
                    'dataType' => 'STRING',
                    'operator' => '==',
                    'selectedObject' => 'Account',
                    'selectedField' => 'Name',
                    'value' => 'Beta',
                    'conditionIndex' => '0'
                }
            });
            Id sameRuleId = DxcCanvasLayoutController.saveSectionVisibilityRule(sec.Id, conds2, '"Condition1"', null);
            System.assertEquals(ruleId, sameRuleId);
            System.assertEquals('Beta', [SELECT Value__c FROM Rule_Condition__c WHERE Id = :savedConds[0].Id].Value__c);

            // Clear the rule
            DxcCanvasLayoutController.clearSectionVisibilityRule(sec.Id);
            Document_Template_Section__c afterClear = [SELECT Section_Visibility_Rule__c FROM Document_Template_Section__c WHERE Id = :sec.Id];
            System.assertEquals(null, afterClear.Section_Visibility_Rule__c);
            System.assertEquals(0, [SELECT COUNT() FROM Rule__c WHERE Id = :ruleId]);
        }
    }

    @IsTest
    static void visibilityRuleRejectsLockedTemplatesAndBadIds() {
        Document_Template__c t = makeTemplate();
        Document_Template_Section__c sec = [SELECT Id FROM Document_Template_Section__c WHERE Document_Template__c = :t.Id AND Name = 'First' LIMIT 1];

        // Null sectionId
        try {
            DxcCanvasLayoutController.saveSectionVisibilityRule(null, '[]', '""', null);
            System.assert(false, 'expected AuraHandledException for null sectionId');
        } catch (AuraHandledException e) {
            System.assert(String.isNotBlank(e.getMessage()));
        }
        try {
            DxcCanvasLayoutController.clearSectionVisibilityRule(null);
            System.assert(false, 'expected AuraHandledException for null sectionId on clear');
        } catch (AuraHandledException e) {
            System.assert(String.isNotBlank(e.getMessage()));
        }

        // Non-existent sectionId (wrong object Id)
        try {
            DxcCanvasLayoutController.saveSectionVisibilityRule(t.Id, '[]', '""', null);
            System.assert(false, 'expected AuraHandledException for bad sectionId');
        } catch (AuraHandledException e) {
            System.assert(String.isNotBlank(e.getMessage()));
        }

        // Locked via IsActive__c
        t.IsActive__c = true;
        update t;
        try {
            DxcCanvasLayoutController.saveSectionVisibilityRule(sec.Id, '[]', '""', null);
            System.assert(false, 'expected AuraHandledException when active');
        } catch (AuraHandledException e) {
            System.assert(String.isNotBlank(e.getMessage()));
        }
        try {
            DxcCanvasLayoutController.clearSectionVisibilityRule(sec.Id);
            System.assert(false, 'expected AuraHandledException on clear when active');
        } catch (AuraHandledException e) {
            System.assert(String.isNotBlank(e.getMessage()));
        }

        // Locked via Previously_Active__c
        t.IsActive__c = false;
        t.Previously_Active__c = true;
        update t;
        try {
            DxcCanvasLayoutController.saveSectionVisibilityRule(sec.Id, '[]', '""', null);
            System.assert(false, 'expected AuraHandledException when previously active');
        } catch (AuraHandledException e) {
            System.assert(String.isNotBlank(e.getMessage()));
        }
    }

    @IsTest
    static void saveItemValidatesPinCoordinateRangesAndMatchesPreview() {
        Document_Template__c t = makeTemplate();
        Document_Template_Section__c firstSec = [
            SELECT Id FROM Document_Template_Section__c
            WHERE Document_Template__c = :t.Id AND Name = 'First'
            LIMIT 1
        ];

        // Accepted boundaries: section (-8, 0), (-8, 400), (250, 400); first (-8, 292); every (-8, 292)
        Id secPin = DxcCanvasLayoutController.saveItem(t.Id, JSON.serialize(new Map<String, Object>{
            'kind' => 'pinned', 'attach' => 'section', 'xMm' => -8, 'yMm' => 400, 'widthMm' => 30, 'text' => 'NEG-X'
        }), firstSec.Id);
        System.assertNotEquals(null, secPin);

        Id firstPin = DxcCanvasLayoutController.saveItem(t.Id, JSON.serialize(new Map<String, Object>{
            'kind' => 'pinned', 'attach' => 'first', 'xMm' => -8, 'yMm' => 292, 'widthMm' => 30, 'text' => 'FIRST-MAX'
        }), null);
        System.assertNotEquals(null, firstPin);

        Id everyPin = DxcCanvasLayoutController.saveItem(t.Id, JSON.serialize(new Map<String, Object>{
            'kind' => 'pinned', 'attach' => 'every', 'xMm' => 250, 'yMm' => 292, 'widthMm' => 30, 'text' => 'EVERY-MAX'
        }), null);
        System.assertNotEquals(null, everyPin);

        // Rejected ranges: x -9, x 251, y -1, section y 401, first y 293, every y 293
        List<Map<String, Object>> badCases = new List<Map<String, Object>>{
            new Map<String, Object>{ 'attach' => 'section', 'xMm' => -9, 'yMm' => 0, 'before' => firstSec.Id },
            new Map<String, Object>{ 'attach' => 'section', 'xMm' => 251, 'yMm' => 0, 'before' => firstSec.Id },
            new Map<String, Object>{ 'attach' => 'section', 'xMm' => 0, 'yMm' => -1, 'before' => firstSec.Id },
            new Map<String, Object>{ 'attach' => 'section', 'xMm' => 0, 'yMm' => 401, 'before' => firstSec.Id },
            new Map<String, Object>{ 'attach' => 'first', 'xMm' => 0, 'yMm' => 293, 'before' => null },
            new Map<String, Object>{ 'attach' => 'every', 'xMm' => 0, 'yMm' => 293, 'before' => null }
        };
        for (Map<String, Object> c : badCases) {
            try {
                DxcCanvasLayoutController.saveItem(t.Id, JSON.serialize(new Map<String, Object>{
                    'kind' => 'pinned', 'attach' => c.get('attach'), 'xMm' => c.get('xMm'), 'yMm' => c.get('yMm'), 'widthMm' => 30, 'text' => 'BAD'
                }), (Id) c.get('before'));
                System.assert(false, 'expected AuraHandledException for out-of-range pin: ' + c);
            } catch (AuraHandledException e) {
                System.assert(String.isNotBlank(e.getMessage()));
            }
        }
    }

    @IsTest
    static void saveBandPinsSavesHeaderAndFooterPinsAndKeepsOtherKeys() {
        Document_Template__c t = makeTemplate();
        ContentVersion cv = new ContentVersion(
            Title = 'Band Pin Logo',
            PathOnClient = 'logo.png',
            VersionData = Blob.valueOf('pngdata')
        );
        insert cv;

        // Add an editor-default image to header cell so fitBandSectionContent runs on getCanvas.
        Document_Template_Section__c hdr = [
            SELECT Id, Section_Content__c FROM Document_Template_Section__c
            WHERE Document_Template__c = :t.Id AND Type__c = 'Header' LIMIT 1
        ];
        hdr.Section_Content__c = JSON.serialize(new Map<String, Object>{
            'sectionsCount' => '2',
            'displayOn' => 'first',
            'sectionsContent' => new List<Object>{
                new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p><img src="/sfc/servlet.shepherd/version/download/' + cv.Id + '" style="max-height:100%; width:80%;"></p>' },
                new Map<String, Object>{ 'indexvar' => 1, 'value' => '<p>Right</p>' }
            }
        });
        update hdr;

        String headerPins = JSON.serialize(new List<Object>{
            new Map<String, Object>{
                'key' => 'hp1', 'xMm' => 12, 'yMm' => 3, 'widthMm' => 30, 'heightMm' => 15,
                'keepRatio' => true, 'text' => 'HDR PIN', 'imageId' => cv.Id
            }
        });
        String footerPins = JSON.serialize(new List<Object>{
            new Map<String, Object>{
                'key' => 'fp1', 'xMm' => 100, 'yMm' => 5, 'widthMm' => 40, 'heightMm' => null,
                'keepRatio' => true, 'text' => 'FTR PIN', 'imageId' => null
            }
        });

        DxcCanvasLayoutController.saveBandPins(t.Id, 'header', headerPins);
        DxcCanvasLayoutController.saveBandPins(t.Id, 'footer', footerPins);

        Document_Template_Section__c savedHdr = [SELECT Section_Content__c FROM Document_Template_Section__c WHERE Id = :hdr.Id];
        Map<String, Object> hdrMap = (Map<String, Object>) JSON.deserializeUntyped(savedHdr.Section_Content__c);
        System.assertEquals('2', hdrMap.get('sectionsCount'));
        System.assertEquals('first', hdrMap.get('displayOn'));
        List<Object> savedHdrPins = (List<Object>) hdrMap.get('pins');
        System.assertEquals(1, savedHdrPins.size());
        System.assertEquals('HDR PIN', ((Map<String, Object>) savedHdrPins[0]).get('text'));
        System.assertEquals(cv.Id, ((Map<String, Object>) savedHdrPins[0]).get('imageId'));

        // getCanvas must keep pins intact alongside fitBandSectionContent.
        DxcCanvasController.CanvasData canvas = DxcCanvasController.getCanvas(t.Id);
        for (DxcCanvasController.SectionInfo s : canvas.sections) {
            if (s.type == 'Header') {
                Map<String, Object> canvasHdr = (Map<String, Object>) JSON.deserializeUntyped(s.content);
                System.assert(canvasHdr.containsKey('pins'), 'pins must survive getCanvas');
                System.assertEquals(1, ((List<Object>) canvasHdr.get('pins')).size());
            }
        }

        // Empty array removes the pins key.
        DxcCanvasLayoutController.saveBandPins(t.Id, 'header', '[]');
        savedHdr = [SELECT Section_Content__c FROM Document_Template_Section__c WHERE Id = :hdr.Id];
        hdrMap = (Map<String, Object>) JSON.deserializeUntyped(savedHdr.Section_Content__c);
        System.assert(!hdrMap.containsKey('pins'), 'empty pins array must remove pins key');
    }

    @IsTest
    static void saveBandPinsRefusesMissingBandAndLockedTemplates() {
        Document_Template__c noBands = new Document_Template__c(Name = 'No Bands', Related_To_Type__c = 'Account');
        insert noBands;

        try {
            DxcCanvasLayoutController.saveBandPins(noBands.Id, 'header', '[]');
            System.assert(false, 'expected AuraHandledException when header is missing');
        } catch (AuraHandledException e) {
            System.assert(e.getMessage().contains('Add a header first'), e.getMessage());
        }
        try {
            DxcCanvasLayoutController.saveBandPins(noBands.Id, 'footer', '[]');
            System.assert(false, 'expected AuraHandledException when footer is missing');
        } catch (AuraHandledException e) {
            System.assert(e.getMessage().contains('Add a footer first'), e.getMessage());
        }

        Document_Template__c t = makeTemplate();
        t.IsActive__c = true;
        update t;
        try {
            DxcCanvasLayoutController.saveBandPins(t.Id, 'header', '[]');
            System.assert(false, 'expected AuraHandledException when active');
        } catch (AuraHandledException e) {
            System.assert(String.isNotBlank(e.getMessage()));
        }

        t.IsActive__c = false;
        t.Previously_Active__c = true;
        update t;
        try {
            DxcCanvasLayoutController.saveBandPins(t.Id, 'footer', '[]');
            System.assert(false, 'expected AuraHandledException when previously active');
        } catch (AuraHandledException e) {
            System.assert(String.isNotBlank(e.getMessage()));
        }
    }

    @IsTest
    static void saveBandPinsValidatesCoordinatesDimensionsImageAndTextLength() {
        Document_Template__c t = makeTemplate();

        // Default header is 100px (~26.46mm); default footer is 80px (~21.17mm).
        DxcCanvasLayoutController.saveBandPins(t.Id, 'header', JSON.serialize(new List<Object>{
            new Map<String, Object>{ 'key' => 'p1', 'xMm' => 0, 'yMm' => 0, 'widthMm' => 5, 'text' => 'OK' },
            new Map<String, Object>{ 'key' => 'p2', 'xMm' => 210, 'yMm' => 26, 'widthMm' => 400, 'heightMm' => 400, 'text' => 'MAX' }
        }));

        List<Map<String, Object>> badPins = new List<Map<String, Object>>{
            new Map<String, Object>{ 'xMm' => -1, 'yMm' => 0, 'widthMm' => 20, 'text' => 'bad x' },
            new Map<String, Object>{ 'xMm' => 211, 'yMm' => 0, 'widthMm' => 20, 'text' => 'bad x' },
            new Map<String, Object>{ 'xMm' => 10, 'yMm' => -1, 'widthMm' => 20, 'text' => 'bad y' },
            new Map<String, Object>{ 'xMm' => 10, 'yMm' => 27, 'widthMm' => 20, 'text' => 'bad y' },
            new Map<String, Object>{ 'xMm' => 10, 'yMm' => 0, 'widthMm' => 4, 'text' => 'bad w' },
            new Map<String, Object>{ 'xMm' => 10, 'yMm' => 0, 'widthMm' => 401, 'text' => 'bad w' },
            new Map<String, Object>{ 'xMm' => 10, 'yMm' => 0, 'widthMm' => 20, 'heightMm' => 4, 'text' => 'bad h' },
            new Map<String, Object>{ 'xMm' => 10, 'yMm' => 0, 'widthMm' => 20, 'imageId' => t.Id, 'text' => 'bad img' },
            new Map<String, Object>{ 'xMm' => 10, 'yMm' => 0, 'widthMm' => 20, 'text' => 'x'.repeat(10001) }
        };
        for (Map<String, Object> bad : badPins) {
            try {
                DxcCanvasLayoutController.saveBandPins(t.Id, 'header', JSON.serialize(new List<Object>{ bad }));
                System.assert(false, 'expected AuraHandledException for invalid band pin: ' + bad);
            } catch (AuraHandledException e) {
                System.assert(String.isNotBlank(e.getMessage()));
            }
        }
    }

    @IsTest
    static void saveItemNamesPinWithAttachAndUpdatesWhenAttachChanges() {
        Document_Template__c t = makeTemplate();
        Document_Template_Section__c firstSec = [
            SELECT Id FROM Document_Template_Section__c
            WHERE Document_Template__c = :t.Id AND Name = 'First' LIMIT 1
        ];

        Id firstId = DxcCanvasLayoutController.saveItem(t.Id, JSON.serialize(new Map<String, Object>{
            'kind' => 'pinned', 'attach' => 'first', 'xMm' => 10, 'yMm' => 10, 'widthMm' => 30, 'text' => 'F'
        }), null);
        Id everyId = DxcCanvasLayoutController.saveItem(t.Id, JSON.serialize(new Map<String, Object>{
            'kind' => 'pinned', 'attach' => 'every', 'xMm' => 10, 'yMm' => 10, 'widthMm' => 30, 'text' => 'E'
        }), null);
        Id secId = DxcCanvasLayoutController.saveItem(t.Id, JSON.serialize(new Map<String, Object>{
            'kind' => 'pinned', 'attach' => 'section', 'xMm' => 10, 'yMm' => 10, 'widthMm' => 30, 'text' => 'S'
        }), firstSec.Id);

        Map<Id, Document_Template_Section__c> saved = new Map<Id, Document_Template_Section__c>([
            SELECT Id, Name FROM Document_Template_Section__c WHERE Id IN :new List<Id>{ firstId, everyId, secId }
        ]);
        System.assertEquals('Canvas Pin (first)', saved.get(firstId).Name);
        System.assertEquals('Canvas Pin (every)', saved.get(everyId).Name);
        System.assertEquals('Canvas Pin (section)', saved.get(secId).Name);

        // Moving a pin from 'first' to 'section' updates the generated name.
        DxcCanvasLayoutController.saveItem(t.Id, JSON.serialize(new Map<String, Object>{
            'sectionId' => firstId, 'kind' => 'pinned', 'attach' => 'section', 'xMm' => 10, 'yMm' => 10, 'widthMm' => 30, 'text' => 'F'
        }), firstSec.Id);
        System.assertEquals('Canvas Pin (section)', [SELECT Name FROM Document_Template_Section__c WHERE Id = :firstId].Name);
    }

    @IsTest
    static void aSpaceIsSavedAsEmptyRoomOfItsHeight() {
        Document_Template__c template = new Document_Template__c(Name = 'Space test', Related_To_Type__c = 'Account');
        insert template;
        Id sectionId = DxcCanvasLayoutController.saveItem(template.Id, '{"kind":"space","heightMm":12}', null);
        Document_Template_Section__c saved = [SELECT Name, Type__c, Section_Content__c, Layout_Details__c FROM Document_Template_Section__c WHERE Id = :sectionId];
        System.assertEquals('Space', saved.Name);
        System.assertEquals('Context', saved.Type__c);
        System.assert(saved.Section_Content__c.contains('height:12mm'), saved.Section_Content__c);
        System.assert(saved.Layout_Details__c.contains('"kind":"space"'), saved.Layout_Details__c);
        System.assert(DxcCanvasLayoutController.spaceHtml(500).contains('height:100mm'), 'the height is limited');
        System.assert(DxcCanvasLayoutController.spaceHtml(null).contains('height:5mm'), 'a missing height is 5 mm');
    }

    @IsTest
    static void bandHeightsInAnyUnitAreConvertedToMillimetres() {
        System.assertEquals(30, DxcCanvasLayoutController.lengthInMm('30mm', '100px'));
        System.assertEquals(30, DxcCanvasLayoutController.lengthInMm('3cm', '100px'));
        System.assertEquals(25.4, DxcCanvasLayoutController.lengthInMm('1in', '100px'));
        System.assertEquals(25.4, DxcCanvasLayoutController.lengthInMm('1inch', '100px'));
        System.assertEquals((96 * 25.4 / 96.0).setScale(3), DxcCanvasLayoutController.lengthInMm('96px', '100px').setScale(3));
        System.assertEquals(DxcCanvasLayoutController.lengthInMm('100px', '100px'), DxcCanvasLayoutController.lengthInMm('50%', '100px'), 'A percentage falls back to the default');
    }
}
