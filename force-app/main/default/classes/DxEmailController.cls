/**
 * @description Server side of the compose window of the runtime panel (lwc dxEmailCompose): emails a generated PDF from
 *              the user's own address. Version 1 is for internal users only. Nothing the browser says is trusted: the
 *              user type, the admin switch (Email_Enabled__c), the access to the record, the fact that the PDF belongs
 *              to that record, the addresses and the lengths are all checked again when the email is sent.
 */
public with sharing class DxEmailController {

    public static final Integer MAX_RECIPIENTS = 10;
    public static final Integer MAX_SUBJECT = 255;
    public static final Integer MAX_BODY = 20000;
    private static final Integer MAX_SUGGESTIONS = 20;
    // About 10 MB of attachments per email; Salesforce refuses more.
    @TestVisible private static Integer maxBytes = 10 * 1024 * 1024;
    private static final Pattern ADDRESS_PATTERN = Pattern.compile('^[^\\s@<>(),;:"\\[\\]]+@[^\\s@<>(),;:"\\[\\]]+\\.[^\\s@<>(),;:"\\[\\]]+$');

    // Tests cannot count on a portal licence or on the deliverability setting of the org, and never send a real email.
    @TestVisible private static String userTypeInTest;
    @TestVisible private static String sendErrorInTest;
    @TestVisible private static Messaging.SingleEmailMessage sentInTest;

    public class Suggestion {
        @AuraEnabled public String contactId;
        @AuraEnabled public String name;
        @AuraEnabled public String email;
        @AuraEnabled public String detail;
        @AuraEnabled public Boolean optedOut;
    }

    public class TemplateOption {
        @AuraEnabled public String id;
        @AuraEnabled public String name;
    }

    /** @description What the compose window needs to open. allowed = false carries the reason to show. */
    public class ComposeInfo {
        @AuraEnabled public Boolean allowed = false;
        @AuraEnabled public String reason;
        @AuraEnabled public String senderName;
        @AuraEnabled public String senderEmail;
        @AuraEnabled public String fileName;
        @AuraEnabled public Integer fileSize;
        @AuraEnabled public Boolean tooLarge = false;
        @AuraEnabled public String subject;
        @AuraEnabled public String message;
        @AuraEnabled public Boolean canSaveActivity = false;
        @AuraEnabled public Integer maxRecipients = MAX_RECIPIENTS;
        @AuraEnabled public List<Suggestion> suggestions = new List<Suggestion>();
        @AuraEnabled public List<TemplateOption> emailTemplates = new List<TemplateOption>();
    }

    public class Rendered {
        @AuraEnabled public String subject;
        @AuraEnabled public String message;
    }

    public class SendRequest {
        public String recordId;
        public String documentId;
        public List<String> toAddresses;
        public List<String> ccAddresses;
        public String subject;
        public String message;
        public Boolean saveActivity;
        public Boolean copyMe;
    }

    public class SendResult {
        @AuraEnabled public Boolean sent = false;
        @AuraEnabled public String error;
        @AuraEnabled public List<String> recipients = new List<String>();
        @AuraEnabled public Boolean activitySaved = false;
        @AuraEnabled public String warning;
    }

    private class Doc {
        Id id;
        String fileName;
        Integer size;
    }

    /** @description True when this user may email documents: an internal user, and the admin switch is on. */
    public static Boolean isAllowed() {
        String userType = userTypeInTest != null ? userTypeInTest : UserInfo.getUserType();
        if (userType != 'Standard') {
            return false;
        }
        Dx_Runtime_Settings__c settings = Dx_Runtime_Settings__c.getInstance();
        if (settings == null || settings.Id == null) {
            settings = Dx_Runtime_Settings__c.getOrgDefaults();
        }
        // no saved setting (an upgraded org that never switched it on) means off; new installs get it switched on
        return settings != null && settings.Id != null && settings.Email_Enabled__c == true;
    }

    @AuraEnabled
    public static ComposeInfo getComposeInfo(Id recordId, Id documentId, Id templateId) {
        ComposeInfo info = new ComposeInfo();
        try {
            info.reason = refusal(recordId);
            if (info.reason != null) {
                return info;
            }
            Doc document = findDocument(documentId, recordId);
            if (document == null) {
                info.reason = 'This document is not on the record, or you cannot view it, so it cannot be sent.';
                return info;
            }
            info.allowed = true;
            info.senderName = UserInfo.getName();
            info.senderEmail = UserInfo.getUserEmail();
            info.fileName = document.fileName;
            info.fileSize = document.size;
            info.tooLarge = document.size > maxBytes;
            info.canSaveActivity = supportsActivity(recordId.getSObjectType()) && Schema.SObjectType.Task.isCreateable();
            info.subject = defaultSubject(recordId, templateId, document.fileName);
            info.message = 'Hello,\n\nPlease find the document attached.\n\nRegards,\n' + UserInfo.getName();
            info.suggestions = suggestions(recordId);
            info.emailTemplates = emailTemplates();
        } catch (Exception ex) {
            LogHandler.error('DxEmailController.getComposeInfo()', null, ex, 'recordId : ' + recordId + ' documentId : ' + documentId);
            info.allowed = false;
            info.reason = 'The email window could not open. ' + ex.getMessage();
        }
        return info;
    }

    /** @description Subject and plain text of an email template the user can see, filled with the record. */
    @AuraEnabled
    public static Rendered renderTemplate(Id emailTemplateId, Id recordId, Id contactId) {
        try {
            String reason = refusal(recordId);
            if (reason != null) {
                throw failure(reason);
            }
            if ([SELECT Id FROM EmailTemplate WHERE Id = :emailTemplateId AND IsActive = true WITH USER_MODE].isEmpty()) {
                throw failure('This email template is not available to you.');
            }
            Schema.SObjectType recordType = recordId.getSObjectType();
            Id whoId;
            Id whatId;
            if (recordType == Contact.SObjectType || recordType == Lead.SObjectType) {
                whoId = recordId;
            } else {
                whatId = recordId;
                if (contactId != null && contactId.getSObjectType() == Contact.SObjectType && canRead(contactId)) {
                    whoId = contactId;
                }
            }
            Messaging.SingleEmailMessage email = Messaging.renderStoredEmailTemplate(emailTemplateId, whoId, whatId);
            Rendered result = new Rendered();
            result.subject = email.getSubject();
            result.message = String.isNotBlank(email.getPlainTextBody()) ? email.getPlainTextBody() : toPlainText(email.getHtmlBody());
            return result;
        } catch (AuraHandledException ex) {
            throw ex;
        } catch (Exception ex) {
            LogHandler.error('DxEmailController.renderTemplate()', null, ex, 'recordId : ' + recordId + ' template : ' + emailTemplateId);
            throw failure('The email template could not be filled in. ' + ex.getMessage());
        }
    }

    /**
     * @description Sends one email with the PDF attached. A refusal or a failure comes back in SendResult.error (not as an
     *              exception), so what the user typed stays and the log row is kept.
     * @param requestJson a SendRequest as JSON
     */
    @AuraEnabled
    public static SendResult send(String requestJson) {
        SendResult result = new SendResult();
        SendRequest request;
        try {
            request = (SendRequest) JSON.deserialize(requestJson, SendRequest.class);
            Id recordId = toId(request.recordId);
            result.error = refusal(recordId);
            if (result.error != null) {
                return result;
            }
            Doc document = findDocument(toId(request.documentId), recordId);
            if (document == null) {
                result.error = 'This document is not on the record, or you cannot view it, so it cannot be sent.';
                return result;
            }
            if (document.size > maxBytes) {
                result.error = 'This PDF is too large to email. Download it and share it another way.';
                return result;
            }
            Set<String> seen = new Set<String>();
            List<String> toList = new List<String>();
            List<String> ccList = new List<String>();
            result.error = collect(request.toAddresses, 'To', toList, seen);
            if (result.error == null) {
                result.error = collect(request.ccAddresses, 'Cc', ccList, seen);
            }
            String subject = request.subject == null ? '' : request.subject.replaceAll('[\\r\\n]+', ' ').trim();
            String body = request.message == null ? '' : request.message;
            if (result.error == null) {
                if (toList.isEmpty()) {
                    result.error = 'Add at least one address in To.';
                } else if (seen.size() > MAX_RECIPIENTS) {
                    result.error = 'You can send to ' + MAX_RECIPIENTS + ' addresses at most.';
                } else if (subject == '') {
                    result.error = 'Enter a subject.';
                } else if (subject.length() > MAX_SUBJECT) {
                    result.error = 'The subject can have ' + MAX_SUBJECT + ' characters at most.';
                } else if (body.length() > MAX_BODY) {
                    result.error = 'The message can have ' + MAX_BODY + ' characters at most.';
                } else {
                    result.error = optedOut(seen);
                }
            }
            if (result.error != null) {
                return result;
            }

            Messaging.SingleEmailMessage email = new Messaging.SingleEmailMessage();
            email.setToAddresses(toList);
            if (!ccList.isEmpty()) {
                email.setCcAddresses(ccList);
            }
            email.setSubject(subject);
            // plain text only: nothing the user types is ever read as HTML
            email.setPlainTextBody(body);
            email.setEntityAttachments(new List<String>{ document.id });
            // the activity is written here (saveActivity), so it looks the same with or without a contact
            email.setSaveAsActivity(false);
            if (request.copyMe == true) {
                email.setBccSender(true);
            }
            result.error = deliver(email);
            if (result.error != null) {
                LogHandler.createLog((Id) null, 'DxEmailController.send()', 'recordId -> ' + recordId + ' documentId -> ' + document.id, result.error, 'Exception');
                return result;
            }
            result.sent = true;
            result.recipients.addAll(toList);
            result.recipients.addAll(ccList);
            if (request.saveActivity == true && supportsActivity(recordId.getSObjectType())) {
                result.activitySaved = saveActivity(recordId, toList, ccList, subject, body, document.fileName);
                if (!result.activitySaved) {
                    result.warning = 'Email sent, but not saved in the activity.';
                }
            }
        } catch (Exception ex) {
            LogHandler.error('DxEmailController.send()', null, ex, request == null ? '' : 'recordId : ' + request.recordId + ' documentId : ' + request.documentId);
            if (!result.sent) {
                result.error = friendly(ex.getTypeName() + ' ' + ex.getMessage());
            }
        }
        return result;
    }

    // ---- checks ----------------------------------------------------------------------------------------------------

    private static String refusal(Id recordId) {
        if (!isAllowed()) {
            return 'Emailing documents is not available to you. Ask your administrator.';
        }
        if (recordId == null || !canRead(recordId)) {
            return 'You cannot view this record, so the document cannot be sent.';
        }
        return null;
    }

    private static Id toId(String value) {
        return String.isBlank(value) ? null : (Id) value;
    }

    private static Boolean canRead(Id recordId) {
        try {
            String objectName = recordId.getSObjectType().getDescribe().getName();
            return !Database.queryWithBinds('SELECT Id FROM ' + objectName + ' WHERE Id = :recordId LIMIT 1',
                new Map<String, Object>{ 'recordId' => recordId }, AccessLevel.USER_MODE).isEmpty();
        } catch (Exception ex) {
            return false;
        }
    }

    // Only a PDF that is on this very record: otherwise any file the user can see could be mailed out.
    private static Doc findDocument(Id documentId, Id recordId) {
        if (documentId == null) {
            return null;
        }
        Doc doc = new Doc();
        if (documentId.getSObjectType() == Attachment.SObjectType) {
            for (Attachment a : [SELECT Id, Name, BodyLength FROM Attachment WHERE Id = :documentId AND ParentId = :recordId WITH USER_MODE]) {
                if (a.Name.toLowerCase().endsWith('.pdf')) {
                    doc.id = a.Id;
                    doc.fileName = a.Name;
                    doc.size = a.BodyLength;
                    return doc;
                }
            }
        } else if (documentId.getSObjectType() == ContentDocument.SObjectType) {
            if ([SELECT Id FROM ContentDocumentLink WHERE ContentDocumentId = :documentId AND LinkedEntityId = :recordId WITH USER_MODE].isEmpty()) {
                return null;
            }
            for (ContentDocument d : [SELECT Title, FileExtension, ContentSize, LatestPublishedVersionId FROM ContentDocument WHERE Id = :documentId WITH USER_MODE]) {
                if (d.FileExtension != null && d.FileExtension.equalsIgnoreCase('pdf')) {
                    doc.id = d.LatestPublishedVersionId;
                    doc.fileName = d.Title.toLowerCase().endsWith('.pdf') ? d.Title : d.Title + '.pdf';
                    doc.size = d.ContentSize;
                    return doc;
                }
            }
        }
        return null;
    }

    private static String collect(List<String> addresses, String field, List<String> target, Set<String> seen) {
        if (addresses == null) {
            return null;
        }
        for (String raw : addresses) {
            String address = raw == null ? '' : raw.trim();
            if (address == '') {
                continue;
            }
            if (address.length() > 254 || !ADDRESS_PATTERN.matcher(address).matches()) {
                return 'Check the address "' + address.left(100) + '" in ' + field + '.';
            }
            if (seen.add(address.toLowerCase())) {
                target.add(address);
            }
        }
        return null;
    }

    // Contacts and leads who opted out of email (as far as the user can see them) are not written to.
    private static String optedOut(Set<String> addresses) {
        for (String objectName : new List<String>{ 'Contact', 'Lead' }) {
            try {
                for (SObject person : Database.queryWithBinds(
                        'SELECT Email FROM ' + objectName + ' WHERE Email IN :addresses AND HasOptedOutOfEmail = true LIMIT 1',
                        new Map<String, Object>{ 'addresses' => addresses }, AccessLevel.USER_MODE)) {
                    return (String) person.get('Email') + ' has opted out of email. Remove the address.';
                }
            } catch (QueryException ex) {
                // no access to the object or the field: nothing this user can be told about
                System.debug(LoggingLevel.FINE, ex.getMessage());
            }
        }
        return null;
    }

    // ---- sending ---------------------------------------------------------------------------------------------------

    private static String deliver(Messaging.SingleEmailMessage email) {
        if (Test.isRunningTest()) {
            sentInTest = email;
            return sendErrorInTest == null ? null : friendly(sendErrorInTest);
        }
        try {
            Messaging.SendEmailResult outcome = Messaging.sendEmail(new List<Messaging.SingleEmailMessage>{ email }, false)[0];
            if (outcome.isSuccess()) {
                return null;
            }
            Messaging.SendEmailError error = outcome.getErrors()[0];
            return friendly(String.valueOf(error.getStatusCode()) + ' ' + error.getMessage());
        } catch (Exception ex) {
            return friendly(ex.getTypeName() + ' ' + ex.getMessage());
        }
    }

    @TestVisible
    private static String friendly(String problem) {
        String text = String.valueOf(problem).toUpperCase();
        if (text.contains('NO_MASS_MAIL_PERMISSION') || text.contains('NOACCESSEXCEPTION') || text.contains('DELIVERABILITY')) {
            return 'Sending email is turned off in this org or for your user. Ask your administrator to check Setup > Deliverability.';
        }
        if (text.contains('EMAIL_LIMIT_EXCEEDED')) {
            return 'The daily email limit of your org is reached. Try again tomorrow or download the file.';
        }
        if (text.contains('ATTACHMENT') && (text.contains('SIZE') || text.contains('LARGE'))) {
            return 'This PDF is too large to email. Download it and share it another way.';
        }
        if (text.contains('INVALID_EMAIL_ADDRESS')) {
            return 'Salesforce refused one of the addresses. Check To and Cc.';
        }
        if (text.contains('BCC')) {
            return 'Your org does not allow a copy to yourself. Untick it and send again.';
        }
        return 'The email was not sent. ' + problem;
    }

    // ---- activity --------------------------------------------------------------------------------------------------

    private static Boolean supportsActivity(Schema.SObjectType recordType) {
        return recordType == Contact.SObjectType || recordType == Lead.SObjectType
            || Schema.SObjectType.Task.fields.WhatId.getReferenceTo().contains(recordType);
    }

    private static Boolean saveActivity(Id recordId, List<String> toList, List<String> ccList, String subject, String body, String fileName) {
        try {
            Task activity = new Task(
                Subject = ('Email: ' + subject).abbreviate(255),
                ActivityDate = Date.today(),
                TaskSubtype = 'Email',
                Description = ('To: ' + String.join(toList, ', ') + '\n' + (ccList.isEmpty() ? '' : 'Cc: ' + String.join(ccList, ', ') + '\n')
                    + 'Attachment: ' + fileName + '\nSubject: ' + subject + '\n\n' + body).abbreviate(32000)
            );
            for (TaskStatus status : [SELECT ApiName FROM TaskStatus WHERE IsClosed = true ORDER BY SortOrder LIMIT 1]) {
                activity.Status = status.ApiName;
            }
            Schema.SObjectType recordType = recordId.getSObjectType();
            if (recordType == Contact.SObjectType || recordType == Lead.SObjectType) {
                activity.WhoId = recordId;
            } else {
                activity.WhatId = recordId;
                String first = toList[0];
                for (Contact c : [SELECT Id FROM Contact WHERE Email = :first WITH USER_MODE LIMIT 1]) {
                    activity.WhoId = c.Id;
                }
            }
            Database.SaveResult saved = Database.insert(activity, false, AccessLevel.USER_MODE);
            if (!saved.isSuccess()) {
                LogHandler.createLog((Id) null, 'DxEmailController.saveActivity()', 'recordId -> ' + recordId, String.valueOf(saved.getErrors()[0].getStatusCode()), 'Information');
            }
            return saved.isSuccess();
        } catch (Exception ex) {
            LogHandler.error('DxEmailController.saveActivity()', null, ex, 'recordId : ' + recordId);
            return false;
        }
    }

    // ---- what the window starts with -------------------------------------------------------------------------------

    private static String defaultSubject(Id recordId, Id templateId, String fileName) {
        String subject = fileName.removeEndIgnoreCase('.pdf');
        if (templateId != null) {
            for (Document_Template__c t : [SELECT Name FROM Document_Template__c WHERE Id = :templateId WITH USER_MODE LIMIT 1]) {
                String recordName = nameOf(recordId);
                subject = recordName == null ? t.Name : t.Name + ' for ' + recordName;
            }
        }
        return subject.abbreviate(MAX_SUBJECT);
    }

    private static String nameOf(Id recordId) {
        Schema.DescribeSObjectResult describe = recordId.getSObjectType().getDescribe();
        for (Schema.SObjectField field : describe.fields.getMap().values()) {
            Schema.DescribeFieldResult result = field.getDescribe();
            if (result.isNameField() && result.isAccessible()) {
                for (SObject row : Database.queryWithBinds('SELECT ' + result.getName() + ' FROM ' + describe.getName() + ' WHERE Id = :recordId LIMIT 1',
                        new Map<String, Object>{ 'recordId' => recordId }, AccessLevel.USER_MODE)) {
                    return (String) row.get(result.getName());
                }
            }
        }
        return null;
    }

    // The record itself (Contact, Lead), its Contact lookups, the contact roles of its Opportunity, the contacts of its Account.
    private static List<Suggestion> suggestions(Id recordId) {
        Map<String, Suggestion> found = new Map<String, Suggestion>();
        Schema.SObjectType recordType = recordId.getSObjectType();
        if (recordType == Contact.SObjectType || recordType == Lead.SObjectType) {
            addPeople(found, recordType.getDescribe().getName(), 'Id', new Set<Id>{ recordId }, 'This record');
        }
        Set<Id> contactIds = new Set<Id>();
        Set<Id> accountIds = new Set<Id>();
        Set<Id> opportunityIds = new Set<Id>();
        if (recordType == Account.SObjectType) {
            accountIds.add(recordId);
        } else {
            if (recordType == Opportunity.SObjectType) {
                opportunityIds.add(recordId);
            }
            lookups(recordId, contactIds, accountIds, opportunityIds);
        }
        addPeople(found, 'Contact', 'Id', contactIds, 'Contact');
        if (!opportunityIds.isEmpty()) {
            try {
                for (SObject role : Database.queryWithBinds('SELECT ContactId, Role FROM OpportunityContactRole WHERE OpportunityId IN :opportunityIds ORDER BY IsPrimary DESC LIMIT 20',
                        new Map<String, Object>{ 'opportunityIds' => opportunityIds }, AccessLevel.USER_MODE)) {
                    String roleName = (String) role.get('Role');
                    addPeople(found, 'Contact', 'Id', new Set<Id>{ (Id) role.get('ContactId') }, roleName == null ? 'Opportunity contact' : roleName);
                }
            } catch (Exception ex) {
                System.debug(LoggingLevel.FINE, ex.getMessage());
            }
        }
        addPeople(found, 'Contact', 'AccountId', accountIds, 'Account contact');
        return found.values();
    }

    private static void lookups(Id recordId, Set<Id> contactIds, Set<Id> accountIds, Set<Id> opportunityIds) {
        Schema.DescribeSObjectResult describe = recordId.getSObjectType().getDescribe();
        Map<String, Schema.SObjectType> fields = new Map<String, Schema.SObjectType>();
        for (Schema.SObjectField field : describe.fields.getMap().values()) {
            Schema.DescribeFieldResult result = field.getDescribe();
            if (result.getType() != Schema.DisplayType.REFERENCE || !result.isAccessible() || result.getReferenceTo().size() != 1) {
                continue;
            }
            Schema.SObjectType target = result.getReferenceTo()[0];
            if (target == Contact.SObjectType || target == Account.SObjectType || target == Opportunity.SObjectType) {
                fields.put(result.getName(), target);
            }
        }
        if (fields.isEmpty()) {
            return;
        }
        try {
            for (SObject row : Database.queryWithBinds('SELECT ' + String.join(new List<String>(fields.keySet()), ', ') + ' FROM ' + describe.getName() + ' WHERE Id = :recordId LIMIT 1',
                    new Map<String, Object>{ 'recordId' => recordId }, AccessLevel.USER_MODE)) {
                for (String name : fields.keySet()) {
                    Id value = (Id) row.get(name);
                    if (value == null) {
                        continue;
                    }
                    if (fields.get(name) == Contact.SObjectType) {
                        contactIds.add(value);
                    } else if (fields.get(name) == Account.SObjectType) {
                        accountIds.add(value);
                    } else {
                        opportunityIds.add(value);
                    }
                }
            }
        } catch (Exception ex) {
            System.debug(LoggingLevel.FINE, ex.getMessage());
        }
    }

    private static void addPeople(Map<String, Suggestion> found, String objectName, String byField, Set<Id> ids, String detail) {
        if (found.size() >= MAX_SUGGESTIONS || ids.isEmpty()) {
            return;
        }
        try {
            Boolean seesOptOut = objectName == 'Lead'
                ? Schema.SObjectType.Lead.fields.HasOptedOutOfEmail.isAccessible()
                : Schema.SObjectType.Contact.fields.HasOptedOutOfEmail.isAccessible();
            String query = 'SELECT Id, Name, Email' + (seesOptOut ? ', HasOptedOutOfEmail' : '') + ' FROM ' + objectName
                + ' WHERE Email != null AND ' + byField + ' IN :ids ORDER BY Name LIMIT ' + MAX_SUGGESTIONS;
            for (SObject person : Database.queryWithBinds(query, new Map<String, Object>{ 'ids' => ids }, AccessLevel.USER_MODE)) {
                String email = (String) person.get('Email');
                if (found.size() < MAX_SUGGESTIONS && !found.containsKey(email.toLowerCase())) {
                    Suggestion s = new Suggestion();
                    s.contactId = objectName == 'Contact' ? (String) person.get('Id') : null;
                    s.name = (String) person.get('Name');
                    s.email = email;
                    s.detail = detail;
                    s.optedOut = seesOptOut && person.get('HasOptedOutOfEmail') == true;
                    found.put(email.toLowerCase(), s);
                }
            }
        } catch (Exception ex) {
            System.debug(LoggingLevel.FINE, ex.getMessage());
        }
    }

    private static List<TemplateOption> emailTemplates() {
        List<TemplateOption> options = new List<TemplateOption>();
        try {
            for (EmailTemplate t : [SELECT Id, Name FROM EmailTemplate WHERE IsActive = true WITH USER_MODE ORDER BY Name LIMIT 100]) {
                TemplateOption option = new TemplateOption();
                option.id = t.Id;
                option.name = t.Name;
                options.add(option);
            }
        } catch (Exception ex) {
            System.debug(LoggingLevel.FINE, ex.getMessage());
        }
        return options;
    }

    private static String toPlainText(String html) {
        if (html == null) {
            return '';
        }
        return html.replaceAll('(?is)<(style|script|head)[^>]*>.*?</\\1>', '')
            .replaceAll('(?i)<br\\s*/?>|</p>|</div>|</tr>', '\n')
            .replaceAll('<[^>]+>', '')
            .replace('&nbsp;', ' ').replace('&lt;', '<').replace('&gt;', '>').replace('&amp;', '&')
            .trim();
    }

    private static AuraHandledException failure(String message) {
        AuraHandledException ex = new AuraHandledException(message);
        ex.setMessage(message);
        return ex;
    }
}
