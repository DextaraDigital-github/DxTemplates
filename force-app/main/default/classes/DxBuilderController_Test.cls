@IsTest
private class DxBuilderController_Test {

    private static User createStandardUser(String aliasPrefix, String permissionSetName) {
        User u;
        System.runAs(new User(Id = UserInfo.getUserId())) {
            u = new User(
                ProfileId = [SELECT Id FROM Profile WHERE Name = 'Standard User' LIMIT 1].Id,
                LastName = aliasPrefix + 'User',
                Alias = aliasPrefix.left(8),
                Email = aliasPrefix + '@example.com',
                Username = aliasPrefix + '.' + System.currentTimeMillis() + '@example.com',
                TimeZoneSidKey = 'GMT',
                LocaleSidKey = 'en_US',
                EmailEncodingKey = 'UTF-8',
                LanguageLocaleKey = 'en_US'
            );
            insert u;
            if (String.isNotBlank(permissionSetName)) {
                PermissionSet ps = [SELECT Id FROM PermissionSet WHERE Name = :permissionSetName LIMIT 1];
                insert new PermissionSetAssignment(AssigneeId = u.Id, PermissionSetId = ps.Id);
            }
        }
        return u;
    }

    private static String relatedType() {
        return Document_Template__c.Related_To_Type__c.getDescribe().getPicklistValues()[0].getValue();
    }

    @IsTest
    static void defaultStateIsClassicAndUnlocked() {
        DxAccess.adminInTest = false;
        Document_Template__c t = new Document_Template__c(Name = 'Classic', Related_To_Type__c = relatedType());
        insert t;

        DxBuilderController.State state = DxBuilderController.getState(t.Id);
        System.assertEquals(false, state.orgEnabled);
        System.assertEquals(false, state.userChose);
        System.assertEquals(false, state.useNewBuilder);
        System.assertEquals(false, state.isAdmin);
        System.assertEquals(false, state.templateLocked);

        System.assertEquals(false, DxBuilderController.getState(null).templateLocked);
    }

    @IsTest
    static void userCanChooseNewBuilderOneWayWithoutOverridingOrgSettings() {
        insert new Dx_Runtime_Settings__c(
            SetupOwnerId = UserInfo.getOrganizationId(),
            New_Builder_Enabled__c = false,
            Save_As__c = 'File',
            Auto_Save__c = false,
            Email_Enabled__c = true,
            Preflight_Enabled__c = false,
            Translations_Disabled__c = true
        );

        User otherUser = createStandardUser('otherb', 'Dx_Template_Designer');

        DxBuilderController.chooseNewBuilder();
        DxBuilderController.State state = DxBuilderController.getState(null);
        System.assertEquals(false, state.orgEnabled);
        System.assertEquals(true, state.userChose);
        System.assertEquals(true, state.useNewBuilder);

        // Idempotent one-way call
        DxBuilderController.chooseNewBuilder();
        System.assertEquals(true, DxBuilderController.getState(null).userChose);

        // The user row takes the field defaults; the settings readers use only the org row
        Dx_Runtime_Settings__c userRow = Dx_Runtime_Settings__c.getValues(UserInfo.getUserId());
        System.assertNotEquals(null, userRow);
        System.assertEquals(true, userRow.Use_New_Builder__c);

        // Existing code reading org settings still gets org values, not user-row defaults
        Map<String, String> runtimeSettings = DxRuntimeController.readSettings();
        System.assertEquals('File', runtimeSettings.get('saveAs'));
        System.assertEquals('false', runtimeSettings.get('autoSave'));
        System.assertEquals(true, DxEmailController.isAllowed());
        System.assertEquals(false, DxPreflight.isEnabled());
        System.assertEquals(false, DxAdminController.translationsEnabled());

        // Another user has not chosen yet
        System.runAs(otherUser) {
            DxBuilderController.State otherState = DxBuilderController.getState(null);
            System.assertEquals(false, otherState.orgEnabled);
            System.assertEquals(false, otherState.userChose);
            System.assertEquals(false, otherState.useNewBuilder);
        }
    }

    @IsTest
    static void enableForOrgRequiresAdminAndAppliesToAllUsers() {
        DxAccess.adminInTest = false;
        try {
            DxBuilderController.enableForOrg();
            System.assert(false, 'Non-admin must be refused');
        } catch (AuraHandledException ex) {
            System.assert(ex.getMessage().contains('administrator'), ex.getMessage());
        }

        DxAccess.adminInTest = true;
        DxBuilderController.enableForOrg();

        Dx_Runtime_Settings__c orgRow = Dx_Runtime_Settings__c.getOrgDefaults();
        System.assertEquals(true, orgRow.New_Builder_Enabled__c);
        System.assertEquals(DxRuntimeController.SAVE_AS_ATTACHMENT, orgRow.Save_As__c);
        System.assertEquals(true, orgRow.Auto_Save__c);
        System.assertEquals(true, orgRow.Preflight_Enabled__c);

        // Idempotent one-way call
        DxBuilderController.enableForOrg();
        System.assertEquals(true, Dx_Runtime_Settings__c.getOrgDefaults().New_Builder_Enabled__c);

        User otherUser = createStandardUser('orgusr', 'Dx_Template_Designer');
        System.runAs(otherUser) {
            DxBuilderController.State state = DxBuilderController.getState(null);
            System.assertEquals(true, state.orgEnabled);
            System.assertEquals(false, state.userChose);
            System.assertEquals(true, state.useNewBuilder);
        }
    }

    @IsTest
    static void markTemplateLocksItForOldBuilderAndCloningKeepsTheMark() {
        Document_Template__c source = new Document_Template__c(Name = 'NewBuilderTpl', Related_To_Type__c = relatedType());
        insert source;
        source.Parent_Template__c = source.Id;
        source.External_ID__c = source.Id;
        source.Version_Number__c = 1;
        update source;

        DxBuilderController.markTemplate(null);
        System.assertEquals(false, DxBuilderController.getState(source.Id).templateLocked);

        DxBuilderController.markTemplate(source.Id);
        System.assertEquals(true, DxBuilderController.getState(source.Id).templateLocked);
        // Idempotent
        DxBuilderController.markTemplate(source.Id);
        System.assertEquals(true, [SELECT Edited_In_New_Builder__c FROM Document_Template__c WHERE Id = :source.Id].Edited_In_New_Builder__c);

        // Clone as new version keeps the mark
        Document_Template__c clonedVersion = new Document_Template__c(
            Name = 'NewBuilderTpl',
            Related_To_Type__c = relatedType(),
            Parent_Template__c = source.Id
        );
        Document_Template__c savedVersion = SaveDocumentTemplate.cloneDocumentTemplate(clonedVersion, source.Id);
        System.assertEquals(true, [SELECT Edited_In_New_Builder__c FROM Document_Template__c WHERE Id = :savedVersion.Id].Edited_In_New_Builder__c);

        // Clone as new template also keeps the mark
        Document_Template__c clonedNew = new Document_Template__c(
            Name = 'NewBuilderTplCopy',
            Related_To_Type__c = relatedType()
        );
        Document_Template__c savedNew = SaveDocumentTemplate.cloneDocumentTemplate(clonedNew, source.Id);
        System.assertEquals(true, [SELECT Edited_In_New_Builder__c FROM Document_Template__c WHERE Id = :savedNew.Id].Edited_In_New_Builder__c);

        // Cloning an unlocked template leaves it unlocked
        Document_Template__c unlocked = new Document_Template__c(Name = 'Unlocked', Related_To_Type__c = relatedType());
        insert unlocked;
        Document_Template__c unlockedCopy = SaveDocumentTemplate.cloneDocumentTemplate(
            new Document_Template__c(Name = 'UnlockedCopy', Related_To_Type__c = relatedType()),
            unlocked.Id
        );
        System.assertEquals(false, [SELECT Edited_In_New_Builder__c FROM Document_Template__c WHERE Id = :unlockedCopy.Id].Edited_In_New_Builder__c);
    }

    @IsTest
    static void permissionSetsGrantBuilderAccess() {
        Id classId = [SELECT Id FROM ApexClass WHERE Name = 'DxBuilderController' LIMIT 1].Id;
        List<PermissionSet> sets = [
            SELECT Id, Name
            FROM PermissionSet
            WHERE Name IN ('Dx_Template_Access', 'Dx_Template_Designer', 'Dx_Template_User_Access', 'Dx_Template_Portal_Access')
        ];
        System.assertEquals(4, sets.size());
        Set<Id> psIds = new Map<Id, PermissionSet>(sets).keySet();
        System.assertEquals(4, [
            SELECT COUNT()
            FROM SetupEntityAccess
            WHERE SetupEntityId = :classId AND ParentId IN :psIds
        ]);

        User designer = createStandardUser('dsgnr', 'Dx_Template_Designer');
        Document_Template__c t = new Document_Template__c(Name = 'DesignerTpl', Related_To_Type__c = relatedType());
        insert t;

        System.runAs(designer) {
            DxBuilderController.chooseNewBuilder();
            DxBuilderController.markTemplate(t.Id);
            DxBuilderController.State s = DxBuilderController.getState(t.Id);
            System.assertEquals(true, s.userChose);
            System.assertEquals(true, s.templateLocked);
            System.assertEquals(false, s.isAdmin);
            try {
                DxBuilderController.enableForOrg();
                System.assert(false, 'Designer must not enableForOrg');
            } catch (AuraHandledException ex) {
                System.assert(ex.getMessage().contains('administrator'), ex.getMessage());
            }
        }
    }
}
