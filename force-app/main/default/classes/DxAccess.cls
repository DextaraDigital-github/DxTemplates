/**
 * @description Who may administer DxTemplates: the holder of the custom permission Dx_Templates_Admin (in the permission set
 *              "DxTemplates Admin"). Every server method that changes admin settings or the font library asks here.
 */
public with sharing class DxAccess {

    public static final String ADMIN_PERMISSION = 'Dx_Templates_Admin';

    // Lets tests of the features behind the permission run without assigning a permission set.
    @TestVisible private static Boolean adminInTest;

    public static Boolean isAdmin() {
        if (Test.isRunningTest() && adminInTest != null) {
            return adminInTest;
        }
        return FeatureManagement.checkPermission(ADMIN_PERMISSION) || FeatureManagement.checkPermission('DxCPQ__' + ADMIN_PERMISSION);
    }

    public static void requireAdmin() {
        if (!isAdmin()) {
            AuraHandledException refused = new AuraHandledException('Only a DxTemplates administrator can do this.');
            refused.setMessage('Only a DxTemplates administrator can do this.');
            throw refused;
        }
    }
}
