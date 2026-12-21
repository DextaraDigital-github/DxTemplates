/**
 * @description Monthly clean-up of the temporary PDF copies: the Attachments on DXTemplates Document records that are older
 *              than the number of days the administrator chose (Cleanup_After_Days__c). Nothing is deleted while no number
 *              is chosen. It does not touch Files, or Attachments saved on business records.
 */
public class AttachmentDeletionBatch implements Database.Batchable<sObject>, Schedulable {
    public static Safely safe = new Safely();

    @TestVisible private static Datetime nowInTest;

    public Database.QueryLocator start(Database.BatchableContext bc) {
        Integer days = cleanupAfterDays();
        if (days == null) {
            return Database.getQueryLocator([SELECT Id FROM Document__c WHERE Id = NULL]);
        }
        Datetime cutoff = cutoff(days);
        return Database.getQueryLocator([
            SELECT Id, (SELECT Id FROM Attachments WHERE CreatedDate < :cutoff)
            FROM Document__c
            WHERE CreatedDate < :cutoff
        ]);
    }

    public void execute(Database.BatchableContext bc, List<Document__c> documentsList) {
        // read again: a job that was queued before the administrator cleared the number must not delete
        if (cleanupAfterDays() == null) {
            return;
        }
        try {
            List<Attachment> expired = new List<Attachment>();
            for (Document__c doc : documentsList) {
                for (Attachment att : doc.Attachments) {
                    expired.add(att);
                }
            }
            if (expired.isEmpty()) {
                return;
            }
            List<String> errorList = Safely.safeClassExceptionHandlerDelete(safe.doDelete(expired));
            if (errorList.size() > 0) {
                LogHandler.createLog((Id) null, 'AttachmentDeletionBatch', 'Temporary PDFs not deleted', String.join(errorList, ', '), 'Exception');
            }
        } catch (Exception e) {
            LogHandler.createLog((Id) null, 'AttachmentDeletionBatch', e.getStackTraceString(), e.getMessage(), 'Exception');
        }
    }

    public void finish(Database.BatchableContext bc) {
    }

    public void execute(System.SchedulableContext sc) {
        Database.executeBatch(new AttachmentDeletionBatch());
    }

    private static Integer cleanupAfterDays() {
        Dx_Runtime_Settings__c row = Dx_Runtime_Settings__c.getOrgDefaults();
        if (row == null || row.Cleanup_After_Days__c == null || row.Cleanup_After_Days__c < 1) {
            return null;
        }
        return row.Cleanup_After_Days__c.intValue();
    }

    private static Datetime cutoff(Integer days) {
        Datetime now = nowInTest != null ? nowInTest : System.now();
        return now.addDays(-days);
    }

    public class SafeClassException extends Exception { }
}
