@IsTest
private class DxEmailController_Test {

    private static Account account() {
        Account a = new Account(Name = 'ZZ Email Account');
        insert a;
        return a;
    }

    private static Contact contact(Id accountId, String email, Boolean optedOut) {
        Contact c = new Contact(LastName = 'ZZ ' + email, AccountId = accountId, Email = email, HasOptedOutOfEmail = optedOut);
        insert c;
        return c;
    }

    private static Attachment pdf(Id parentId, String name) {
        Attachment a = new Attachment(ParentId = parentId, Name = name, Body = Blob.valueOf('pdf bytes'));
        insert a;
        return a;
    }

    private static ContentVersion file(Id recordId) {
        ContentVersion v = new ContentVersion(Title = 'ZZ Proposal', PathOnClient = 'ZZ Proposal.pdf', VersionData = Blob.valueOf('pdf bytes'));
        insert v;
        v = [SELECT ContentDocumentId FROM ContentVersion WHERE Id = :v.Id];
        if (recordId != null) {
            insert new ContentDocumentLink(ContentDocumentId = v.ContentDocumentId, LinkedEntityId = recordId, ShareType = 'V');
        }
        return v;
    }

    private static Boolean seesOptOut() {
        return Schema.SObjectType.Contact.fields.HasOptedOutOfEmail.isAccessible();
    }

    private static void switchEmail(Boolean enabled) {
        insert new Dx_Runtime_Settings__c(SetupOwnerId = UserInfo.getOrganizationId(), Email_Enabled__c = enabled);
    }

    private static Map<String, Object> request(Id recordId, Id documentId) {
        return new Map<String, Object>{
            'recordId' => recordId, 'documentId' => documentId, 'toAddresses' => new List<String>{ 'zz.to@example.com' },
            'ccAddresses' => new List<String>(), 'subject' => 'ZZ Subject', 'message' => 'Hello <b>there</b>', 'saveActivity' => true
        };
    }

    private static DxEmailController.SendResult send(Map<String, Object> request) {
        return DxEmailController.send(JSON.serialize(request));
    }

    private static void assertRefused(Map<String, Object> request, String expected) {
        DxEmailController.SendResult result = send(request);
        Assert.isFalse(result.sent, 'nothing may be sent');
        Assert.isTrue(result.error.contains(expected), result.error);
        Assert.isNull(DxEmailController.sentInTest, 'no message may be built');
    }

    @IsTest
    static void offWithoutASavedSetting() {
        Assert.isFalse(DxEmailController.isAllowed());
        Account a = account();
        Attachment doc = pdf(a.Id, 'x.pdf');
        assertRefused(request(a.Id, doc.Id), 'not available');
        Assert.isFalse(DxEmailController.getComposeInfo(a.Id, doc.Id, null).allowed);
    }

    @IsTest
    static void offWhenSwitchedOff() {
        switchEmail(false);
        Assert.isFalse(DxEmailController.isAllowed());
        Account a = account();
        assertRefused(request(a.Id, pdf(a.Id, 'x.pdf').Id), 'not available');
    }

    @IsTest
    static void portalAndGuestUsersAreRefused() {
        switchEmail(true);
        Account a = account();
        Attachment doc = pdf(a.Id, 'x.pdf');
        for (String userType : new List<String>{ 'Guest', 'CspLitePortal', 'PowerCustomerSuccess', 'PowerPartner', 'CustomerSuccess' }) {
            DxEmailController.userTypeInTest = userType;
            Assert.isFalse(DxEmailController.isAllowed(), userType);
            assertRefused(request(a.Id, doc.Id), 'not available');
            Assert.isFalse(DxEmailController.getComposeInfo(a.Id, doc.Id, null).allowed, userType);
        }
    }

    @IsTest
    static void onlyAPdfOfThisVeryRecordCanBeSent() {
        switchEmail(true);
        Account a = account();
        Account other = account();
        assertRefused(request(a.Id, pdf(other.Id, 'x.pdf').Id), 'not on the record');
        assertRefused(request(a.Id, pdf(a.Id, 'x.txt').Id), 'not on the record');
        assertRefused(request(a.Id, file(null).ContentDocumentId), 'not on the record');
        assertRefused(request(a.Id, file(other.Id).ContentDocumentId), 'not on the record');
        assertRefused(request(a.Id, a.Id), 'not on the record');
    }

    @IsTest
    static void aRecordTheUserCannotReadIsRefused() {
        switchEmail(true);
        Account a = account();
        Attachment doc = pdf(account().Id, 'x.pdf');
        delete a;
        assertRefused(request(a.Id, doc.Id), 'cannot view this record');
    }

    @IsTest
    static void inputIsValidated() {
        switchEmail(true);
        Account a = account();
        Map<String, Object> base = request(a.Id, pdf(a.Id, 'x.pdf').Id);
        Map<String, Object> r = base.clone();
        r.put('toAddresses', new List<String>());
        assertRefused(r, 'at least one address');
        r.put('toAddresses', new List<String>{ 'ravi@acme' });
        assertRefused(r, 'Check the address');
        List<String> many = new List<String>();
        for (Integer i = 0; i <= DxEmailController.MAX_RECIPIENTS; i++) {
            many.add('zz' + i + '@example.com');
        }
        r.put('toAddresses', many);
        assertRefused(r, 'at most');
        r = base.clone();
        r.put('subject', ' ');
        assertRefused(r, 'subject');
        r.put('subject', 'x'.repeat(DxEmailController.MAX_SUBJECT + 1));
        assertRefused(r, 'at most');
        r = base.clone();
        r.put('message', 'x'.repeat(DxEmailController.MAX_BODY + 1));
        assertRefused(r, 'at most');
        DxEmailController.maxBytes = 2;
        assertRefused(base, 'too large');
    }

    @IsTest
    static void optedOutContactsAreNotWrittenTo() {
        switchEmail(true);
        Account a = account();
        contact(a.Id, 'zz.no@example.com', true);
        Map<String, Object> r = request(a.Id, pdf(a.Id, 'x.pdf').Id);
        r.put('ccAddresses', new List<String>{ 'ZZ.NO@example.com' });
        // the opt-out is only known to users who may read the field (see DxEmailController.optedOut)
        if (seesOptOut()) {
            assertRefused(r, 'opted out');
        }
    }

    @IsTest
    static void sendsTheAttachmentAsPlainTextAndRecordsTheActivity() {
        switchEmail(true);
        Account a = account();
        Contact c = contact(a.Id, 'zz.to@example.com', false);
        Attachment doc = pdf(a.Id, 'ZZ Doc.pdf');
        Map<String, Object> r = request(a.Id, doc.Id);
        r.put('ccAddresses', new List<String>{ 'zz.cc@example.com', 'ZZ.TO@example.com' });
        r.put('copyMe', true);
        DxEmailController.SendResult result = send(r);
        Assert.isTrue(result.sent, '' + result.error);
        Assert.areEqual(new List<String>{ 'zz.to@example.com', 'zz.cc@example.com' }, result.recipients);
        Messaging.SingleEmailMessage sent = DxEmailController.sentInTest;
        Assert.areEqual('Hello <b>there</b>', sent.getPlainTextBody());
        Assert.isNull(sent.getHtmlBody());
        Assert.isTrue(result.activitySaved);
        Task activity = [SELECT WhatId, WhoId, Description, IsClosed FROM Task];
        Assert.areEqual(a.Id, activity.WhatId);
        Assert.areEqual(c.Id, activity.WhoId);
        Assert.isTrue(activity.IsClosed);
        Assert.isTrue(activity.Description.contains('ZZ Doc.pdf'));
    }

    @IsTest
    static void aLinkedFileIsSentAndTheActivityCanBeUnticked() {
        switchEmail(true);
        Account a = account();
        Map<String, Object> r = request(a.Id, file(a.Id).ContentDocumentId);
        r.put('saveActivity', false);
        DxEmailController.SendResult result = send(r);
        Assert.isTrue(result.sent, '' + result.error);
        Assert.isFalse(result.activitySaved);
        Assert.isNull(result.warning);
        Assert.areEqual(0, [SELECT COUNT() FROM Task]);
    }

    @IsTest
    static void activityOfAContactRecordPointsToTheContact() {
        switchEmail(true);
        Contact c = contact(account().Id, 'zz.to@example.com', false);
        DxEmailController.SendResult result = send(request(c.Id, pdf(c.Id, 'x.pdf').Id));
        Assert.isTrue(result.activitySaved, '' + result.error);
        Assert.areEqual(c.Id, [SELECT WhoId FROM Task].WhoId);
    }

    @IsTest
    static void aRefusalOfSalesforceIsToldClearly() {
        switchEmail(true);
        Account a = account();
        DxEmailController.sendErrorInTest = 'NO_MASS_MAIL_PERMISSION Single email is not enabled';
        DxEmailController.SendResult result = send(request(a.Id, pdf(a.Id, 'x.pdf').Id));
        Assert.isFalse(result.sent);
        Assert.isTrue(result.error.contains('Deliverability'), result.error);
        Assert.areEqual(0, [SELECT COUNT() FROM Task]);
        Assert.isTrue(DxEmailController.friendly('SINGLE_EMAIL_LIMIT_EXCEEDED').contains('daily email limit'));
        Assert.isTrue(DxEmailController.friendly('attachment size is too big').contains('too large'));
        Assert.isTrue(DxEmailController.friendly('INVALID_EMAIL_ADDRESS').contains('addresses'));
        Assert.isTrue(DxEmailController.friendly('BCC_NOT_ALLOWED').contains('copy'));
        Assert.isTrue(DxEmailController.friendly('something else').contains('something else'));
    }

    @IsTest
    static void composeInfoSuggestsTheContactsOfTheRecord() {
        switchEmail(true);
        Account a = account();
        contact(a.Id, 'zz.one@example.com', false);
        contact(a.Id, 'zz.two@example.com', true);
        Document_Template__c t = new Document_Template__c(Name = 'ZZ Proposal');
        insert t;
        DxEmailController.ComposeInfo info = DxEmailController.getComposeInfo(a.Id, pdf(a.Id, 'x.pdf').Id, t.Id);
        Assert.isTrue(info.allowed, '' + info.reason);
        Assert.areEqual('ZZ Proposal for ZZ Email Account', info.subject);
        Assert.areEqual('x.pdf', info.fileName);
        Assert.isTrue(info.canSaveActivity);
        Assert.isFalse(info.tooLarge);
        Assert.areEqual(2, info.suggestions.size());
        Map<String, Boolean> optOut = new Map<String, Boolean>();
        for (DxEmailController.Suggestion s : info.suggestions) {
            optOut.put(s.email, s.optedOut);
        }
        Assert.areEqual(seesOptOut(), optOut.get('zz.two@example.com'));
        Assert.isFalse(optOut.get('zz.one@example.com'));
    }

    @IsTest
    static void composeInfoSuggestsTheContactRolesOfAnOpportunity() {
        switchEmail(true);
        Contact c = contact(null, 'zz.role@example.com', false);
        Opportunity o = new Opportunity(Name = 'ZZ Opp', StageName = 'Prospecting', CloseDate = Date.today());
        insert o;
        insert new OpportunityContactRole(OpportunityId = o.Id, ContactId = c.Id);
        DxEmailController.ComposeInfo info = DxEmailController.getComposeInfo(o.Id, pdf(o.Id, 'x.pdf').Id, null);
        Assert.areEqual(1, info.suggestions.size(), '' + info.reason);
        Assert.areEqual('x', info.subject);
    }

    @IsTest
    static void anEmailTemplateIsFilledIn() {
        switchEmail(true);
        Account a = account();
        EmailTemplate template;
        System.runAs(new User(Id = UserInfo.getUserId())) {
            template = new EmailTemplate(Name = 'ZZ Mail', DeveloperName = 'ZZ_Mail_Test', FolderId = UserInfo.getUserId(),
                TemplateType = 'text', Subject = 'ZZ for you', Body = 'ZZ body', IsActive = true);
            insert template;
        }
        DxEmailController.Rendered rendered = DxEmailController.renderTemplate(template.Id, a.Id, null);
        Assert.areEqual('ZZ for you', rendered.subject);
        Assert.isTrue(rendered.message.contains('ZZ body'));
        DxEmailController.userTypeInTest = 'Guest';
        try {
            DxEmailController.renderTemplate(template.Id, a.Id, null);
            Assert.fail('a guest may not render templates');
        } catch (AuraHandledException ex) {
            Assert.isTrue(ex.getMessage().contains('not available'), ex.getMessage());
        }
    }
}
