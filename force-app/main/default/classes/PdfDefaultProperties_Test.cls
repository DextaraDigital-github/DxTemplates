@IsTest
private class PdfDefaultProperties_Test {
    // A template that was never opened in the designer has no saved Page Properties. Generation from a Flow, the API or the
    // chained automation reads the template straight away, so the PDF page must work with the designer's defaults.
    @IsTest
    static void aTemplateWithoutSavedPagePropertiesStillGivesThePdfPageItsContent() {
        Document_Template__c template = new Document_Template__c(Name = 'Never opened', Related_To_Type__c = 'Account');
        insert template;
        Document__c document = new Document__c(Document_Template__c = template.Id, Document_Body__c = '<p>Body text</p>', Sequence__c = 0);
        insert document;

        Test.setCurrentPage(Page.renderAsPdfLWC);
        ApexPages.currentPage().getParameters().put('documentid', document.Id);
        ApexPages.currentPage().getParameters().put('selectedPageSize', 'A4');
        ApexPages.currentPage().getParameters().put('selectedPageOrientation', 'Portrait');

        DisplayPDFController controller = new DisplayPDFController();

        System.assertNotEquals(null, controller.displayText, 'the body is read');
        System.assert(controller.displayText.contains('Body text'), controller.displayText);
        System.assertNotEquals(null, controller.marPadList, 'the page margins come from the defaults');
        System.assertNotEquals(null, controller.marPadList.get('Margin-left'));
    }

    // A footer whose cells have no side padding is laid out by the PDF engine with the left cell squeezed, the middle cell at the
    // page edge and the right cell cut off the page (found in the real PDF), so the defaults keep the footers padded like the headers.
    @IsTest
    static void theDefaultFooterCellsHaveSidePadding() {
        Map<String, Object> footers = (Map<String, Object>) ((Map<String, Object>) JSON.deserializeUntyped(DefaultPageProperties.JSON_TEXT)).get('footerJSONVal');
        for (String cell : new List<String>{ 'footer_left', 'footer_center', 'footer_right' }) {
            String css = (String) footers.get(cell);
            System.assert(css.contains('padding-left: 10px'), cell + ': ' + css);
            System.assert(css.contains('padding-right: 10px'), cell + ': ' + css);
        }
    }

    // The first-page header cells of the defaults must be padded like the others and have the designer's white background
    // (they were black behind black text, and unpadded cells are laid out wrongly by the PDF engine).
    @IsTest
    static void theDefaultFirstPageHeaderCellsArePaddedAndWhite() {
        Map<String, Object> headers = (Map<String, Object>) ((Map<String, Object>) JSON.deserializeUntyped(DefaultPageProperties.JSON_TEXT)).get('headerJSONVal');
        for (String cell : new List<String>{ 'first_header_left', 'first_header_center', 'first_header_right' }) {
            String css = (String) headers.get(cell);
            System.assert(css.contains('padding-left: 10px'), cell + ': ' + css);
            System.assert(css.contains('padding-right: 10px'), cell + ': ' + css);
            System.assert(css.contains('background-color:#FFFFFF'), cell + ': ' + css);
        }
    }

    // A header or footer cell without side padding puts its text on the page edge and the PDF engine lays such a cell out wrongly
    // (found in the real PDF), so the server raises left and right padding given in px to at least the minimum. Larger values stay.
    @IsTest
    static void smallSidePaddingOfAHeaderOrFooterCellIsRaisedToTheMinimum() {
        String css = DisplayPDFController.ensureMinimumSidePadding('div.footer_left { padding-left: 0px; padding-right:5px; padding-top: 0px; }');
        System.assert(css.contains('padding-left: 10px'), css);
        System.assert(css.contains('padding-right:10px'), css);
        System.assert(css.contains('padding-top: 0px'), 'top padding is not touched: ' + css);
        String large = DisplayPDFController.ensureMinimumSidePadding('div.header_left { padding-left: 100px; padding-right: 70.5px; }');
        System.assertEquals('div.header_left { padding-left: 100px; padding-right: 70.5px; }', large);
    }

    @IsTest
    static void aCellWithoutSidePaddingGetsTheMinimumAndAPaddingShorthandIsLeftAlone() {
        String added = DisplayPDFController.ensureMinimumSidePadding('div.header_left { width: 100%; }');
        System.assert(added.contains('padding-left: 10px') && added.contains('padding-right: 10px'), added);
        System.assert(added.endsWith('}'), added);
        String shorthand = 'div.header_left { padding: 0px 3px; }';
        System.assertEquals(shorthand, DisplayPDFController.ensureMinimumSidePadding(shorthand));
        System.assertEquals(null, DisplayPDFController.ensureMinimumSidePadding(null));
    }

    @IsTest
    static void onlyHeaderAndFooterStylesAreChangedWhenThePageStylesAreSanitized() {
        Map<String, String> result = DisplayPDFController.getSanitizedHeaderJSON(new Map<String, String>{
            'footer_left' => 'div.footer_left { padding-left: 0px; }',
            'first_header_right' => 'div.first_header_right {\n padding-left: 1px;\n padding-right: 1px; }',
            'Table' => 'table { padding-left: 0px; }'
        });
        System.assert(result.get('footer_left').contains('padding-left: 10px'), result.get('footer_left'));
        System.assert(result.get('first_header_right').contains('padding-left: 10px') && result.get('first_header_right').contains('padding-right: 10px'), result.get('first_header_right'));
        System.assertEquals('table { padding-left: 0px; }', result.get('Table'));
    }

    @IsTest
    static void theFullWidthOfSavedHeaderAndFooterCellsIsRemovedSoThatPaddingStaysInsideTheColumn() {
        Map<String, String> result = DisplayPDFController.getSanitizedHeaderJSON(new Map<String, String>{
            'header_center' => 'div.header_center { position: running(header_center); width: 100%; max-width: 100%; padding-left: 20px; }',
            'footer_right' => 'div.footer_right {width:100%; border-top: 1px solid #000}',
            'header_left' => 'div.header_left { width: 40%; }',
            'Table' => 'table { width: 100%; }'
        });
        String header = result.get('header_center');
        System.assert(!header.contains(' width: 100%') && header.contains('max-width: 100%'), header);
        System.assert(!result.get('footer_right').contains('width:100%') && result.get('footer_right').contains('border-top'), result.get('footer_right'));
        System.assert(result.get('header_left').contains('width: 40%'), 'Another width is kept');
        System.assertEquals('table { width: 100%; }', result.get('Table'));
    }

    @IsTest
    static void marginsBetweenTwoColumnsBecomePaddingSoThatTheLineIsNotBroken() {
        String cell = '{ margin-left: 10px; margin-right: 10px; padding-left: 5px; padding-right: 20px; }';
        Map<String, String> styles = new Map<String, String>{
            'header_left' => 'div.header_left ' + cell,
            'header_center' => 'div.header_center ' + cell,
            'first_header_left' => 'div.first_header_left ' + cell,
            'footer_left' => 'div.footer_left ' + cell
        };
        DisplayPDFController.joinBandColumns(styles, 'header', 2);
        DisplayPDFController.joinBandColumns(styles, 'first_header', 1);
        DisplayPDFController.joinBandColumns(styles, 'footer', null);
        // outer edges keep their margin, inner edges turn it into padding
        System.assertEquals('div.header_left { margin-left: 10px; margin-right: 0px; padding-left: 5px; padding-right: 30px; }', styles.get('header_left'));
        System.assertEquals('div.header_center { margin-left: 0px; margin-right: 10px; padding-left: 15px; padding-right: 20px; }', styles.get('header_center'));
        System.assertEquals('div.first_header_left ' + cell, styles.get('first_header_left'));
        System.assertEquals('div.footer_left ' + cell, styles.get('footer_left'));
    }

    @IsTest
    static void relatedListRowsAndTotalsGetTheTableFont() {
        String rows = '<tbody><tr><td scope="col" width="100px" style="border: 1px solid black;">A</td><td Style = "color: red;">B</td></tr></tbody>';
        String result = ROsectionAutomationController.withDataFont(rows, 'Verdana, sans-serif');
        System.assert(result.contains('style="font-family: Verdana, sans-serif; border: 1px solid black;"'), result);
        System.assert(result.contains('Style = "font-family: Verdana, sans-serif; color: red;"'), result);
        System.assertEquals('<td style="font-family: serif" width="20%">C</td><td style="font-family: serif">D</td>',
            ROsectionAutomationController.withDataFont('<td width="20%">C</td><td>D</td>', 'serif'));
        System.assertEquals(rows, ROsectionAutomationController.withDataFont(rows, null));
        System.assertEquals(rows, ROsectionAutomationController.withDataFont(rows, 'a"><x'), 'a value that is not a font name is ignored');
    }

    // A pattern over the whole table used to end with "Regex too complicated" and no PDF.
    @IsTest
    static void aLongRelatedListStillGetsTheTableFont() {
        String cell = '<td colspan="1" scope="col" style="border: 1px solid black; text-align: left; padding: 4px;">Value of a cell</td>';
        String rows = '<tbody>' + ('<tr>' + cell.repeat(8) + '<td>x</td></tr>').repeat(800) + '</tbody>';
        String result = ROsectionAutomationController.withDataFont(rows, 'serif');
        System.assertEquals(7200, result.countMatches('font-family: serif'));
        System.assertEquals(rows, result.replace('font-family: serif; ', '').replace(' style="font-family: serif"', ''));
    }
}
