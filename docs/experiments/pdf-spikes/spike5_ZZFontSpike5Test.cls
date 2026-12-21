// SPIKE 5 test 5 (throwaway): renders as admin and as the existing non-admin user ZZRestricted. SeeAllData is needed to see the uploaded font Files.
// Each scenario is its own test method because a failed Blob.toPdf cannot be caught.
@IsTest(SeeAllData=true)
private class ZZFontSpike5Test {
    static String run(String label, Boolean asRestricted, Boolean useResource) {
        Map<String, Id> ids = ZZFontSpike5.ids();
        String url = useResource ? '/resource/ZZF5Reg?font.ttf' : ZZFontSpike5.fileUrl(ids.get('LibReg'));
        String css = ZZFontSpike5.face('Liberation Sans', 'normal', 'normal', url);
        String body = '<p style="font-family:\'Liberation Sans\'">Regular text 0123</p>';
        String res;
        if (asRestricted) {
            User u = [SELECT Id FROM User WHERE Name = 'ZZRestricted' LIMIT 1];
            System.runAs(u) {
                Integer visible = [SELECT COUNT() FROM ContentVersion WHERE Id = :ids.get('LibReg')];
                res = 'userCanSeeFile=' + visible + ' ' + ZZFontSpike5.render(label, css, body, false);
            }
        } else {
            res = ZZFontSpike5.render(label, css, body, false);
        }
        return res;
    }
    @IsTest static void adminFile() { System.assert(false, 'RES ' + run('t5_admin_file', false, false)); }
    @IsTest static void adminResource() { System.assert(false, 'RES ' + run('t5_admin_res', false, true)); }
    @IsTest static void userFile() { System.assert(false, 'RES ' + run('t5_user_file', true, false)); }
    @IsTest static void userResource() { System.assert(false, 'RES ' + run('t5_user_res', true, true)); }
}
