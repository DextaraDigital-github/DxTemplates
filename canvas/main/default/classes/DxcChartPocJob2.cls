public with sharing class DxcChartPocJob2 implements Queueable {
    private Id accountId;
    private String accountName;
    private String documentTitle;
    private String runKey;
    private Long enqueuedAt;
    private List<ContentVersion> pngVersions;
    private List<String> chartTypes;
    private List<List<Decimal>> chartValues;
    private List<List<String>> chartLabels;

    public DxcChartPocJob2(
        Id requestedAccountId,
        String requestedAccountName,
        String requestedTitle,
        String requestedRunKey,
        Long requestedEnqueuedAt,
        List<ContentVersion> requestedPngVersions,
        List<String> requestedChartTypes,
        List<List<Decimal>> requestedChartValues,
        List<List<String>> requestedChartLabels
    ) {
        accountId = requestedAccountId;
        accountName = requestedAccountName;
        documentTitle = requestedTitle;
        runKey = requestedRunKey;
        enqueuedAt = requestedEnqueuedAt;
        pngVersions = requestedPngVersions;
        chartTypes = requestedChartTypes;
        chartValues = requestedChartValues;
        chartLabels = requestedChartLabels;
    }

    public void execute(QueueableContext context) {
        Integer startCpu = Limits.getCpuTime();
        List<Id> pngIds = new List<Id>();
        for (ContentVersion versionRow : pngVersions) {
            pngIds.add(versionRow.Id);
        }
        List<ContentVersion> committedPngs = [
            SELECT Id, ContentDocumentId
            FROM ContentVersion
            WHERE Id IN :pngIds
            WITH USER_MODE
        ];
        List<ContentDocument> cleanup = new List<ContentDocument>();
        String status = 'succeeded';
        String failure = '';
        Integer pdfBytes = 0;
        try {
            String html = '<html><body><h1>' + escapeText(accountName)
                + ' chart report</h1>';
            for (Integer index = 0; index < pngVersions.size(); index++) {
                String chartType = chartTypes[index];
                html += '<h2>' + escapeText(chartType) + '</h2><p>';
                for (Integer valueIndex = 0; valueIndex < chartValues[index].size(); valueIndex++) {
                    if (valueIndex > 0) {
                        html += ' &bull; ';
                    }
                    String label = chartLabels[index].size() > valueIndex
                        ? chartLabels[index][valueIndex] : 'Value ' + String.valueOf(valueIndex + 1);
                    Decimal value = chartValues[index][valueIndex];
                    html += escapeText(label) + ': ' + escapeText(String.valueOf(value));
                }
                html += '</p><img src="/sfc/servlet.shepherd/version/download/'
                    + pngVersions[index].Id + '" width="200" height="120"/>';
            }
            html += '</body></html>';
            Blob pdf = Blob.toPdf(html);
            pdfBytes = pdf.size();
            insert new ContentVersion(
                Title = documentTitle,
                PathOnClient = documentTitle + '.pdf',
                VersionData = pdf,
                FirstPublishLocationId = accountId
            );
        } catch (Exception error) {
            status = 'failed';
            failure = error.getTypeName() + ': ' + error.getMessage();
            System.debug(LoggingLevel.ERROR, 'DXC_CHART_POC pipeline failed; runKey=' + runKey + '; ' + failure);
        }
        for (ContentVersion versionRow : committedPngs) {
            cleanup.add(new ContentDocument(Id = versionRow.ContentDocumentId));
        }
        if (!cleanup.isEmpty()) {
            delete cleanup;
        }
        String metricText = 'stage=job2; runKey=' + runKey
            + '; status=' + status
            + '; error=' + failure
            + '; cpuMs=' + String.valueOf(Limits.getCpuTime() - startCpu)
            + '; heapBytes=' + String.valueOf(Limits.getHeapSize())
            + '; soql=' + String.valueOf(Limits.getQueries())
            + '; dml=' + String.valueOf(Limits.getDmlStatements() + 1)
            + '; queueables=' + String.valueOf(Limits.getQueueableJobs())
            + '; pdfBytes=' + String.valueOf(pdfBytes)
            + '; elapsedFromEnqueueMs=' + String.valueOf(DateTime.now().getTime() - enqueuedAt)
            + '; pngFilesCleaned=' + String.valueOf(cleanup.size());
        insert new ContentVersion(
            Title = 'DxcChartPoc-Metric-' + runKey + '-job2',
            PathOnClient = 'chart-poc-metric-job2.txt',
            VersionData = Blob.valueOf(metricText),
            FirstPublishLocationId = accountId
        );
    }

    private static String escapeText(String value) {
        if (value == null) {
            return '';
        }
        return value.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
            .replace('"', '&quot;').replace('\'', '&#39;');
    }
}
