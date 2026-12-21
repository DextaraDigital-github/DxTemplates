/**
 * @description Server side of the transition from the classic template builder to the new one.
 *              Admins may enable the new builder for the whole org (one-way). While it is not yet
 *              enabled for the org, individual users may switch themselves (one-way). Templates
 *              saved in the new builder are marked so the classic builder opens them read-only.
 */
public with sharing class DxBuilderController {

    public class State {
        @AuraEnabled public Boolean orgEnabled;
        @AuraEnabled public Boolean userChose;
        @AuraEnabled public Boolean useNewBuilder;
        @AuraEnabled public Boolean isAdmin;
        @AuraEnabled public Boolean templateLocked;
    }

    @AuraEnabled
    public static State getState(Id templateId) {
        Dx_Runtime_Settings__c orgRow = Dx_Runtime_Settings__c.getOrgDefaults();
        Dx_Runtime_Settings__c userRow = Dx_Runtime_Settings__c.getValues(UserInfo.getUserId());

        State state = new State();
        state.orgEnabled = orgRow != null && orgRow.Id != null && orgRow.New_Builder_Enabled__c == true;
        state.userChose = userRow != null && userRow.Id != null && userRow.Use_New_Builder__c == true;
        state.useNewBuilder = state.orgEnabled || state.userChose;
        state.isAdmin = DxAccess.isAdmin();
        state.templateLocked = isTemplateLocked(templateId);
        return state;
    }

    /** @description Lets the current user opt in to the new builder (one-way, never turned off). */
    @AuraEnabled
    public static void chooseNewBuilder() {
        Dx_Runtime_Settings__c row = Dx_Runtime_Settings__c.getValues(UserInfo.getUserId());
        if (row != null && row.Id != null && row.Use_New_Builder__c == true) {
            return;
        }
        if (row == null || row.Id == null) {
            row = new Dx_Runtime_Settings__c(SetupOwnerId = UserInfo.getUserId());
        }
        row.Use_New_Builder__c = true;
        upsert row;
    }

    /** @description Admin-only one-way switch enabling the new builder for the entire org. */
    @AuraEnabled
    public static void enableForOrg() {
        DxAccess.requireAdmin();
        Dx_Runtime_Settings__c row = Dx_Runtime_Settings__c.getOrgDefaults();
        if (row != null && row.Id != null && row.New_Builder_Enabled__c == true) {
            return;
        }
        if (row == null || row.Id == null) {
            row = new Dx_Runtime_Settings__c(
                SetupOwnerId = UserInfo.getOrganizationId(),
                Save_As__c = DxRuntimeController.SAVE_AS_ATTACHMENT,
                Auto_Save__c = true,
                Preflight_Enabled__c = true
            );
        }
        row.New_Builder_Enabled__c = true;
        upsert row;
    }

    /** @description Marks a template as having been saved in the new builder (one-way). */
    @AuraEnabled
    public static void markTemplate(Id templateId) {
        if (templateId == null) {
            return;
        }
        List<Document_Template__c> rows = [
            SELECT Id, Edited_In_New_Builder__c
            FROM Document_Template__c
            WHERE Id = :templateId
            WITH USER_MODE
            LIMIT 1
        ];
        if (!rows.isEmpty() && rows[0].Edited_In_New_Builder__c != true) {
            rows[0].Edited_In_New_Builder__c = true;
            update as user rows;
        }
    }

    private static Boolean isTemplateLocked(Id templateId) {
        if (templateId == null) {
            return false;
        }
        List<Document_Template__c> rows = [
            SELECT Edited_In_New_Builder__c
            FROM Document_Template__c
            WHERE Id = :templateId
            WITH USER_MODE
            LIMIT 1
        ];
        return !rows.isEmpty() && rows[0].Edited_In_New_Builder__c == true;
    }
}
