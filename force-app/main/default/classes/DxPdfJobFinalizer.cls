// Runs after the PDF job, also when the job died on a limit that no catch can see: then it records that no PDF was made.
public with sharing class DxPdfJobFinalizer implements System.Finalizer {
    private String documentId;
    private Id recordId;

    public DxPdfJobFinalizer(String documentId, Id recordId) {
        this.documentId = documentId;
        this.recordId = recordId;
    }

    public void execute(System.FinalizerContext context) {
        if (context.getResult() == ParentJobResult.UNHANDLED_EXCEPTION) {
            report(context.getException());
        }
    }

    @TestVisible
    private void report(Exception ex) {
        String reason = ex == null ? 'The PDF job stopped.' : ex.getMessage();
        LogHandler.createLog(recordId, 'sendEmailAutomation.execute',
            'The PDF job stopped before it finished, so no PDF was made. Document Id- ' + documentId + (ex == null ? '' : '\n' + ex.getTypeName()),
            reason, 'Exception');
    }
}
