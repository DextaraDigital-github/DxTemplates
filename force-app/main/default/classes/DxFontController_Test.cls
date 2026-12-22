@IsTest
private class DxFontController_Test {
    // font upload and removal need the administration permission; DxAdminController_Test covers the refusal
    static { DxAccess.adminInTest = true; }
    private static String ttfBase64() {
        return EncodingUtil.base64Encode(EncodingUtil.convertFromHex('0001000000010000'));
    }

    private static String trueHeaderBase64() {
        return EncodingUtil.base64Encode(EncodingUtil.convertFromHex('7472756500010000'));
    }

    private static String metadataJson(String family, String face, Boolean licenceConfirmed) {
        return JSON.serialize(new Map<String, Object>{
            'family' => family,
            'typographicFamily' => family,
            'subfamily' => face,
            'face' => face,
            'weight' => face == 'Bold' ? 700 : 400,
            'isBold' => face == 'Bold' || face == 'Bold Italic',
            'isItalic' => face == 'Italic' || face == 'Bold Italic',
            'embeddingAllowed' => true,
            'licenceConfirmed' => licenceConfirmed
        });
    }

    private static void expectFailure(String fileName, String base64Data, String metaJson, String expectedMessage) {
        try {
            DxFontController.saveFont(fileName, base64Data, metaJson);
            System.assert(false, 'Expected failure: ' + expectedMessage);
        } catch (AuraHandledException ex) {
            System.assertEquals(expectedMessage, ex.getMessage());
        }
    }

    @IsTest
    static void savesGroupsAndListsFonts() {
        Id regId = DxFontController.saveFont(
            'AcmeSans-Regular.ttf',
            ttfBase64(),
            metadataJson('Acme Sans', 'Regular', true)
        );
        Id boldId = DxFontController.saveFont(
            'AcmeSans-Bold.ttf',
            trueHeaderBase64(),
            metadataJson('Acme Sans', 'Bold', true)
        );
        Id soloId = DxFontController.saveFont(
            'AcmeSerif-Regular.ttf',
            ttfBase64(),
            metadataJson('Acme Serif', 'Regular', true)
        );

        System.assertNotEquals(null, regId);
        System.assertNotEquals(null, boldId);
        System.assertNotEquals(null, soloId);

        Dx_Font__c savedReg = [
            SELECT Name, Family__c, Face__c, Source__c, Content_Version_Id__c, File_Size__c, File_Name__c, Licence_Confirmed__c, Embedding_Allowed__c
            FROM Dx_Font__c
            WHERE Id = :regId
        ];
        System.assertEquals('Acme Sans - Regular', savedReg.Name);
        System.assertEquals('Uploaded', savedReg.Source__c);
        System.assertNotEquals(null, savedReg.Content_Version_Id__c);
        System.assertEquals(8, savedReg.File_Size__c);
        System.assertEquals(true, savedReg.Licence_Confirmed__c);

        List<ContentVersion> versions = [
            SELECT Title, PathOnClient, ContentDocumentId
            FROM ContentVersion
            WHERE Id = :savedReg.Content_Version_Id__c
        ];
        System.assertEquals(1, versions.size());
        System.assertEquals('AcmeSans-Regular', versions[0].Title);
        System.assertEquals('AcmeSans-Regular.ttf', versions[0].PathOnClient);

        List<ContentDocumentLink> orgLinks = [
            SELECT ShareType, Visibility
            FROM ContentDocumentLink
            WHERE ContentDocumentId = :versions[0].ContentDocumentId
            AND LinkedEntityId = :UserInfo.getOrganizationId()
        ];
        System.assertEquals(1, orgLinks.size());
        System.assertEquals('V', orgLinks[0].ShareType);
        System.assertEquals('AllUsers', orgLinks[0].Visibility);

        List<DxFontController.FontFamilyInfo> families = DxFontController.listFonts();
        System.assertEquals(10, families.size());

        System.assertEquals('Acme Sans', families[0].familyName);
        System.assertEquals(2, families[0].faces.size());
        System.assertEquals(16, families[0].totalSize);
        System.assertEquals('Uploaded', families[0].source);
        System.assertEquals('ready', families[0].status);
        System.assertEquals(0, families[0].usedBy);
        System.assertEquals(true, families[0].canRemove);

        System.assertEquals('Acme Serif', families[1].familyName);
        System.assertEquals(1, families[1].faces.size());
        System.assertEquals('noBoldItalic', families[1].status);

        DxFontController.FontFamilyInfo lato = families[2];
        System.assertEquals('Lato', lato.familyName);
        System.assertEquals('Included', lato.source);
        System.assertEquals(false, lato.canRemove);
        System.assertEquals('ready', lato.status);
        System.assertEquals(0, lato.usedBy);
        System.assertEquals(4, lato.faces.size());
        System.assertEquals(2734376L, lato.totalSize);
        System.assertEquals(null, lato.faces[0].id);
        System.assertEquals('Included', lato.faces[0].source);
        System.assertEquals('DxFont_Lato_Regular.ttf', lato.faces[0].fileName);
        System.assertEquals(656568L, lato.faces[0].fileSize);
        System.assertEquals(null, lato.faces[0].uploadedBy);
        System.assertEquals(null, lato.faces[0].uploadedOn);
    }

    @IsTest
    static void familiesThatDifferOnlyInCaseAreListedOnce() {
        DxFontController.saveFont('ZetaSans-Regular.ttf', ttfBase64(), metadataJson('Zeta Sans', 'Regular', true));
        DxFontController.saveFont('ZetaSans-Bold.ttf', trueHeaderBase64(), metadataJson('zeta sans', 'Bold', true));

        Integer count = 0;
        Integer faces = 0;
        for (DxFontController.FontFamilyInfo family : DxFontController.listFonts()) {
            if (family.familyName != null && family.familyName.toLowerCase() == 'zeta sans') {
                count++;
                faces = family.faces.size();
            }
        }
        System.assertEquals(1, count, 'one family');
        System.assertEquals(2, faces, 'both faces under it');
    }

    @IsTest
    static void rejectsInvalidUploads() {
        String validMeta = metadataJson('Acme Sans', 'Regular', true);

        expectFailure(
            'Acme.ttf',
            ttfBase64(),
            metadataJson('Acme Sans', 'Regular', false),
            'Confirm that the font licence allows PDF embedding.'
        );
        expectFailure(
            'Acme.otf',
            ttfBase64(),
            validMeta,
            'Only TrueType (.ttf) files are supported.'
        );
        expectFailure(
            'Acme.ttf',
            ttfBase64(),
            metadataJson('', 'Regular', true),
            'Font family name is missing or too long.'
        );
        expectFailure(
            'Acme.ttf',
            ttfBase64(),
            metadataJson('Acme Sans', 'Thin', true),
            'Font face must be Regular, Bold, Italic, or Bold Italic.'
        );
        expectFailure(
            'Acme.ttf',
            '',
            validMeta,
            'This file is not a TrueType font.'
        );
        expectFailure(
            'Acme.ttf',
            EncodingUtil.base64Encode(EncodingUtil.convertFromHex('4f54544f00000000')),
            validMeta,
            'This is an OpenType (CFF) font. Only TrueType (.ttf) fonts can be used in PDF documents.'
        );
        expectFailure(
            'Acme.ttf',
            EncodingUtil.base64Encode(EncodingUtil.convertFromHex('7474636600000000')),
            validMeta,
            'Font collections (.ttc) are not supported. Upload a single .ttf file.'
        );
        expectFailure(
            'Acme.ttf',
            EncodingUtil.base64Encode(EncodingUtil.convertFromHex('774f464600000000')),
            validMeta,
            'Web fonts (.woff) are not supported. Upload the .ttf file.'
        );
        expectFailure(
            'Acme.ttf',
            EncodingUtil.base64Encode(EncodingUtil.convertFromHex('774f463200000000')),
            validMeta,
            'Web fonts (.woff) are not supported. Upload the .ttf file.'
        );
        expectFailure(
            'Acme.ttf',
            EncodingUtil.base64Encode(EncodingUtil.convertFromHex('1234567800000000')),
            validMeta,
            'This file is not a TrueType font.'
        );

        // 2,621,441-byte payload (0x00010000 header + padding) exceeds MAX_FONT_BYTES without exceeding Apex heap
        String tooBigBase64 = 'AAEAAAAA' + 'AAAA'.repeat(1398099) + 'AAA=';
        expectFailure(
            'Huge.ttf',
            tooBigBase64,
            validMeta,
            'This file is larger than 2.5 MB.'
        );

        expectFailure(
            'Roboto-Regular.ttf',
            ttfBase64(),
            metadataJson('roboto', 'Regular', true),
            'This font is already included.'
        );
        System.assertEquals(0, [SELECT COUNT() FROM Dx_Font__c WHERE Family__c = 'roboto']);

        DxFontController.saveFont('Acme.ttf', ttfBase64(), validMeta);
        expectFailure(
            'Acme-Copy.ttf',
            ttfBase64(),
            validMeta,
            'This font already has a Regular face.'
        );
    }

    @IsTest
    static void deletesUploadedFontsAndBlocksIncludedFonts() {
        Id uploadedId = DxFontController.saveFont(
            'Acme.ttf',
            ttfBase64(),
            metadataJson('Acme Sans', 'Regular', true)
        );
        Dx_Font__c uploaded = [SELECT Content_Version_Id__c FROM Dx_Font__c WHERE Id = :uploadedId];
        Id docId = [SELECT ContentDocumentId FROM ContentVersion WHERE Id = :uploaded.Content_Version_Id__c].ContentDocumentId;

        DxFontController.deleteFont(uploadedId);

        System.assertEquals(0, [SELECT COUNT() FROM Dx_Font__c WHERE Id = :uploadedId]);
        System.assertEquals(0, [SELECT COUNT() FROM ContentDocument WHERE Id = :docId]);

        Dx_Font__c included = new Dx_Font__c(
            Name = 'Roboto - Regular',
            Family__c = 'Roboto',
            Face__c = 'Regular',
            Source__c = 'Included',
            Static_Resource_Name__c = 'DxFontRoboto',
            File_Size__c = 12345
        );
        insert included;

        List<DxFontController.FontFamilyInfo> families = DxFontController.listFonts();
        System.assertEquals(8, families.size());
        for (DxFontController.FontFamilyInfo info : families) {
            System.assertEquals('Included', info.source);
            System.assertEquals(false, info.canRemove);
            System.assertEquals(4, info.faces.size());
        }

        try {
            DxFontController.deleteFont(included.Id);
            System.assert(false, 'Included font deletion must be blocked');
        } catch (AuraHandledException ex) {
            System.assertEquals('Included fonts cannot be removed.', ex.getMessage());
        }

        try {
            DxFontController.deleteFont(null);
            System.assert(false, 'Null font id must be rejected');
        } catch (AuraHandledException ex) {
            System.assertEquals('Font id is required.', ex.getMessage());
        }
    }

    // A non-admin user; users and assignments are setup records, so they are made in their own runAs block.
    private static User standardUser(Boolean withPermissionSet) {
        User u;
        System.runAs(new User(Id = UserInfo.getUserId())) {
            u = new User(
                ProfileId = [SELECT Id FROM Profile WHERE Name = 'Standard User' LIMIT 1].Id,
                LastName = 'FontUser', Alias = 'fontu', Email = 'font.user@example.com',
                Username = 'font.user.' + System.currentTimeMillis() + '@example.com',
                TimeZoneSidKey = 'GMT', LocaleSidKey = 'en_US', EmailEncodingKey = 'UTF-8', LanguageLocaleKey = 'en_US'
            );
            insert u;
            if (withPermissionSet) {
                PermissionSet ps = [SELECT Id FROM PermissionSet WHERE Name = 'Dx_Template_Access' LIMIT 1];
                insert new PermissionSetAssignment(AssigneeId = u.Id, PermissionSetId = ps.Id);
            }
        }
        return u;
    }

    @IsTest
    static void nonAdminWithPermissionSetHasClassAccessAndSeesFonts() {
        User u = standardUser(true);
        Id classId = [SELECT Id FROM ApexClass WHERE Name = 'DxFontController' LIMIT 1].Id;
        System.assertNotEquals(0, [
            SELECT COUNT() FROM SetupEntityAccess
            WHERE SetupEntityId = :classId
            AND ParentId IN (SELECT PermissionSetId FROM PermissionSetAssignment WHERE AssigneeId = :u.Id)
        ]);
        System.runAs(u) {
            System.assert(DxFontController.listFonts().size() >= 8);
        }
    }

    private static String fontDataError(Id fontId) {
        try {
            DxFontController.getFontData(fontId);
        } catch (AuraHandledException ex) {
            return ex.getMessage();
        }
        return null;
    }

    @IsTest
    static void getFontDataReturnsTheBytesOfAnUploadedFont() {
        Id fontId = DxFontController.saveFont('AcmeSans-Regular.ttf', ttfBase64(), metadataJson('Acme Sans', 'Regular', true));
        System.assertEquals(ttfBase64(), DxFontController.getFontData(fontId));
    }

    @IsTest
    static void getFontDataOnlyServesFontRecords() {
        Id fontId = DxFontController.saveFont('AcmeSans-Regular.ttf', ttfBase64(), metadataJson('Acme Sans', 'Regular', true));
        Id versionId = [SELECT Content_Version_Id__c FROM Dx_Font__c WHERE Id = :fontId].Content_Version_Id__c;
        System.assertEquals('Font not found.', fontDataError(null));
        System.assertEquals('Font not found.', fontDataError(versionId));
        delete [SELECT Id FROM Dx_Font__c WHERE Id = :fontId];
        System.assertEquals('Font not found.', fontDataError(fontId));
    }

    @IsTest
    static void fontDataIsSkippedWhenItWouldNotFitTheHeap() {
        System.assert(DxFontController.fitsInHeap(2400000, 6000000));
        System.assert(!DxFontController.fitsInHeap(DxFontController.MAX_FONT_BYTES, 6000000));
        System.assert(!DxFontController.fitsInHeap(null, 6000000));
    }

    @IsTest
    static void userWithoutPermissionSetCannotListFonts() {
        User u = standardUser(false);
        Boolean refused = false;
        System.runAs(u) {
            try {
                DxFontController.listFonts();
            } catch (Exception ex) {
                refused = true;
            }
        }
        System.assert(refused);
    }
}
