// Safe-to-rerun seed script creating:
//   1) 'ZZ Heavy Account Template' (66 sections of every active type, rules, dxTableV1 row/col filters,
//      nested tables, 7 chart types, multi-res images, watermark, header/footer, translations)
//   2) 'ZZ Flow Account Template' (minimal template wired to ZZ_Placeholder_Flow)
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

deleteTemplateTree('ZZ Heavy Account Template');
deleteTemplateTree('ZZ Flow Account Template');

// Lookup prerequisite assets, clauses, class, and flow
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

// Create Rules in bulk helper structures
List<DxCPQ__Rule__c> rulesToInsert = new List<DxCPQ__Rule__c>();
List<List<DxCPQ__Rule_Condition__c>> condGroups = new List<List<DxCPQ__Rule_Condition__c>>();
Integer queueRule(String expr, String descr, List<DxCPQ__Rule_Condition__c> conds) {
    rulesToInsert.add(new DxCPQ__Rule__c(
        DxCPQ__Rule_Expression__c = expr,
        DxCPQ__Rule_Description__c = descr,
        DxCPQ__Evaluation_Object__c = 'Account'
    ));
    condGroups.add(conds);
    return rulesToInsert.size() - 1;
}

Integer rTrueType = queueRule('Condition1 && Condition2', 'Direct customer with >1000 employees', new List<DxCPQ__Rule_Condition__c>{
    new DxCPQ__Rule_Condition__c(Name = 'Condition1', DxCPQ__ConditionIndex__c = '1', DxCPQ__Evaluation_Object__c = 'Account', DxCPQ__Condition_Field__c = 'Type', DxCPQ__Operator__c = '==', DxCPQ__Value__c = 'Customer - Direct', DxCPQ__DataType__c = 'PICKLIST'),
    new DxCPQ__Rule_Condition__c(Name = 'Condition2', DxCPQ__ConditionIndex__c = '2', DxCPQ__Evaluation_Object__c = 'Account', DxCPQ__Condition_Field__c = 'NumberOfEmployees', DxCPQ__Operator__c = '>', DxCPQ__Value__c = '1000', DxCPQ__DataType__c = 'INTEGER')
});
Integer rTrueOr = queueRule('(Condition1 || Condition2) && Condition3', 'Tech or Finance with revenue >= 10M', new List<DxCPQ__Rule_Condition__c>{
    new DxCPQ__Rule_Condition__c(Name = 'Condition1', DxCPQ__ConditionIndex__c = '1', DxCPQ__Evaluation_Object__c = 'Account', DxCPQ__Condition_Field__c = 'Industry', DxCPQ__Operator__c = '==', DxCPQ__Value__c = 'Technology', DxCPQ__DataType__c = 'PICKLIST'),
    new DxCPQ__Rule_Condition__c(Name = 'Condition2', DxCPQ__ConditionIndex__c = '2', DxCPQ__Evaluation_Object__c = 'Account', DxCPQ__Condition_Field__c = 'Industry', DxCPQ__Operator__c = '==', DxCPQ__Value__c = 'Finance', DxCPQ__DataType__c = 'PICKLIST'),
    new DxCPQ__Rule_Condition__c(Name = 'Condition3', DxCPQ__ConditionIndex__c = '3', DxCPQ__Evaluation_Object__c = 'Account', DxCPQ__Condition_Field__c = 'AnnualRevenue', DxCPQ__Operator__c = '>=', DxCPQ__Value__c = '10000000', DxCPQ__DataType__c = 'CURRENCY')
});
Integer rFalseProspect = queueRule('Condition1', 'Hidden unless Prospect', new List<DxCPQ__Rule_Condition__c>{
    new DxCPQ__Rule_Condition__c(Name = 'Condition1', DxCPQ__ConditionIndex__c = '1', DxCPQ__Evaluation_Object__c = 'Account', DxCPQ__Condition_Field__c = 'Type', DxCPQ__Operator__c = '==', DxCPQ__Value__c = 'Prospect', DxCPQ__DataType__c = 'PICKLIST')
});
Integer rFalseSmall = queueRule('Condition1 && Condition2', 'Hidden unless small non-USA', new List<DxCPQ__Rule_Condition__c>{
    new DxCPQ__Rule_Condition__c(Name = 'Condition1', DxCPQ__ConditionIndex__c = '1', DxCPQ__Evaluation_Object__c = 'Account', DxCPQ__Condition_Field__c = 'NumberOfEmployees', DxCPQ__Operator__c = '<', DxCPQ__Value__c = '100', DxCPQ__DataType__c = 'INTEGER'),
    new DxCPQ__Rule_Condition__c(Name = 'Condition2', DxCPQ__ConditionIndex__c = '2', DxCPQ__Evaluation_Object__c = 'Account', DxCPQ__Condition_Field__c = 'BillingCountry', DxCPQ__Operator__c = '!=', DxCPQ__Value__c = 'USA', DxCPQ__DataType__c = 'STRING')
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

// Page Properties JSON (A4 Portrait, padded headers/footers, first-page header support)
String pageProps = JSON.serialize(new Map<String, Object>{
    'pageSetup' => new Map<String, Object>{ 'size' => 'A4', 'orientation' => 'Portrait' },
    'pageMargins' => new Map<String, Object>{
        'margin-left' => '15px', 'margin-right' => '15px', 'margin-top' => '0px', 'margin-bottom' => '75px', 'line-height' => '1.3px'
    },
    'headerProperties' => new Map<String, Object>{
        'normalHeaders' => new Map<String, Object>{ 'height' => '85px', 'paddingtop' => '6px', 'paddingbottom' => '6px', 'paddingleft' => '10px', 'paddingright' => '10px', 'bgColor' => '#FFFFFF' },
        'firstPageHeaders' => new Map<String, Object>{ 'height' => '100px', 'paddingtop' => '8px', 'paddingbottom' => '8px', 'paddingleft' => '10px', 'paddingright' => '10px', 'bgColor' => '#F4F7FA' }
    },
    'footerProperties' => new Map<String, Object>{ 'height' => '70px', 'paddingtop' => '4px', 'paddingbottom' => '8px', 'paddingleft' => '10px', 'paddingright' => '10px' },
    'headerJSONVal' => new Map<String, Object>{
        'header_left' => 'div.header_left { position: running(header_left); padding: 6px 10px; border-bottom: 1px solid #003366; background-color: #FFFFFF; }',
        'header_center' => 'div.header_center { position: running(header_center); padding: 6px 10px; border-bottom: 1px solid #003366; background-color: #FFFFFF; text-align: center; }',
        'header_right' => 'div.header_right { position: running(header_right); padding: 6px 10px; border-bottom: 1px solid #003366; background-color: #FFFFFF; text-align: right; }',
        'first_header_left' => 'div.first_header_left { position: running(first_header_left); padding: 8px 10px; border-bottom: 2px solid #007CBA; background-color: #F4F7FA; }',
        'first_header_center' => 'div.first_header_center { position: running(first_header_center); padding: 8px 10px; border-bottom: 2px solid #007CBA; background-color: #F4F7FA; text-align: center; }',
        'first_header_right' => 'div.first_header_right { position: running(first_header_right); padding: 8px 10px; border-bottom: 2px solid #007CBA; background-color: #F4F7FA; text-align: right; }',
        'header_left_landscape' => 'div.header_left { position: running(header_left); padding: 6px 10px; border-bottom: 1px solid #003366; background-color: #FFFFFF; }',
        'header_center_landscape' => 'div.header_center { position: running(header_center); padding: 6px 10px; border-bottom: 1px solid #003366; background-color: #FFFFFF; text-align: center; }',
        'header_right_landscape' => 'div.header_right { position: running(header_right); padding: 6px 10px; border-bottom: 1px solid #003366; background-color: #FFFFFF; text-align: right; }',
        'first_header_left_landscape' => 'div.first_header_left { position: running(first_header_left); padding: 8px 10px; border-bottom: 2px solid #007CBA; background-color: #F4F7FA; }',
        'first_header_center_landscape' => 'div.first_header_center { position: running(first_header_center); padding: 8px 10px; border-bottom: 2px solid #007CBA; background-color: #F4F7FA; text-align: center; }',
        'first_header_right_landscape' => 'div.first_header_right { position: running(first_header_right); padding: 8px 10px; border-bottom: 2px solid #007CBA; background-color: #F4F7FA; text-align: right; }'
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
        'pageOption' => 'All Pages - Image'
    }
});

DxCPQ__Document_Template__c heavyTpl = new DxCPQ__Document_Template__c(
    Name = 'ZZ Heavy Account Template',
    DxCPQ__Related_To_Type__c = 'Account',
    DxCPQ__Description__c = 'Heavy 66-section Account fixture exercising all section types, filters, charts, images, watermark, and translations.',
    DxCPQ__ClassId__c = handlerClassId,
    DxCPQ__PDF_Page_Properties__c = pageProps,
    DxCPQ__Watermark_Data__c = watermarkJson,
    DxCPQ__Currency_Settings__c = '{"field":"","fallback":"USD","style":"symbol"}',
    DxCPQ__IsActive__c = true,
    DxCPQ__Previously_Active__c = true,
    DxCPQ__Version_Number__c = 1
);
insert heavyTpl;
heavyTpl.DxCPQ__Parent_Template__c = heavyTpl.Id;
heavyTpl.DxCPQ__External_ID__c = heavyTpl.Id;
update heavyTpl;

// Helper builders for sections
List<DxCPQ__Document_Template_Section__c> secs = new List<DxCPQ__Document_Template_Section__c>();
Integer seqCounter = 0;

void addSec(String name, String sType, Integer seq, String content, Boolean newPage, Boolean showName, Id visRuleId, String detailsJson, String headerHtml, Id clauseId, String layoutJson) {
    secs.add(new DxCPQ__Document_Template_Section__c(
        Name = name,
        DxCPQ__Document_Template__c = heavyTpl.Id,
        DxCPQ__Type__c = sType,
        DxCPQ__Sequence__c = seq,
        DxCPQ__Section_Content__c = content,
        DxCPQ__New_Page__c = newPage,
        DxCPQ__DisplaySectionName__c = showName,
        DxCPQ__IsActive__c = true,
        DxCPQ__IsEditable__c = true,
        DxCPQ__Section_Visibility_Rule__c = visRuleId,
        DxCPQ__Section_Details__c = detailsJson,
        DxCPQ__Header_Content__c = headerHtml,
        DxCPQ__Document_Clause__c = clauseId,
        DxCPQ__Layout_Details__c = layoutJson
    ));
}

String roConfigJson(String childObj, String lookupField, String whereStr, String grpField, List<String> fields, List<String> labels, List<String> subTots, Boolean serNo, Boolean newPg, Boolean showChart, Boolean chartPg, String chartY) {
    return JSON.serialize(new Map<String, Object>{
        'whereClause' => whereStr,
        'mainChildObject' => childObj,
        'childLookupfieldAPIname' => lookupField,
        'mainparentObject' => 'Account',
        'SerialNumber' => serNo,
        'subTotal' => subTots,
        'newPage' => newPg,
        'displayChart' => showChart,
        'chartNewPage' => chartPg,
        'chartBarColor' => '#007CBA',
        'chartLabel' => 'ZZ ' + childObj + ' Chart',
        'selGraphvalue' => chartY,
        'grouping' => grpField,
        'tablelistValues' => fields,
        'tablelistLabels' => labels,
        'dateFormat' => '564/',
        'timeFormat' => '124',
        'numberFormat' => '2',
        'currencyFormat' => '2',
        'style' => new Map<String, Object>{
            'category' => new Map<String, Object>{ 'fontcolor' => '#0F172A', 'backgroundColor' => '#E0F2FE', 'fontfamily' => 'Verdana, sans-serif', 'fontsize' => '10px' },
            'header' => new Map<String, Object>{ 'fontcolor' => '#FFFFFF', 'backgroundColor' => '#003366', 'fontfamily' => 'Verdana, sans-serif', 'fontsize' => '11px' }
        }
    });
}

String roHeaderHtml(List<String> labels, Boolean serNo) {
    String cols = serNo ? '<th style="border:1px solid #000;background-color:#003366;color:#fff;padding:4px;">S.No</th>' : '';
    for (String l : labels) {
        cols += '<th style="border:1px solid #000;background-color:#003366;color:#fff;padding:4px;">' + l + '</th>';
    }
    return '<table><thead><tr>' + cols + '</tr></thead></table>';
}

String staticTableHtml(String headerRow, String bodyRows, String fontFam) {
    return '<table class="mytable" style="font-family: ' + fontFam + '; font-size: 10px; border-collapse: collapse; width: 100%; table-layout: auto;"><thead><tr>'
        + headerRow + '</tr></thead><tbody>' + bodyRows + '</tbody></table>';
}

// 1-2. Header (with unique first-page header & pin) & Footer (with page numbers & pin)
String headerContent = JSON.serialize(new Map<String, Object>{
    'sectionsCount' => '3',
    'sectionsFirstCount' => '3',
    'displayOn' => 'all',
    'sectionsContent' => new List<Object>{
        new Map<String, Object>{ 'indexvar' => 0, 'key' => 'h:0', 'value' => '<p><img src="' + imgUrl('ZZ Logo 160x80') + '" style="max-height:100%;"/></p>' },
        new Map<String, Object>{ 'indexvar' => 1, 'key' => 'h:1', 'value' => '<p><strong>{!Account.Name}</strong></p>' },
        new Map<String, Object>{ 'indexvar' => 2, 'key' => 'h:2', 'value' => '<p>&lt;&lt;DocTitle&gt;&gt;</p>' },
        new Map<String, Object>{ 'indexvar' => 3, 'key' => 'h:3', 'value' => '<p><img src="' + imgUrl('ZZ Logo 160x80') + '" style="max-height:100%;"/></p>' },
        new Map<String, Object>{ 'indexvar' => 4, 'key' => 'h:4', 'value' => '<p><strong>FIRST PAGE: {!Account.Name}</strong><br/>&lt;&lt;Confidential&gt;&gt;</p>' },
        new Map<String, Object>{ 'indexvar' => 5, 'key' => 'h:5', 'value' => '<p>{!Account.Type}</p>' }
    },
    'pins' => new List<Object>{
        new Map<String, Object>{ 'xMm' => 170, 'yMm' => 2, 'widthMm' => 25, 'text' => 'REF: ZZ-ACC' }
    }
});
addSec('Header', 'Header', -1, headerContent, false, false, null, null, null, null, null);

String footerContent = JSON.serialize(new Map<String, Object>{
    'sectionsCount' => '3',
    'displaypagesequence' => true,
    'sectionsContent' => new List<Object>{
        new Map<String, Object>{ 'indexvar' => 0, 'key' => 'f:0', 'value' => '<p>&lt;&lt;FooterNote&gt;&gt;</p>' },
        new Map<String, Object>{ 'indexvar' => 1, 'key' => 'f:1', 'value' => '<p>{!Account.BillingCity}, {!Account.BillingCountry}</p>' },
        new Map<String, Object>{ 'indexvar' => 2, 'key' => 'f:2', 'value' => '<p>ZZ Fixture Suite</p>' }
    }
});
addSec('Footer', 'Footer', 999, footerContent, false, false, null, null, null, null, null);

// 3-6. Embedded Tables (must exist as Table sections; embedded via ##Name## so they don't print twice)
addSec('ZZ Inner Matrix', 'Table', seqCounter++, staticTableHtml(
    '<th>Metric</th><th>Value</th>',
    '<tr><td>Account Type</td><td>{!Account.Type}</td></tr><tr><td>Currency</td><td>{!Currency.Code} ({!Currency.Symbol})</td></tr>',
    'Verdana, sans-serif'
), false, false, null, null, null, null, null);

addSec('ZZ Overview Grid', 'Table', seqCounter++, staticTableHtml(
    '<th>Region</th><th>Owner</th><th>Nested Matrix</th>',
    '<tr><td>{!Account.BillingCountry}</td><td>{!Account.Owner.Name}</td><td><p>##ZZ Inner Matrix##</p></td></tr>',
    'Verdana, sans-serif'
), false, false, null, null, null, null, null);

// 7-28. 22 Context Sections (merge fields, Apex tokens, nested embeds, multi-res images, rules, canvas layout, long prose)
addSec('ZZ Cover & Multi-Res Images', 'Context', seqCounter++,
    '<div style="border:1px solid #003366;padding:12px;">'
    + '<h2>&lt;&lt;DocTitle&gt;&gt; - {!Account.Name}</h2>'
    + '<p>&lt;&lt;IntroLabel&gt;&gt;: %%ZZGreeting%% | %%ZZRichBadge%%</p>'
    + '<p>Special chars test: %%ZZSpecialChars%% | Author: %%ZZMeta.Author%% | Currency: {!Currency.Code} ({!Currency.Symbol})</p>'
    + '<p>32px Icon: <img src="' + imgUrl('ZZ Icon 32x32') + '" style="width:32px;height:32px;"/> '
    + '160px Logo: <img src="' + imgUrl('ZZ Logo 160x80') + '" style="width:160px;height:80px;"/></p>'
    + '<p>320px Graphic:<br/><img src="' + imgUrl('ZZ Graphic 320x180') + '" style="width:320px;height:180px;"/></p>'
    + '<p>640px High-Res Banner:<br/><img src="' + imgUrl('ZZ Banner 640x360') + '" style="width:520px;height:292px;"/></p>'
    + '</div>',
    false, true, null, null, null, null, null);

addSec('ZZ Account Merge Fields', 'Context', seqCounter++,
    '<p><strong>Account Profile</strong></p>'
    + '<p>Name: {!Account.Name} | Industry: {!Account.Industry} | Type: {!Account.Type}</p>'
    + '<p>Employees: {!Account.NumberOfEmployees} | Revenue: {!Account.AnnualRevenue}</p>'
    + '<p>Phone: {!Account.Phone} | Website: {!Account.Website} | Owner: {!Account.Owner.Name}</p>'
    + '<p>Address: {!Account.BillingStreet}, {!Account.BillingCity}, {!Account.BillingState} {!Account.BillingPostalCode}, {!Account.BillingCountry}</p>'
    + '<p>Description: {!Account.Description}</p>',
    false, true, null, null, null, null, null);

addSec('ZZ Nested Table Context', 'Context', seqCounter++,
    '<p><strong>&lt;&lt;SummaryHeading&gt;&gt; (2-Level Embedded Table)</strong></p><p>##ZZ Overview Grid##</p><p>Inline check: ##ZZ Inner Matrix##</p>',
    false, false, rulesToInsert[rTrueType].Id, null, null, null, null);

addSec('ZZ Canvas Space', 'Context', seqCounter++,
    '<div style="height:8mm; font-size:0; line-height:0;">&#160;</div>',
    false, false, null, null, null, null, '{"kind":"space","heightMm":8}');

addSec('ZZ Canvas Pinned Callout', 'Context', seqCounter++,
    '<div style="position:relative; height:0;"><div style="position:absolute; left:135mm; top:2mm; width:55mm;">ZZ Pinned Note for {!Account.Name}</div></div>',
    false, false, null, null, null, null, '{"kind":"pinned","attach":"section","xMm":135,"yMm":2,"widthMm":55,"text":"ZZ Pinned Note for {!Account.Name}"}');

addSec('ZZ Conditional Visible Enterprise', 'Context', seqCounter++,
    '<p><strong>Enterprise Rule Matched:</strong> {!Account.Name} has {!Account.NumberOfEmployees} employees and {!Account.AnnualRevenue} revenue.</p>',
    false, true, rulesToInsert[rTrueOr].Id, null, null, null, null);

addSec('ZZ Conditional Hidden Prospect', 'Context', seqCounter++,
    '<p>THIS SECTION SHOULD BE HIDDEN FOR ZZ ACME CORP (Type != Prospect).</p>',
    false, true, rulesToInsert[rFalseProspect].Id, null, null, null, null);

addSec('ZZ Conditional Hidden Small Non-US', 'Context', seqCounter++,
    '<p>THIS SECTION SHOULD BE HIDDEN FOR LARGE US ACCOUNTS.</p>',
    false, false, rulesToInsert[rFalseSmall].Id, null, null, null, null);

for (Integer c = 1; c <= 14; c++) {
    Boolean np = Math.mod(c, 5) == 0;
    Id visId = (Math.mod(c, 4) == 0) ? rulesToInsert[rTrueType].Id : null;
    String body = '<p><strong>ZZ Narrative Block ' + c + '</strong> for {!Account.Name} (&lt;&lt;Confidential&gt;&gt;)</p>';
    for (Integer p = 1; p <= 4; p++) {
        body += '<p>Block ' + c + '.' + p + ': Comprehensive analysis of {!Account.Industry} operations in {!Account.BillingCity}. '
            + 'Apex placeholder total: %%ZZTotal%% (computed %%ZZComputedTotal%%). Special characters &amp; &lt;markup&gt; test.</p>';
    }
    addSec('ZZ Context Narrative ' + c, 'Context', seqCounter++, body, np, Math.mod(c, 2) == 0, visId, null, null, null, null);
}

// 29-36. 8 Clause Sections (referencing all 6 Document Clauses, with page breaks and visibility rules)
List<String> clauseKeys = new List<String>{
    'ZZ Clause Standard Terms', 'ZZ Clause Charges and Fees', 'ZZ Clause Confidentiality and IP',
    'ZZ Clause SLA and Complaints', 'ZZ Clause Extended Liability', 'ZZ Clause Renewal Notice',
    'ZZ Clause Standard Terms', 'ZZ Clause Confidentiality and IP'
};
for (Integer i = 0; i < clauseKeys.size(); i++) {
    DxCPQ__Document_Clause__c cl = clauseByName.get(clauseKeys[i]);
    Id visId = (i == 6) ? rulesToInsert[rFalseProspect].Id : ((i == 7) ? rulesToInsert[rTrueOr].Id : null);
    addSec('ZZ Clause Sec ' + (i + 1), 'Clause', seqCounter++, cl.DxCPQ__Body__c, (i == 0 || i == 4), (i < 3), visId, null, null, cl.Id, null);
}

// 37-54. 18 Table Sections (Apex repeating tables, large 120-row static table, merged cells, and 7 dxTableV1 + dxChartV1 sections)
addSec('ZZ Apex Line Items Table', 'Table', seqCounter++, staticTableHtml(
    '<th>#</th><th>Product</th><th>Category</th><th>Qty</th><th>Unit Price</th><th>Total</th>',
    '<tr><td>%%ZZLineItems.No%%</td><td>%%ZZLineItems.Product%%</td><td>%%ZZLineItems.Category%%</td><td>%%ZZLineItems.Qty%%</td><td>%%ZZLineItems.UnitPrice%%</td><td>%%ZZLineItems.Total%%</td></tr>',
    'Verdana, sans-serif'
), true, true, null, null, null, null, null);

addSec('ZZ Apex Milestones Table', 'Table', seqCounter++, staticTableHtml(
    '<th>Milestone</th><th>Owner</th><th>Status</th><th>Target Date</th>',
    '<tr><td>%%ZZMilestones.Title%%</td><td>%%ZZMilestones.Owner%%</td><td>%%ZZMilestones.Status%%</td><td>%%ZZMilestones.TargetDate%%</td></tr>',
    'sans-serif'
), false, true, null, null, null, null, null);

// Large 120-row static table
String largeRows = '';
for (Integer r = 1; r <= 120; r++) {
    largeRows += '<tr><td>' + r + '</td><td>ZZ Row ' + r + '</td><td>{!Account.Name}</td><td>$' + (r * 125) + '.00</td></tr>';
}
addSec('ZZ Large Static 120 Rows', 'Table', seqCounter++, staticTableHtml(
    '<th>#</th><th>Item</th><th>Account</th><th>Estimate</th>', largeRows, 'Verdana, sans-serif'
), true, false, null, null, null, null, null);

// Static merged-cell table
addSec('ZZ Merged Cell Table', 'Table', seqCounter++,
    '<table class="mytable" style="font-family: Verdana, sans-serif; font-size: 10px; width: 100%; border-collapse: collapse;">'
    + '<thead><tr><th colspan="3" style="background-color:#003366;color:#fff;">{!Account.Name} Merged Header</th></tr>'
    + '<tr><th>Col A</th><th>Col B</th><th>Col C</th></tr></thead>'
    + '<tbody><tr><td rowspan="2" style="background-color:#E0F2FE;">Spans 2 Rows</td><td>{!Account.Industry}</td><td>{!Account.Type}</td></tr>'
    + '<tr><td>{!Account.BillingCity}</td><td>{!Account.AnnualRevenue}</td></tr></tbody></table>',
    false, true, null, null, null, null, null);

// 7 Dynamic dxTableV1 tables exercising row filters, column filters, totals, and ALL 7 chart types!
List<String> chartTypes = new List<String>{ 'verticalBar', 'horizontalBar', 'stackedBar', 'pie', 'donut', 'line', 'gauge' };
for (Integer ct = 0; ct < chartTypes.size(); ct++) {
    String cType = chartTypes[ct];
    // Column filter on Header 3 hides col 3 if Industry == 'Retail' (false -> stays visible), and Header 4 hides col 4 if Type == 'Prospect' (false for Acme -> visible, true for Beta -> hidden? Wait: SectionVisibility shows when TRUE! So Type == 'Customer - Direct' shows col 4 on Acme and hides col 4 on Beta!)
    Map<String, Object> colFilters = new Map<String, Object>{
        'Header 4' => new Map<String, Object>{
            'expression' => 'Condition1',
            'conditions' => new List<Object>{
                new Map<String, Object>{ 'conditionName' => 'Condition1', 'selectedField' => 'Type', 'operator' => '==', 'value' => 'Customer - Direct' }
            }
        }
    };
    Map<String, Object> rowFilters = new Map<String, Object>{
        'row1' => new Map<String, Object>{
            'expression' => 'Condition1 && Condition2',
            'conditions' => new List<Object>{
                new Map<String, Object>{ 'conditionName' => 'Condition1', 'selectedField' => 'Amount', 'operator' => '>', 'value' => '5000' },
                new Map<String, Object>{ 'conditionName' => 'Condition2', 'selectedField' => 'StageName', 'operator' => '!=', 'value' => 'Closed Lost' }
            }
        }
    };
    Map<String, Object> chartSpec = new Map<String, Object>{
        'version' => 1,
        'enabled' => true,
        'type' => cType,
        'title' => 'ZZ Dynamic ' + cType + ' Chart',
        'subtitle' => 'Filtered Opportunities > $5,000',
        'categoryField' => cType == 'gauge' ? '' : 'StageName',
        'target' => 2500000,
        'sortBy' => 'valueDesc',
        'maxGroups' => 6,
        'combineSmall' => true,
        'showValueLabels' => true,
        'showPercentages' => true,
        'showTotal' => true,
        'showLegend' => true,
        'legendPosition' => Math.mod(ct, 2) == 0 ? 'bottom' : 'right',
        'size' => Math.mod(ct, 2) == 0 ? 'medium' : 'large',
        'pageBreak' => false,
        'series' => cType == 'stackedBar'
            ? new List<Object>{
                new Map<String, Object>{ 'field' => 'Amount', 'label' => 'Amount', 'color' => '#007CBA' },
                new Map<String, Object>{ 'field' => 'Probability', 'label' => 'Prob', 'color' => '#61BD4F' }
            }
            : new List<Object>{ new Map<String, Object>{ 'field' => 'Amount', 'label' => 'Amount', 'color' => '#007CBA' } }
    };
    String details = JSON.serialize(new Map<String, Object>{
        'dxTableV1' => new Map<String, Object>{
            'repeat' => new Map<String, Object>{
                'enabled' => true, 'relationship' => 'Opportunities', 'templateRowId' => 'row1',
                'sortField' => 'Amount', 'sortDirection' => 'DESC', 'limit' => 25
            },
            'filters' => new Map<String, Object>{ 'columns' => colFilters, 'rows' => rowFilters }
        },
        'dxChartV1' => chartSpec
    });
    String dynHtml = '<table class="mytable" style="font-family: Verdana, sans-serif; font-size: 9px; width: 100%; table-layout: auto;">'
        + '<thead><tr><th data-headercell="Header 1">S.No</th><th data-headercell="Header 2">Opportunity</th>'
        + '<th data-headercell="Header 3">Stage</th><th data-headercell="Header 4">Amount (Direct Only)</th></tr></thead>'
        + '<tbody><tr data-rowvalue="1"><td data-bodycell="row1col1" class="serialnumber"><div>1</div></td>'
        + '<td data-bodycell="row1col2">{!Opportunity.Name}</td><td data-bodycell="row1col3">{!Opportunity.StageName}</td>'
        + '<td data-bodycell="row1col4">{!Opportunity.Amount}</td></tr></tbody>'
        + '<tfoot><tr><td colspan="3"><strong>Total Filtered Amount</strong></td><td><strong>{{total:Amount}}</strong></td></tr></tfoot></table>';
    addSec('ZZ Dynamic Opps ' + cType, 'Table', seqCounter++, dynHtml, (ct == 0), true, null, details, null, null, null);
}

// 7 additional static/dxTableV1 Contact & summary tables to reach 18 tables
for (Integer t = 1; t <= 7; t++) {
    if (t <= 3) {
        String cDetails = JSON.serialize(new Map<String, Object>{
            'dxTableV1' => new Map<String, Object>{
                'repeat' => new Map<String, Object>{
                    'enabled' => true, 'relationship' => 'Contacts', 'templateRowId' => 'row1',
                    'sortField' => 'LastName', 'sortDirection' => 'ASC', 'limit' => 40
                },
                'filters' => new Map<String, Object>{
                    'rows' => new Map<String, Object>{
                        'row1' => new Map<String, Object>{
                            'expression' => 'Condition1',
                            'conditions' => new List<Object>{
                                new Map<String, Object>{ 'conditionName' => 'Condition1', 'selectedField' => 'Department', 'operator' => '!=', 'value' => 'Operations' }
                            }
                        }
                    }
                }
            }
        });
        String cHtml = '<table class="mytable" style="font-family: sans-serif; font-size: 9px; width: 100%; table-layout: auto;">'
            + '<thead><tr><th data-headercell="Header 1">Name</th><th data-headercell="Header 2">Title</th><th data-headercell="Header 3">Department</th><th data-headercell="Header 4">Email</th></tr></thead>'
            + '<tbody><tr data-rowvalue="1"><td data-bodycell="row1col1">{!Contact.Name}</td><td data-bodycell="row1col2">{!Contact.Title}</td><td data-bodycell="row1col3">{!Contact.Department}</td><td data-bodycell="row1col4">{!Contact.Email}</td></tr></tbody></table>';
        addSec('ZZ Dynamic Contacts Batch ' + t, 'Table', seqCounter++, cHtml, false, false, null, cDetails, null, null, null);
    } else {
        String sRows = '';
        for (Integer r = 1; r <= 12; r++) {
            sRows += '<tr><td>Metric ' + t + '.' + r + '</td><td>{!Account.Name}</td><td>' + (r * 10) + '%</td></tr>';
        }
        addSec('ZZ Static Matrix ' + t, 'Table', seqCounter++, staticTableHtml('<th>Metric</th><th>Account</th><th>Score</th>', sRows, 'courier, monospace'), false, false, null, null, null, null, null);
    }
}

// 55-66. 12 Related Objects Sections (Opportunity & Contact, grouped/ungrouped, filtered, charts, subtotals)
List<String> oppFields = new List<String>{ 'Name', 'StageName', 'Amount', 'CloseDate', 'Account.NumberOfEmployees' };
List<String> oppLabels = new List<String>{ 'Opportunity', 'Stage', 'Amount', 'Close Date', 'Employees' };
List<String> conFields = new List<String>{ 'Name', 'Title', 'Department', 'Email', 'MailingCity' };
List<String> conLabels = new List<String>{ 'Contact', 'Title', 'Department', 'Email', 'City' };

for (Integer ro = 1; ro <= 12; ro++) {
    Boolean isOpp = Math.mod(ro, 2) == 1;
    Boolean grouped = Math.mod(ro, 3) != 0;
    Boolean hasChart = isOpp && grouped && ro <= 5;
    String roChartSpec = hasChart ? JSON.serialize(new Map<String, Object>{
        'dxChartV1' => new Map<String, Object>{
            'version' => 1, 'enabled' => true,
            'type' => ro == 1 ? 'verticalBar' : (ro == 3 ? 'horizontalBar' : 'stackedBar'),
            'title' => 'ZZ RO Stage Summary ' + ro, 'categoryField' => 'StageName',
            'pageBreak' => false, 'showValueLabels' => true, 'showLegend' => true,
            'series' => new List<Object>{ new Map<String, Object>{ 'field' => 'Amount', 'label' => 'Amount', 'color' => '#007CBA' } }
        }
    }) : null;
    Id visId = (ro == 12) ? rulesToInsert[rFalseProspect].Id : null;
    if (isOpp) {
        addSec('ZZ RO Opps ' + ro, 'Related Objects', seqCounter++,
            roConfigJson('Opportunity', 'AccountId', '(Amount > 5000 AND StageName != \'Closed Lost\')', grouped ? 'StageName' : '', oppFields, oppLabels, new List<String>{ 'Amount' }, true, (ro == 1), hasChart, false, 'Amount'),
            (ro == 1), true, visId, roChartSpec, roHeaderHtml(oppLabels, true), null, null);
    } else {
        addSec('ZZ RO Contacts ' + ro, 'Related Objects', seqCounter++,
            roConfigJson('Contact', 'AccountId', '(Department != \'Legal\')', grouped ? 'Department' : '', conFields, conLabels, new List<String>(), Math.mod(ro, 4) == 0, false, false, false, ''),
            false, false, visId, null, roHeaderHtml(conLabels, Math.mod(ro, 4) == 0), null, null);
    }
}

insert secs;

// Translations in en_US, fr, de, es
List<DxCPQ__Translator__c> trans = new List<DxCPQ__Translator__c>();
Map<String, Map<String, String>> dict = new Map<String, Map<String, String>>{
    'en_US' => new Map<String, String>{
        'DocTitle' => 'Executive Account Dossier',
        'IntroLabel' => 'Overview',
        'Confidential' => 'Confidential - Internal & Partner Use',
        'SummaryHeading' => 'Executive Summary Matrix',
        'FooterNote' => 'Generated by DxTemplates',
        'Customer - Direct' => 'Customer - Direct'
    },
    'fr' => new Map<String, String>{
        'DocTitle' => 'Dossier Executif du Compte',
        'IntroLabel' => 'Apercu',
        'Confidential' => 'Confidentiel - Usage Interne',
        'SummaryHeading' => 'Matrice de Synthese',
        'FooterNote' => 'Genere par DxTemplates',
        'Customer - Direct' => 'Client Direct'
    },
    'de' => new Map<String, String>{
        'DocTitle' => 'Kontobericht',
        'IntroLabel' => 'Ubersicht',
        'Confidential' => 'Vertraulich - Nur fur den internen Gebrauch',
        'SummaryHeading' => 'Zusammenfassungsmatrix',
        'FooterNote' => 'Erstellt mit DxTemplates',
        'Customer - Direct' => 'Direktkunde'
    },
    'es' => new Map<String, String>{
        'DocTitle' => 'Informe Ejecutivo de Cuenta',
        'IntroLabel' => 'Resumen',
        'Confidential' => 'Confidencial - Uso Interno',
        'SummaryHeading' => 'Matriz de Resumen',
        'FooterNote' => 'Generado por DxTemplates',
        'Customer - Direct' => 'Cliente Directo'
    }
};
for (String lang : dict.keySet()) {
    Map<String, String> entries = dict.get(lang);
    for (String k : entries.keySet()) {
        trans.add(new DxCPQ__Translator__c(
            Name = k,
            DxCPQ__FieldValue__c = k,
            DxCPQ__Translated_Value__c = entries.get(k),
            DxCPQ__Language__c = lang,
            DxCPQ__DocumentTemplate__c = heavyTpl.Id
        ));
    }
}
insert trans;

// Companion Flow-placeholder Account template
DxCPQ__Document_Template__c flowTpl = new DxCPQ__Document_Template__c(
    Name = 'ZZ Flow Account Template',
    DxCPQ__Related_To_Type__c = 'Account',
    DxCPQ__Description__c = 'Account template demonstrating Flow-supplied placeholders (ZZ_Placeholder_Flow).',
    DxCPQ__FlowId__c = flowDurableId,
    DxCPQ__PDF_Page_Properties__c = pageProps,
    DxCPQ__IsActive__c = true,
    DxCPQ__Previously_Active__c = true,
    DxCPQ__Version_Number__c = 1
);
insert flowTpl;
flowTpl.DxCPQ__Parent_Template__c = flowTpl.Id;
flowTpl.DxCPQ__External_ID__c = flowTpl.Id;
update flowTpl;

insert new List<DxCPQ__Document_Template_Section__c>{
    new DxCPQ__Document_Template_Section__c(
        Name = 'Header', DxCPQ__Document_Template__c = flowTpl.Id, DxCPQ__Type__c = 'Header', DxCPQ__Sequence__c = -1,
        DxCPQ__Section_Content__c = '{"sectionsCount":"3","sectionsFirstCount":null,"sectionsContent":[{"indexvar":0,"key":"fh:0","value":"<p>ZZ Flow Test</p>"},{"indexvar":1,"key":"fh:1","value":"<p>{!Account.Name}</p>"},{"indexvar":2,"key":"fh:2","value":"<p>%%FlowMeta.Source%%</p>"}]}'
    ),
    new DxCPQ__Document_Template_Section__c(
        Name = 'ZZ Flow Context', DxCPQ__Document_Template__c = flowTpl.Id, DxCPQ__Type__c = 'Context', DxCPQ__Sequence__c = 0,
        DxCPQ__Section_Content__c = '<p><strong>%%FlowGreeting%%</strong> | %%FlowBadge%%</p><p>Flow Total: %%FlowTotal%% | Special: %%FlowSpecial%% | Version: %%FlowMeta.Version%%</p>'
    ),
    new DxCPQ__Document_Template_Section__c(
        Name = 'ZZ Flow Items Table', DxCPQ__Document_Template__c = flowTpl.Id, DxCPQ__Type__c = 'Table', DxCPQ__Sequence__c = 1,
        DxCPQ__Section_Content__c = '<table class="mytable" style="width:100%;table-layout:auto;"><thead><tr><th>Item</th><th>Qty</th><th>Amount</th></tr></thead><tbody><tr><td>%%FlowItems.Item%%</td><td>%%FlowItems.Qty%%</td><td>%%FlowItems.Amount%%</td></tr></tbody></table>'
    ),
    new DxCPQ__Document_Template_Section__c(
        Name = 'Footer', DxCPQ__Document_Template__c = flowTpl.Id, DxCPQ__Type__c = 'Footer', DxCPQ__Sequence__c = 99,
        DxCPQ__Section_Content__c = '{"sectionsCount":"3","displaypagesequence":true,"sectionsContent":[{"indexvar":0,"key":"ff:0","value":"<p>ZZ Flow Footer</p>"},{"indexvar":1,"key":"ff:1","value":"<p>{!Account.BillingCity}</p>"},{"indexvar":2,"key":"ff:2","value":"<p>DxCPQ</p>"}]}'
    )
};

System.debug('ACCOUNT TEMPLATES SEEDED: heavyId=' + heavyTpl.Id + ' (sections=' + secs.size() + '), flowId=' + flowTpl.Id);
