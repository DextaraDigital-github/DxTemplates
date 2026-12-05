// Create the isolated R1 fixture. Run once; 04_cleanup.apex removes only records made here.
// Account data is read-only. All created test records use the "ZZ Nest" prefix.
if ([SELECT COUNT() FROM DxCPQ__Document_Template__c WHERE Name IN ('ZZ Nest Test', 'ZZ Nest Other') ] != 0) {
    throw new IllegalArgumentException('A ZZ Nest fixture already exists; run 04_cleanup.apex before recreating it.');
}

Account account = [SELECT Id, Name FROM Account WHERE Name = 'Datamatics' LIMIT 1];

DxCPQ__Document_Template__c template = new DxCPQ__Document_Template__c(
    Name = 'ZZ Nest Test',
    DxCPQ__Related_To_Type__c = 'Account',
    DxCPQ__Description__c = 'ZZ Nest disposable section embedding matrix'
);
insert template;
template.DxCPQ__Parent_Template__c = template.Id;
template.DxCPQ__Version_Number__c = 1;
template.DxCPQ__External_ID__c = template.Id;
update template;

DxCPQ__Document_Template__c otherTemplate = new DxCPQ__Document_Template__c(
    Name = 'ZZ Nest Other',
    DxCPQ__Related_To_Type__c = 'Account',
    DxCPQ__Description__c = 'ZZ Nest cross-template isolation fixture'
);
insert otherTemplate;
otherTemplate.DxCPQ__Parent_Template__c = otherTemplate.Id;
otherTemplate.DxCPQ__Version_Number__c = 1;
otherTemplate.DxCPQ__External_ID__c = otherTemplate.Id;
update otherTemplate;

ContentVersion image = new ContentVersion(
    Title = 'ZZ Nest Image',
    PathOnClient = 'ZZ Nest Image.png',
    VersionData = EncodingUtil.base64Decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC'),
    FirstPublishLocationId = template.Id
);
insert image;

Rule__c hiddenRule = new Rule__c(Name = 'ZZ Nest Hidden Rule', External_ID__c = 'ZZ Nest Hidden Rule', Rule_Expression__c = 'Condition1');
insert hiddenRule;
Rule_Condition__c hiddenCondition = new Rule_Condition__c(
    Name = 'Condition1',
    Rule__c = hiddenRule.Id,
    Condition_Field__c = 'Industry',
    Operator__c = '==',
    Value__c = 'ZZ Nest Never'
);
insert hiddenCondition;

Document_Clause__c clause = new Document_Clause__c(
    Name = 'ZZ Nest Clause',
    Body__c = '<p>NEST_CLAUSE_BODY</p>',
    IsActive__c = true,
    External_ID__c = 'ZZ Nest Clause'
);
insert clause;

Map<String, Object> relatedSettings = new Map<String, Object>{
    'whereClause' => '()',
    'mainChildObject' => 'Opportunity',
    'childLookupfieldAPIname' => 'AccountId',
    'mainparentObject' => '',
    'SerialNumber' => false,
    'subTotal' => new List<Object>(),
    'newPage' => false,
    'displayChart' => false,
    'chartNewPage' => false,
    'selGraphvalue' => null,
    'chartLabel' => 'ZZ Nest related rows',
    'tablelistValues' => new List<Object>{ 'Name' },
    'tablelistLabels' => new List<Object>{ 'Opportunity' },
    'grouping' => '',
    'dateFormat' => '654/*',
    'timeFormat' => '124',
    'numberFormat' => '2',
    'currencyFormat' => '2',
    'style' => new Map<String, Object>{
        'category' => new Map<String, Object>{ 'fontcolor' => '#000000', 'backgroundColor' => '#ffffff', 'fontfamily' => 'serif', 'fontsize' => '10px' },
        'header' => new Map<String, Object>{ 'fontcolor' => '#000000', 'backgroundColor' => '#eeeeee', 'fontfamily' => 'serif', 'fontsize' => '10px' }
    }
};

String headerContent = JSON.serialize(new Map<String, Object>{
    'sectionsCount' => 1,
    'sectionsFirstCount' => null,
    'sectionsContent' => new List<Object>{
        new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p>NEST_HEADER_START ##ZZ Nest Header Table## NEST_HEADER_END</p>' }
    }
});
String footerContent = JSON.serialize(new Map<String, Object>{
    'sectionsCount' => 1,
    'sectionsContent' => new List<Object>{
        new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p>NEST_FOOTER_START ##ZZ Nest Footer Table## NEST_FOOTER_END</p>' }
    },
    'displaypagesequence' => false
});

List<DxCPQ__Document_Template_Section__c> sections = new List<DxCPQ__Document_Template_Section__c>{
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Header', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Header', DxCPQ__Sequence__c=-10, DxCPQ__Section_Content__c=headerContent),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Footer', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Footer', DxCPQ__Sequence__c=900, DxCPQ__Section_Content__c=footerContent),

    // Table into Context, then table into a Table cell.
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Context Host', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Context', DxCPQ__Sequence__c=0, DxCPQ__Section_Content__c='<p>NEST_CONTEXT_START ##ZZ Nest Basic Table## NEST_CONTEXT_END</p>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Basic Table', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Table', DxCPQ__Sequence__c=100, DxCPQ__Section_Content__c='<table><tbody><tr><td>NEST_TABLE_IN_CONTEXT</td></tr></tbody></table>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Outer Table', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Table', DxCPQ__Sequence__c=10, DxCPQ__Section_Content__c='<table><tbody><tr><td>NEST_OUTER_START ##ZZ Nest Inner Table## NEST_OUTER_END</td></tr></tbody></table>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Inner Table', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Table', DxCPQ__Sequence__c=110, DxCPQ__Section_Content__c='<table><tbody><tr><td>NEST_TABLE_IN_TABLE_CELL</td></tr></tbody></table>'),

    // Header and footer are JSON data; each replacement table deliberately has no double-quoted attributes.
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Header Table', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Table', DxCPQ__Sequence__c=120, DxCPQ__Section_Content__c='<table><tbody><tr><td>NEST_TABLE_IN_HEADER</td></tr></tbody></table>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Footer Table', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Table', DxCPQ__Sequence__c=121, DxCPQ__Section_Content__c='<table><tbody><tr><td>NEST_TABLE_IN_FOOTER</td></tr></tbody></table>'),

    // Non-Table sources are not candidates for substitution.
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Context Source', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Context', DxCPQ__Sequence__c=20, DxCPQ__Section_Content__c='<p>NEST_CONTEXT_SOURCE</p>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Context Host 2', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Context', DxCPQ__Sequence__c=21, DxCPQ__Section_Content__c='<p>##ZZ Nest Context Source##</p>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Context Table Source', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Context', DxCPQ__Sequence__c=22, DxCPQ__Section_Content__c='<p>NEST_CONTEXT_IN_TABLE_SOURCE</p>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Context Cell Host', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Table', DxCPQ__Sequence__c=23, DxCPQ__Section_Content__c='<table><tbody><tr><td>##ZZ Nest Context Table Source##</td></tr></tbody></table>'),

    // Related Objects header content is separate from Section_Content__c and is not passed through embedTables.
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Related Heading', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Related Objects', DxCPQ__Sequence__c=30, DxCPQ__Section_Content__c=JSON.serialize(relatedSettings), DxCPQ__Header_Content__c='<tr><th>##ZZ Nest Related Heading Table##</th></tr>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Related Heading Table', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Table', DxCPQ__Sequence__c=130, DxCPQ__Section_Content__c='<table><tbody><tr><td>NEST_TABLE_IN_RO_HEADING</td></tr></tbody></table>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Related Source', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Related Objects', DxCPQ__Sequence__c=31, DxCPQ__Section_Content__c=JSON.serialize(relatedSettings)),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Related Context Host', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Context', DxCPQ__Sequence__c=32, DxCPQ__Section_Content__c='<p>##ZZ Nest Related Source##</p>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Related Table Host', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Table', DxCPQ__Sequence__c=33, DxCPQ__Section_Content__c='<table><tbody><tr><td>##ZZ Nest Related Source##</td></tr></tbody></table>'),

    // Clause is a real Clause section as well as a non-Table source for the placeholder check.
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Clause', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Clause', DxCPQ__Sequence__c=40, DxCPQ__Section_Content__c='<p>NEST_CLAUSE_BODY</p>', DxCPQ__Document_Clause__c=clause.Id),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Clause Host', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Context', DxCPQ__Sequence__c=41, DxCPQ__Section_Content__c='<p>##ZZ Nest Clause##</p>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Clause Host Section', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Clause', DxCPQ__Sequence__c=42, DxCPQ__Section_Content__c='<p>NEST_CLAUSE_HOST_START ##ZZ Nest Clause Host Table## NEST_CLAUSE_HOST_END</p>', DxCPQ__Document_Clause__c=clause.Id),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Clause Host Table', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Table', DxCPQ__Sequence__c=122, DxCPQ__Section_Content__c='<table><tbody><tr><td>NEST_TABLE_IN_CLAUSE</td></tr></tbody></table>'),

    // Repeated placeholders, and a table that would otherwise be at its own page position.
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Repeat Host', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Context', DxCPQ__Sequence__c=50, DxCPQ__Section_Content__c='<p>##ZZ Nest Repeat Table## | ##ZZ Nest Repeat Table##</p>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Repeat Table', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Table', DxCPQ__Sequence__c=150, DxCPQ__Section_Content__c='<table><tbody><tr><td>NEST_REPEAT_TABLE_MARKER</td></tr></tbody></table>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Position Host', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Context', DxCPQ__Sequence__c=51, DxCPQ__Section_Content__c='<p>NEST_POSITION_HOST ##ZZ Nest Position Table##</p>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Position Table', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Table', DxCPQ__Sequence__c=151, DxCPQ__Section_Content__c='<table><tbody><tr><td>NEST_POSITION_ONLY_ONCE</td></tr></tbody></table>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Missing Host', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Context', DxCPQ__Sequence__c=52, DxCPQ__Section_Content__c='<p>NEST_MISSING_START ##ZZ Nest Does Not Exist## NEST_MISSING_END</p>'),

    // Duplicate names: first Table by Sequence is the map value; both rows are later removed by the shared name.
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Duplicate Host', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Context', DxCPQ__Sequence__c=60, DxCPQ__Section_Content__c='<p>##ZZ Nest Duplicate##</p>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Duplicate', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Table', DxCPQ__Sequence__c=160, DxCPQ__Section_Content__c='<table><tbody><tr><td>NEST_DUPLICATE_FIRST</td></tr></tbody></table>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Duplicate', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Table', DxCPQ__Sequence__c=161, DxCPQ__Section_Content__c='<table><tbody><tr><td>NEST_DUPLICATE_SECOND</td></tr></tbody></table>'),

    // Two levels and a bounded circular pair.
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Two Level Host', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Context', DxCPQ__Sequence__c=70, DxCPQ__Section_Content__c='<p>NEST_TWO_LEVEL_START ##ZZ Nest Level B## NEST_TWO_LEVEL_END</p>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Level B', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Table', DxCPQ__Sequence__c=170, DxCPQ__Section_Content__c='<table><tbody><tr><td>NEST_LEVEL_B ##ZZ Nest Level C##</td></tr></tbody></table>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Level C', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Table', DxCPQ__Sequence__c=171, DxCPQ__Section_Content__c='<table><tbody><tr><td>NEST_LEVEL_C</td></tr></tbody></table>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Cycle Host', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Context', DxCPQ__Sequence__c=71, DxCPQ__Section_Content__c='<p>NEST_CYCLE_START ##ZZ Nest Cycle A## NEST_CYCLE_END</p>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Cycle A', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Table', DxCPQ__Sequence__c=172, DxCPQ__Section_Content__c='<table><tbody><tr><td>NEST_CYCLE_A ##ZZ Nest Cycle B##</td></tr></tbody></table>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Cycle B', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Table', DxCPQ__Sequence__c=173, DxCPQ__Section_Content__c='<table><tbody><tr><td>NEST_CYCLE_B ##ZZ Nest Cycle A##</td></tr></tbody></table>'),

    // Merge fields, translation and image inside an embedded Table.
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Merge Host', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Context', DxCPQ__Sequence__c=80, DxCPQ__Section_Content__c='<p>##ZZ Nest Merge Table##</p>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Merge Table', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Table', DxCPQ__Sequence__c=180, DxCPQ__Section_Content__c='<table><tbody><tr><td>NEST_ACCOUNT {!Account.Name}</td><td>NEST_OWNER {!Account.Owner.Name}</td><td>NEST_REVENUE {!Account.AnnualRevenue}</td></tr><tr><td>&lt;&lt;ZZ_NEST_WORD&gt;&gt;</td><td>NEST_IMAGE_START <img src="/sfc/servlet.shepherd/version/download/' + image.Id + '" alt="NEST_IMAGE_MARKER"/> NEST_IMAGE_END</td><td>NEST_IMAGE_LAST_CELL</td></tr></tbody></table>'),

    // A hidden child is filtered after MergeFieldsClass has copied it into the visible host.
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Hidden Host', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Context', DxCPQ__Sequence__c=90, DxCPQ__Section_Content__c='<p>NEST_HIDDEN_HOST_START ##ZZ Nest Hidden Table## NEST_HIDDEN_HOST_END</p>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Hidden Table', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Table', DxCPQ__Sequence__c=190, DxCPQ__Section_Content__c='<table><tbody><tr><td>NEST_HIDDEN_TABLE_MARKER</td></tr></tbody></table>', DxCPQ__Section_Visibility_Rule__c=hiddenRule.Id),

    // New_Page__c flags on a host and embedded child; no page-break markup in either Section_Content__c.
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest New Page Host', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Context', DxCPQ__Sequence__c=95, DxCPQ__New_Page__c=true, DxCPQ__Section_Content__c='<p>NEST_NEW_PAGE_HOST_MARKER</p>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest New Page Embed Host', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Context', DxCPQ__Sequence__c=96, DxCPQ__Section_Content__c='<p>NEST_NEW_PAGE_EMBED_START ##ZZ Nest New Page Table## NEST_NEW_PAGE_EMBED_END</p>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest New Page Table', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Table', DxCPQ__Sequence__c=195, DxCPQ__New_Page__c=true, DxCPQ__Section_Content__c='<table><tbody><tr><td>NEST_NEW_PAGE_TABLE_MARKER</td></tr></tbody></table>'),

    // A section whose own embedded pin should be skipped when its Table is removed.
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Pin Host', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Context', DxCPQ__Sequence__c=97, DxCPQ__Section_Content__c='<p>NEST_PIN_HOST ##ZZ Nest Pinned Child##</p>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Pinned Child', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Table', DxCPQ__Sequence__c=196, DxCPQ__Section_Content__c='<table><tbody><tr><td>NEST_PIN_CHILD_CONTENT</td></tr></tbody></table>'),

    // Case is literal and special characters are safe because matching uses String.indexOf, not a regular expression.
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Case Host', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Context', DxCPQ__Sequence__c=98, DxCPQ__Section_Content__c='<p>NEST_CASE_START ##zz nest case table## NEST_CASE_END</p>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Case Table', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Table', DxCPQ__Sequence__c=197, DxCPQ__Section_Content__c='<table><tbody><tr><td>NEST_CASE_TABLE_STANDALONE</td></tr></tbody></table>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Special Host', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Context', DxCPQ__Sequence__c=99, DxCPQ__Section_Content__c='<p>##ZZ Nest Items (2.0)+##</p>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Items (2.0)+', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Table', DxCPQ__Sequence__c=198, DxCPQ__Section_Content__c='<table><tbody><tr><td>NEST_SPECIAL_NAME_MATCH</td></tr></tbody></table>'),

    // A reference to a Table that exists only in another template must remain literal.
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Cross Template Host', DxCPQ__Document_Template__c=template.Id, DxCPQ__Type__c='Context', DxCPQ__Sequence__c=105, DxCPQ__Section_Content__c='<p>NEST_CROSS_START ##ZZ Nest Foreign Table## NEST_CROSS_END</p>')
};
insert sections;
insert new DxCPQ__Document_Template_Section__c(
    Name='ZZ Nest Foreign Table',
    DxCPQ__Document_Template__c=otherTemplate.Id,
    DxCPQ__Type__c='Table',
    DxCPQ__Sequence__c=0,
    DxCPQ__Section_Content__c='<table><tbody><tr><td>NEST_FOREIGN_TABLE_MUST_NOT_APPEAR</td></tr></tbody></table>'
);
insert new DxCPQ__Translator__c(
    Name='ZZ Nest Translation',
    DxCPQ__DocumentTemplate__c=template.Id,
    DxCPQ__FieldValue__c='ZZ_NEST_WORD',
    DxCPQ__Translated_Value__c='NEST_TRANSLATED_WORD',
    DxCPQ__Language__c='en_US'
);

System.debug('ZZ_NEST_TEMPLATE ' + template.Id);
System.debug('ZZ_NEST_OTHER_TEMPLATE ' + otherTemplate.Id);
System.debug('ZZ_NEST_ACCOUNT ' + account.Id);
System.debug('ZZ_NEST_IMAGE ' + image.Id);
System.debug('ZZ_NEST_SECTION_COUNT ' + sections.size());
