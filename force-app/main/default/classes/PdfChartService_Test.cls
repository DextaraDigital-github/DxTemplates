@IsTest
private class PdfChartService_Test {
    private static String chartHtml(String type) {
        Map<String, Object> spec = new Map<String, Object>{
            'type' => type, 'title' => 'ZZ <Mix>', 'subtitle' => 'Sub', 'footer' => 'Foot', 'sortBy' => 'valueDesc',
            'maxGroups' => 3, 'currencySymbol' => '$', 'legendPosition' => 'right', 'size' => 'large',
            'colors' => new List<Object>{ '#123456', 'not a colour' },
            'series' => new List<Object>{ new Map<String, Object>{ 'field' => 'Amount' } }
        };
        List<PdfChartRenderer.Point> points = new List<PdfChartRenderer.Point>();
        Map<String, Decimal> amounts = new Map<String, Decimal>{ 'Small' => 1, 'Big' => 60000, 'Middle' => 30000, 'Other one' => 9000 };
        for (String name : amounts.keySet()) {
            points.add(new PdfChartRenderer.Point(name, new Map<String, Decimal>{ 'Amount' => amounts.get(name) }));
        }
        return PdfChartRenderer.render(spec, points, false);
    }

    private static Id saveDocument(String body) {
        DxCPQ__Document__c document = new DxCPQ__Document__c();
        insert document;
        insert new DxCPQ__Document__c(DxCPQ__External_Id__c = document.Id, DxCPQ__Sequence__c = 0, DxCPQ__Document_Body__c = body);
        return document.Id;
    }

    private static String bodyOf(Id documentId) {
        String body = '';
        for (DxCPQ__Document__c part : [
            SELECT DxCPQ__Document_Body__c FROM DxCPQ__Document__c WHERE DxCPQ__External_Id__c = :String.valueOf(documentId) ORDER BY DxCPQ__Sequence__c
        ]) {
            body += part.DxCPQ__Document_Body__c;
        }
        return body;
    }

    @IsTest
    static void drawsInBatchesReplacesPlaceholdersAndCleansUp() {
        String pie = chartHtml('pie');
        System.assert(pie.contains('data-dx-chart="') && pie.contains('<svg') && pie.contains('Others'), pie);
        System.assert(!pie.contains('ZZ <Mix>'), 'titles are escaped');
        Id documentId = saveDocument('<p>before</p>' + pie + '<p>between</p>' + chartHtml('donut') + '<p>after</p>');
        PdfChartService.chartsPerCall = 1;

        Test.startTest();
        PdfChartService.Result first = PdfChartService.drawCharts(documentId);
        PdfChartService.Result second = PdfChartService.drawCharts(documentId);
        PdfChartService.Result none = PdfChartService.drawCharts(documentId);
        Test.stopTest();

        System.assertEquals(1, first.drawn);
        System.assertEquals(1, first.remaining);
        System.assertEquals(1, second.drawn);
        System.assertEquals(0, second.remaining);
        System.assertEquals(0, none.drawn);
        String body = bodyOf(documentId);
        System.assert(!body.contains('data-dx-chart') && !body.contains('<svg'), body);
        System.assertEquals(2, body.countMatches('<img src="/servlet/servlet.FileDownload?file='), body);
        System.assert(body.startsWith('<p>before</p>') && body.contains('<p>between</p>') && body.endsWith('<p>after</p>'), body);
        System.assertEquals(2, [SELECT COUNT() FROM Attachment WHERE ParentId = :documentId]);

        PdfChartService.removeImages(documentId);
        System.assertEquals(0, [SELECT COUNT() FROM Attachment WHERE ParentId = :documentId]);
    }

    @IsTest
    static void drawsChartsHeldOnTheDocumentItself() {
        DxCPQ__Document__c document = new DxCPQ__Document__c(DxCPQ__Document_Body__c = chartHtml('pie'));
        insert document;
        System.assertEquals(1, PdfChartService.drawCharts(document.Id).drawn);
        System.assert([SELECT DxCPQ__Document_Body__c FROM DxCPQ__Document__c WHERE Id = :document.Id].DxCPQ__Document_Body__c.contains('<img'));
    }

    @IsTest
    static void drawsGaugeAndLineCharts() {
        List<PdfChartRenderer.Point> points = new List<PdfChartRenderer.Point>();
        for (Integer i = 0; i < 14; i++) {
            points.add(new PdfChartRenderer.Point('M' + i, new Map<String, Decimal>{ 'Amount' => i * 1000 - 2000, 'Cost' => i * 500 }));
        }
        Map<String, Object> spec = new Map<String, Object>{
            'type' => 'gauge', 'target' => 100000, 'currencySymbol' => '$', 'title' => 'Goal',
            'series' => new List<Object>{ new Map<String, Object>{ 'field' => 'Amount' }, new Map<String, Object>{ 'field' => 'Cost' } }
        };
        String gauge = PdfChartRenderer.render(spec, points, false);
        System.assert(gauge.contains('data-dx-chart') && gauge.contains('63%'), gauge);
        spec.remove('target');
        System.assert(PdfChartRenderer.render(spec, points, false).contains('No target set'));
        spec.put('type', 'line');
        String two = PdfChartRenderer.render(spec, points, false);
        System.assert(two.contains('polyline') && two.contains('>M11<') && !two.contains('>M12<'), two);
        spec.put('series', new List<Object>{ new Map<String, Object>{ 'field' => 'Amount' } });
        spec.put('legendPosition', 'right');
        spec.put('size', 'large');
        String one = PdfChartRenderer.render(spec, points, false);

        Id documentId = saveDocument(gauge + two + one);
        Test.startTest();
        PdfChartService.Result result = PdfChartService.drawCharts(documentId);
        Test.stopTest();
        System.assertEquals(3, result.drawn, 'gauge, two lines, one line');
        System.assertEquals(0, result.failed);
    }

    @IsTest
    static void aBrokenChartPrintsAsUnavailable() {
        Id documentId = saveDocument('<div class="dx-chart" data-dx-chart="not-json">x</div><p>kept</p>');
        PdfChartService.Result result = PdfChartService.drawCharts(documentId);
        System.assertEquals(1, result.failed);
        System.assert(bodyOf(documentId).contains('Chart unavailable') && bodyOf(documentId).contains('<p>kept</p>'));
    }

    @IsTest
    static void barChartsPrintEachValueOnceWithoutGridLines() {
        Map<String, Object> spec = new Map<String, Object>{
            'type' => 'verticalBar', 'subtitle' => 'Sub', 'footer' => 'Foot', 'maxGroups' => 1, 'sortBy' => 'valueAsc',
            'series' => new List<Object>{ new Map<String, Object>{ 'field' => 'Amount', 'label' => 'Amount' } }
        };
        String html = PdfChartRenderer.render(spec, new List<PdfChartRenderer.Point>{
            new PdfChartRenderer.Point('Large', new Map<String, Decimal>{ 'Amount' => 987 }),
            new PdfChartRenderer.Point('Little', new Map<String, Decimal>{ 'Amount' => 123 })
        }, false);
        System.assertEquals(1, html.countMatches('123'), html);
        System.assert(!html.contains('987') && html.contains('Foot') && html.contains('border:none'), html);

        spec.put('type', 'horizontalBar');
        spec.put('legendPosition', 'right');
        spec.put('currencySymbol', '$');
        html = PdfChartRenderer.render(spec, new List<PdfChartRenderer.Point>{
            new PdfChartRenderer.Point('Loss', new Map<String, Decimal>{ 'Amount' => -12500 })
        }, false);
        System.assert(html.contains('-$12,500') && html.contains('width="20%"') && html.contains('page-break-inside:avoid'), html);
    }
}
