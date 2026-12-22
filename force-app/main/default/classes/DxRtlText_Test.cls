@IsTest
private class DxRtlText_Test {
    static final String INVOICE = 'فاتورة';
    static final String CUSTOMER = 'العميل';
    static final String TOTAL = 'المبلغ';

    @IsTest
    static void aSentenceOfRightToLeftWordsIsReversed() {
        System.assertEquals(TOTAL + ' ' + CUSTOMER + ' ' + INVOICE, DxRtlText.reorderText(INVOICE + ' ' + CUSTOMER + ' ' + TOTAL));
    }

    @IsTest
    static void latinRunsKeepTheirOwnOrderAndNumbersStayWhole() {
        System.assertEquals('ZZ Global Co 1006 ' + CUSTOMER + ' - #0 ' + INVOICE, DxRtlText.reorderText(INVOICE + ' #0 - ' + CUSTOMER + ' ZZ Global Co 1006'));
        System.assertEquals(INVOICE + ' 30 ' + CUSTOMER, DxRtlText.reorderText(CUSTOMER + ' 30 ' + INVOICE));
    }

    @IsTest
    static void textWithoutRightToLeftLettersAndLongTextAreLeftAlone() {
        System.assertEquals('Total amount due', DxRtlText.reorderText('Total amount due'));
        String longText = (INVOICE + ' ').repeat(40);
        System.assertEquals(longText, DxRtlText.reorderText(longText));
        System.assertEquals(null, DxRtlText.reorder(null));
        System.assertEquals('<p>abc</p>', DxRtlText.reorder('<p>abc</p>'));
    }

    @IsTest
    static void eachLineIsReorderedAndTagsStayWhole() {
        String html = '<p class="a">' + INVOICE + ' ' + CUSTOMER + '</p><b>x y</b> ' + TOTAL + ' ' + INVOICE + '<br/>';
        String expected = '<p class="a">' + CUSTOMER + ' ' + INVOICE + '</p>' + INVOICE + ' ' + TOTAL + ' <b>x y</b><br/>';
        System.assertEquals(expected, DxRtlText.reorder(html));
        System.assertEquals('<p>' + INVOICE, DxRtlText.reorder('<p>' + INVOICE));
        System.assertEquals('<p', DxRtlText.reorder('<p'), 'a broken tag is copied');
    }

    @IsTest
    static void piecesOfOneLineChangePlacesAndStayBalanced() {
        String html = '<p><b>' + INVOICE + ' #0</b> - ' + CUSTOMER + ': ZZ</p>';
        String expected = '<p>ZZ ' + CUSTOMER + ': - <b>#0 ' + INVOICE + '</b></p>';
        System.assertEquals(expected, DxRtlText.reorder(html));
        System.assertEquals('<td><span><i>' + CUSTOMER + '</i></span> ' + INVOICE + '</td>', DxRtlText.reorder('<td>' + INVOICE + ' <span><i>' + CUSTOMER + '</i></span></td>'));
    }

    @IsTest
    static void keepsTheSpacesAroundTheText() {
        System.assertEquals('  ' + CUSTOMER + ' ' + INVOICE + ' ', DxRtlText.reorderText(' ' + INVOICE + ' ' + CUSTOMER + '  '));
    }
}
