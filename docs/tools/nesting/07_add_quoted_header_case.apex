// Add a realistic table-editor HTML fragment inside the Header/Footer section JSON of ZZ Nest Other.
// The double-quoted HTML attributes are intentional: saved Table content has these in the actual product.
Id templateId = [SELECT Id FROM DxCPQ__Document_Template__c WHERE Name = 'ZZ Nest Other' LIMIT 1].Id;
if ([SELECT COUNT() FROM DxCPQ__Document_Template_Section__c WHERE Document_Template__c = :templateId AND Name = 'ZZ Nest Quoted Header'] != 0) {
    throw new IllegalArgumentException('Quoted-header case already exists; run 04_cleanup.apex first.');
}
String headerContent = JSON.serialize(new Map<String, Object>{
    'sectionsCount' => 1,
    'sectionsFirstCount' => 0,
    'sectionsContent' => new List<Object>{
        new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p>NEST_QUOTED_HEADER_START ##ZZ Nest Quoted Header Table## NEST_QUOTED_HEADER_END</p>' }
    }
});
String footerContent = JSON.serialize(new Map<String, Object>{
    'sectionsCount' => 1,
    'sectionsContent' => new List<Object>{
        new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p>NEST_QUOTED_FOOTER_START ##ZZ Nest Quoted Footer Table## NEST_QUOTED_FOOTER_END</p>' }
    },
    'displaypagesequence' => false
});
insert new List<DxCPQ__Document_Template_Section__c>{
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Quoted Header', DxCPQ__Document_Template__c=templateId, DxCPQ__Type__c='Header', DxCPQ__Sequence__c=-10, DxCPQ__Section_Content__c=headerContent),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Quoted Footer', DxCPQ__Document_Template__c=templateId, DxCPQ__Type__c='Footer', DxCPQ__Sequence__c=900, DxCPQ__Section_Content__c=footerContent),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Quoted Header Host', DxCPQ__Document_Template__c=templateId, DxCPQ__Type__c='Context', DxCPQ__Sequence__c=1, DxCPQ__Section_Content__c='<p>NEST_QUOTED_BANDS_BODY</p>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Quoted Header Table', DxCPQ__Document_Template__c=templateId, DxCPQ__Type__c='Table', DxCPQ__Sequence__c=10, DxCPQ__Section_Content__c='<div style=""><table class="mytable" data-id="mytab" style="font-family: Verdana, sans-serif; font-size: large; table-layout: auto; width: 100%;"><tbody><tr><td scope="col" style="font-size: 12px;"><div data-id="row1col1div" class="hiddencells">NEST_QUOTED_HEADER_TABLE</div></td></tr></tbody></table></div>'),
    new DxCPQ__Document_Template_Section__c(Name='ZZ Nest Quoted Footer Table', DxCPQ__Document_Template__c=templateId, DxCPQ__Type__c='Table', DxCPQ__Sequence__c=11, DxCPQ__Section_Content__c='<div style=""><table class="mytable" data-id="mytab" style="font-family: Verdana, sans-serif; font-size: large; table-layout: auto; width: 100%;"><tbody><tr><td scope="col" style="font-size: 12px;"><div data-id="row1col1div" class="hiddencells">NEST_QUOTED_FOOTER_TABLE</div></td></tr></tbody></table></div>')
};
System.debug('ZZ_NEST_QUOTED_BANDS_FIXTURE ' + templateId);
