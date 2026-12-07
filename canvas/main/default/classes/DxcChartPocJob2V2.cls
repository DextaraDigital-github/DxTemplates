public with sharing class DxcChartPocJob2V2 implements Queueable {
    private Id accountId;
    private String accountName;
    private String documentTitle;
    private String runKey;
    private Long enqueuedAt;
    private List<ContentVersion> pngVersions;
    private List<String> chartTypes;
    private List<List<Decimal>> chartValues;
    private List<List<String>> chartLabels;

    public DxcChartPocJob2V2(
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
            String html = '<html><body><h1>' + escapeText(accountName) + ' chart report</h1>';
            for (Integer index = 0; index < pngVersions.size(); index++) {
                String chartType = chartTypes[index];
                List<Decimal> values = chartValues[index];
                List<String> labels = chartLabels[index];
                html += '<div style="page-break-inside:avoid;break-inside:avoid;">'
                    + '<h2>' + escapeText(chartType) + '</h2>'
                    + '<img src="/sfc/servlet.shepherd/version/download/'
                    + pngVersions[index].Id + '" width="200" height="120"/>';
                if (chartType == 'line') {
                    html += lineSummary(values) + lineLegend(values, labels);
                } else if (chartType == 'gauge') {
                    html += gaugeLegend(values, labels);
                } else {
                    html += valueLegend(values, labels);
                }
                html += '</div>';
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

    private static String valueLegend(List<Decimal> values, List<String> labels) {
        Decimal total = 0;
        for (Decimal value : values) {
            total += value == null ? 0 : value.abs();
        }
        String html = '<table style="border-collapse:collapse;font-size:10pt;">'
            + '<tr><th></th><th>Label</th><th>Value</th><th>Percent</th></tr>';
        for (Integer index = 0; index < values.size(); index++) {
            String label = labels.size() > index ? labels[index] : 'Value ' + String.valueOf(index + 1);
            Decimal value = values[index] == null ? 0 : values[index].abs();
            Decimal percent = total == 0 ? 0 : value * 100 / total;
            html += legendRow(index, label, formatNumber(value), formatPercent(percent));
        }
        return html + '</table>';
    }

    private static String lineLegend(List<Decimal> values, List<String> labels) {
        String html = '<table style="border-collapse:collapse;font-size:10pt;">'
            + '<tr><th></th><th>Point</th><th>Value</th></tr>';
        for (Integer index = 0; index < values.size(); index++) {
            String label = labels.size() > index ? labels[index] : 'Point ' + String.valueOf(index + 1);
            Decimal value = values[index] == null ? 0 : values[index].abs();
            Integer colorIndex = 2 + Math.mod(Math.max(0, index - 1), 6);
            html += legendRow(index, label, formatNumber(value), '', colorIndex);
        }
        return html + '</table>';
    }

    private static String gaugeLegend(List<Decimal> values, List<String> labels) {
        Decimal actual = values.size() > 0 && values[0] != null ? values[0].abs() : 0;
        Decimal target = values.size() > 1 && values[1] != null ? values[1].abs() : 0;
        Decimal percent = target == 0 ? 0 : actual * 100 / target;
        String actualLabel = labels.size() > 0 ? labels[0] : 'Actual';
        String targetLabel = labels.size() > 1 ? labels[1] : 'Target';
        return '<table style="border-collapse:collapse;font-size:10pt;">'
            + '<tr><th></th><th>Label</th><th>Value</th><th>Percent of target</th></tr>'
            + legendRow(0, actualLabel, formatNumber(actual), formatPercent(percent), 2)
            + '<tr><td style="background-color:#888888;width:14px;">&nbsp;</td>'
            + '<td style="padding:1px 6px;">' + escapeText(targetLabel)
            + '</td><td style="padding:1px 6px;text-align:right;">'
            + formatNumber(target) + '</td><td></td></tr>'
            + '</table>';
    }

    private static String lineSummary(List<Decimal> values) {
        Decimal minimum;
        Decimal maximum;
        for (Decimal rawValue : values) {
            Decimal value = rawValue == null ? 0 : rawValue.abs();
            minimum = minimum == null ? value : Math.min(minimum, value);
            maximum = maximum == null ? value : Math.max(maximum, value);
        }
        return '<p>Min: ' + formatNumber(minimum == null ? 0 : minimum)
            + ' &nbsp; Max: ' + formatNumber(maximum == null ? 0 : maximum) + '</p>';
    }

    private static String legendRow(
        Integer index, String label, String value, String percent
    ) {
        return legendRow(index, label, value, percent, 2 + Math.mod(index, 6));
    }

    private static String legendRow(
        Integer index, String label, String value, String percent, Integer colorIndex
    ) {
        String html = '<tr><td style="background-color:#' + paletteColor(colorIndex)
            + ';width:14px;">&nbsp;</td><td style="padding:1px 6px;">'
            + escapeText(label) + '</td><td style="padding:1px 6px;text-align:right;">'
            + escapeText(value) + '</td>';
        if (percent != '') {
            html += '<td style="padding:1px 6px;text-align:right;">' + escapeText(percent) + '</td>';
        }
        return html + '</tr>';
    }

    private static String paletteColor(Integer index) {
        List<String> colors = new List<String>{
            '007cba', 'c23934', '61bd4f', 'efb21e', '9050e9', 'ff5b00'
        };
        return colors[Math.mod(Math.max(0, index - 2), colors.size())];
    }

    private static String formatNumber(Decimal value) {
        return value.setScale(2).format();
    }

    private static String formatPercent(Decimal value) {
        return value.setScale(1).format() + '%';
    }

    private static String escapeText(String value) {
        if (value == null) {
            return '';
        }
        return value.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
            .replace('"', '&quot;').replace('\'', '&#39;');
    }
}
