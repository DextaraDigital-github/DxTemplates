/**
 * @description Test fixture handler implementing DxCPQ.DXHandlerInterface.
 *              Compiles and runs identically in both the DxCPQ packaging org and subscriber orgs.
 */
global with sharing class ZZ_PlaceholderHandler implements DxCPQ.DXHandlerInterface {

    global Map<String, Object> execute(Map<String, Object> input) {
        Map<String, Object> output = new Map<String, Object>();
        String recordName = 'ZZ Sample Record';
        String objectName = 'Unknown';
        String recordIdStr = input != null && input.get('recordId') != null ? String.valueOf(input.get('recordId')) : '';

        if (String.isNotBlank(recordIdStr)) {
            try {
                Id recId = Id.valueOf(recordIdStr.trim());
                objectName = recId.getSObjectType().getDescribe().getName();
                if (objectName == 'Account') {
                    List<Account> rows = [SELECT Name FROM Account WHERE Id = :recId WITH USER_MODE LIMIT 1];
                    if (!rows.isEmpty()) { recordName = rows[0].Name; }
                } else if (objectName == 'Opportunity') {
                    List<Opportunity> rows = [SELECT Name FROM Opportunity WHERE Id = :recId WITH USER_MODE LIMIT 1];
                    if (!rows.isEmpty()) { recordName = rows[0].Name; }
                } else if (objectName == 'ZZ_Project__c') {
                    List<SObject> rows = Database.query('SELECT Name FROM ZZ_Project__c WHERE Id = :recId WITH USER_MODE LIMIT 1');
                    if (!rows.isEmpty()) { recordName = String.valueOf(rows[0].get('Name')); }
                }
            } catch (Exception ex) {
                recordName = 'ZZ Fallback (' + ex.getMessage() + ')';
            }
        }

        output.put('ZZGreeting', 'Hello from ZZ_PlaceholderHandler for ' + recordName);
        output.put('ZZTotal', '$24,950.75');
        output.put('ZZSpecialChars', 'Partners & Co <verified> "100%" $450.00');
        output.put('ZZRichBadge', '<strong>STATUS: VERIFIED</strong>');
        output.put('ZZMeta', new Map<String, Object>{
            'Author' => 'ZZ Fixture Suite',
            'Environment' => 'DxCPQ Managed Test',
            'ObjectName' => objectName,
            'RecordName' => recordName
        });

        List<Object> lineItems = new List<Object>();
        Decimal runningTotal = 0;
        for (Integer i = 1; i <= 30; i++) {
            Integer qty = Math.mod(i, 5) + 1;
            Decimal price = 100 + (i * 12.50);
            Decimal total = qty * price;
            runningTotal += total;
            String note = Math.mod(i, 6) == 0
                ? 'Extended specification & compliance note <item-' + i + '>'
                : 'Standard deliverable #' + i;
            lineItems.add(new Map<String, Object>{
                'No' => String.valueOf(i),
                'Product' => 'ZZ Service Tier ' + i + ' (' + note + ')',
                'Category' => Math.mod(i, 2) == 0 ? 'Services' : 'Licensing',
                'Qty' => String.valueOf(qty),
                'UnitPrice' => '$' + price.setScale(2).toPlainString(),
                'Total' => '$' + total.setScale(2).toPlainString()
            });
        }
        output.put('ZZLineItems', lineItems);
        output.put('ZZComputedTotal', '$' + runningTotal.setScale(2).toPlainString());

        List<Object> milestones = new List<Object>();
        for (Integer m = 1; m <= 12; m++) {
            milestones.add(new Map<String, Object>{
                'Title' => 'ZZ Milestone ' + m,
                'Owner' => 'Lead ' + Math.mod(m, 4),
                'Status' => Math.mod(m, 3) == 0 ? 'Completed' : 'Scheduled',
                'TargetDate' => String.valueOf(Date.today().addDays(m * 14))
            });
        }
        output.put('ZZMilestones', milestones);

        return output;
    }
}
