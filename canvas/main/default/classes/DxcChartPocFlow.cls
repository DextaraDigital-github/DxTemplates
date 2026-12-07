public with sharing class DxcChartPocFlow {
    public class Request {
        @InvocableVariable(required=true)
        public Id accountId;
        @InvocableVariable
        public Integer chartCount;
        @InvocableVariable
        public String documentTitle;
    }

    public class Result {
        @InvocableVariable
        public String queueableJobId;
    }

    @InvocableMethod(label='Generate Chart PDF (PoC)')
    public static List<Result> generate(List<Request> requests) {
        List<Result> results = new List<Result>();
        if (requests == null || requests.isEmpty()) {
            return results;
        }
        Integer availableQueueableSlots = Limits.getLimitQueueableJobs() - Limits.getQueueableJobs();
        if (requests.size() > availableQueueableSlots) {
            throw new FlowException('This PoC supports at most ' + String.valueOf(availableQueueableSlots)
                + ' accounts per Flow invocation.');
        }
        for (Request request : requests) {
            if (request == null || request.accountId == null) {
                throw new FlowException('An Account is required for chart PDF generation.');
            }
            Integer chartCount = request.chartCount == null ? 4 : request.chartCount;
            if (chartCount < 1 || chartCount > 10) {
                throw new FlowException('Chart count must be between 1 and 10.');
            }
            String title = String.isBlank(request.documentTitle) ? 'Chart Report' : request.documentTitle.trim();
            Id jobId = System.enqueueJob(new DxcChartPocJob1V2(request.accountId, chartCount, title));
            Result result = new Result();
            result.queueableJobId = String.valueOf(jobId);
            results.add(result);
        }
        return results;
    }

    public class FlowException extends Exception {}
}
