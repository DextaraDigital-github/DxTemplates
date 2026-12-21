@IsTest(SeeAllData=false)
private class DxFontFaces_Test {
    private static ContentVersion insertFontVersion(String title) {
        ContentVersion cv = new ContentVersion(
            Title = title,
            PathOnClient = title + '.ttf',
            VersionData = EncodingUtil.convertFromHex('0001000000010000')
        );
        insert cv;
        return cv;
    }

    private static Dx_Font__c newUploadedFont(String family, String face, String cvId) {
        return new Dx_Font__c(
            Name = (family + ' - ' + face).left(80),
            Family__c = family,
            Face__c = face,
            Is_Bold__c = face == 'Bold' || face == 'Bold Italic',
            Is_Italic__c = face == 'Italic' || face == 'Bold Italic',
            Source__c = 'Uploaded',
            Content_Version_Id__c = cvId,
            File_Size__c = 8
        );
    }

    @IsTest
    static void extractsCustomFamiliesAndIgnoresBuiltIns() {
        System.assertEquals(new Set<String>(), DxFontFaces.extractFamilies(null));
        System.assertEquals(new Set<String>(), DxFontFaces.extractFamilies(''));
        System.assertEquals(new Set<String>(), DxFontFaces.extractFamilies('<p>No font style</p>'));

        String html = '<p style="font-family: &quot;Roboto&quot;, sans-serif; color: #111;">A</p>'
            + '<p style=\'FONT-FAMILY: "Open Sans", &#39;Merriweather&#39;, serif\'>B</p>'
            + '<p style="font-family: &apos;Acme &amp; Co&apos;, Arial, &quot;Times New Roman&quot;, monospace;">C</p>'
            + '<p style="font-family: Helvetica, Verdana, Courier, Times, cursive, fantasy;">D</p>'
            + '<p style="font-family: \'Arial Unicode MS\', \'Noto Sans\', \'Noto Sans Thai\', \'Noto Sans Arabic\';">E</p>';

        Set<String> extracted = DxFontFaces.extractFamilies(html);
        System.assertEquals(
            new Set<String>{ 'Roboto', 'Open Sans', 'Merriweather', 'Acme & Co' },
            extracted
        );
    }

    @IsTest
    static void returnsEmptyCssForBuiltInOrMissingCatalogRows() {
        System.assertEquals('', DxFontFaces.buildCss(null));
        System.assertEquals('', DxFontFaces.buildCss('<p style="font-family: Arial, sans-serif;">Hi</p>'));
        System.assertEquals('', DxFontFaces.buildCss('<p style="font-family: UnregisteredFont;">Hi</p>'));
    }

    @IsTest
    static void buildsCssForReadableFacesAndSkipsMissingFiles() {
        ContentVersion regCv = insertFontVersion('AcmeSans-Regular');
        ContentVersion boldCv = insertFontVersion('AcmeSans-Bold');
        ContentVersion italicCv = insertFontVersion('AcmeSans-Italic');

        insert new List<Dx_Font__c>{
            newUploadedFont('Acme Sans', 'Italic', italicCv.Id),
            newUploadedFont('Acme Sans', 'Bold', boldCv.Id),
            newUploadedFont('Acme Sans', 'Regular', regCv.Id),
            newUploadedFont('Acme Sans', 'Bold Italic', '068000000000001AAA')
        };

        String css = DxFontFaces.buildCss('<div style="font-family: &quot;Acme Sans&quot;, sans-serif;">Hello</div>');
        List<String> lines = css.split('\n');
        System.assertEquals(3, lines.size());

        System.assert(lines[0].contains('font-family: \'Acme Sans\';'));
        System.assert(lines[0].contains('font-weight: normal;'));
        System.assert(lines[0].contains('font-style: italic;') == false);
        System.assert(lines[0].contains('font-style: normal;'));
        System.assert(lines[0].contains('/sfc/servlet.shepherd/version/download/' + regCv.Id + '?font.ttf'));
        System.assert(lines[0].contains('-fs-pdf-font-embed: embed; -fs-pdf-font-encoding: Identity-H;'));

        System.assert(lines[1].contains('font-weight: bold;'));
        System.assert(lines[1].contains('font-style: normal;'));
        System.assert(lines[1].contains('/sfc/servlet.shepherd/version/download/' + boldCv.Id + '?font.ttf'));

        System.assert(lines[2].contains('font-weight: normal;'));
        System.assert(lines[2].contains('font-style: italic;'));
        System.assert(lines[2].contains('/sfc/servlet.shepherd/version/download/' + italicCv.Id + '?font.ttf'));
    }

    @IsTest
    static void capsAtMaxFacesAndEscapesApostrophes() {
        ContentVersion cv = insertFontVersion('SharedFont');
        List<Dx_Font__c> rows = new List<Dx_Font__c>();
        List<String> familyNames = new List<String>{
            'Alpha', 'Beta', 'Delta', 'Epsilon', 'Gamma', 'Iota', 'Kappa', 'Lambda', 'Mu', 'O\'Brien Sans', 'Zeta'
        };
        for (String fam : familyNames) {
            rows.add(newUploadedFont(fam, 'Bold Italic', cv.Id));
            rows.add(newUploadedFont(fam, 'Italic', cv.Id));
            rows.add(newUploadedFont(fam, 'Bold', cv.Id));
            rows.add(newUploadedFont(fam, 'Regular', cv.Id));
        }
        insert rows;

        String css = DxFontFaces.buildCss(
            '<p style="font-family: Alpha, Beta, Delta, Epsilon, Gamma, Iota, Kappa, Lambda, Mu, Zeta;"></p>'
            + '<p style="font-family: &quot;O&#39;Brien Sans&quot;, Alpha;"></p>'
        );
        List<String> lines = css.split('\n');
        System.assertEquals(DxFontFaces.MAX_FACES, lines.size());
        System.assertEquals(40, lines.size());

        System.assert(lines[0].contains('font-family: \'Alpha\'; font-weight: normal; font-style: normal;'));
        System.assert(lines[1].contains('font-family: \'Alpha\'; font-weight: bold; font-style: normal;'));
        System.assert(lines[2].contains('font-family: \'Alpha\'; font-weight: normal; font-style: italic;'));
        System.assert(lines[3].contains('font-family: \'Alpha\'; font-weight: bold; font-style: italic;'));
        System.assert(css.contains('font-family: \'O\\\'Brien Sans\'; font-weight: normal; font-style: normal;'));
    }

    @IsTest
    static void buildsCssForIncludedFamilyWithNoDataRows() {
        String css = DxFontFaces.buildCss('<p style="font-family: \'roboto\', sans-serif;">Hello</p>');
        List<String> lines = css.split('\n');
        System.assertEquals(4, lines.size());

        for (String line : lines) {
            System.assert(line.contains('font-family: \'Roboto\';'), 'Expected catalogue spelling in: ' + line);
            System.assert(line.contains('?font.ttf");'), 'Expected ?font.ttf suffix in: ' + line);
            System.assert(line.contains('-fs-pdf-font-embed: embed; -fs-pdf-font-encoding: Identity-H;'));
        }
        System.assert(lines[0].contains('font-weight: normal; font-style: normal;'));
        System.assert(lines[1].contains('font-weight: bold; font-style: normal;'));
        System.assert(lines[2].contains('font-weight: normal; font-style: italic;'));
        System.assert(lines[3].contains('font-weight: bold; font-style: italic;'));
    }

    @IsTest
    static void buildsCssForTwoIncludedFamiliesWithNoDataRows() {
        String css = DxFontFaces.buildCss('<p style="font-family: Lato, \'Source Serif 4\';">Hello</p>');
        List<String> lines = css.split('\n');
        System.assertEquals(8, lines.size());
        System.assert(lines[0].contains('font-family: \'Lato\';'));
        System.assert(lines[4].contains('font-family: \'Source Serif 4\';'));
    }

    @IsTest
    static void includedFamilyWinsOverUploadedCatalogRows() {
        ContentVersion cv = insertFontVersion('FakeRoboto');
        insert newUploadedFont('Roboto', 'Regular', cv.Id);

        String css = DxFontFaces.buildCss('<p style="font-family: Roboto;">Hello</p>');
        List<String> lines = css.split('\n');
        System.assertEquals(4, lines.size());
        System.assertEquals(false, css.contains('/sfc/servlet.shepherd/version/download/'));
    }

    @IsTest
    static void skipsMissingIncludedStaticResource() {
        insert new Dx_Font__c(
            Name = 'Ghost - Regular',
            Family__c = 'GhostFont',
            Face__c = 'Regular',
            Is_Bold__c = false,
            Is_Italic__c = false,
            Source__c = 'Included',
            Static_Resource_Name__c = 'DxNonExistentFontResource_XYZ',
            File_Size__c = 100
        );

        String css = DxFontFaces.buildCss('<span style="font-family: GhostFont;">Test</span>');
        System.assertEquals('', css);
    }
}
