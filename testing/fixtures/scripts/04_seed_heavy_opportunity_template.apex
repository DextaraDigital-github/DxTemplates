// Safe-to-rerun seed script creating 'ZZ Heavy Opportunity Template' (65 sections on Opportunity).
// Exercises BOTH Apex (ZZ_PlaceholderHandler) and Flow (ZZ_Placeholder_Flow) placeholders together,
// Letter Landscape page setup, All-Pages-Except-First watermark, OpportunityLineItems dynamic & RO tables,
// row/column filters, nested tables, 7 chart types, multi-res images, clauses, and translations.
// Prerequisite: run 01_seed_data.apex and 02_seed_assets_and_clauses.apex first.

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

deleteTemplateTree('ZZ Heavy Opportunity Template');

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
        DxCPQ__Evaluation_Object__c = 'Opportunity'
    ));
    condGroups.add(conds);
    return rulesToInsert.size() - 1;
}

Integer rOpenHighValue = queueRule('Condition1 && Condition2', 'Open deal >= 5000', new List<DxCPQ__Rule_Condition__c>{
    new DxCPQ__Rule_Condition__c(Name = 'Condition1', DxCPQ__ConditionIndex__c = '1', DxCPQ__Evaluation_Object__c = 'Opportunity', DxCPQ__Condition_Field__c = 'StageName', DxCPQ__Operator__c = '!=', DxCPQ__Value__c = 'Closed Lost', DxCPQ__DataType__c = 'PICKLIST'),
    new DxCPQ__Rule_Condition__c(Name = 'Condition2', DxCPQ__ConditionIndex__c = '2', DxCPQ__Evaluation_Object__c = 'Opportunity', DxCPQ__Condition_Field__c = 'Amount', DxCPQ__Operator__c = '>=', DxCPQ__Value__c = '5000', DxCPQ__DataType__c = 'CURRENCY')
});
Integer rClosedLostOnly = queueRule('Condition1', 'Hidden unless Closed Lost', new List<DxCPQ__Rule_Condition__c>{
    new DxCPQ__Rule_Condition__c(Name = 'Condition1', DxCPQ__ConditionIndex__c = '1', DxCPQ__Evaluation_Object__c = 'Opportunity', DxCPQ__Condition_Field__c = 'StageName', DxCPQ__Operator__c = '==', DxCPQ__Value__c = 'Closed Lost', DxCPQ__DataType__c = 'PICKLIST')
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
    'pageSetup' => new Map<String, Object>{ 'size' => 'Letter', 'orientation' => 'Landscape' },
    'pageMargins' => new Map<String, Object>{
        'margin-left' => '20px', 'margin-right' => '20px', 'margin-top' => '0px', 'margin-bottom' => '70px', 'line-height' => '1.25px'
    },
    'headerProperties' => new Map<String, Object>{
        'normalHeaders' => new Map<String, Object>{ 'height' => '80px', 'paddingtop' => '6px', 'paddingbottom' => '6px', 'paddingleft' => '10px', 'paddingright' => '10px', 'bgColor' => '#FFFFFF' },
        'firstPageHeaders' => new Map<String, Object>{ 'height' => '90px', 'paddingtop' => '6px', 'paddingbottom' => '6px', 'paddingleft' => '10px', 'paddingright' => '10px', 'bgColor' => '#EEF2FF' }
    },
    'footerProperties' => new Map<String, Object>{ 'height' => '65px', 'paddingtop' => '4px', 'paddingbottom' => '6px', 'paddingleft' => '10px', 'paddingright' => '10px' },
    'headerJSONVal' => new Map<String, Object>{
        'header_left' => 'div.header_left { position: running(header_left); padding: 6px 10px; border-bottom: 1px solid #1E3A8A; background-color: #FFFFFF; }',
        'header_center' => 'div.header_center { position: running(header_center); padding: 6px 10px; border-bottom: 1px solid #1E3A8A; background-color: #FFFFFF; text-align: center; }',
        'header_right' => 'div.header_right { position: running(header_right); padding: 6px 10px; border-bottom: 1px solid #1E3A8A; background-color: #FFFFFF; text-align: right; }',
        'first_header_left' => 'div.first_header_left { position: running(first_header_left); padding: 6px 10px; border-bottom: 2px solid #1E3A8A; background-color: #EEF2FF; }',
        'first_header_center' => 'div.first_header_center { position: running(first_header_center); padding: 6px 10px; border-bottom: 2px solid #1E3A8A; background-color: #EEF2FF; text-align: center; }',
        'first_header_right' => 'div.first_header_right { position: running(first_header_right); padding: 6px 10px; border-bottom: 2px solid #1E3A8A; background-color: #EEF2FF; text-align: right; }',
        'header_left_landscape' => 'div.header_left { position: running(header_left); padding: 6px 10px; border-bottom: 1px solid #1E3A8A; background-color: #FFFFFF; }',
        'header_center_landscape' => 'div.header_center { position: running(header_center); padding: 6px 10px; border-bottom: 1px solid #1E3A8A; background-color: #FFFFFF; text-align: center; }',
        'header_right_landscape' => 'div.header_right { position: running(header_right); padding: 6px 10px; border-bottom: 1px solid #1E3A8A; background-color: #FFFFFF; text-align: right; }',
        'first_header_left_landscape' => 'div.first_header_left { position: running(first_header_left); padding: 6px 10px; border-bottom: 2px solid #1E3A8A; background-color: #EEF2FF; }',
        'first_header_center_landscape' => 'div.first_header_center { position: running(first_header_center); padding: 6px 10px; border-bottom: 2px solid #1E3A8A; background-color: #EEF2FF; text-align: center; }',
        'first_header_right_landscape' => 'div.first_header_right { position: running(first_header_right); padding: 6px 10px; border-bottom: 2px solid #1E3A8A; background-color: #EEF2FF; text-align: right; }'
    },
    'footerJSONVal' => new Map<String, Object>{
        'footer_left' => 'div.footer_left { position: running(footer_left); padding: 4px 10px 6px 10px; border-top: 1px solid #CBD5E1; }',
        'footer_center' => 'div.footer_center { position: running(footer_center); padding: 4px 10px 6px 10px; border-top: 1px solid #CBD5E1; text-align: center; }',
        'footer_right' => 'div.footer_right { position: running(footer_right); padding: 4px 10px 6px 10px; border-top: 1px solid #CBD5E1; text-align: right; }'
    }
});

String watermarkJson = JSON.serialize(new List<Object>{
    new Map<String, Object>{
        'isPrimary' => true,
        'contentVersionID' => imgByTitle.get('ZZ Watermark 300x300'),
        'pageOption' => 'All Pages Except First Page - Image'
    }
});

DxCPQ__Document_Template__c oppTpl = new DxCPQ__Document_Template__c(
    Name = 'ZZ Heavy Opportunity Template',
    DxCPQ__Related_To_Type__c = 'Opportunity',
    DxCPQ__Description__c = 'Heavy 65-section Opportunity fixture with Apex+Flow placeholders, OpportunityLineItems, filters, charts, and Letter Landscape setup.',
    DxCPQ__ClassId__c = handlerClassId,
    DxCPQ__FlowId__c = flowDurableId,
    DxCPQ__PDF_Page_Properties__c = pageProps,
    DxCPQ__Watermark_Data__c = watermarkJson,
    DxCPQ__Currency_Settings__c = '{"field":"","fallback":"USD","style":"code"}',
    DxCPQ__IsActive__c = true,
    DxCPQ__Previously_Active__c = true,
    DxCPQ__Version_Number__c = 1
);
insert oppTpl;
oppTpl.DxCPQ__Parent_Template__c = oppTpl.Id;
oppTpl.DxCPQ__External_ID__c = oppTpl.Id;
update oppTpl;

List<DxCPQ__Document_Template_Section__c> secs = new List<DxCPQ__Document_Template_Section__c>();
Integer seq = 0;

void addSec(String name, String sType, Integer sSeq, String content, Boolean newPage, Boolean showName, Id visRuleId, String detailsJson, String headerHtml, Id clauseId) {
    secs.add(new DxCPQ__Document_Template_Section__c(
        Name = name,
        DxCPQ__Document_Template__c = oppTpl.Id,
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

// 1-2. Header & Footer
addSec('Header', 'Header', -1, JSON.serialize(new Map<String, Object>{
    'sectionsCount' => '3',
    'sectionsFirstCount' => '3',
    'displayOn' => 'all',
    'sectionsContent' => new List<Object>{
        new Map<String, Object>{ 'indexvar' => 0, 'key' => 'oh:0', 'value' => '<p><img src="' + imgUrl('ZZ Logo 160x80') + '" style="max-height:100%;"/></p>' },
        new Map<String, Object>{ 'indexvar' => 1, 'key' => 'oh:1', 'value' => '<p><strong>{!Opportunity.Name}</strong></p>' },
        new Map<String, Object>{ 'indexvar' => 2, 'key' => 'oh:2', 'value' => '<p>&lt;&lt;ProposalHeading&gt;&gt;</p>' },
        new Map<String, Object>{ 'indexvar' => 3, 'key' => 'oh:3', 'value' => '<p><img src="' + imgUrl('ZZ Logo 160x80') + '" style="max-height:100%;"/></p>' },
        new Map<String, Object>{ 'indexvar' => 4, 'key' => 'oh:4', 'value' => '<p><strong>COMMERCIAL PROPOSAL: {!Opportunity.Name}</strong></p>' },
        new Map<String, Object>{ 'indexvar' => 5, 'key' => 'oh:5', 'value' => '<p>{!Opportunity.Account.Name}</p>' }
    }
}), false, false, null, null, null, null);

addSec('Footer', 'Footer', 999, JSON.serialize(new Map<String, Object>{
    'sectionsCount' => '3',
    'displaypagesequence' => true,
    'sectionsContent' => new List<Object>{
        new Map<String, Object>{ 'indexvar' => 0, 'key' => 'of:0', 'value' => '<p>&lt;&lt;OppFooter&gt;&gt;</p>' },
        new Map<String, Object>{ 'indexvar' => 1, 'key' => 'of:1', 'value' => '<p>{!Opportunity.StageName} | {!Currency.Code}</p>' },
        new Map<String, Object>{ 'indexvar' => 2, 'key' => 'of:2', 'value' => '<p>DxCPQ Opportunity Fixture</p>' }
    }
}), false, false, null, null, null, null);

// 3-4. Embedded Tables
addSec('ZZ Opp Inner Terms', 'Table', seq++, tbl(
    '<th>Term</th><th>Detail</th>',
    '<tr><td>Deal Stage</td><td>{!Opportunity.StageName}</td></tr><tr><td>Close Date</td><td>{!Opportunity.CloseDate}</td></tr>',
    'Verdana, sans-serif'
), false, false, null, null, null, null);

addSec('ZZ Opp Nested Wrapper', 'Table', seq++, tbl(
    '<th>Account</th><th>Embedded Deal Terms</th>',
    '<tr><td>{!Opportunity.Account.Name} ({!Opportunity.Account.Industry})</td><td><p>##ZZ Opp Inner Terms##</p></td></tr>',
    'Verdana, sans-serif'
), false, false, null, null, null, null);

// 5-25. 21 Context Sections (Apex + Flow tokens, merge fields, multi-res images, rules, long text)
addSec('ZZ Opp Executive Cover', 'Context', seq++,
    '<div style="border:1px solid #1E3A8A;padding:12px;">'
    + '<h2>&lt;&lt;ProposalHeading&gt;&gt;: {!Opportunity.Name}</h2>'
    + '<p>Apex Greeting: %%ZZGreeting%% | Flow Greeting: %%FlowGreeting%% | %%FlowBadge%%</p>'
    + '<p>Account: {!Opportunity.Account.Name} | Owner: {!Opportunity.Owner.Name} | Amount: {!Opportunity.Amount}</p>'
    + '<p>Icon 32px: <img src="' + imgUrl('ZZ Icon 32x32') + '" style="width:32px;height:32px;"/> '
    + 'Logo 160px: <img src="' + imgUrl('ZZ Logo 160x80') + '" style="width:160px;height:80px;"/></p>'
    + '<p>Graphic 320px: <img src="' + imgUrl('ZZ Graphic 320x180') + '" style="width:320px;height:180px;"/> '
    + 'Banner 640px: <img src="' + imgUrl('ZZ Banner 640x360') + '" style="width:420px;height:236px;"/></p>'
    + '</div>',
    false, true, null, null, null, null);

addSec('ZZ Opp Nested Block', 'Context', seq++,
    '<p><strong>&lt;&lt;DealSummary&gt;&gt;</strong></p><p>##ZZ Opp Nested Wrapper##</p>',
    false, true, rulesToInsert[rOpenHighValue].Id, null, null, null);

addSec('ZZ Opp Hidden Closed Lost', 'Context', seq++,
    '<p>THIS SECTION ONLY PRINTS WHEN STAGE IS CLOSED LOST.</p>',
    false, false, rulesToInsert[rClosedLostOnly].Id, null, null, null);

for (Integer c = 1; c <= 18; c++) {
    String body = '<p><strong>ZZ Proposal Narrative ' + c + '</strong> for {!Opportunity.Name}</p>';
    for (Integer p = 1; p <= 3; p++) {
        body += '<p>Clause ' + c + '.' + p + ': Prepared for {!Opportunity.Account.Name} ({!Opportunity.Account.BillingCity}). '
            + 'Apex Total: %%ZZTotal%% | Flow Total: %%FlowTotal%% | Special: %%ZZSpecialChars%%.</p>';
    }
    addSec('ZZ Opp Context ' + c, 'Context', seq++, body, Math.mod(c, 6) == 0, Math.mod(c, 2) == 0, (Math.mod(c, 5) == 0 ? rulesToInsert[rOpenHighValue].Id : null), null, null, null);
}

// 26-33. 8 Clause Sections
List<String> cNames = new List<String>{
    'ZZ Clause Standard Terms', 'ZZ Clause Charges and Fees', 'ZZ Clause Confidentiality and IP',
    'ZZ Clause SLA and Complaints', 'ZZ Clause Extended Liability', 'ZZ Clause Renewal Notice',
    'ZZ Clause Standard Terms', 'ZZ Clause Charges and Fees'
};
for (Integer i = 0; i < cNames.size(); i++) {
    DxCPQ__Document_Clause__c cl = clauseByName.get(cNames[i]);
    addSec('ZZ Opp Clause ' + (i + 1), 'Clause', seq++, cl.DxCPQ__Body__c, (i == 0 || i == 4), true, (i == 7 ? rulesToInsert[rClosedLostOnly].Id : null), null, null, cl.Id);
}

// 34-53. 20 Table Sections (Apex/Flow tables, 120-row static table, and 7 dxTableV1 + dxChartV1 on OpportunityLineItems)
addSec('ZZ Opp Apex Table', 'Table', seq++, tbl(
    '<th>#</th><th>Product</th><th>Qty</th><th>Total</th>',
    '<tr><td>%%ZZLineItems.No%%</td><td>%%ZZLineItems.Product%%</td><td>%%ZZLineItems.Qty%%</td><td>%%ZZLineItems.Total%%</td></tr>',
    'Verdana, sans-serif'
), true, true, null, null, null, null);

addSec('ZZ Opp Flow Table', 'Table', seq++, tbl(
    '<th>Flow Item</th><th>Qty</th><th>Amount</th>',
    '<tr><td>%%FlowItems.Item%%</td><td>%%FlowItems.Qty%%</td><td>%%FlowItems.Amount%%</td></tr>',
    'sans-serif'
), false, true, null, null, null, null);

String bigStatic = '';
for (Integer r = 1; r <= 120; r++) {
    bigStatic += '<tr><td>' + r + '</td><td>ZZ Opp Schedule Row ' + r + '</td><td>{!Opportunity.Name}</td><td>$' + (r * 75) + '.00</td></tr>';
}
addSec('ZZ Opp Large Static 120 Rows', 'Table', seq++, tbl('<th>#</th><th>Schedule</th><th>Opportunity</th><th>Fee</th>', bigStatic, 'Verdana, sans-serif'), true, false, null, null, null, null);

List<String> chartTypes = new List<String>{ 'verticalBar', 'horizontalBar', 'stackedBar', 'pie', 'donut', 'line', 'gauge' };
for (Integer ct = 0; ct < chartTypes.size(); ct++) {
    String cType = chartTypes[ct];
    String details = JSON.serialize(new Map<String, Object>{
        'dxTableV1' => new Map<String, Object>{
            'repeat' => new Map<String, Object>{
                'enabled' => true, 'relationship' => 'OpportunityLineItems', 'templateRowId' => 'row1',
                'sortField' => 'TotalPrice', 'sortDirection' => 'DESC', 'limit' => 50
            },
            'filters' => new Map<String, Object>{
                'columns' => new Map<String, Object>{
                    'Header 4' => new Map<String, Object>{
                        'expression' => 'Condition1',
                        'conditions' => new List<Object>{
                            new Map<String, Object>{ 'conditionName' => 'Condition1', 'selectedField' => 'StageName', 'operator' => '!=', 'value' => 'Closed Lost' }
                        }
                    }
                },
                'rows' => new Map<String, Object>{
                    'row1' => new Map<String, Object>{
                        'expression' => 'Condition1 && Condition2',
                        'conditions' => new List<Object>{
                            new Map<String, Object>{ 'conditionName' => 'Condition1', 'selectedField' => 'Quantity', 'operator' => '>=', 'value' => '2' },
                            new Map<String, Object>{ 'conditionName' => 'Condition2', 'selectedField' => 'TotalPrice', 'operator' => '>', 'value' => '500' }
                        }
                    }
                }
            }
        },
        'dxChartV1' => new Map<String, Object>{
            'version' => 1, 'enabled' => true, 'type' => cType,
            'title' => 'ZZ OLI ' + cType + ' Chart',
            'categoryField' => cType == 'gauge' ? '' : 'ProductCode',
            'target' => 250000, 'sortBy' => 'valueDesc', 'maxGroups' => 6, 'combineSmall' => true,
            'showValueLabels' => true, 'showPercentages' => true, 'showTotal' => true, 'showLegend' => true,
            'legendPosition' => Math.mod(ct, 2) == 0 ? 'bottom' : 'right', 'size' => 'medium', 'pageBreak' => false,
            'series' => cType == 'stackedBar'
                ? new List<Object>{
                    new Map<String, Object>{ 'field' => 'TotalPrice', 'label' => 'Total', 'color' => '#007CBA' },
                    new Map<String, Object>{ 'field' => 'UnitPrice', 'label' => 'Unit', 'color' => '#EFB21E' }
                }
                : new List<Object>{ new Map<String, Object>{ 'field' => 'TotalPrice', 'label' => 'Total', 'color' => '#007CBA' } }
        }
    });
    String dynHtml = '<table class="mytable" style="font-family:Verdana,sans-serif;font-size:9px;width:100%;table-layout:auto;">'
        + '<thead><tr><th data-headercell="Header 1">S.No</th><th data-headercell="Header 2">Product</th>'
        + '<th data-headercell="Header 3">Qty</th><th data-headercell="Header 4">Total Price</th></tr></thead>'
        + '<tbody><tr data-rowvalue="1"><td data-bodycell="row1col1" class="serialnumber"><div>1</div></td>'
        + '<td data-bodycell="row1col2">{!OpportunityLineItem.Product2.Name}</td>'
        + '<td data-bodycell="row1col3">{!OpportunityLineItem.Quantity}</td>'
        + '<td data-bodycell="row1col4">{!OpportunityLineItem.TotalPrice}</td></tr></tbody>'
        + '<tfoot><tr><td colspan="3"><strong>Total Filtered Line Items</strong></td><td><strong>{{total:TotalPrice}}</strong></td></tr></tfoot></table>';
    addSec('ZZ Opp Dynamic OLIs ' + cType, 'Table', seq++, dynHtml, (ct == 0), true, null, details, null, null);
}

for (Integer t = 1; t <= 10; t++) {
    String sRows = '';
    for (Integer r = 1; r <= 10; r++) {
        sRows += '<tr><td>' + t + '.' + r + '</td><td>{!Opportunity.Name}</td><td>{!Opportunity.StageName}</td></tr>';
    }
    addSec('ZZ Opp Static Grid ' + t, 'Table', seq++, tbl('<th>Item</th><th>Deal</th><th>Stage</th>', sRows, 'courier, monospace'), false, false, null, null, null, null);
}

// 54-65. 12 Related Objects Sections on OpportunityLineItem
List<String> oliFields = new List<String>{ 'Product2.Name', 'ProductCode', 'Quantity', 'UnitPrice', 'TotalPrice' };
List<String> oliLabels = new List<String>{ 'Product', 'Code', 'Qty', 'Unit Price', 'Total Price' };
String oliHeadHtml = '<table><thead><tr><th style="border:1px solid #000;background-color:#1E3A8A;color:#fff;">S.No</th>';
for (String lbl : oliLabels) { oliHeadHtml += '<th style="border:1px solid #000;background-color:#1E3A8A;color:#fff;">' + lbl + '</th>'; }
oliHeadHtml += '</tr></thead></table>';

for (Integer ro = 1; ro <= 12; ro++) {
    Boolean grouped = Math.mod(ro, 2) == 1;
    Boolean hasChart = grouped && ro <= 5;
    String roConfig = JSON.serialize(new Map<String, Object>{
        'whereClause' => '(Quantity >= 2)',
        'mainChildObject' => 'OpportunityLineItem',
        'childLookupfieldAPIname' => 'OpportunityId',
        'mainparentObject' => 'Opportunity',
        'SerialNumber' => true,
        'subTotal' => new List<String>{ 'TotalPrice' },
        'newPage' => (ro == 1),
        'displayChart' => hasChart,
        'chartNewPage' => false,
        'chartBarColor' => '#1E3A8A',
        'chartLabel' => 'ZZ OLI RO Chart ' + ro,
        'selGraphvalue' => 'TotalPrice',
        'grouping' => grouped ? 'ProductCode' : '',
        'tablelistValues' => oliFields,
        'tablelistLabels' => oliLabels,
        'dateFormat' => '564/',
        'timeFormat' => '124',
        'numberFormat' => '2',
        'currencyFormat' => '2',
        'style' => new Map<String, Object>{
            'category' => new Map<String, Object>{ 'fontcolor' => '#0F172A', 'backgroundColor' => '#DBEAFE', 'fontfamily' => 'Verdana, sans-serif', 'fontsize' => '10px' },
            'header' => new Map<String, Object>{ 'fontcolor' => '#FFFFFF', 'backgroundColor' => '#1E3A8A', 'fontfamily' => 'Verdana, sans-serif', 'fontsize' => '11px' }
        }
    });
    String roChartSpec = hasChart ? JSON.serialize(new Map<String, Object>{
        'dxChartV1' => new Map<String, Object>{
            'version' => 1, 'enabled' => true,
            'type' => ro == 1 ? 'verticalBar' : (ro == 3 ? 'horizontalBar' : 'stackedBar'),
            'title' => 'ZZ RO OLI Chart ' + ro, 'categoryField' => 'ProductCode',
            'pageBreak' => false, 'showValueLabels' => true, 'showLegend' => true,
            'series' => new List<Object>{ new Map<String, Object>{ 'field' => 'TotalPrice', 'label' => 'Total Price', 'color' => '#1E3A8A' } }
        }
    }) : null;
    addSec('ZZ Opp RO OLIs ' + ro, 'Related Objects', seq++, roConfig, (ro == 1), true, (ro == 12 ? rulesToInsert[rClosedLostOnly].Id : null), roChartSpec, oliHeadHtml, null);
}

insert secs;

// Translations
List<DxCPQ__Translator__c> trans = new List<DxCPQ__Translator__c>();
Map<String, Map<String, String>> dict = new Map<String, Map<String, String>>{
    'en_US' => new Map<String, String>{ 'ProposalHeading' => 'Commercial Proposal', 'DealSummary' => 'Deal Summary', 'OppFooter' => 'Confidential Quote' },
    'fr' => new Map<String, String>{ 'ProposalHeading' => 'Proposition Commerciale', 'DealSummary' => 'Resume de Offre', 'OppFooter' => 'Devis Confidentiel' },
    'de' => new Map<String, String>{ 'ProposalHeading' => 'Geschaftsangebot', 'DealSummary' => 'Angebotsubersicht', 'OppFooter' => 'Vertrauliches Angebot' }
};
for (String lang : dict.keySet()) {
    for (String k : dict.get(lang).keySet()) {
        trans.add(new DxCPQ__Translator__c(
            Name = k, DxCPQ__FieldValue__c = k, DxCPQ__Translated_Value__c = dict.get(lang).get(k),
            DxCPQ__Language__c = lang, DxCPQ__DocumentTemplate__c = oppTpl.Id
        ));
    }
}
insert trans;

System.debug('OPPORTUNITY TEMPLATE SEEDED: id=' + oppTpl.Id + ' (sections=' + secs.size() + ')');
