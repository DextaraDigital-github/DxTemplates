@IsTest
private class PlaceholderMerge_Test {
    private static String relatedType() {
        return Document_Template__c.Related_To_Type__c.getDescribe().getPicklistValues()[0].getValue();
    }

    private static Document_Template__c makeTemplate(String name) {
        Document_Template__c template = new Document_Template__c(Name = name, Related_To_Type__c = 'Account');
        insert template;
        return template;
    }

    private static Document_Template_Section__c makeSection(Document_Template__c template, String name, String type, Integer sequence, String content) {
        Document_Template_Section__c section = new Document_Template_Section__c(Name = name, Document_Template__c = template.Id, Type__c = type, Sequence__c = sequence, Section_Content__c = content);
        insert section;
        return section;
    }

    private static Map<String, String> runMerge(List<Document_Template_Section__c> sections, Map<String, Object> replaceData) {
        Account account = [SELECT Id FROM Account LIMIT 1];
        List<Document_Template_Section__c> merged = MergeFieldsClass.mergefieldsMethod(sections, account.Id, replaceData);
        Map<String, String> byName = new Map<String, String>();
        for (Document_Template_Section__c section : merged) { byName.put(section.Name, section.Section_Content__c); }
        return byName;
    }

    private static String table(String bodyRows) {
        return '<div><table><thead><tr><th>Product</th><th>Qty</th></tr></thead><tbody>' + bodyRows + '</tbody></table></div>';
    }

    @TestSetup
    static void data() {
        insert new Account(Name = 'Datamatics', Industry = 'Technology');
    }

    // ---------------------------------------------------------------- a table inside a Context or a table (##Section name##)

    @IsTest
    static void aTableIsTakenFromTheSameTemplateAndNotFromAnotherOneWithTheSameName() {
        Document_Template__c mine = makeTemplate('Mine');
        Document_Template__c other = makeTemplate('Other version');
        makeSection(other, 'Items', 'Table', 0, table('<tr><td>WRONG TEMPLATE</td><td>1</td></tr>'));
        Document_Template_Section__c context = makeSection(mine, 'Intro', 'Context', 0, '<p>See ##Items##</p>');
        Document_Template_Section__c items = makeSection(mine, 'Items', 'Table', 1, table('<tr><td>RIGHT</td><td>1</td></tr>'));

        Map<String, String> merged = runMerge(new List<Document_Template_Section__c>{ context, items }, new Map<String, Object>());

        System.assert(merged.get('Intro').contains('RIGHT'), merged.get('Intro'));
        System.assert(!merged.get('Intro').contains('WRONG TEMPLATE'), 'the table of another template must not be used');
        System.assert(!merged.containsKey('Items'), 'the embedded table is not printed a second time');
    }

    @IsTest
    static void aTableWithMoneyAndBackslashesInItIsEmbeddedAsItIs() {
        Document_Template__c template = makeTemplate('Prices');
        Document_Template_Section__c context = makeSection(template, 'Intro', 'Context', 0, '<p>##Prices##</p>');
        Document_Template_Section__c prices = makeSection(template, 'Prices', 'Table', 1, table('<tr><td>Total $1,200.50 and C:\\temp</td><td>$2</td></tr>'));

        Map<String, String> merged = runMerge(new List<Document_Template_Section__c>{ context, prices }, new Map<String, Object>());

        System.assert(merged.get('Intro').contains('Total $1,200.50 and C:\\temp'), merged.get('Intro'));
        System.assert(merged.get('Intro').contains('<td>$2</td>'));
    }

    @IsTest
    static void quotedEditorTableIsEmbeddedIntoHeaderJsonWithoutBreakingIt() {
        Document_Template__c template = makeTemplate('Header table JSON');
        String headerJson = JSON.serialize(new Map<String, Object>{
            'sectionsContent' => new List<Object>{
                new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p>Start ##Quoted table## end</p>' }
            }
        });
        Document_Template_Section__c header = makeSection(template, 'Header content', 'Header', 0, headerJson);
        Document_Template_Section__c tableSection = makeSection(
            template,
            'Quoted table',
            'Table',
            1,
            '<div style=""><table class="mytable" data-id="mytab" style="font-family: Verdana, sans-serif;"><tbody><tr><td title="quoted">Editor table</td></tr></tbody></table></div>'
        );
        Account account = [SELECT Id FROM Account LIMIT 1];

        List<Document_Template_Section__c> merged = MergeFieldsClass.mergefieldsMethod(
            new List<Document_Template_Section__c>{ header, tableSection },
            account.Id,
            new Map<String, Object>()
        );
        String mergedHeader;
        for (Document_Template_Section__c section : merged) {
            if (section.Name == 'Header content') { mergedHeader = section.Section_Content__c; }
        }

        Map<String, Object> parsed = (Map<String, Object>) JSON.deserializeUntyped(mergedHeader);
        List<Object> headerItems = (List<Object>) parsed.get('sectionsContent');
        String embeddedValue = String.valueOf(((Map<String, Object>) headerItems[0]).get('value'));
        System.assert(embeddedValue.contains('class="mytable"'), embeddedValue);
        System.assert(embeddedValue.contains('title="quoted"'), embeddedValue);
        System.assert(embeddedValue.contains('Editor table'), embeddedValue);
        System.assertEquals(1, merged.size(), 'the embedded Table is not also emitted at its original sequence');
    }

    @IsTest
    static void aSectionNameWithBracketsAndDotsWorksAsAPlaceholder() {
        Document_Template__c template = makeTemplate('Names');
        Document_Template_Section__c context = makeSection(template, 'Intro', 'Context', 0, '<p>##Items (2.0)+##</p>');
        Document_Template_Section__c items = makeSection(template, 'Items (2.0)+', 'Table', 1, table('<tr><td>FOUND</td><td>1</td></tr>'));

        Map<String, String> merged = runMerge(new List<Document_Template_Section__c>{ context, items }, new Map<String, Object>());

        System.assert(merged.get('Intro').contains('FOUND'), merged.get('Intro'));
    }

    @IsTest
    static void mergeFieldsInsideAnEmbeddedTableAreResolved() {
        Document_Template__c template = makeTemplate('Fields');
        Document_Template_Section__c context = makeSection(template, 'Intro', 'Context', 0, '<p>##Facts##</p>');
        Document_Template_Section__c facts = makeSection(template, 'Facts', 'Table', 1, table('<tr><td>{!Account.Industry}</td><td>1</td></tr>'));

        Map<String, String> merged = runMerge(new List<Document_Template_Section__c>{ context, facts }, new Map<String, Object>());

        System.assert(merged.get('Intro').contains('Technology'), 'the field only used inside the embedded table: ' + merged.get('Intro'));
        System.assert(!merged.get('Intro').contains('{!Account.Industry}'));
    }

    @IsTest
    static void aTableInsideATableCellIsEmbeddedToo() {
        Document_Template__c template = makeTemplate('Nested');
        Document_Template_Section__c outerTable = makeSection(template, 'Outer', 'Table', 0, table('<tr><td><p>##Inner##</p></td><td>1</td></tr>'));
        Document_Template_Section__c innerTable = makeSection(template, 'Inner', 'Table', 1, table('<tr><td>INNER ROW</td><td>1</td></tr>'));

        Map<String, String> merged = runMerge(new List<Document_Template_Section__c>{ outerTable, innerTable }, new Map<String, Object>());

        System.assert(merged.get('Outer').contains('INNER ROW'), merged.get('Outer'));
        System.assert(!merged.get('Outer').contains('<p><div'), 'a table is not a child of a paragraph: ' + merged.get('Outer'));
    }

    @IsTest
    static void dynamicChildRowsSortLimitMergeScalarsAndTotalTheSelectedRows() {
        Account parent = new Account(Name = 'ZZ Dyn Test Parent');
        insert parent;
        insert new List<Opportunity>{
            new Opportunity(Name = 'ZZ Dyn A & Sons', AccountId = parent.Id, StageName = 'Prospecting', CloseDate = Date.today().addDays(1), Amount = 5.50),
            new Opportunity(Name = 'ZZ Dyn B', AccountId = parent.Id, StageName = 'Prospecting', CloseDate = Date.today().addDays(2), Amount = 20.00)
        };
        Document_Template__c template = makeTemplate('Dynamic table');
        Document_Template_Section__c rows = makeSection(
            template,
            'Dynamic rows',
            'Table',
            0,
            '<table class="mytable"><thead><tr><th>Name</th><th>Total</th></tr></thead><tbody>'
                + '<tr data-rowvalue="1"><td>{!Opportunity.Name}</td><td>{!Opportunity.Amount}</td></tr>'
                + '<tr data-rowvalue="2"><td>Selected total</td><td>{{total:Amount}}</td></tr>'
                + '</tbody></table>'
        );
        rows.Section_Details__c = JSON.serialize(new Map<String, Object>{
            'dxTableV1' => new Map<String, Object>{
                'version' => 1,
                'repeat' => new Map<String, Object>{
                    'enabled' => true,
                    'relationship' => 'Opportunities',
                    'templateRowId' => 'row1',
                    'sortField' => 'Name',
                    'sortDirection' => 'ASC',
                    'limit' => 1
                }
            }
        });
        update rows;

        List<Document_Template_Section__c> sections = [
            SELECT Id, Name, Section_Content__c, Section_Details__c, Type__c
            FROM Document_Template_Section__c
            WHERE Document_Template__c = :template.Id
        ];
        List<Document_Template_Section__c> merged = MergeFieldsClass.mergefieldsMethod(sections, parent.Id, new Map<String, Object>());
        String result = merged[0].Section_Content__c;

        System.assert(result.contains('ZZ Dyn A &amp; Sons'), result);
        System.assert(!result.contains('ZZ Dyn B'), 'the selected sort/limit set repeats one child row: ' + result);
        System.assert(result.contains('$5.50'), 'the total uses only the post-limit row set: ' + result);
        System.assertEquals(3, result.countMatches('<tr'), 'one header, one repeated child row, and one total row');

        List<Document_Template_Section__c> multiSections = [
            SELECT Id, Name, Section_Content__c, Section_Details__c, Type__c
            FROM Document_Template_Section__c
            WHERE Document_Template__c = :template.Id
        ];
        List<Document_Template_Section__c> multi = MergeFieldsClass.mergefieldsMethodMultiple(
            multiSections,
            new List<String>{ String.valueOf(parent.Id) }
        );
        System.assertEquals(1, multi.size());
        System.assert(multi[0].Section_Content__c.contains('ZZ Dyn A &amp; Sons'), multi[0].Section_Content__c);

        List<Document_Template_Section__c> pdfSections = [
            SELECT Id, Name, Section_Content__c, Section_Details__c, Type__c
            FROM Document_Template_Section__c
            WHERE Document_Template__c = :template.Id
        ];
        Map<Id, List<Document_Template_Section__c>> multiplePdfs = MergeFieldsClass.mergefieldsMethodMultiplePdf(
            pdfSections,
            new List<String>{ String.valueOf(parent.Id) }
        );
        System.assert(multiplePdfs.containsKey(parent.Id));
        System.assert(multiplePdfs.get(parent.Id)[0].Section_Content__c.contains('ZZ Dyn A &amp; Sons'));
    }

    @IsTest
    static void dynamicRowsUseTheVersionedChartSpecAndSharedTableRenderer() {
        Account parent = new Account(Name = 'ZZ Chart Test Parent');
        insert parent;
        insert new List<Opportunity>{
            new Opportunity(Name = 'ZZ Chart Alpha', AccountId = parent.Id, StageName = 'Prospecting', CloseDate = Date.today().addDays(1), Amount = 30, Probability = 40),
            new Opportunity(Name = 'ZZ Chart Beta', AccountId = parent.Id, StageName = 'Closed Won', CloseDate = Date.today().addDays(2), Amount = 70, Probability = 80)
        };
        Document_Template__c template = makeTemplate('Dynamic chart');
        Document_Template_Section__c rows = makeSection(
            template,
            'Chart rows',
            'Table',
            0,
            '<div><table><tbody><tr data-rowvalue="1"><td>{!Opportunity.Name}</td></tr></tbody></table></div>'
        );
        rows.Section_Details__c = JSON.serialize(new Map<String, Object>{
            'unknownDetails' => new Map<String, Object>{ 'keep' => true },
            'dxTableV1' => new Map<String, Object>{
                'version' => 1,
                'repeat' => new Map<String, Object>{
                    'enabled' => true,
                    'relationship' => 'Opportunities',
                    'templateRowId' => 'row1',
                    'sortField' => 'Name',
                    'sortDirection' => 'ASC',
                    'limit' => 10
                }
            },
            'dxChartV1' => new Map<String, Object>{
                'version' => 1,
                'enabled' => true,
                'type' => 'stackedBar',
                'title' => 'ZZ Opportunity Mix',
                'categoryField' => 'StageName',
                'showValueLabels' => true,
                'showLegend' => true,
                'series' => new List<Object>{
                    new Map<String, Object>{ 'field' => 'Amount', 'label' => 'Amount', 'color' => '#123456' },
                    new Map<String, Object>{ 'field' => 'Probability', 'label' => 'Probability', 'color' => '#abcdef' }
                }
            }
        });
        update rows;

        List<Document_Template_Section__c> sections = [
            SELECT Id, Name, Section_Content__c, Section_Details__c, Type__c
            FROM Document_Template_Section__c
            WHERE Document_Template__c = :template.Id
        ];
        List<Document_Template_Section__c> merged = MergeFieldsClass.mergefieldsMethod(sections, parent.Id, new Map<String, Object>());
        String output = merged[0].Section_Content__c;
        System.assert(output.contains('ZZ Opportunity Mix'), output);
        System.assert(output.contains('Prospecting') && output.contains('Closed Won'), output);
        System.assert(output.contains('bgcolor="#123456"') && output.contains('bgcolor="#abcdef"'), output);
        System.assert(output.contains('30') && output.contains('70'), output);
        System.assert(!output.contains('calc(') && !output.contains('linear-gradient') && !output.contains('transform'), output);
    }

    @IsTest
    static void dynamicChildRowsRemoveTheTemplateWhenThereAreNoRelatedRecords() {
        Account parent = new Account(Name = 'ZZ Dyn Test Empty');
        insert parent;
        Document_Template__c template = makeTemplate('Dynamic empty table');
        Document_Template_Section__c rows = makeSection(
            template,
            'Dynamic rows',
            'Table',
            0,
            '<table><tbody><tr data-rowvalue="1"><td>{!Opportunity.Name}</td></tr></tbody></table>'
        );
        rows.Section_Details__c = '{"dxTableV1":{"version":1,"repeat":{"enabled":true,"relationship":"Opportunities","templateRowId":"row1","sortField":"Name","sortDirection":"ASC","limit":10}}}';
        update rows;

        List<Document_Template_Section__c> sections = [
            SELECT Id, Name, Section_Content__c, Section_Details__c, Type__c
            FROM Document_Template_Section__c
            WHERE Document_Template__c = :template.Id
        ];
        List<Document_Template_Section__c> merged = MergeFieldsClass.mergefieldsMethod(sections, parent.Id, new Map<String, Object>());

        System.assertEquals(1, merged.size());
        System.assert(!merged[0].Section_Content__c.contains('{!Opportunity.Name}'), merged[0].Section_Content__c);
        System.assertEquals(0, merged[0].Section_Content__c.countMatches('<tr'), merged[0].Section_Content__c);
    }

    @IsTest
    static void tableFiltersUseChildRowsAndParentScopedColumns() {
        Account parent = new Account(Name = 'ZZ Filter Test Parent');
        insert parent;
        insert new List<Opportunity>{
            new Opportunity(Name = 'ZZ Filter Test Keep', AccountId = parent.Id, StageName = 'Closed Won', CloseDate = Date.today().addDays(1), Amount = 12),
            new Opportunity(Name = 'ZZ Filter Test Skip', AccountId = parent.Id, StageName = 'Prospecting', CloseDate = Date.today().addDays(2), Amount = 25)
        };
        Document_Template__c template = makeTemplate('Filtered dynamic table');
        Document_Template_Section__c rows = makeSection(
            template,
            'Filtered rows',
            'Table',
            0,
            '<table><thead><tr><th data-headercell="Header 1">Name</th><th data-headercell="Header 2">Amount</th></tr></thead>'
                + '<tbody><tr data-rowvalue="1"><td data-bodycell="row1col1">{!Opportunity.Name}</td>'
                + '<td data-bodycell="row1col2">{!Opportunity.Amount}</td></tr></tbody></table>'
        );
        rows.Section_Details__c = JSON.serialize(new Map<String, Object>{
            'dxTableV1' => new Map<String, Object>{
                'version' => 1,
                'repeat' => new Map<String, Object>{
                    'enabled' => true,
                    'relationship' => 'Opportunities',
                    'templateRowId' => 'row1',
                    'sortField' => 'Name',
                    'sortDirection' => 'ASC',
                    'limit' => 10
                },
                'filters' => new Map<String, Object>{
                    'rows' => new Map<String, Object>{
                        'row1' => new Map<String, Object>{
                            'expression' => 'Condition1',
                            'conditions' => new List<Object>{
                                new Map<String, Object>{
                                    'conditionName' => 'Condition1',
                                    'selectedObject' => 'Opportunity',
                                    'selectedField' => 'StageName',
                                    'operator' => '==',
                                    'value' => 'Closed Won',
                                    'dataType' => 'PICKLIST'
                                }
                            }
                        }
                    },
                    'columns' => new Map<String, Object>{
                        'Header 2' => new Map<String, Object>{
                            'expression' => 'Condition1',
                            'conditions' => new List<Object>{
                                new Map<String, Object>{
                                    'conditionName' => 'Condition1',
                                    'selectedObject' => 'Account',
                                    'selectedField' => 'Name',
                                    'operator' => '==',
                                    'value' => 'ZZ Filter Test Other Parent',
                                    'dataType' => 'STRING'
                                }
                            }
                        }
                    }
                }
            }
        });
        update rows;

        List<Document_Template_Section__c> sections = [
            SELECT Id, Name, Section_Content__c, Section_Details__c, Type__c
            FROM Document_Template_Section__c
            WHERE Document_Template__c = :template.Id
        ];
        List<Document_Template_Section__c> merged = MergeFieldsClass.mergefieldsMethod(sections, parent.Id, new Map<String, Object>());
        String result = merged[0].Section_Content__c;

        System.assert(result.contains('ZZ Filter Test Keep'), result);
        System.assert(!result.contains('ZZ Filter Test Skip'), result);
        System.assert(result.contains('data-headercell="Header 2" style="display: none;"'), result);
        System.assert(result.contains('data-bodycell="row1col2" style="display: none;"'), result);
        System.assert(!result.contains('row2col1'), 'only the matching child row remains: ' + result);
    }

    @IsTest
    static void embeddedTablesAreStillProcessedWhenFlowOrApexValuesAreUsedInTheSameTemplate() {
        Document_Template__c template = makeTemplate('Both');
        Document_Template_Section__c context = makeSection(template, 'Intro', 'Context', 0, '<p>##Facts##</p>');
        Document_Template_Section__c facts = makeSection(template, 'Facts', 'Table', 1, table('<tr><td>FACT</td><td>1</td></tr>'));
        Document_Template_Section__c lines = makeSection(template, 'Lines', 'Table', 2, table('<tr><td>%%Items.Product%%</td><td>%%Items.Qty%%</td></tr>'));

        Map<String, String> merged = runMerge(new List<Document_Template_Section__c>{ context, facts, lines },
            new Map<String, Object>{ 'Items' => new List<Object>{ new Map<String, Object>{ 'Product' => 'Pen', 'Qty' => '2' } } });

        System.assert(merged.get('Intro').contains('FACT'), 'the embedded table: ' + merged.get('Intro'));
        System.assert(merged.get('Lines').contains('Pen'));
    }

    // The chained and multi-record generation loads the sections with its own query (the one used by documentAutomationController).
    @IsTest
    static void embeddedTablesAlsoWorkWhenTheSectionsAreLoadedForSeveralRecords() {
        Document_Template__c template = makeTemplate('Bulk');
        makeSection(template, 'Intro', 'Context', 0, '<p>##Facts##</p>');
        makeSection(template, 'Facts', 'Table', 1, table('<tr><td>{!Account.Industry}</td><td>1</td></tr>'));
        Account account = [SELECT Id FROM Account LIMIT 1];

        List<Document_Template_Section__c> sections = DisplayPDFController.getTemplateSectionsMulRecords(template.Id, new List<String>{ account.Id }, null);

        String all = '';
        for (Document_Template_Section__c section : sections) { all += section.Section_Content__c; }
        System.assertEquals(1, sections.size(), 'the embedded table is not a section of its own any more');
        System.assert(all.contains('Technology'), 'the table is in the Context and its field is resolved: ' + all);
        System.assert(!all.contains('##'), all);
    }

    // ---------------------------------------------------------------- values from a Flow or an Apex class (%%token%%)

    @IsTest
    static void aValueFromAFlowOrApexClassIsPlacedInContextText() {
        Document_Template__c template = makeTemplate('Letter');
        Document_Template_Section__c context = makeSection(template, 'Intro', 'Context', 0, '<p>Dear %%CustomerName%%, your total is %%Total%%.</p>');

        Map<String, String> merged = runMerge(new List<Document_Template_Section__c>{ context },
            new Map<String, Object>{ 'CustomerName' => 'Datamatics', 'Total' => '$1,200.50' });

        System.assertEquals('<p>Dear Datamatics, your total is $1,200.50.</p>', merged.get('Intro'));
    }

    @IsTest
    static void aListFromAFlowOrApexClassFillsTheRowsOfATable() {
        Document_Template__c template = makeTemplate('Lines');
        Document_Template_Section__c lines = makeSection(template, 'Lines', 'Table', 0, table('<tr><td>%%Items.Product%%</td><td>%%Items.Qty%%</td></tr>'));

        Map<String, String> merged = runMerge(new List<Document_Template_Section__c>{ lines },
            new Map<String, Object>{ 'Items' => new List<Object>{
                new Map<String, Object>{ 'Product' => 'Pen', 'Qty' => '2' },
                new Map<String, Object>{ 'Product' => 'Ink', 'Qty' => '5' },
                new Map<String, Object>{ 'Product' => 'Pad', 'Qty' => '9' } } });

        String content = merged.get('Lines');
        System.assertEquals(4, content.countMatches('<tr'), '1 header row and 3 data rows: ' + content);
        System.assert(content.contains('<td>Pen</td>') && content.contains('<td>Ink</td>') && content.contains('<td>Pad</td>'), content);
        System.assert(!content.contains('%%'));
    }

    @IsTest
    static void valuesWithMoneyAmpersandsAndAngleBracketsGoIntoTheTableSafely() {
        Document_Template__c template = makeTemplate('Safe');
        Document_Template_Section__c lines = makeSection(template, 'Lines', 'Table', 0, table('<tr><td>%%Items.Product%%</td><td>%%Items.Qty%%</td></tr>'));

        Map<String, String> merged = runMerge(new List<Document_Template_Section__c>{ lines },
            new Map<String, Object>{ 'Items' => new List<Object>{
                new Map<String, Object>{ 'Product' => 'Smith & Sons', 'Qty' => '$1,200' },
                new Map<String, Object>{ 'Product' => 'a < b', 'Qty' => '<b>bold</b>' },
                new Map<String, Object>{ 'Product' => 'Item <special> & more', 'Qty' => '<span style="color:red">hi</span>' } } });

        String content = merged.get('Lines');
        System.assert(content.contains('$1,200'), 'a dollar amount must survive: ' + content);
        System.assert(content.contains('Smith &amp; Sons'), 'an ampersand in text is escaped so the PDF page stays valid: ' + content);
        System.assert(content.contains('a &lt; b'), content);
        System.assert(content.contains('<td><b>bold</b></td>'), 'a value that is HTML is kept: ' + content);
        System.assert(content.contains('<span style="color:red">hi</span>'), 'HTML with attributes is kept: ' + content);
        System.assert(content.contains('Item &lt;special&gt; &amp; more'), 'angle brackets around an unknown word are text, not a tag: ' + content);
    }

    // A long list from a class or Flow: finding the rows and tokens with regular expressions failed with "Regex too complicated"
    // from about 5,000 rows.
    @IsTest
    static void aTableOfEightThousandRowsIsFilledWithoutRegexLimits() {
        Document_Template__c template = makeTemplate('Many rows');
        Document_Template_Section__c lines = makeSection(template, 'Lines', 'Table', 0, table('<tr><td>%%Items.Product%%</td><td>%%Items.Qty%%</td></tr>'));
        List<Object> items = new List<Object>();
        for (Integer i = 1; i <= 8000; i++) { items.add(new Map<String, Object>{ 'Product' => 'Item ' + i, 'Qty' => String.valueOf(i) }); }

        Map<String, String> merged = runMerge(new List<Document_Template_Section__c>{ lines }, new Map<String, Object>{ 'Items' => items });

        String content = merged.get('Lines');
        System.assertEquals(8001, content.countMatches('<tr'), '1 header row and 8000 data rows');
        System.assert(content.contains('<td>Item 8000</td><td>8000</td>'));
        System.assert(!content.contains('%%'));
    }

    @IsTest
    static void aTokenWithoutAValueIsNotPrintedAsPlaceholderText() {
        Document_Template__c template = makeTemplate('Missing');
        Document_Template_Section__c context = makeSection(template, 'Intro', 'Context', 0, '<p>Hello %%Nobody%%!</p>');

        Map<String, String> merged = runMerge(new List<Document_Template_Section__c>{ context }, new Map<String, Object>{ 'Other' => 'x' });

        System.assertEquals('<p>Hello !</p>', merged.get('Intro'));
    }

    @IsTest
    static void sectionsWithoutTokensAreLeftAlone() {
        Document_Template__c template = makeTemplate('Plain');
        Document_Template_Section__c plain = makeSection(template, 'Plain', 'Context', 0, '<p>No tokens here.</p>');
        Document_Template_Section__c lines = makeSection(template, 'Lines', 'Table', 1, table('<tr><td>%%Items.Product%%</td><td>%%Items.Qty%%</td></tr>'));

        Map<String, String> merged = runMerge(new List<Document_Template_Section__c>{ plain, lines },
            new Map<String, Object>{ 'Items' => new List<Object>{ new Map<String, Object>{ 'Product' => 'Pen', 'Qty' => '2' } } });

        System.assertEquals('<p>No tokens here.</p>', merged.get('Plain'));
    }

    // ---------------------------------------------------------------- formatted {!Object.Field} merge fields (M8)

    @IsTest
    static void mergeFieldsFormatValuesHandleCaseSpacesAndRelationships() {
        Account acc = new Account(Name = 'Smith & Jones', AnnualRevenue = 125000000, NumberOfEmployees = 2500, Industry = 'Technology');
        insert acc;
        Opportunity opp = new Opportunity(Name = 'Big Deal', AccountId = acc.Id, StageName = 'Prospecting', CloseDate = Date.newInstance(2027, 1, 1), Amount = 50000, Probability = 40);
        insert opp;

        Document_Template__c template = makeTemplate('Formatted');
        Document_Template_Section__c sec = makeSection(
            template,
            'Body',
            'Context',
            0,
            '<p>{!opportunity.name} | {! Opportunity.Account.Name } | {!Opportunity.Account.AnnualRevenue} | {!Opportunity.CloseDate} | {!Opportunity.Probability} | {!Opportunity.IsClosed} | {!Opportunity.UnknownField__c}</p>'
        );

        List<Document_Template_Section__c> merged = MergeFieldsClass.mergefieldsMethod(
            new List<Document_Template_Section__c>{ sec },
            opp.Id,
            new Map<String, Object>()
        );
        String content = merged[0].Section_Content__c;
        System.assert(content.contains('Big Deal'), content);
        System.assert(content.contains('Smith &amp; Jones'), 'ampersand should be escaped: ' + content);
        System.assert(content.contains('125,000,000') && !content.contains('125,000,000.00'), 'currency should be formatted: ' + content);
        System.assert(content.contains(Date.newInstance(2027, 1, 1).format()), 'date should be formatted: ' + content);
        System.assert(content.contains('40%'), 'percent should be formatted: ' + content);
        System.assert(content.contains('No'), 'boolean should be Yes/No: ' + content);
        System.assert(content.contains('{!Opportunity.UnknownField__c}'), 'unknown field stays literal: ' + content);
    }

    @IsTest
    static void translationMatchWinsOverFormatting() {
        Account acc = new Account(Name = 'Trans Co', Industry = 'Technology');
        insert acc;
        Document_Template__c template = makeTemplate('Translated');
        Document_Template_Section__c sec = makeSection(template, 'Body', 'Context', 0, '<p>{!Account.Industry}</p>');
        insert new Translator__c(
            Name = 'Technology',
            DxCPQ__FieldValue__c = 'Technology',
            Translated_Value__c = 'Technologie',
            Language__c = 'en_US',
            DocumentTemplate__c = template.Id
        );

        List<Document_Template_Section__c> merged = MergeFieldsClass.mergefieldsMethod(
            new List<Document_Template_Section__c>{ sec },
            acc.Id,
            new Map<String, Object>()
        );
        System.assertEquals('<p>Technologie</p>', merged[0].Section_Content__c);
    }

    @IsTest
    static void multipleAndMultiplePdfPathsFormatMergeFieldsConsistently() {
        Account acc = new Account(Name = 'Multi & Co', AnnualRevenue = 1000, NumberOfEmployees = 1200);
        insert acc;
        Document_Template__c template = makeTemplate('Multi');
        Document_Template_Section__c sec = makeSection(template, 'Body', 'Context', 0, '<p>{! account.name }|{!Account.AnnualRevenue}|{!Account.NumberOfEmployees}</p>');

        List<Document_Template_Section__c> multi = MergeFieldsClass.mergefieldsMethodMultiple(
            new List<Document_Template_Section__c>{ sec.clone(true, true, true, true) },
            new List<String>{ acc.Id }
        );
        System.assertEquals(1, multi.size());
        System.assert(multi[0].Section_Content__c.contains('Multi &amp; Co|'), multi[0].Section_Content__c);
        System.assert(multi[0].Section_Content__c.contains('1,000|1,200'), multi[0].Section_Content__c);

        Map<Id, List<Document_Template_Section__c>> multiPdf = MergeFieldsClass.mergefieldsMethodMultiplePdf(
            new List<Document_Template_Section__c>{ sec.clone(true, true, true, true) },
            new List<String>{ acc.Id }
        );
        System.assert(multiPdf.containsKey(acc.Id));
        System.assert(multiPdf.get(acc.Id)[0].Section_Content__c.contains('1,000|1,200'), multiPdf.get(acc.Id)[0].Section_Content__c);
    }

    @IsTest
    static void scaleTwoCurrencyFormatsTrailingZerosAndNegatives() {
        Schema.DescribeFieldResult amountField = MergeValueFormatter.describePath('Opportunity', 'Amount');
        System.assertEquals(2, amountField.getScale(), 'Opportunity.Amount should have scale 2');

        String formattedPos = MergeValueFormatter.format(amountField, 1234.5, null);
        String formattedNeg = MergeValueFormatter.format(amountField, -1234.5, null);
        String formattedZero = MergeValueFormatter.format(amountField, 0, null);
        String formattedThousand = MergeValueFormatter.format(amountField, 1000, null);

        System.assert(formattedPos.endsWith('1,234.50'), formattedPos);
        System.assert(!formattedPos.startsWith('-'), formattedPos);
        System.assert(formattedNeg.startsWith('-') && formattedNeg.endsWith('1,234.50'), formattedNeg);
        System.assert(formattedZero.endsWith('0.00'), formattedZero);
        System.assert(formattedThousand.endsWith('1,000.00'), formattedThousand);
        if (UserInfo.getDefaultCurrency() == 'USD') {
            System.assertEquals('$1,234.50', formattedPos);
            System.assertEquals('-$1,234.50', formattedNeg);
            System.assertEquals('$0.00', formattedZero);
            System.assertEquals('$1,000.00', formattedThousand);
        }
    }

    // A reader who may not see the related records (a portal licence has no Opportunities) must not get merge codes in the PDF.
    @IsTest
    static void aRepeatingTableTheUserMayNotReadPrintsNoMergeCodes() {
        User reader = new User(ProfileId = [SELECT Id FROM Profile WHERE Name = 'Standard Platform User' LIMIT 1].Id, LastName = 'ZZ Reader', Alias = 'zzread',
            Email = 'zz.reader@example.com', Username = 'zz.reader.' + UserInfo.getOrganizationId() + '@example.com',
            TimeZoneSidKey = 'America/Los_Angeles', LocaleSidKey = 'en_US', EmailEncodingKey = 'UTF-8', LanguageLocaleKey = 'en_US');
        Document_Template_Section__c section = makeSection(makeTemplate('ZZ Reader'), 'Deals', 'Table', 1,
            table('<tr><td>{!Opportunity.Name}</td><td>{!Opportunity.Amount}</td></tr>'));
        section.Section_Details__c = '{"dxTableV1":{"repeat":{"enabled":true,"relationship":"Opportunities","templateRowId":"row2","limit":10}}}';
        update section;
        System.runAs(new User(Id = UserInfo.getUserId())) {
            insert reader;
            insert new PermissionSetAssignment(AssigneeId = reader.Id, PermissionSetId = [SELECT Id FROM PermissionSet WHERE Name = 'Dx_Template_User_Access' LIMIT 1].Id);
        }
        System.runAs(reader) {
            System.assert(!Schema.sObjectType.Opportunity.isAccessible(), 'this user must not see Opportunities');
            Account account = new Account(Name = 'ZZ Reader account');
            insert account;
            String merged = MergeFieldsClass.mergefieldsMethod(new List<Document_Template_Section__c>{ section }, account.Id, new Map<String, Object>())[0].Section_Content__c;
            System.assert(!merged.contains('{!'), merged);
            System.assert(merged.contains('<th>Product</th>'), 'the heading stays: ' + merged);
        }
    }
}
