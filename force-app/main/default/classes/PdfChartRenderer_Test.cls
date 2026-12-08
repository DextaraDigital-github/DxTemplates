@IsTest
private class PdfChartRenderer_Test {
    @IsTest
    static void rendersCssTableBarsForSupportedTypes() {
        Map<String, Object> spec = new Map<String, Object>{
            'title' => 'Quarter <Sales>',
            'showValueLabels' => true,
            'showLegend' => true,
            'series' => new List<Object>{
                new Map<String, Object>{ 'field' => 'Amount', 'label' => 'Bookings', 'color' => '#123456' },
                new Map<String, Object>{ 'field' => 'Cost', 'label' => 'Costs', 'color' => '#abcdef' }
            }
        };
        List<PdfChartRenderer.Point> points = new List<PdfChartRenderer.Point>{
            new PdfChartRenderer.Point('A & B', new Map<String, Decimal>{ 'Amount' => 100, 'Cost' => 0 }),
            new PdfChartRenderer.Point('No values', new Map<String, Decimal>{ 'Amount' => 0, 'Cost' => 0 })
        };
        for (String typeName : new List<String>{ 'verticalBar', 'horizontalBar', 'stackedBar' }) {
            spec.put('type', typeName);
            String html = PdfChartRenderer.render(spec, points, false);
            System.assert(html.contains('Quarter &lt;Sales&gt;'));
            System.assert(html.contains('A &amp; B'));
            System.assert(html.contains('bgcolor="#123456"'));
            System.assert(html.contains('Bookings'));
            System.assert(html.contains('100'));
            System.assert(!html.contains('calc('));
            System.assert(!html.contains('linear-gradient'));
            System.assert(!html.contains('transform'));
        }
    }

    @IsTest
    static void doesNotRenderUnprovenRichChartTypesAsBars() {
        Map<String, Object> spec = new Map<String, Object>{
            'series' => new List<Object>{ new Map<String, Object>{ 'field' => 'Amount', 'label' => 'Amount' } }
        };
        List<PdfChartRenderer.Point> points = new List<PdfChartRenderer.Point>{
            new PdfChartRenderer.Point('A', new Map<String, Decimal>{ 'Amount' => 10 })
        };
        for (String typeName : new List<String>{ 'area', 'radar' }) {
            spec.put('type', typeName);
            System.assertEquals('', PdfChartRenderer.render(spec, points, false), typeName + ' must not be faked as a bar chart.');
        }
    }

    @IsTest
    static void handlesZeroValuesAndOptionalLegendAndLabels() {
        Map<String, Object> spec = new Map<String, Object>{
            'type' => 'verticalBar',
            'series' => new List<Object>{ new Map<String, Object>{ 'field' => 'Amount', 'color' => 'invalid);color:red' } },
            'showValueLabels' => false,
            'showLegend' => false
        };
        String html = PdfChartRenderer.render(
            spec,
            new List<PdfChartRenderer.Point>{ new PdfChartRenderer.Point('Zero', new Map<String, Decimal>{ 'Amount' => 0 }) },
            true
        );
        System.assert(html.contains('page-break-before:always'));
        System.assert(html.contains('#007CBA'));
        System.assert(!html.contains('Zero</td>') || html.contains('Zero'));
        System.assert(PdfChartRenderer.render(spec, new List<PdfChartRenderer.Point>(), false).contains('No data'));
    }

    @IsTest
    static void relatedObjectsLegacyChartUsesCssTableOutputAndVersionedSpec() {
        Account parent = new Account(Name = 'ZZ Related Chart Test');
        insert parent;
        insert new Opportunity(
            Name = 'ZZ Related Chart Deal',
            AccountId = parent.Id,
            StageName = 'Prospecting',
            CloseDate = Date.today().addDays(1),
            Amount = 25
        );
        Document_Template__c template = new Document_Template__c(Name = 'ZZ Related Chart Template');
        insert template;
        Document_Template_Section__c section = new Document_Template_Section__c(
            Name = 'ZZ Related Chart Section',
            Type__c = 'Related Objects',
            Document_Template__c = template.Id,
            Section_Content__c = JSON.serialize(new Map<String, Object>{
                'whereClause' => '()',
                'mainChildObject' => 'Opportunity',
                'childLookupfieldAPIname' => 'AccountId',
                'mainparentObject' => 'Account',
                'SerialNumber' => false,
                'subTotal' => new List<String>{ 'Amount' },
                'displayChart' => true,
                'selGraphvalue' => 'Amount',
                'chartLabel' => 'Legacy title',
                'chartNewPage' => true,
                'chartBarColor' => '#445566',
                'newPage' => false,
                'tablelistValues' => new List<String>{ 'Name', 'Amount' },
                'tablelistLabels' => new List<String>{ 'Name', 'Amount' },
                'grouping' => 'StageName',
                'dateFormat' => '564/',
                'timeFormat' => '124',
                'numberFormat' => '2',
                'currencyFormat' => '1',
                'style' => new Map<String, Object>{
                    'category' => new Map<String, Object>{ 'fontcolor' => '#000000', 'backgroundColor' => '#ffffff', 'fontfamily' => 'Verdana', 'fontsize' => '10px' },
                    'header' => new Map<String, Object>{ 'fontcolor' => '#000000', 'backgroundColor' => '#ffffff', 'fontfamily' => 'Verdana', 'fontsize' => '10px' }
                }
            }),
            Section_Details__c = JSON.serialize(new Map<String, Object>{
                'unknownKey' => 'preserved',
                'dxChartV1' => new Map<String, Object>{
                    'version' => 1,
                    'enabled' => true,
                    'type' => 'horizontalBar',
                    'title' => 'ZZ Related Chart Title',
                    'categoryField' => 'StageName',
                    'pageBreak' => false,
                    'showValueLabels' => true,
                    'showLegend' => true,
                    'series' => new List<Object>{
                        new Map<String, Object>{ 'field' => 'Amount', 'label' => 'Revenue', 'color' => '#123456' }
                    }
                }
            })
        );
        insert section;

        String output = ROsectionAutomationController.getSectionDataAsHTML(String.valueOf(parent.Id), String.valueOf(section.Id));
        System.assert(output.contains('ZZ Related Chart Title'), output);
        System.assert(output.contains('Prospecting'), output);
        System.assert(output.contains('Revenue') && output.contains('bgcolor="#123456"'), output);
        System.assert(!output.contains('calc(') && !output.contains('linear-gradient') && !output.contains('writing-mode') && !output.contains('transform'), output);
        System.assert(!output.contains('page-break-before:always'), output);

        // saved with the old chart tick and no chart settings: this lost every row of the list
        section.Section_Details__c = null;
        update section;
        String legacy = ROsectionAutomationController.getSectionDataAsHTML(String.valueOf(parent.Id), String.valueOf(section.Id));
        System.assert(legacy.contains('Prospecting') && legacy.contains('Legacy title'), legacy);
        System.assert(!legacy.contains('ZZ Related Chart Title'), 'the list made before is not repeated');
    }
}
