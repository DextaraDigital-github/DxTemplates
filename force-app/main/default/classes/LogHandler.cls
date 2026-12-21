/**
* @description       : Generic Class to create records into TransactionLog__c object
* @author            : DX
* @Created on        : 21 March-2022
* Change Log         : 
**/
public with sharing class LogHandler {
    
    public class SafeClassException extends Exception{ }
    public static Safely safe = new Safely();

    // true while a Visualforce page builds itself: rows are then only written to the debug log
    public static Boolean writesBlocked = false;
    // The logger never throws: it runs inside catch blocks, where a failure of its own would replace the real error.

    public static void createException(Id recordId,String className,String exceptionMessage,String LogData) {
        save(new List<TransactionLog__c>{ getLog(recordId, className, exceptionMessage, LogData, 'Exception') });
    }

    @AuraEnabled
    public static void createLog(Id recordId,String className,String exceptionMessage,String LogData, String logType) {
        save(new List<TransactionLog__c>{ getLog(recordId, className, exceptionMessage, LogData, logType) });
    }

    /**
    * Records a caught exception: LogData__c holds the message, LogMessage__c the type, stack and context (ids only, no field values).
    * A row written here is lost if the same transaction is rolled back afterwards, for example by an uncaught throw.
    */
    public static void error(String classAndMethod, Id recordId, Exception ex, String context) {
        String details = ex.getTypeName() + ' at line ' + ex.getLineNumber() + '\n' + ex.getStackTraceString()
            + (ex.getCause() == null ? '' : '\nCause: ' + ex.getCause().getMessage())
            + (String.isBlank(context) ? '' : '\n' + context);
        save(new List<TransactionLog__c>{ getLog(recordId, classAndMethod, details, ex.getMessage(), 'Exception') });
    }

    public static void createMultipleLogs(List<TransactionLog__c> listrecords) {
        save(listrecords);
    }

    private static void save(List<TransactionLog__c> logs) {
        try {
            if (logs == null || logs.isEmpty()) {
                return;
            }
            if (writesBlocked) {
                for (TransactionLog__c log : logs) {
                    System.debug(LoggingLevel.ERROR, log.Process_Name__c + ': ' + log.LogData__c + ' ' + log.LogMessage__c);
                }
                return;
            }
            for (TransactionLog__c log : logs) {
                log.Process_Name__c = cut(log.Process_Name__c, 255);
                log.LogMessage__c = cut(log.LogMessage__c, 131072);
                log.LogData__c = cut(log.LogData__c, 131072);
            }
            for (String problem : Safely.safeClassExceptionHandlerInsert(safe.doInsert(logs))) {
                System.debug(LoggingLevel.ERROR, 'Log row not saved: ' + problem);
            }
        } catch (Exception exp) {
            System.debug(LoggingLevel.ERROR, 'Log row not saved: ' + exp.getMessage());
        }
    }

    private static String cut(String value, Integer length) {
        return value == null || value.length() <= length ? value : value.substring(0, length);
    }

    /**
    * This method can be called from any component.It will create an instance of TransactionLog__c record & returns it,
    * it can be an exception or just the transaction information.
    * 
    * @param ipInput recordid,ClassName, Exception, LogData, LogType
    * @param Output  TransactionLog__c
    */
    public static TransactionLog__c getLog(Id recordId,String className,String exceptionMessage,String logData,String logType) {
        TransactionLog__c logRecord = new TransactionLog__c(RecordId__c = recordId,  Process_Name__c = className, LogType__c=logType, LogMessage__c = exceptionMessage, LogData__c=logData);
        return logRecord;    
    }
    
}