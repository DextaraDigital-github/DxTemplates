// Safe-to-rerun seed script creating 'ZZ Heavy Project Template' (65 sections on ZZ_Project__c).
// Exercises custom object & child ZZ_Task__c fields across all field types, Apex + Flow placeholders,
// Only-First-Page watermark, displayOn='notFirst' header option, row/column filters, nested tables,
// 7 chart types, multi-res images, clauses, and French/German/Spanish translations via Document_Language__c.
// Prerequisite:
//   1) Deploy testing/fixtures/force-app/main/default (ZZ_Project__c, ZZ_Task__c, etc.)
//   2) Add 'ZZ_Project__c' as an active picklist value on DxCPQ__Document_Template__c.DxCPQ__Related_To_Type__c in Setup
//   3) Run 01_seed_data.apex and 02_seed_assets_and_clauses.apex

Boolean hasProjectPicklistValue = false;
for (Schema.PicklistEntry entry : DxCPQ__Document_Template__c.DxCPQ__Related_To_Type__c.getDescribe().getPicklistValues()) {
    if (entry.isActive() && entry.getValue() == 'ZZ_Project__c') {
        hasProjectPicklistValue = true;
        break;
    }
}
System.assert(hasProjectPicklistValue,
    'Add ZZ_Project__c as an active picklist value on DxCPQ__Document_Template__c.DxCPQ__Related_To_Type__c in Setup before running 05_seed_heavy_project_template.apex.');

void deleteTemplateTree(String tplName) {
    List<DxCPQ__Document_Template__c> oldTpls = [SELECT Id FROM DxCPQ__Document_Template__c WHERE Name = :tplName];
    if (oldTpls.isEmpty()) { return; }
    Set<Id> tplIds = new Map<Id, DxCPQ__Document_Template__c>(oldTpls).keySet();
    delete [SELECT Id FROM DxCPQ__Document__c WHERE DxCPQ__Document_Template__c IN :tplIds];
    delete [SELECT Id FROM DxCPQ__Translator__c WHERE DxCPQ__DocumentTemplate__c IN :tplIds];
    List<DxCPQ__Document_Template_Section__c> oldSecs = [
        SELECT Id, DxCPQ__RuleId__c, DxCPQ__Section_Visibility_Rule__c
        FROM DxCPQ__Document_Template_Section__c
        WHERE DxCPQ__Document_Template__c IN :tplIds
    ];
    Set<Id> ruleIds = new Set<Id>();
    for (DxCPQ__Document_Template_Section__c s : oldSecs) {
        if (s.DxCPQ__RuleId__c != null) { ruleIds.add(s.DxCPQ__RuleId__c); }
        if (s.DxCPQ__Section_Visibility_Rule__c != null) { ruleIds.add(s.DxCPQ__Section_Visibility_Rule__c); }
    }
    if (!oldSecs.isEmpty()) { delete oldSecs; }
    if (!ruleIds.isEmpty()) { delete [SELECT Id FROM DxCPQ__Rule__c WHERE Id IN :ruleIds]; }
    delete oldTpls;
}

deleteTemplateTree('ZZ Heavy Project Template');

Map<String, Id> imgByTitle = new Map<String, Id>();
for (ContentVersion cv : [SELECT Id, Title FROM ContentVersion WHERE Title LIKE 'ZZ %' AND IsLatest = true]) {
    imgByTitle.put(cv.Title, cv.Id);
}
Map<String, DxCPQ__Document_Clause__c> clauseByName = new Map<String, DxCPQ__Document_Clause__c>();
for (DxCPQ__Document_Clause__c c : [SELECT Id, Name, DxCPQ__Body__c FROM DxCPQ__Document_Clause__c WHERE Name LIKE 'ZZ Clause %']) {
    clauseByName.put(c.Name, c);
}
Id handlerClassId = [SELECT Id FROM ApexClass WHERE Name = 'ZZ_PlaceholderHandler' LIMIT 1].Id;
String flowDurableId = [SELECT DurableId FROM FlowDefinitionView WHERE ApiName = 'ZZ_Placeholder_Flow' AND IsActive = true LIMIT 1].DurableId;

String imgUrl(String title) {
    return '/sfc/servlet.shepherd/version/download/' + imgByTitle.get(title);
}

List<DxCPQ__Rule__c> rulesToInsert = new List<DxCPQ__Rule__c>();
List<List<DxCPQ__Rule_Condition__c>> condGroups = new List<List<DxCPQ__Rule_Condition__c>>();
Integer queueRule(String expr, String descr, List<DxCPQ__Rule_Condition__c> conds) {
    rulesToInsert.add(new DxCPQ__Rule__c(
        DxCPQ__Rule_Expression__c = expr,
        DxCPQ__Rule_Description__c = descr,
        DxCPQ__Evaluation_Object__c = 'ZZ_Project__c'
    ));
    condGroups.add(conds);
    return rulesToInsert.size() - 1;
}

Integer rBillableHighBudget = queueRule('Condition1 && (Condition2 || Condition3)', 'Billable and High/Critical or Budget > 100k', new List<DxCPQ__Rule_Condition__c>{
    new DxCPQ__Rule_Condition__c(Name = 'Condition1', DxCPQ__ConditionIndex__c = '1', DxCPQ__Evaluation_Object__c = 'ZZ_Project__c', DxCPQ__Condition_Field__c = 'Is_Billable__c', DxCPQ__Operator__c = '==', DxCPQ__Value__c = 'true', DxCPQ__DataType__c = 'BOOLEAN'),
    new DxCPQ__Rule_Condition__c(Name = 'Condition2', DxCPQ__ConditionIndex__c = '2', DxCPQ__Evaluation_Object__c = 'ZZ_Project__c', DxCPQ__Condition_Field__c = 'Priority__c', DxCPQ__Operator__c = '==', DxCPQ__Value__c = 'Critical', DxCPQ__DataType__c = 'PICKLIST'),
    new DxCPQ__Rule_Condition__c(Name = 'Condition3', DxCPQ__ConditionIndex__c = '3', DxCPQ__Evaluation_Object__c = 'ZZ_Project__c', DxCPQ__Condition_Field__c = 'Budget__c', DxCPQ__Operator__c = '>', DxCPQ__Value__c = '100000', DxCPQ__DataType__c = 'CURRENCY')
});
Integer rNonBillableOnly = queueRule('Condition1', 'Hidden when Is_Billable__c is true', new List<DxCPQ__Rule_Condition__c>{
    new DxCPQ__Rule_Condition__c(Name = 'Condition1', DxCPQ__ConditionIndex__c = '1', DxCPQ__Evaluation_Object__c = 'ZZ_Project__c', DxCPQ__Condition_Field__c = 'Is_Billable__c', DxCPQ__Operator__c = '==', DxCPQ__Value__c = 'false', DxCPQ__DataType__c = 'BOOLEAN')
});

insert rulesToInsert;
List<DxCPQ__Rule_Condition__c> allConds = new List<DxCPQ__Rule_Condition__c>();
for (Integer i = 0; i < rulesToInsert.size(); i++) {
    rulesToInsert[i].DxCPQ__External_Id__c = rulesToInsert[i].Id;
    for (DxCPQ__Rule_Condition__c c : condGroups[i]) {
        c.DxCPQ__Rule__c = rulesToInsert[i].Id;
        c.DxCPQ__External_Id__c = rulesToInsert[i].Id;
        allConds.add(c);
    }
}
update rulesToInsert;
insert allConds;

String pageProps = JSON.serialize(new Map<String, Object>{
    'pageSetup' => new Map<String, Object>{ 'size' => 'A4', 'orientation' => 'Portrait' },
    'pageMargins' => new Map<String, Object>{
        'margin-left' => '15px', 'margin-right' => '15px', 'margin-top' => '0px', 'margin-bottom' => '75px', 'line-height' => '1.3px'
    },
    'headerProperties' => new Map<String, Object>{
        'normalHeaders' => new Map<String, Object>{ 'height' => '80px', 'paddingtop' => '6px', 'paddingbottom' => '6px', 'paddingleft' => '10px', 'paddingright' => '10px', 'bgColor' => '#FFFFFF' },
        'firstPageHeaders' => new Map<String, Object>{ 'height' => '80px', 'paddingtop' => '6px', 'paddingbottom' => '6px', 'paddingleft' => '10px', 'paddingright' => '10px', 'bgColor' => '#FFFFFF' }
    },
    'footerProperties' => new Map<String, Object>{ 'height' => '70px', 'paddingtop' => '4px', 'paddingbottom' => '8px', 'paddingleft' => '10px', 'paddingright' => '10px' },
    'headerJSONVal' => new Map<String, Object>{
        'header_left' => 'div.header_left { position: running(header_left); padding: 6px 10px; border-bottom: 1px solid #065F46; background-color: #FFFFFF; }',
        'header_center' => 'div.header_center { position: running(header_center); padding: 6px 10px; border-bottom: 1px solid #065F46; background-color: #FFFFFF; text-align: center; }',
        'header_right' => 'div.header_right { position: running(header_right); padding: 6px 10px; border-bottom: 1px solid #065F46; background-color: #FFFFFF; text-align: right; }',
        'first_header_left' => 'div.first_header_left { position: running(first_header_left); padding: 6px 10px; border-bottom: 1px solid #065F46; background-color: #FFFFFF; }',
        'first_header_center' => 'div.first_header_center { position: running(first_header_center); padding: 6px 10px; border-bottom: 1px solid #065F46; background-color: #FFFFFF; text-align: center; }',
        'first_header_right' => 'div.first_header_right { position: running(first_header_right); padding: 6px 10px; border-bottom: 1px solid #065F46; background-color: #FFFFFF; text-align: right; }'
    },
    'footerJSONVal' => new Map<String, Object>{
        'footer_left' => 'div.footer_left { position: running(footer_left); padding: 4px 10px 8px 10px; border-top: 1px solid #CBD5E1; }',
        'footer_center' => 'div.footer_center { position: running(footer_center); padding: 4px 10px 8px 10px; border-top: 1px solid #CBD5E1; text-align: center; }',
        'footer_right' => 'div.footer_right { position: running(footer_right); padding: 4px 10px 8px 10px; border-top: 1px solid #CBD5E1; text-align: right; }'
    }
});

String watermarkJson = JSON.serialize(new List<Object>{
    new Map<String, Object>{
        'isPrimary' => true,
        'contentVersionID' => imgByTitle.get('ZZ Watermark 300x300'),
        'pageOption' => 'Only First Page - Image'
    }
});

DxCPQ__Document_Template__c projTpl = new DxCPQ__Document_Template__c(
    Name = 'ZZ Heavy Project Template',
    DxCPQ__Related_To_Type__c = 'ZZ_Project__c',
    DxCPQ__Description__c = 'Heavy 65-section ZZ_Project__c fixture with ZZ_Task__c child tables, filters, charts, translations, and Apex+Flow placeholders.',
    DxCPQ__ClassId__c = handlerClassId,
    DxCPQ__FlowId__c = flowDurableId,
    DxCPQ__PDF_Page_Properties__c = pageProps,
    DxCPQ__Watermark_Data__c = watermarkJson,
    DxCPQ__Currency_Settings__c = '{"field":"","fallback":"USD","style":"country"}',
    DxCPQ__IsActive__c = true,
    DxCPQ__Previously_Active__c = true,
    DxCPQ__Version_Number__c = 1
);
insert projTpl;
projTpl.DxCPQ__Parent_Template__c = projTpl.Id;
projTpl.DxCPQ__External_ID__c = projTpl.Id;
update projTpl;

List<DxCPQ__Document_Template_Section__c> secs = new List<DxCPQ__Document_Template_Section__c>();
Integer seq = 0;

void addSec(String name, String sType, Integer sSeq, String content, Boolean newPage, Boolean showName, Id visRuleId, String detailsJson, String headerHtml, Id clauseId) {
    secs.add(new DxCPQ__Document_Template_Section__c(
        Name = name,
        DxCPQ__Document_Template__c = projTpl.Id,
        DxCPQ__Type__c = sType,
        DxCPQ__Sequence__c = sSeq,
        DxCPQ__Section_Content__c = content,
        DxCPQ__New_Page__c = newPage,
        DxCPQ__DisplaySectionName__c = showName,
        DxCPQ__IsActive__c = true,
        DxCPQ__IsEditable__c = true,
        DxCPQ__Section_Visibility_Rule__c = visRuleId,
        DxCPQ__Section_Details__c = detailsJson,
        DxCPQ__Header_Content__c = headerHtml,
        DxCPQ__Document_Clause__c = clauseId
    ));
}

String tbl(String headRow, String bodyRows, String fontFam) {
    return '<table class="mytable" style="font-family:' + fontFam + ';font-size:10px;border-collapse:collapse;width:100%;table-layout:auto;"><thead><tr>'
        + headRow + '</tr></thead><tbody>' + bodyRows + '</tbody></table>';
}

// 1-2. Header (displayOn = 'notFirst' tests header suppression on page 1) & Footer
addSec('Header', 'Header', -1, JSON.serialize(new Map<String, Object>{
    'sectionsCount' => '3',
    'sectionsFirstCount' => null,
    'displayOn' => 'notFirst',
    'sectionsContent' => new List<Object>{
        new Map<String, Object>{ 'indexvar' => 0, 'key' => 'ph:0', 'value' => '<p><img src="' + imgUrl('ZZ Logo 160x80') + '" style="max-height:100%;"/></p>' },
        new Map<String, Object>{ 'indexvar' => 1, 'key' => 'ph:1', 'value' => '<p><strong>{!ZZ_Project__c.Name}</strong> ({!ZZ_Project__c.Project_Code__c})</p>' },
        new Map<String, Object>{ 'indexvar' => 2, 'key' => 'ph:2', 'value' => '<p>&lt;&lt;ProjectReportTitle&gt;&gt;</p>' }
    }
}), false, false, null, null, null, null);

addSec('Footer', 'Footer', 999, JSON.serialize(new Map<String, Object>{
    'sectionsCount' => '3',
    'displaypagesequence' => true,
    'sectionsContent' => new List<Object>{
        new Map<String, Object>{ 'indexvar' => 0, 'key' => 'pf:0', 'value' => '<p>&lt;&lt;ProjectFooter&gt;&gt;</p>' },
        new Map<String, Object>{ 'indexvar' => 1, 'key' => 'pf:1', 'value' => '<p>{!ZZ_Project__c.Account__r.Name}</p>' },
        new Map<String, Object>{ 'indexvar' => 2, 'key' => 'pf:2', 'value' => '<p>{!ZZ_Project__c.Status__c}</p>' }
    }
}), false, false, null, null, null, null);

// 3-4. Embedded Tables
addSec('ZZ Project Budget Box', 'Table', seq++, tbl(
    '<th>Budget</th><th>Actual Cost</th><th>Completion</th>',
    '<tr><td>{!ZZ_Project__c.Budget__c}</td><td>{!ZZ_Project__c.Actual_Cost__c}</td><td>{!ZZ_Project__c.Completion_Pct__c}</td></tr>',
    'Verdana, sans-serif'
), false, false, null, null, null, null);

addSec('ZZ Project Overview Table', 'Table', seq++, tbl(
    '<th>Project</th><th>Account</th><th>Financials</th>',
    '<tr><td>{!ZZ_Project__c.Name} ({!ZZ_Project__c.Priority__c})</td><td>{!ZZ_Project__c.Account__r.Name}</td><td><p>##ZZ Project Budget Box##</p></td></tr>',
    'Verdana, sans-serif'
), false, false, null, null, null, null);

// 5-25. 21 Context Sections (every custom field type, Apex+Flow placeholders, multi-res images, rules, prose)
addSec('ZZ Project Hero & Multi-Res Images', 'Context', seq++,
    '<div style="border:2px solid #065F46;padding:12px;">'
    + '<h2>&lt;&lt;ProjectReportTitle&gt;&gt;: {!ZZ_Project__c.Name}</h2>'
    + '<p><strong>&lt;&lt;StatusLabel&gt;&gt;:</strong> {!ZZ_Project__c.Status__c} | <strong>Priority:</strong> {!ZZ_Project__c.Priority__c}</p>'
    + '<p>Code: {!ZZ_Project__c.Project_Code__c} | Billable: {!ZZ_Project__c.Is_Billable__c} | Team: {!ZZ_Project__c.Team_Size__c}</p>'
    + '<p>Start: {!ZZ_Project__c.Start_Date__c} | Kickoff: {!ZZ_Project__c.Kickoff_At__c} | Tags: {!ZZ_Project__c.Tags__c}</p>'
    + '<p>Email: {!ZZ_Project__c.Contact_Email__c} | URL: {!ZZ_Project__c.Project_Url__c} | Lang: {!ZZ_Project__c.Document_Language__c}</p>'
    + '<p>Parent Account: {!ZZ_Project__c.Account__r.Name} ({!ZZ_Project__c.Account__r.Industry}) | Owner: {!ZZ_Project__c.Account__r.Owner.Name}</p>'
    + '<p>Summary: {!ZZ_Project__c.Summary__c}</p>'
    + '<div>{!ZZ_Project__c.Executive_Notes__c}</div>'
    + '<p>Apex: %%ZZGreeting%% (%%ZZMeta.ObjectName%%) | Flow: %%FlowGreeting%% (%%FlowTotal%%)</p>'
    + '<p>32px: <img src="' + imgUrl('ZZ Icon 32x32') + '" style="width:32px;height:32px;"/> '
    + '160px: <img src="' + imgUrl('ZZ Logo 160x80') + '" style="width:160px;height:80px;"/> '
    + '320px: <img src="' + imgUrl('ZZ Graphic 320x180') + '" style="width:240px;height:135px;"/></p>'
    + '<p>640px Banner:<br/><img src="' + imgUrl('ZZ Banner 640x360') + '" style="width:480px;height:270px;"/></p>'
    + '</div>',
    false, true, null, null, null, null);

addSec('ZZ Project Nested Summary', 'Context', seq++,
    '<p><strong>&lt;&lt;BudgetSection&gt;&gt;</strong></p><p>##ZZ Project Overview Table##</p>',
    false, true, rulesToInsert[rBillableHighBudget].Id, null, null, null);

addSec('ZZ Project Hidden Non-Billable', 'Context', seq++,
    '<p>THIS SECTION ONLY APPEARS WHEN IS_BILLABLE__C IS FALSE.</p>',
    false, false, rulesToInsert[rNonBillableOnly].Id, null, null, null);

for (Integer c = 1; c <= 18; c++) {
    String body = '<p><strong>ZZ Project Workstream ' + c + '</strong> - {!ZZ_Project__c.Name}</p>';
    for (Integer p = 1; p <= 3; p++) {
        body += '<p>Workstream ' + c + '.' + p + ': Budget {!ZZ_Project__c.Budget__c}, Actual {!ZZ_Project__c.Actual_Cost__c}, '
            + 'Completion {!ZZ_Project__c.Completion_Pct__c}. Apex: %%ZZSpecialChars%% | Flow: %%FlowSpecial%%.</p>';
    }
    addSec('ZZ Project Context ' + c, 'Context', seq++, body, Math.mod(c, 6) == 0, Math.mod(c, 2) == 0, (Math.mod(c, 4) == 0 ? rulesToInsert[rBillableHighBudget].Id : null), null, null, null);
}

// 26-33. 8 Clause Sections
List<String> cNames = new List<String>{
    'ZZ Clause Standard Terms', 'ZZ Clause Charges and Fees', 'ZZ Clause Confidentiality and IP',
    'ZZ Clause SLA and Complaints', 'ZZ Clause Extended Liability', 'ZZ Clause Renewal Notice',
    'ZZ Clause Standard Terms', 'ZZ Clause SLA and Complaints'
};
for (Integer i = 0; i < cNames.size(); i++) {
    DxCPQ__Document_Clause__c cl = clauseByName.get(cNames[i]);
    addSec('ZZ Project Clause ' + (i + 1), 'Clause', seq++, cl.DxCPQ__Body__c, (i == 0 || i == 4), true, (i == 7 ? rulesToInsert[rNonBillableOnly].Id : null), null, null, cl.Id);
}

// 34-53. 20 Table Sections (Apex/Flow tables, 120-row static table, and 7 dxTableV1 + dxChartV1 on ZZ_Tasks__r)
addSec('ZZ Project Apex Table', 'Table', seq++, tbl(
    '<th>#</th><th>Deliverable</th><th>Category</th><th>Total</th>',
    '<tr><td>%%ZZLineItems.No%%</td><td>%%ZZLineItems.Product%%</td><td>%%ZZLineItems.Category%%</td><td>%%ZZLineItems.Total%%</td></tr>',
    'Verdana, sans-serif'
), true, true, null, null, null, null);

addSec('ZZ Project Flow Table', 'Table', seq++, tbl(
    '<th>Flow Package</th><th>Qty</th><th>Amount</th>',
    '<tr><td>%%FlowItems.Item%%</td><td>%%FlowItems.Qty%%</td><td>%%FlowItems.Amount%%</td></tr>',
    'sans-serif'
), false, true, null, null, null, null);

String bigStatic = '';
for (Integer r = 1; r <= 120; r++) {
    bigStatic += '<tr><td>' + r + '</td><td>ZZ Project Deliverable ' + r + '</td><td>{!ZZ_Project__c.Project_Code__c}</td><td>' + (r * 4) + ' hrs</td></tr>';
}
addSec('ZZ Project Large Static 120 Rows', 'Table', seq++, tbl('<th>#</th><th>Deliverable</th><th>Code</th><th>Hours</th>', bigStatic, 'Verdana, sans-serif'), true, false, null, null, null, null);

List<String> chartTypes = new List<String>{ 'verticalBar', 'horizontalBar', 'stackedBar', 'pie', 'donut', 'line', 'gauge' };
for (Integer ct = 0; ct < chartTypes.size(); ct++) {
    String cType = chartTypes[ct];
    String details = JSON.serialize(new Map<String, Object>{
        'dxTableV1' => new Map<String, Object>{
            'repeat' => new Map<String, Object>{
                'enabled' => true, 'relationship' => 'ZZ_Tasks__r', 'templateRowId' => 'row1',
                'sortField' => 'Sequence__c', 'sortDirection' => 'ASC', 'limit' => 80
            },
            'filters' => new Map<String, Object>{
                'columns' => new Map<String, Object>{
                    'Header 4' => new Map<String, Object>{
                        'expression' => 'Condition1',
                        'conditions' => new List<Object>{
                            new Map<String, Object>{ 'conditionName' => 'Condition1', 'selectedField' => 'Is_Billable__c', 'operator' => '==', 'value' => 'true' }
                        }
                    },
                    'Header 5' => new Map<String, Object>{
                        'expression' => 'Condition1 || Condition2',
                        'conditions' => new List<Object>{
                            new Map<String, Object>{ 'conditionName' => 'Condition1', 'selectedField' => 'Priority__c', 'operator' => '==', 'value' => 'Critical' },
                            new Map<String, Object>{ 'conditionName' => 'Condition2', 'selectedField' => 'Priority__c', 'operator' => '==', 'value' => 'High' }
                        }
                    }
                },
                'rows' => new Map<String, Object>{
                    'row1' => new Map<String, Object>{
                        'expression' => 'Condition1 && Condition2',
                        'conditions' => new List<Object>{
                            new Map<String, Object>{ 'conditionName' => 'Condition1', 'selectedField' => 'Estimated_Hours__c', 'operator' => '>=', 'value' => '10' },
                            new Map<String, Object>{ 'conditionName' => 'Condition2', 'selectedField' => 'Status__c', 'operator' => '!=', 'value' => 'Blocked' }
                        }
                    }
                }
            }
        },
        'dxChartV1' => new Map<String, Object>{
            'version' => 1, 'enabled' => true, 'type' => cType,
            'title' => 'ZZ Tasks ' + cType + ' by Phase',
            'categoryField' => cType == 'gauge' ? '' : 'Phase__c',
            'target' => 250000, 'sortBy' => 'valueDesc', 'maxGroups' => 5, 'combineSmall' => true,
            'showValueLabels' => true, 'showPercentages' => true, 'showTotal' => true, 'showLegend' => true,
            'legendPosition' => Math.mod(ct, 2) == 0 ? 'bottom' : 'right', 'size' => 'medium', 'pageBreak' => false,
            'series' => cType == 'stackedBar'
                ? new List<Object>{
                    new Map<String, Object>{ 'field' => 'Estimated_Cost__c', 'label' => 'Cost', 'color' => '#065F46' },
                    new Map<String, Object>{ 'field' => 'Estimated_Hours__c', 'label' => 'Hours', 'color' => '#007CBA' }
                }
                : new List<Object>{ new Map<String, Object>{ 'field' => 'Estimated_Cost__c', 'label' => 'Estimated Cost', 'color' => '#065F46' } }
        }
    });
    String dynHtml = '<table class="mytable" style="font-family:Verdana,sans-serif;font-size:9px;width:100%;table-layout:auto;">'
        + '<thead><tr><th data-headercell="Header 1">S.No</th><th data-headercell="Header 2">Task</th>'
        + '<th data-headercell="Header 3">Phase</th><th data-headercell="Header 4">Est. Cost (Billable)</th>'
        + '<th data-headercell="Header 5">Hours (High/Crit)</th></tr></thead>'
        + '<tbody><tr data-rowvalue="1"><td data-bodycell="row1col1" class="serialnumber"><div>1</div></td>'
        + '<td data-bodycell="row1col2">{!ZZ_Task__c.Name}</td>'
        + '<td data-bodycell="row1col3">{!ZZ_Task__c.Phase__c}</td>'
        + '<td data-bodycell="row1col4">{!ZZ_Task__c.Estimated_Cost__c}</td>'
        + '<td data-bodycell="row1col5">{!ZZ_Task__c.Estimated_Hours__c}</td></tr></tbody>'
        + '<tfoot><tr><td colspan="3"><strong>Totals</strong></td><td><strong>{{total:Estimated_Cost__c}}</strong></td><td><strong>{{total:Estimated_Hours__c}}</strong></td></tr></tfoot></table>';
    addSec('ZZ Project Dynamic Tasks ' + cType, 'Table', seq++, dynHtml, (ct == 0), true, null, details, null, null);
}

for (Integer t = 1; t <= 10; t++) {
    String sRows = '';
    for (Integer r = 1; r <= 10; r++) {
        sRows += '<tr><td>' + t + '.' + r + '</td><td>{!ZZ_Project__c.Name}</td><td>{!ZZ_Project__c.Status__c}</td></tr>';
    }
    addSec('ZZ Project Static Grid ' + t, 'Table', seq++, tbl('<th>Checkpoint</th><th>Project</th><th>Status</th>', sRows, 'courier, monospace'), false, false, null, null, null, null);
}

// 54-65. 12 Related Objects Sections on ZZ_Task__c
List<String> taskFields = new List<String>{ 'Name', 'Phase__c', 'Status__c', 'Estimated_Hours__c', 'Estimated_Cost__c', 'Due_Date__c', 'Is_Milestone__c' };
List<String> taskLabels = new List<String>{ 'Task', 'Phase', 'Status', 'Hours', 'Cost', 'Due Date', 'Milestone' };
String taskHeadHtml = '<table><thead><tr><th style="border:1px solid #000;background-color:#065F46;color:#fff;">S.No</th>';
for (String lbl : taskLabels) { taskHeadHtml += '<th style="border:1px solid #000;background-color:#065F46;color:#fff;">' + lbl + '</th>'; }
taskHeadHtml += '</tr></thead></table>';

for (Integer ro = 1; ro <= 12; ro++) {
    Boolean grouped = Math.mod(ro, 2) == 1;
    Boolean hasChart = grouped && ro <= 5;
    String roConfig = JSON.serialize(new Map<String, Object>{
        'whereClause' => '(Estimated_Hours__c > 0)',
        'mainChildObject' => 'ZZ_Task__c',
        'childLookupfieldAPIname' => 'Project__c',
        'mainparentObject' => 'ZZ_Project__c',
        'SerialNumber' => true,
        'subTotal' => new List<String>{ 'Estimated_Hours__c', 'Estimated_Cost__c' },
        'newPage' => (ro == 1),
        'displayChart' => hasChart,
        'chartNewPage' => false,
        'chartBarColor' => '#065F46',
        'chartLabel' => 'ZZ Task RO Chart ' + ro,
        'selGraphvalue' => 'Estimated_Cost__c',
        'grouping' => grouped ? 'Phase__c' : '',
        'tablelistValues' => taskFields,
        'tablelistLabels' => taskLabels,
        'dateFormat' => '564/',
        'timeFormat' => '124',
        'numberFormat' => '2',
        'currencyFormat' => '2',
        'style' => new Map<String, Object>{
            'category' => new Map<String, Object>{ 'fontcolor' => '#064E3B', 'backgroundColor' => '#D1FAE5', 'fontfamily' => 'Verdana, sans-serif', 'fontsize' => '10px' },
            'header' => new Map<String, Object>{ 'fontcolor' => '#FFFFFF', 'backgroundColor' => '#065F46', 'fontfamily' => 'Verdana, sans-serif', 'fontsize' => '11px' }
        }
    });
    String roChartSpec = hasChart ? JSON.serialize(new Map<String, Object>{
        'dxChartV1' => new Map<String, Object>{
            'version' => 1, 'enabled' => true,
            'type' => ro == 1 ? 'verticalBar' : (ro == 3 ? 'horizontalBar' : 'stackedBar'),
            'title' => 'ZZ RO Tasks Chart ' + ro, 'categoryField' => 'Phase__c',
            'pageBreak' => false, 'showValueLabels' => true, 'showLegend' => true,
            'series' => new List<Object>{
                new Map<String, Object>{ 'field' => 'Estimated_Cost__c', 'label' => 'Cost', 'color' => '#065F46' },
                new Map<String, Object>{ 'field' => 'Estimated_Hours__c', 'label' => 'Hours', 'color' => '#007CBA' }
            }
        }
    }) : null;
    addSec('ZZ Project RO Tasks ' + ro, 'Related Objects', seq++, roConfig, (ro == 1), true, (ro == 12 ? rulesToInsert[rNonBillableOnly].Id : null), roChartSpec, taskHeadHtml, null);
}

insert secs;

// Translations (en_US, fr, de, es)
List<DxCPQ__Translator__c> trans = new List<DxCPQ__Translator__c>();
Map<String, Map<String, String>> dict = new Map<String, Map<String, String>>{
    'en_US' => new Map<String, String>{ 'ProjectReportTitle' => 'Project Delivery Report', 'StatusLabel' => 'Status', 'BudgetSection' => 'Budget & Financials', 'ProjectFooter' => 'ZZ Project Report' },
    'fr' => new Map<String, String>{ 'ProjectReportTitle' => 'Rapport de Livraison du Projet', 'StatusLabel' => 'Statut', 'BudgetSection' => 'Budget et Finances', 'ProjectFooter' => 'Rapport Projet ZZ', 'In Progress' => 'En Cours', 'Critical' => 'Critique' },
    'de' => new Map<String, String>{ 'ProjectReportTitle' => 'Projektbericht', 'StatusLabel' => 'Status', 'BudgetSection' => 'Budget und Finanzen', 'ProjectFooter' => 'ZZ Projektbericht', 'Planned' => 'Geplant', 'Low' => 'Niedrig' },
    'es' => new Map<String, String>{ 'ProjectReportTitle' => 'Informe de Entrega del Proyecto', 'StatusLabel' => 'Estado', 'BudgetSection' => 'Presupuesto y Finanzas', 'ProjectFooter' => 'Informe Proyecto ZZ', 'In Progress' => 'En Progreso' }
};
for (String lang : dict.keySet()) {
    for (String k : dict.get(lang).keySet()) {
        trans.add(new DxCPQ__Translator__c(
            Name = k, DxCPQ__FieldValue__c = k, DxCPQ__Translated_Value__c = dict.get(lang).get(k),
            DxCPQ__Language__c = lang, DxCPQ__DocumentTemplate__c = projTpl.Id
        ));
    }
}
insert trans;

System.debug('PROJECT TEMPLATE SEEDED: id=' + projTpl.Id + ' (sections=' + secs.size() + ')');
