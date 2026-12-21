@IsTest(SeeAllData=false)
private class DxIncludedFonts_Test {
    @IsTest
    static void returnsThirtyTwoFacesWithExistingStaticResources() {
        List<DxIncludedFonts.Face> faces = DxIncludedFonts.all();
        System.assertEquals(32, faces.size());

        Set<String> expectedFaces = new Set<String>{ 'Regular', 'Bold', 'Italic', 'Bold Italic' };
        Set<String> families = new Set<String>();
        Set<String> resourceNames = new Set<String>();

        for (DxIncludedFonts.Face f : faces) {
            System.assertNotEquals(null, f.family);
            System.assert(expectedFaces.contains(f.face), 'Unexpected face: ' + f.face);
            System.assertEquals(f.face == 'Bold' || f.face == 'Bold Italic', f.isBold);
            System.assertEquals(f.face == 'Italic' || f.face == 'Bold Italic', f.isItalic);
            System.assert(f.resourceName.startsWith('DxFont_'), 'Unexpected resourceName: ' + f.resourceName);
            System.assert(f.fileSize != null && f.fileSize > 0, 'Expected positive fileSize for ' + f.resourceName);
            families.add(f.family);
            resourceNames.add(f.resourceName);
        }

        System.assertEquals(8, families.size());
        System.assertEquals(32, resourceNames.size());

        Set<String> existingResources = new Set<String>();
        for (StaticResource sr : [SELECT Name FROM StaticResource WHERE Name IN :resourceNames]) {
            existingResources.add(sr.Name);
        }
        System.assertEquals(resourceNames, existingResources, 'Every included resourceName must exist in StaticResource');
    }

    @IsTest
    static void matchesFamiliesCaseInsensitively() {
        System.assertEquals(0, DxIncludedFonts.forFamilies(null).size());
        System.assertEquals(0, DxIncludedFonts.forFamilies(new Set<String>()).size());
        System.assertEquals(0, DxIncludedFonts.forFamilies(new Set<String>{ ' ', 'UnknownFont' }).size());

        List<DxIncludedFonts.Face> matched = DxIncludedFonts.forFamilies(
            new Set<String>{ 'roboto', '  OPEN SANS  ', 'source serif 4' }
        );
        System.assertEquals(12, matched.size());

        Set<String> matchedFamilies = new Set<String>();
        for (DxIncludedFonts.Face f : matched) {
            matchedFamilies.add(f.family);
        }
        System.assertEquals(new Set<String>{ 'Roboto', 'Open Sans', 'Source Serif 4' }, matchedFamilies);
    }

    @IsTest
    static void checksIsIncludedCaseInsensitively() {
        System.assertEquals(false, DxIncludedFonts.isIncluded(null));
        System.assertEquals(false, DxIncludedFonts.isIncluded(''));
        System.assertEquals(false, DxIncludedFonts.isIncluded('   '));
        System.assertEquals(false, DxIncludedFonts.isIncluded('Arial'));

        System.assertEquals(true, DxIncludedFonts.isIncluded('Lato'));
        System.assertEquals(true, DxIncludedFonts.isIncluded('lato'));
        System.assertEquals(true, DxIncludedFonts.isIncluded('  ROBOTo  '));
        System.assertEquals(true, DxIncludedFonts.isIncluded('playfair display'));
    }
}
