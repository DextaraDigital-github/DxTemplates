/**
 * Flow action that generates a PDF like documentAutomationController, but says whether it worked, so a Flow can branch on it.
 * The older action is unchanged. Success means the document was built and the PDF job queued; a failure inside that job is
 * written to TransactionLog__c.
 */
global with sharing class DxGeneratePdfAction {

    global class Result {
        @InvocableVariable(label='Success' description='True when the PDF is being made.')
        global Boolean isSuccess;
        @InvocableVariable(label='Message' description='Why no PDF is made. Empty on success.')
        global String message;
    }

    @InvocableMethod(label='Generate PDF Document (returns the result)' description='Like Generate PDF Document through Flow, and returns whether it worked.')
    global static List<Result> generate(List<documentAutomationController.recordParameters> requests) {
        List<Result> results = new List<Result>();
        for (documentAutomationController.recordParameters request : requests) {
            String problem = requests.size() > 1
                ? 'Automation cannot be performed on more than 1 record at a single time.'
                : templateProblem(request.templateId);
            if (problem == null) {
                problem = documentAutomationController.generate(request);
            }
            Result result = new Result();
            result.isSuccess = problem == null;
            result.message = problem;
            results.add(result);
        }
        return results;
    }

    // a wrong template id would otherwise give an empty PDF
    private static String templateProblem(String templateId) {
        if (String.isBlank(templateId)) {
            return null; // generate() names the missing input
        }
        try {
            if (![SELECT Id FROM Document_Template__c WHERE Id = :templateId WITH SECURITY_ENFORCED].isEmpty()) {
                return null;
            }
            LogHandler.createLog(null, 'DxGeneratePdfAction.generate', 'Template Id- ' + templateId, 'The template was not found.', 'Exception');
            return 'The template was not found.';
        } catch (Exception ex) {
            LogHandler.error('DxGeneratePdfAction.generate', null, ex, 'Template Id- ' + templateId);
            return ex.getMessage();
        }
    }
}
