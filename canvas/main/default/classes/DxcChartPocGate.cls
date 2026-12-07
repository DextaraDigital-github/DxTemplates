public without sharing class DxcChartPocGate implements Queueable {
    private Id pngVersionId;
    private Boolean absoluteRoute;
    private Long enqueuedAt;

    public DxcChartPocGate() {
        this(null, false, DateTime.now().getTime());
    }

    private DxcChartPocGate(Id versionId, Boolean useAbsoluteRoute, Long queuedAt) {
        pngVersionId = versionId;
        absoluteRoute = useAbsoluteRoute;
        enqueuedAt = queuedAt;
    }

    public void execute(QueueableContext context) {
        Integer startCpu = Limits.getCpuTime();
        Integer startHeap = Limits.getHeapSize();
        if (pngVersionId == null) {
            Long queuedAt = DateTime.now().getTime();
            ContentVersion png = new ContentVersion(
                Title = 'DxcChartPoc-Async-Probe',
                PathOnClient = 'chart-poc-probe.png',
                VersionData = DxcChartPocPng.probe()
            );
            insert png;
            System.enqueueJob(new DxcChartPocGate(png.Id, false, queuedAt));
            saveEvidence('job1', 'pngBytes=' + png.VersionData.size()
                + ' cpuMs=' + (Limits.getCpuTime() - startCpu)
                + ' heapBytes=' + (Limits.getHeapSize() - startHeap)
                + ' soql=' + Limits.getQueries() + ' dml=' + (Limits.getDmlStatements() + 1)
                + ' queueables=' + Limits.getQueueableJobs());
            return;
        }

        ContentVersion committedPng = [
            SELECT Id, ContentDocumentId FROM ContentVersion WHERE Id = :pngVersionId LIMIT 1
        ];
        String route = '/sfc/servlet.shepherd/version/download/' + committedPng.Id;
        if (absoluteRoute) {
            route = URL.getOrgDomainUrl().toExternalForm() + route;
        }
        Blob pdf = Blob.toPdf(
            '<html><body><p>Async committed PNG route probe</p><img src="' + route
                + '" width="80" height="40"/></body></html>'
        );
        String pdfHex = EncodingUtil.convertToHex(pdf);
        String widthMarkerHex = EncodingUtil.convertToHex(Blob.valueOf('/Width'));
        Integer widthOffset = pdfHex.indexOf(widthMarkerHex);
        String imageDictionaryHex = widthOffset < 0 ? 'width-marker-missing' : pdfHex.substring(
            widthOffset, Math.min(pdfHex.length(), widthOffset + 120)
        );
        String width80Hex = EncodingUtil.convertToHex(Blob.valueOf('/Width 80'));
        String height40Hex = EncodingUtil.convertToHex(Blob.valueOf('/Height 40'));
        String width48Hex = EncodingUtil.convertToHex(Blob.valueOf('/Width 48'));
        Boolean expectedImageDimensions = pdfHex.contains(width80Hex) && pdfHex.contains(height40Hex);
        System.debug(LoggingLevel.ERROR, 'DXC_CHART_POC_GATE ' + (absoluteRoute ? 'absolute' : 'relative')
            + ' pdfBytes=' + pdf.size()
            + ' expectedImageDimensions=' + expectedImageDimensions
            + ' placeholderWidth48=' + pdfHex.contains(width48Hex)
            + ' imageDictionaryHex=' + imageDictionaryHex);
        saveEvidence(absoluteRoute ? 'absolute' : 'relative',
            'pdfBytes=' + pdf.size()
            + ' expectedImageDimensions=' + expectedImageDimensions
            + ' placeholderWidth48=' + pdfHex.contains(width48Hex)
            + ' imageDictionaryHex=' + imageDictionaryHex
            + ' cpuMs=' + (Limits.getCpuTime() - startCpu)
            + ' heapBytes=' + (Limits.getHeapSize() - startHeap)
            + ' soql=' + Limits.getQueries()
            + ' dml=' + (Limits.getDmlStatements() + (absoluteRoute ? 2 : 1))
            + ' queueables=' + (Limits.getQueueableJobs() + (absoluteRoute ? 0 : 1))
            + ' elapsedFromEnqueueMs=' + (DateTime.now().getTime() - enqueuedAt));
        if (absoluteRoute) {
            delete new ContentDocument(Id = committedPng.ContentDocumentId);
        } else {
            System.enqueueJob(new DxcChartPocGate(committedPng.Id, true, enqueuedAt));
        }
    }

    private static void saveEvidence(String stage, String evidence) {
        insert new ContentVersion(
            Title = 'DxcChartPoc-Gate-' + stage,
            PathOnClient = 'chart-poc-gate-' + stage + '.txt',
            VersionData = Blob.valueOf(evidence)
        );
    }
}
