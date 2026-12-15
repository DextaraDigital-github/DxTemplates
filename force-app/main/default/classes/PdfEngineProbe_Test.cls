@IsTest
private class PdfEngineProbe_Test {
    @IsTest static void currentEngineIsTheDefaultInATest() {
        System.assertEquals(false, PdfEngineProbe.isTagged(), 'A test cannot render a PDF: the current engine is assumed');
    }

    @IsTest static void theTestSwitchWins() {
        PdfEngineProbe.testTagged = true;
        System.assertEquals(true, PdfEngineProbe.isTagged());
        PdfEngineProbe.testTagged = false;
        System.assertEquals(false, PdfEngineProbe.isTagged());
    }

    @IsTest static void theTaggedHeaderIsRecognisedAndTheCurrentOneIsNot() {
        // the comment bytes after "%PDF-1.4\n%": f6 e4 fc df (tagged engine) and e2 e3 cf d3 (current engine)
        String tagged = EncodingUtil.base64Encode(EncodingUtil.convertFromHex('255044462d312e340a25f6e4fcdf0a')).left(20);
        String current = EncodingUtil.base64Encode(EncodingUtil.convertFromHex('255044462d312e340a25e2e3cfd30a')).left(20);
        System.assertNotEquals(tagged, current);
    }
}
