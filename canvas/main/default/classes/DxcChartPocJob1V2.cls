public with sharing class DxcChartPocJob1V2 implements Queueable {
    private static final List<String> CHART_TYPES = new List<String>{ 'line', 'pie', 'donut', 'gauge' };
    private Id accountId;
    private Integer chartCount;
    private String documentTitle;
    private String runKey;
    private Long enqueuedAt;

    public DxcChartPocJob1V2(Id requestedAccountId, Integer requestedChartCount, String requestedTitle) {
        accountId = requestedAccountId;
        chartCount = requestedChartCount;
        documentTitle = requestedTitle;
        runKey = String.valueOf(DateTime.now().getTime()) + String.valueOf(Math.abs(Crypto.getRandomInteger()));
        enqueuedAt = DateTime.now().getTime();
    }

    public void execute(QueueableContext context) {
        Integer startCpu = Limits.getCpuTime();
        Account accountRow = [
            SELECT Id, Name FROM Account WHERE Id = :accountId WITH USER_MODE LIMIT 1
        ];
        List<Opportunity> opportunities = [
            SELECT Id, Name, Amount, StageName, CloseDate
            FROM Opportunity
            WHERE AccountId = :accountId
            WITH USER_MODE
            ORDER BY CloseDate, Id
            LIMIT 200
        ];

        List<Decimal> opportunityValues = new List<Decimal>();
        Map<String, Decimal> stageTotals = new Map<String, Decimal>();
        Decimal totalAmount = 0;
        for (Opportunity opportunityRow : opportunities) {
            Decimal amount = opportunityRow.Amount == null ? 0 : opportunityRow.Amount.abs();
            opportunityValues.add(amount);
            totalAmount += amount;
            String stage = opportunityRow.StageName == null ? 'Other' : opportunityRow.StageName;
            stageTotals.put(stage, (stageTotals.containsKey(stage) ? stageTotals.get(stage) : 0) + amount);
        }
        if (opportunityValues.isEmpty()) {
            opportunityValues.add(0);
        }
        List<String> stages = new List<String>(stageTotals.keySet());
        stages.sort();
        List<Decimal> stageValues = new List<Decimal>();
        for (String stage : stages) {
            stageValues.add(stageTotals.get(stage));
        }
        if (stageValues.isEmpty()) {
            stages.add('No opportunity data');
            stageValues.add(1);
        }
        List<String> lineLabels = new List<String>();
        for (Integer index = 0; index < opportunities.size(); index++) {
            lineLabels.add('Opportunity ' + String.valueOf(index + 1));
        }
        if (lineLabels.isEmpty()) {
            lineLabels.add('No opportunity data');
        }

        List<String> chartTypes = new List<String>();
        List<List<Decimal>> chartValues = new List<List<Decimal>>();
        List<List<String>> chartLabels = new List<List<String>>();
        List<ContentVersion> pngVersions = new List<ContentVersion>();
        List<String> chartMetrics = new List<String>();
        Integer pngBytes = 0;
        for (Integer index = 0; index < chartCount; index++) {
            String chartType = CHART_TYPES[Math.mod(index, CHART_TYPES.size())];
            List<Decimal> values;
            List<String> labels;
            if (chartType == 'line') {
                values = opportunityValues;
                labels = lineLabels;
            } else if (chartType == 'gauge') {
                values = new List<Decimal>{ totalAmount, totalAmount > 100000 ? totalAmount : 100000 };
                labels = new List<String>{ 'Actual total', 'Reference target' };
            } else {
                values = stageValues;
                labels = stages;
            }
            Blob png = DxcChartPocPngV2.chart(chartType, values);
            pngBytes += png.size();
            chartMetrics.add(
                chartType + ':' + String.valueOf(DxcChartPocPngV2.lastCpuMs)
                + 'ms:' + String.valueOf(png.size()) + 'B'
            );
            pngVersions.add(new ContentVersion(
                Title = 'DxcChartPoc-temp-' + runKey + '-' + String.valueOf(index + 1),
                PathOnClient = 'chart-' + String.valueOf(index + 1) + '.png',
                VersionData = png,
                FirstPublishLocationId = accountId
            ));
            chartTypes.add(chartType);
            chartValues.add(values);
            chartLabels.add(labels);
        }
        insert pngVersions;
        String metricText = 'stage=job1; runKey=' + runKey
            + '; cpuMs=' + String.valueOf(Limits.getCpuTime() - startCpu)
            + '; heapBytes=' + String.valueOf(Limits.getHeapSize())
            + '; soql=' + String.valueOf(Limits.getQueries())
            + '; dml=' + String.valueOf(Limits.getDmlStatements() + 1)
            + '; queueables=' + String.valueOf(Limits.getQueueableJobs() + 1)
            + '; pngFiles=' + String.valueOf(pngVersions.size())
            + '; pngBytes=' + String.valueOf(pngBytes)
            + '; chartMetrics=' + String.join(chartMetrics, ',')
            + '; queriedOpportunities=' + String.valueOf(opportunities.size());
        insert new ContentVersion(
            Title = 'DxcChartPoc-Metric-' + runKey + '-job1',
            PathOnClient = 'chart-poc-metric-job1.txt',
            VersionData = Blob.valueOf(metricText),
            FirstPublishLocationId = accountId
        );
        System.enqueueJob(new DxcChartPocJob2V2(
            accountId, accountRow.Name, documentTitle, runKey, enqueuedAt,
            pngVersions, chartTypes, chartValues, chartLabels
        ));
    }
}
