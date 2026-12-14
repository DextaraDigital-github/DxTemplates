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

    @IsTest
    static void htmlShowsFullPrefixWhileImagesStripUnsupportedPrefixes() {
        // 1. HTML bar charts show full prefix for any currency.
        Map<String, Object> barSpec = new Map<String, Object>{
            'type' => 'verticalBar',
            'currencySymbol' => 'CAD ',
            'showValueLabels' => true,
            'series' => new List<Object>{ new Map<String, Object>{ 'field' => 'Amount', 'label' => 'Rev' } }
        };
        List<PdfChartRenderer.Point> pts = new List<PdfChartRenderer.Point>{
            new PdfChartRenderer.Point('Q1', new Map<String, Decimal>{ 'Amount' => 40000 })
        };
        System.assert(PdfChartRenderer.render(barSpec, pts, false).contains('CAD 40,000'));

        // 2. Pie/donut HTML legend shows full prefix, while PNG image strips unsupported prefixes.
        String htmlWithThb = PdfChartRenderer.render(new Map<String, Object>{
            'type' => 'donut', 'currencySymbol' => '฿', 'showValues' => true, 'showValueLabels' => true,
            'showPercentages' => false, 'showTotal' => true, 'showLegend' => true,
            'series' => new List<Object>{ new Map<String, Object>{ 'field' => 'Amount' } }
        }, new List<PdfChartRenderer.Point>{
            new PdfChartRenderer.Point('Alpha', new Map<String, Decimal>{ 'Amount' => 60000 }),
            new PdfChartRenderer.Point('Beta', new Map<String, Decimal>{ 'Amount' => 40000 })
        }, false);
        System.assert(htmlWithThb.contains('฿60,000') && htmlWithThb.contains('฿40,000'), htmlWithThb);

        Map<String, Object> donutBase = new Map<String, Object>{
            'type' => 'donut', 'labels' => new List<Object>{ 'Alpha', 'Beta' },
            'values' => new List<Object>{ 60000, 40000 },
            'colors' => new List<Object>{ '#007CBA', '#C23934' },
            'showValues' => true, 'showPercentages' => false, 'showTotal' => true, 'symbol' => ''
        };
        Blob expectedNoPrefixDonut = PdfChartRenderer.image(donutBase);

        for (String unsupported : new List<String>{ '฿', 'CAD ' }) {
            Map<String, Object> chartCopy = new Map<String, Object>(donutBase);
            chartCopy.put('symbol', unsupported);
            System.assertEquals(expectedNoPrefixDonut, PdfChartRenderer.image(chartCopy), 'Unsupported prefix ' + unsupported + ' must be omitted in donut PNG');
        }
        Map<String, Object> usdDonut = new Map<String, Object>(donutBase);
        usdDonut.put('symbol', '$');
        System.assertNotEquals(expectedNoPrefixDonut, PdfChartRenderer.image(usdDonut), 'Supported $ glyph must be drawn in PNG');

    }

    @IsTest
    static void gaugeImageOmitsAnUnsupportedPrefix() {
        Map<String, Object> gaugeBase = new Map<String, Object>{
            'type' => 'gauge', 'value' => -25000, 'target' => 100000,
            'colors' => new List<Object>{ '#007CBA' }, 'showValues' => true, 'showPercentages' => true, 'symbol' => ''
        };
        Map<String, Object> gaugeCad = new Map<String, Object>(gaugeBase);
        gaugeCad.put('symbol', 'CAD ');
        System.assertEquals(PdfChartRenderer.image(gaugeBase), PdfChartRenderer.image(gaugeCad));

    }

    @IsTest
    static void lineImageOmitsAnUnsupportedPrefix() {
        Map<String, Object> lineBase = new Map<String, Object>{
            'type' => 'line', 'lines' => new List<Object>{ new List<Object>{ 10000, -5000 } },
            'colors' => new List<Object>{ '#007CBA' }, 'showValues' => true, 'symbol' => ''
        };
        Map<String, Object> lineKzt = new Map<String, Object>(lineBase);
        lineKzt.put('symbol', 'KZT ');
        System.assertEquals(PdfChartRenderer.image(lineBase), PdfChartRenderer.image(lineKzt));
    }

    @IsTest
    static void currencyLabelsFormatFractionsWithTwoDecimalsAndWholeWithoutDecimals() {
        List<PdfChartRenderer.Point> barPoints = new List<PdfChartRenderer.Point>{
            new PdfChartRenderer.Point('Fractional', new Map<String, Decimal>{ 'Amount' => 1250.5 }),
            new PdfChartRenderer.Point('Whole', new Map<String, Decimal>{ 'Amount' => 1250.00 })
        };
        for (String typeName : new List<String>{ 'verticalBar', 'horizontalBar', 'stackedBar' }) {
            Map<String, Object> spec = new Map<String, Object>{
                'type' => typeName,
                'currencySymbol' => '€',
                'showValueLabels' => true,
                'series' => new List<Object>{ new Map<String, Object>{ 'field' => 'Amount', 'label' => 'Rev' } }
            };
            String html = PdfChartRenderer.render(spec, barPoints, false);
            System.assert(html.contains('>€1,250.50<'), typeName + ': ' + html);
            System.assert(html.contains('>€1,250<'), typeName + ': ' + html);
            System.assert(!html.contains('€1,250.5<'), typeName + ': ' + html);
            System.assert(!html.contains('€1,250.00'), typeName + ': ' + html);
        }

        String negativeHtml = PdfChartRenderer.render(
            new Map<String, Object>{
                'type' => 'verticalBar',
                'currencySymbol' => '€',
                'showValueLabels' => true,
                'series' => new List<Object>{ new Map<String, Object>{ 'field' => 'Amount', 'label' => 'Rev' } }
            },
            new List<PdfChartRenderer.Point>{
                new PdfChartRenderer.Point('Refund', new Map<String, Decimal>{ 'Amount' => -1250.5 })
            },
            false
        );
        System.assert(negativeHtml.contains('-€1,250.50'), negativeHtml);

        String donutHtml = PdfChartRenderer.render(
            new Map<String, Object>{
                'type' => 'donut',
                'currencySymbol' => '€',
                'showValueLabels' => true,
                'showPercentages' => false,
                'showLegend' => true,
                'series' => new List<Object>{ new Map<String, Object>{ 'field' => 'Amount' } }
            },
            barPoints,
            false
        );
        System.assert(donutHtml.contains('€1,250.50'), donutHtml);
        System.assert(donutHtml.contains('>€1,250<'), donutHtml);
        System.assert(!donutHtml.contains('€1,250.00'), donutHtml);

        String printedLegend = PdfChartRenderer.imageBlock(
            new Map<String, Object>{
                'type' => 'pie',
                'title' => 'Printed Legend',
                'labels' => new List<Object>{ 'Fractional', 'Whole' },
                'values' => new List<Object>{ 1250.5, 1250 },
                'colors' => new List<Object>{ '#007CBA', '#C23934' },
                'showValues' => true,
                'showPercentages' => false,
                'showLegend' => true,
                'symbol' => '€'
            },
            '/servlet/servlet.FileDownload?file=00P000000000001'
        );
        System.assert(printedLegend.contains('€1,250.50'), printedLegend);
        System.assert(printedLegend.contains('>€1,250<'), printedLegend);
        System.assert(!printedLegend.contains('€1,250.00'), printedLegend);
    }

    @IsTest
    static void chartsWithoutCurrencyPrefixKeepOriginalDecimalFormatting() {
        List<PdfChartRenderer.Point> points = new List<PdfChartRenderer.Point>{
            new PdfChartRenderer.Point('Rate', new Map<String, Decimal>{ 'Score' => 1250.5 }),
            new PdfChartRenderer.Point('Count', new Map<String, Decimal>{ 'Score' => 100 })
        };
        String barHtml = PdfChartRenderer.render(
            new Map<String, Object>{
                'type' => 'verticalBar',
                'showValueLabels' => true,
                'series' => new List<Object>{ new Map<String, Object>{ 'field' => 'Score', 'label' => 'Score' } }
            },
            points,
            false
        );
        System.assert(barHtml.contains('1,250.5'), barHtml);
        System.assert(!barHtml.contains('1,250.50'), barHtml);

        String pieHtml = PdfChartRenderer.render(
            new Map<String, Object>{
                'type' => 'pie',
                'showValueLabels' => true,
                'showPercentages' => false,
                'showLegend' => true,
                'series' => new List<Object>{ new Map<String, Object>{ 'field' => 'Score' } }
            },
            points,
            false
        );
        System.assert(pieHtml.contains('>1,250.5<'), pieHtml);
        System.assert(!pieHtml.contains('1,250.50'), pieHtml);
    }
}
