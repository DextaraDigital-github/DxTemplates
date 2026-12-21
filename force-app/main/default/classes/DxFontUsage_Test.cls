@IsTest
private class DxFontUsage_Test {
    // font upload and removal need the administration permission; DxAdminController_Test covers the refusal
    static { DxAccess.adminInTest = true; }
    private static Document_Template__c makeTemplate(String name, String parentId) {
        Document_Template__c template = new Document_Template__c(Name = name, Related_To_Type__c = 'Account', Parent_Template__c = parentId);
        insert template;
        return template;
    }

    private static void makeSection(Document_Template__c template, String content, String details) {
        insert new Document_Template_Section__c(
            Name = 'S', Document_Template__c = template.Id, Type__c = 'Context', Sequence__c = 1,
            Section_Content__c = content, Section_Details__c = details
        );
    }

    private static Id upload(String family, String face) {
        return DxFontController.saveFont(
            family.deleteWhitespace() + '-' + face.deleteWhitespace() + '.ttf',
            EncodingUtil.base64Encode(EncodingUtil.convertFromHex('0001000000010000')),
            JSON.serialize(new Map<String, Object>{ 'family' => family, 'face' => face, 'licenceConfirmed' => true })
        );
    }

    private static DxFontController.FontUsageInfo usageOf(String family) {
        for (DxFontController.FontUsageInfo info : DxFontController.getFontUsage().families) {
            if (info.familyName == family) { return info; }
        }
        return null;
    }

    private static String removalError(Id fontId) {
        try {
            DxFontController.deleteFont(fontId);
            return null;
        } catch (AuraHandledException ex) {
            return ex.getMessage();
        }
    }

    @IsTest
    static void countsTemplatesOnceAcrossSectionsSettingsAndVersions() {
        upload('Acme Sans', 'Regular');
        Document_Template__c first = makeTemplate('Quote', null);
        makeSection(first, '<p style="font-family: &quot;Acme Sans&quot;, sans-serif;">A</p>', null);
        makeSection(first, '<p style="font-family: Roboto">B</p>', null);
        Document_Template__c version = makeTemplate('Quote', first.Id);
        makeSection(version, null, '{"fontfamily":"Acme Sans, sans-serif"}');
        Document_Template__c other = makeTemplate('Order', null);
        makeSection(other, '{"style":{"header":{"fontfamily":"acme sans"}}}', null);
        makeSection(makeTemplate('Plain', null), '<p>Acme Sans is our font</p>', null);

        System.assertEquals(2, usageOf('Acme Sans').usedBy);
        System.assertEquals(new List<String>{ 'Order', 'Quote' }, usageOf('Acme Sans').templateNames);
        System.assertEquals(1, usageOf('Roboto').usedBy);
        System.assertEquals(0, usageOf('Lato').usedBy);
        System.assertEquals(true, DxFontController.getFontUsage().complete);
    }

    @IsTest
    static void keepsTheLastFaceOfAUsedFamily() {
        Id regular = upload('Acme Sans', 'Regular');
        Id bold = upload('Acme Sans', 'Bold');
        makeSection(makeTemplate('Quote', null), '<p style="font-family: Acme Sans">A</p>', null);

        System.assertEquals(null, removalError(bold), 'another face remains');
        String error = removalError(regular);
        System.assertEquals('Acme Sans cannot be removed. It is used by 1 template: Quote.', error);
        System.assertEquals(1, [SELECT COUNT() FROM Dx_Font__c WHERE Id = :regular]);
    }

    @IsTest
    static void removesAnUnusedFamilyAndBlocksWhenTheCheckCannotFinish() {
        Id regular = upload('Acme Sans', 'Regular');
        makeSection(makeTemplate('Quote', null), '<p style="font-family: Roboto">A</p>', null);

        DxFontUsage.forceIncomplete = true;
        System.assert(removalError(regular).contains('too many templates'));
        DxFontUsage.forceIncomplete = false;
        System.assertEquals(null, removalError(regular));
    }

    @IsTest
    static void reportsOnlyFontsThatCannotBeUsed() {
        upload('Acme Sans', 'Regular');
        Document_Template__c template = makeTemplate('Quote', null);
        makeSection(template,
            '<p style="font-family: Acme Sans">A</p><p style="font-family: Acme Serif, serif">B</p>'
            + '<p style="font-family: inherit">C</p><p style="font-family: Verdana, sans-serif">D</p><p style="font-family: Lato">E</p>',
            '{"fontfamily":"Old Brand"}'
        );

        System.assertEquals(new List<String>{ 'Acme Serif', 'Old Brand' }, DxFontController.getMissingFonts(template.Id));
        System.assertEquals(0, DxFontController.getMissingFonts(null).size());

        Account account = new Account(Name = 'Font Co');
        insert account;
        DxPreflight.Result result = DxPreflight.check(template.Id, account.Id, null);
        System.assert(result.warnings.contains('2 fonts not available: Acme Serif, Old Brand (Arial used instead)'), JSON.serialize(result));
    }
}
