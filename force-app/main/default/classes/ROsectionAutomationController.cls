/* 
* Class			    : ROsectionAutomationController
* Developer			: Rahul Bejgam (ASE - Dextara)
* Created Date		: 08/03/2023
* Description		: This class creates the data-wrapper. This class performs the dataquery for header HTML and related object record, numerical calculation and formats data. 
                      The class is for only Autogeneration of pdf.
* Last Modified Date: 08/11/2023
*/

public with sharing class ROsectionAutomationController {

    /* User Selected Styles from Template Builder */
    public static String dateFormat;
    // set when part of a related list could not be built: automation then makes no PDF rather than a wrong one
    public static String sectionFailure;
    public static String timeFormat;
    public static String numberFormat;
    public static String currencyFormat;

    public static Id relatedObjectSectionID;
    public static String errorTypeCaught = null;
    public static String ROHtmlContent = '<tbody>';

    /* Variables to hold the Sum Calculations of field records */
    public static Map<String,Decimal> currencyFieldTotals;
    public static Map<String,Decimal> currencyFieldSubTotals;
    private static Map<String, String> currencySourceIsoCache = new Map<String, String>();

    /**
     * @description Resolves the single-currency ISO code from the document record (cached per transaction)
     *              when the template has saved currency settings in a single-currency org.
     */
    public static String resolveSectionCurrencyIso(DxCurrencyFormat.CurrencySettings settings, String recordId) {
        if (settings == null || DxCurrencyFormat.isMultiCurrency()) {
            return null;
        }
        String cacheKey = String.valueOf(recordId) + '|' + String.valueOf(settings.field) + '|' + String.valueOf(settings.fallback);
        if (currencySourceIsoCache.containsKey(cacheKey)) {
            return currencySourceIsoCache.get(cacheKey);
        }
        SObject docRecord;
        if (String.isNotBlank(recordId) && String.isNotBlank(settings.field)) {
            Id recId = (Id) recordId;
            String objName = recId.getSObjectType().getDescribe().getName();
            Schema.DescribeFieldResult dfr = MergeValueFormatter.describePath(objName, settings.field);
            if (dfr == null) {
                DxCurrencyFormat.addWarning('Currency source field ' + settings.field + ' does not exist on ' + objName + '; using fallback.');
                return DxCurrencyFormat.resolveEffectiveCurrency(settings, null, null, true);
            }
            String query = 'SELECT Id, ' + String.escapeSingleQuotes(settings.field.trim())
                + ' FROM ' + String.escapeSingleQuotes(objName)
                + ' WHERE Id = :recId WITH SECURITY_ENFORCED LIMIT 1';
            List<SObject> rows = Database.query(query);
            if (!rows.isEmpty()) {
                docRecord = rows[0];
            }
        }
        String resolvedIso = DxCurrencyFormat.resolveEffectiveCurrency(settings, docRecord, null, true);
        currencySourceIsoCache.put(cacheKey, resolvedIso);
        return resolvedIso;
    }

    /**
     * @description Formats a currency value for Related Objects sections when template currency settings exist.
     */
    public static String formatSectionCurrencyAmount(
        Decimal amount,
        String isoCode,
        Integer sectionScale,
        DxCurrencyFormat.CurrencySettings settings,
        Boolean isMixed
    ) {
        if (amount == null || settings == null) {
            return null;
        }
        String effectiveIso = String.isBlank(isoCode) ? UserInfo.getDefaultCurrency() : isoCode.trim().toUpperCase();
        Integer effectiveScale = DxCurrencyFormat.decimals(effectiveIso, sectionScale);
        String style = isMixed ? 'code' : settings.style;
        String prefix = DxCurrencyFormat.prefixForStyle(effectiveIso, style);
        return DxCurrencyFormat.formatAmount(amount, prefix, effectiveScale);
    }

    /**
     * @description Formats sorted mixed-currency total lines for Related Objects sections.
     */
    public static List<String> formatSectionMixedTotalLines(
        Map<String, Decimal> perCurrencyTotals,
        Integer sectionScale,
        DxCurrencyFormat.CurrencySettings settings
    ) {
        if (settings == null) {
            return formatMixedTotalLines(perCurrencyTotals, sectionScale);
        }
        List<String> lines = new List<String>();
        if (perCurrencyTotals == null || perCurrencyTotals.isEmpty()) {
            return lines;
        }
        List<String> codes = new List<String>(perCurrencyTotals.keySet());
        codes.sort();
        for (String code : codes) {
            Decimal total = perCurrencyTotals.get(code);
            if (total != null) {
                lines.add(formatSectionCurrencyAmount(total, code, sectionScale, settings, true));
            }
        }
        return lines;
    }

    /**
     * @description Resolves the first non-blank single-currency ISO code across queried child rows for a currency field.
     */
    public static String resolveSingleListCurrencyIso(
        List<SObject> records,
        String fieldStr,
        DxCurrencyFormat.CurrencySettings settings,
        String resolvedDocIso
    ) {
        return resolveSingleListCurrencyIso(records, fieldStr, settings, resolvedDocIso, null);
    }

    public static String resolveSingleListCurrencyIso(
        List<SObject> records,
        String fieldStr,
        DxCurrencyFormat.CurrencySettings settings,
        String resolvedDocIso,
        Id parentRecordId
    ) {
        if (settings != null && !DxCurrencyFormat.isMultiCurrency() && String.isNotBlank(resolvedDocIso)) {
            return resolvedDocIso;
        }
        if (records != null && !records.isEmpty() && String.isNotBlank(fieldStr)) {
            for (SObject rec : records) {
                SObject owner = resolveOwnerRecord(rec, fieldStr);
                if (owner != null) {
                    return DxCurrencyFormat.currencyOf(owner);
                }
            }
        }
        if (settings != null && DxCurrencyFormat.isMultiCurrency() && parentRecordId != null) {
            return resolveParentCurrencyIso(parentRecordId);
        }
        return DxCurrencyFormat.defaultCurrency();
    }

    /**
     * @description Resolves the single-currency ISO code for each currency total field, querying the parent record's
     *              CurrencyIsoCode once when multi-currency settings exist and the list has no rows.
     */
    public static Map<String, String> resolveSingleListCurrencies(
        List<SObject> records,
        Set<String> totalFields,
        Map<String, String> fieldNameType,
        DxCurrencyFormat.CurrencySettings settings,
        String resolvedDocIso,
        Id parentRecordId
    ) {
        Map<String, String> isoByField = new Map<String, String>();
        if (totalFields == null || totalFields.isEmpty() || fieldNameType == null) {
            return isoByField;
        }
        String emptyParentIso;
        for (String totalField : totalFields) {
            if (!'CURRENCY'.equalsIgnoreCase(fieldNameType.get(totalField))) {
                continue;
            }
            if ((records == null || records.isEmpty()) && settings != null && DxCurrencyFormat.isMultiCurrency() && parentRecordId != null) {
                if (emptyParentIso == null) {
                    emptyParentIso = resolveParentCurrencyIso(parentRecordId);
                }
                isoByField.put(totalField, emptyParentIso);
            } else {
                isoByField.put(totalField, resolveSingleListCurrencyIso(records, totalField, settings, resolvedDocIso, parentRecordId));
            }
        }
        return isoByField;
    }

    private static String resolveParentCurrencyIso(Id parentRecordId) {
        if (parentRecordId == null) {
            return DxCurrencyFormat.defaultCurrency();
        }
        if (UserInfo.isMultiCurrencyOrganization()) {
            Schema.DescribeSObjectResult parentDescribe = parentRecordId.getSObjectType().getDescribe();
            if (hasAccessibleCurrencyIsoCode(parentDescribe)) {
                List<SObject> parents = Database.query(
                    'SELECT CurrencyIsoCode FROM ' + String.escapeSingleQuotes(parentDescribe.getName())
                    + ' WHERE Id = :parentRecordId WITH SECURITY_ENFORCED LIMIT 1'
                );
                if (!parents.isEmpty()) {
                    return DxCurrencyFormat.currencyOf(parents[0]);
                }
            }
        }
        return DxCurrencyFormat.currencyOf(parentRecordId.getSObjectType().newSObject(parentRecordId));
    } 

    /* Function that returns the HTML Version of the Related Object section content */
    public static string getSectionDataAsHTML(String recordid,String templatesectionid)  {
        ROHtmlContent = '<tbody>'; // every list starts empty, or it would repeat the lists made before it in this transaction
        relatedObjectSectionID = templatesectionid;                
        List<sObject> relatedObjectQueriedRecords = new List<sObject>();

        try {
            Document_Template_Section__c relatedObjectSection = [select id,Section_Content__c,Section_Details__c from Document_Template_Section__c where id=:templatesectionid WITH SECURITY_ENFORCED];
            if (String.isBlank(relatedObjectSection.Section_Content__c)) {
                return ''; // never set up: nothing to print, and not a failed document
            }
            DxCurrencyFormat.CurrencySettings currencySettings = DxCurrencyFormat.parseSettings(
                DxCurrencyFormat.loadSettingsJson(relatedObjectSection.Id)
            );
            String resolvedDocIso = resolveSectionCurrencyIso(currencySettings, recordid);
            Map<string,Object> contentAndStylingMap = (Map<string,Object>)JSON.deserializeUntyped(relatedObjectSection.Section_Content__c);
            Map<String, Object> sectionDetails = String.isBlank(relatedObjectSection.Section_Details__c)
                ? new Map<String, Object>()
                : (Map<String, Object>) JSON.deserializeUntyped(relatedObjectSection.Section_Details__c);

            /* Object and Fields for Query Formation */
            String relatedObjectAPIName = String.valueof(contentAndStylingMap.get('mainChildObject'));   
            String relatedObjectFieldNameToGroupRecords = String.valueof(contentAndStylingMap.get('grouping'));                     
            List<Object> selectedFieldAsHeaderAPIList = (List<Object>) contentAndStylingMap.get('tablelistValues');
            List<Object> selectedFieldsAsHeaderLabelList = (List<Object>) contentAndStylingMap.get('tablelistLabels');

            /* "Where" Condition - from filtering option of Template Builder */
            String whereClauseinQuery = '';
            if(contentAndStylingMap.get('whereClause')!='' && contentAndStylingMap.get('whereClause')!=null &&  contentAndStylingMap.get('whereClause')!='()')  {
                whereClauseinQuery = ' AND ' + (String) contentAndStylingMap.get('whereClause');
            }

            /* Serial Number to display on the Table */
            Integer tableSerialNumber = 1;

            /* Subtotal and Total Fields for Calculation */
            List<Object> subTotFieldNames = (List<Object>) contentAndStylingMap.get('subTotal');
            if (subTotFieldNames == null) {
                subTotFieldNames = new List<Object>();
            }

            /* Styling Options given for the user from Template Builder */
            dateFormat = (String) contentAndStylingMap.get('dateFormat');
            timeFormat = (String) contentAndStylingMap.get('timeFormat');
            numberFormat = (String) contentAndStylingMap.get('numberFormat');
            currencyFormat = (String) contentAndStylingMap.get('currencyFormat');
            Boolean ROSectionInNewPage = (Boolean) contentAndStylingMap.get('newPage');
            Boolean displaySerialNumber = (Boolean) contentAndStylingMap.get('SerialNumber');

            /* Inline Styles for SubTotal and GrandTotal */
            String subTotalTDTextColor;
            String subTotalTDbackground;
            String grandTotalTDTextColor;
            String grandTotalTDbackground;
            
            /* Html Inline style for Category <td> */
            Map<String,Object> tableStyleList = (Map<String,Object>) contentAndStylingMap.get('style');  
            Map<String,Object> categoryStyleAttributes = (Map<String,Object>) tableStyleList.get('category');
            String categoryInlineStyle = 'border: 1px solid black ; background-color:' + categoryStyleAttributes.get('backgroundColor') + '; color:'+ categoryStyleAttributes.get('fontcolor') +'; font-size:' + categoryStyleAttributes.get('fontsize') + '; font-family:'+ categoryStyleAttributes.get('fontfamily') + ';' ;
            Integer dataColSpanForCategory = (displaySerialNumber) ? selectedFieldsAsHeaderLabelList.size()+1 : selectedFieldsAsHeaderLabelList.size();       
            
            /* fieldlist String preparation for Querying */
            List<string> fieldsList= new List<string> ();
            for(Object rec: selectedFieldAsHeaderAPIList)  {
                fieldsList.add(String.valueOf(rec));
            }
            String fieldString = string.join(fieldsList,','); 

            /* Map that contains field(Key) - field type (value)*/
            Map<String,String> fieldNameType = getObjectFieldTypeMap(relatedObjectAPIName, fieldsList);

            /*Chart Styles*/
            Boolean displayChart = (Boolean) contentAndStylingMap.get('displayChart');
            Boolean displayChartInNewPage = (Boolean) contentAndStylingMap.get('chartNewPage');
            String barChartColor = (String) contentAndStylingMap.get('chartBarColor');
            String chartLabel = (String) contentAndStylingMap.get('chartLabel');
            String chartYAxis = (String) contentAndStylingMap.get('selGraphvalue');
            Map<String,Map<String,Decimal>> categorySeriesTotals = new Map<String,Map<String,Decimal>>();
			
            /* Fields selected to calculate the Total and Sub Total */
            currencyFieldTotals = new Map<String,Decimal> {};
            Map<String, Map<String, Decimal>> mixedCurrencyFieldTotals = new Map<String, Map<String, Decimal>>();
            Map<String, Map<String, Decimal>> mixedCurrencyFieldSubTotals = new Map<String, Map<String, Decimal>>();
            for(Object currTempField : subTotFieldNames) {
                String totalField = (String) currTempField;
                currencyFieldTotals.put(totalField, 0);
                if ('CURRENCY'.equalsIgnoreCase(fieldNameType.get(totalField))) {
                    mixedCurrencyFieldTotals.put(totalField, new Map<String, Decimal>());
                    mixedCurrencyFieldSubTotals.put(totalField, new Map<String, Decimal>());
                }
            }
            currencyFieldSubTotals = currencyFieldTotals.clone();
            Set<String> extraCurrencyFields = currencyQueryFields(relatedObjectAPIName, fieldsList, fieldNameType);
            Integer currencyScale = parseScale(currencyFormat);
            Boolean isMixedList = false;
            Map<String, String> singleIsoByField = new Map<String, String>();
            
            String securityEnforced=' WITH SECURITY_ENFORCED';
            /*grouping field was selected*/
            if(relatedObjectFieldNameToGroupRecords!=null && relatedObjectFieldNameToGroupRecords!='') {
                
                Set<String> fieldStringSet = new Set<String>();
                for(String field : fieldsList)    {
                    fieldStringSet.add(field.tolowercase());
                }
                fieldStringSet.add(relatedObjectFieldNameToGroupRecords.tolowercase());
                fieldStringSet.addAll(extraCurrencyFields);
                String fieldStringquery = String.join(new List<String>(fieldStringSet), ', ');             
                String recordsQuery = 'select '+String.escapeSingleQuotes(fieldStringquery)+' from '+String.escapeSingleQuotes(relatedObjectAPIName)+' where '+String.escapeSingleQuotes(string.valueof(contentAndStylingMap.get('childLookupfieldAPIname')))+'='+'\''+String.escapeSingleQuotes(recordid)+'\''+' '+ whereClauseinQuery+' '+String.escapeSingleQuotes(securityEnforced)+' order by '+String.escapeSingleQuotes(relatedObjectFieldNameToGroupRecords)+' asc nulls last';
                relatedObjectQueriedRecords = Database.query(recordsQuery);
                if (relatedObjectQueriedRecords.isEmpty()) { DxMergeCollector.recordEmptyList(relatedObjectSection.Id, null); }   // pre-flight only
                isMixedList = detectMixedCurrencies(relatedObjectQueriedRecords, fieldsList, fieldNameType);
                singleIsoByField = resolveSingleListCurrencies(
                    relatedObjectQueriedRecords,
                    currencyFieldTotals.keySet(),
                    fieldNameType,
                    currencySettings,
                    resolvedDocIso,
                    String.isBlank(recordid) ? null : (Id) recordid
                );
                
                String ptrfield = (String) relatedObjectFieldNameToGroupRecords;  
                Map<Object, List<SObject>> recordCategoryMap = new Map<Object, List<SObject>>();
                
                for(Sobject ptrRecord : relatedObjectQueriedRecords)  {
                    Map<String, Object> maprec = (Map<String, Object>) JSON.deserializeUntyped(JSON.serialize(ptrRecord));

                    if(!recordCategoryMap.containsKey(ptrRecord.get(ptrfield)) && ptrRecord.get(ptrfield)!=null)  {
                        List<SObject> recordList = new  List<SObject>();
                        recordList.add(ptrRecord);
                        recordCategoryMap.put(ptrRecord.get(ptrfield),recordList);
                    }
                    else if(recordCategoryMap.containsKey(ptrRecord.get(ptrfield)) && ptrRecord.get(ptrfield)!=null)  {
                        List<SObject> recordList= recordCategoryMap.get(ptrRecord.get(ptrfield));
                        recordList.add(ptrRecord); 
                        recordCategoryMap.put(ptrRecord.get(ptrfield),recordList);
                    }
                    else {
                        if(recordCategoryMap.containsKey('Others'))  {
                            List<SObject> recordList= recordCategoryMap.get('Others');
                            recordList.add(ptrRecord); 
                            recordCategoryMap.put('Others',recordList); 
                        }
                        else {
                            List<SObject> recordList = new  List<SObject>();
                            recordList.add(ptrRecord);
                            recordCategoryMap.put('Others',recordList);
                        }
                    }
                }      
                Boolean firstTDblock ;

                for(Object key: recordCategoryMap.keyset())  {
                    ROHtmlContent = ROHtmlContent + '<tr> <td  colspan=\"'+ dataColSpanForCategory +'\" scope="col" Style = \"'+ categoryInlineStyle + '\">' + String.valueOf(key).toUpperCase() + '</td> </tr> ';
                                        
                    String ptrKey = (String) key;
                    List<Object> recordListofKey = recordCategoryMap.get(ptrKey);
                    tableSerialNumber = 1;

                    Integer count = recordListofKey.size();
                    for(Integer i=0; i<count; i++)  {
                        Sobject currRecord = (Sobject) recordListofKey[i];
                        ROHtmlContent += '<tr>';
                        if(displaySerialNumber)  {
                            ROHtmlContent = ROHtmlContent + '<td scope="col" style="border: 1px solid black; text-align: center;">' + tableSerialNumber  + '</td>';
                        }
                        dataFetchFromCurrentRecord(selectedFieldAsHeaderAPIList, currRecord, fieldNameType, isMixedList, currencyScale, mixedCurrencyFieldTotals, mixedCurrencyFieldSubTotals, currencySettings, resolvedDocIso);
                        ROHtmlContent += '</tr>';
                        tableSerialNumber+=1; 
                    }                 
                    
                    firstTDblock = displaySerialNumber;
                    if(currencyFieldTotals.size() > 0) {
                        ROHtmlContent += '<tr>';
                        ROHtmlContent = ROHtmlContent + '<td colspan="1" scope="col" style="border: 1px solid black; background-color:#0077b6 ; color: white; border-right-style: none; font-size: 12px">Sub Total</td>';
                        for(Object ptrFieldSubTotal : selectedFieldAsHeaderAPIList) {
                            String fieldKey = (String) ptrFieldSubTotal;
                            if(currencyFieldTotals.containsKey(fieldKey) && subTotFieldNames.contains(ptrFieldSubTotal)) {
                                ROHtmlContent += formatTotalCell(
                                    fieldKey,
                                    'border: 1px solid black; color:#ffffff; background-color:#0077b6; text-align: center; border-right-style:none; border-left-style:none;',
                                    isMixedList,
                                    mixedCurrencyFieldSubTotals,
                                    currencyFieldSubTotals,
                                    fieldNameType,
                                    singleIsoByField,
                                    currencyScale,
                                    currencySettings
                                );
                            }
                            else {
                                if(firstTDblock)  {
                                    ROHtmlContent += '<td colspan="1" scope="col" style="border: 1px solid black; background-color:#0077b6 ;border-right-style: none;border-left-style:none;\"> </td>';
                                }                                
                                firstTDblock = true;
                            }
                        }
                        ROHtmlContent += '</tr>';
                    }
                    categorySeriesTotals.put(String.valueOf(key), currencyFieldSubTotals.clone());
                    
                    /*Resetting the Subtotals to zero for next Category Sub-Total Calculation*/
                    for(String currTempField : currencyFieldTotals.keySet())  {
                        currencyFieldSubTotals.put(currTempField,0);
                    }
                    for(String mixedKey : mixedCurrencyFieldSubTotals.keySet()) {
                        mixedCurrencyFieldSubTotals.put(mixedKey, new Map<String, Decimal>());
                    }
                }
                
                firstTDblock = displaySerialNumber;
                if(currencyFieldTotals.size() > 0)  {
                    ROHtmlContent += '<tr>';
                    ROHtmlContent += '<td colspan="1" scope="col" style="border: 1px solid black; background-color:#03045e ; color: white; border-right-style: none; font-size: 12px">Grand Total</td>';
                    
                    for(Object ptrFieldTotal : selectedFieldAsHeaderAPIList) {
                        String fieldKey = (String) ptrFieldTotal;
                        if(currencyFieldTotals.containsKey(fieldKey) && subTotFieldNames.contains(ptrFieldTotal)) {
                            ROHtmlContent += formatTotalCell(
                                fieldKey,
                                'border: 1px solid black; color:#ffffff; background-color:#03045e; border-right-style:none; text-align: center; border-left-style:none;',
                                isMixedList,
                                mixedCurrencyFieldTotals,
                                currencyFieldTotals,
                                fieldNameType,
                                singleIsoByField,
                                currencyScale,
                                currencySettings
                            );
                        }
                        else {
                            if(firstTDblock)  {
                                ROHtmlContent += '<td colspan="1" scope="col" style="border: 1px solid black; background-color:#03045e ;border-right-style: none;border-left-style:none;\"> </td>';
                            }
                            firstTDblock = true;
                        }
                    }
                    ROHtmlContent += '</tr>';
                }
            }

            /*No Grouping field was selected*/
            else {
                Set<String> fieldStringSet = new Set<String>();
                for(String field : fieldsList) {
                    fieldStringSet.add(field.toLowerCase());
                }
                fieldStringSet.addAll(extraCurrencyFields);
                String fieldStringquery = String.join(new List<String>(fieldStringSet), ', ');
                String recordsQuery = 'select '+String.escapeSingleQuotes(fieldStringquery)+' from '+String.escapeSingleQuotes(relatedObjectAPIName)+' where '+String.escapeSingleQuotes(string.valueof(contentAndStylingMap.get('childLookupfieldAPIname')))+'='+'\''+String.escapeSingleQuotes(recordid)+'\''+' '+ whereClauseinQuery +' '+String.escapeSingleQuotes(securityEnforced);
                relatedObjectQueriedRecords = Database.query(recordsQuery);
                isMixedList = detectMixedCurrencies(relatedObjectQueriedRecords, fieldsList, fieldNameType);
                singleIsoByField = resolveSingleListCurrencies(
                    relatedObjectQueriedRecords,
                    currencyFieldTotals.keySet(),
                    fieldNameType,
                    currencySettings,
                    resolvedDocIso,
                    String.isBlank(recordid) ? null : (Id) recordid
                );

                for(Sobject currRecord: relatedObjectQueriedRecords) {
                    ROHtmlContent += '<tr>';
                    if(displaySerialNumber)  {
                        ROHtmlContent = ROHtmlContent + '<td scope="col" style="border: 1px solid black; text-align: center;">' + tableSerialNumber  + '</td>';
                    }
                    Map<String, Object> maprec = (Map<String, Object>) JSON.deserializeUntyped(JSON.serialize(currRecord));  
                    dataFetchFromCurrentRecord(selectedFieldAsHeaderAPIList, currRecord, fieldNameType, isMixedList, currencyScale, mixedCurrencyFieldTotals, mixedCurrencyFieldSubTotals, currencySettings, resolvedDocIso);                  
                    ROHtmlContent += '</tr>';
                    tableSerialNumber += 1;
                }

                /*Adding GrandTotals to WrapperList*/
                Boolean firstTDblock = displaySerialNumber;
                if(currencyFieldTotals.size() > 0)  {
                    ROHtmlContent += '<tr>';
                    ROHtmlContent += '<td colspan="1" scope="col" style="border: 1px solid black; background-color:#03045e ; color: white; border-right-style: none; font-size: 12px">Grand Total</td>';
                    for(Object ptrFieldTotal : selectedFieldAsHeaderAPIList) {
                        String fieldKey = (String) ptrFieldTotal;
                        if(currencyFieldTotals.containsKey(fieldKey) && subTotFieldNames.contains(ptrFieldTotal)) {
                            ROHtmlContent += formatTotalCell(
                                fieldKey,
                                'border: 1px solid black; color:#ffffff; background-color:#03045e; border-right-style:none; border-left-style:none;',
                                isMixedList,
                                mixedCurrencyFieldTotals,
                                currencyFieldTotals,
                                fieldNameType,
                                singleIsoByField,
                                currencyScale,
                                currencySettings
                            );
                        }
                        else {
                            if(firstTDblock)  {
                                ROHtmlContent += '<td colspan="1" scope="col" style="border: 1px solid black; background-color:#03045e ;border-right-style: none;border-left-style:none;\"> </td>';
                            }                            
                            firstTDblock = true;
                        }
                    }
                    ROHtmlContent += '</tr>';  
                }              
            }
            ROHtmlContent += '</tbody>';
            ROHtmlContent = withDataFont(ROHtmlContent, (String) categoryStyleAttributes.get('fontfamily'));

            /* Render the same table-based chart contract used by dynamic Table sections. */
            if(displayChart && !categorySeriesTotals.isEmpty() && String.isNotBlank(chartYAxis)){
                Map<String, Object> chartSpec = sectionDetails.get('dxChartV1') instanceof Map<String, Object>
                    ? (Map<String, Object>) sectionDetails.get('dxChartV1')
                    : new Map<String, Object>();
                Boolean useLegacySpec = String.valueOf(chartSpec.get('enabled')) != 'true';
                if (useLegacySpec) { // also when a section saved with the old chart tick has no chart settings at all
                    chartSpec = new Map<String, Object>{
                        'version' => 1,
                        'enabled' => true,
                        'type' => 'verticalBar',
                        'title' => String.isBlank(chartLabel) ? 'Chart' : chartLabel,
                        'showValueLabels' => true,
                        'showLegend' => false,
                        'series' => new List<Object>{
                            new Map<String, Object>{ 'field' => chartYAxis, 'label' => chartYAxis, 'color' => barChartColor }
                        }
                    };
                }
                List<String> headerLabels = new List<String>();
                if (selectedFieldsAsHeaderLabelList != null) {
                    for (Object lbl : selectedFieldsAsHeaderLabelList) {
                        headerLabels.add(String.valueOf(lbl));
                    }
                }
                Boolean chartCurrencySeries = hasCurrencyChartSeries(chartSpec, chartYAxis, relatedObjectAPIName, fieldsList, headerLabels, fieldNameType);
                if (isMixedList && chartCurrencySeries) {
                    DxCurrencyFormat.addWarning('Mixed currencies in chart rows; chart omitted.');
                } else {
                    Boolean roundZeroDecimals = false;
                    if (currencySettings != null && chartCurrencySeries) {
                        String chartField = resolveFirstChartSeriesField(chartSpec, chartYAxis);
                        String chartIso = resolveSingleListCurrencyIso(relatedObjectQueriedRecords, chartField, currencySettings, resolvedDocIso, String.isBlank(recordid) ? null : (Id) recordid);
                        chartSpec.put('currencySymbol', DxCurrencyFormat.prefixForStyle(chartIso, currencySettings.style));
                        roundZeroDecimals = DxCurrencyFormat.decimals(chartIso, 2) == 0;
                    }
                    List<String> categories = new List<String>(categorySeriesTotals.keySet());
                    categories.sort();
                    List<PdfChartRenderer.Point> points = new List<PdfChartRenderer.Point>();
                    for (String category : categories) {
                        Map<String, Decimal> pointValues = categorySeriesTotals.get(category);
                        if (roundZeroDecimals) {
                            pointValues = roundCurrencyChartValues(pointValues, relatedObjectAPIName, fieldsList, headerLabels, fieldNameType);
                        }
                        points.add(new PdfChartRenderer.Point(category, pointValues));
                    }
                    String chart = PdfChartRenderer.render(chartSpec, points,
                        chartSpec.containsKey('pageBreak') ? Boolean.valueOf(String.valueOf(chartSpec.get('pageBreak'))) : displayChartInNewPage);
                    // like the Generate PDF screen, the chart text follows the table header's font
                    Map<String,Object> headerStyle = (Map<String,Object>) tableStyleList.get('header');
                    chart = withDataFont(chart, headerStyle == null ? null : (String) headerStyle.get('fontfamily'));
                    ROHtmlContent += chart;
                }
            }
            
            return ROHtmlContent;
        }
        catch(Exception ex) {
            sectionFailure = 'A related list could not be generated: ' + ex.getMessage();
            LogHandler.createLog((Id) templatesectionid,'ROsectionAutomationController.getsectionData()','Template Id- '+ relatedObjectSectionID + ' ' + ex.getLineNumber() + ex.getStackTraceString() + ex.getCause(),ex.getMessage(),'Exception');   
        }
        return '';
    }
    
    // The Generate PDF screen prints rows and totals in the category font. Without it these cells fall back to Times in the PDF.
    @TestVisible
    private static String withDataFont(String rows, String family) {
        if (String.isBlank(family) || !Pattern.matches('[A-Za-z0-9 ,\'-]+', family)) {
            return rows;
        }
        // One cell tag at a time: a pattern over the whole table fails with "Regex too complicated" from a few hundred rows.
        List<String> parts = new List<String>();
        Integer done = 0;
        Integer start = rows.indexOf('<td');
        while (start != -1) {
            Integer close = rows.indexOf('>', start);
            if (close == -1) {
                break;
            }
            String tag = rows.substring(start, close + 1);
            tag = tag.replaceFirst('(?i)(<td\\b[^>]*?\\sstyle\\s*=\\s*")', '$1font-family: ' + family + '; ');
            // a cell without a style of its own needs one, the print engine does not hand the font down from the table
            tag = tag.replaceFirst('(?i)<td(?![^>]*\\sstyle\\s*=)(?=[\\s>])', '<td style="font-family: ' + family + '"');
            parts.add(rows.substring(done, start));
            parts.add(tag);
            done = close + 1;
            start = rows.indexOf('<td', done);
        }
        parts.add(rows.substring(done));
        return String.join(parts, '');
    }

    /* Function that formulates each Object's Field and Type */
    public static Map<String,String> getObjectFieldTypeMap(String objName, List<String> fieldList)  {
        Map<String,String> fieldNameType = new Map<String,String>();
        try {
            Map<String, Schema.SObjectType> schemaMap = Schema.getGlobalDescribe();
            Schema.SObjectType leadSchema = schemaMap.get(objName);
            Map<String, Schema.SObjectField> fieldMap = leadSchema.getDescribe().fields.getMap();
            for (String selfield: fieldList) {
                if(selfield.contains('.'))  {
                    List<String> tempfield = selfield.split('\\.');
                    String firstSegment = tempfield[0];
                    String targetObj = firstSegment.toLowerCase().endsWith('__r')
                        ? getReferenceObjectAPIName(objName, firstSegment.substring(0, firstSegment.length() - 3) + '__c')
                        : referencedObjectOfRelationship(fieldMap, firstSegment);
                    tempfield.remove(0);
                    String remainingPath = String.join(tempfield, '.');
                    Map<String,String> FieldnameTypeLookup = getObjectFieldTypeMap(targetObj, new List<String>{ remainingPath });
                    fieldNameType.put(selfield, FieldnameTypeLookup.get(remainingPath));
                }
                else {
                    Schema.SObjectField directField = fieldMap.get(selfield);
                    if (directField != null) {
                        fieldNameType.put(selfield, String.valueOf(directField.getDescribe().getType()));
                    }
                }
            }
        }
        catch(Exception ex) {
            LogHandler.createLog((Id) null,'ROsectionAutomationController.getObjectFieldTypeMap()','Template Id- '+ relatedObjectSectionID + ' ' + ex.getLineNumber() + ex.getStackTraceString() + ex.getCause(),ex.getMessage(),'Exception');   
        }
        return fieldNameType;
    }
    
    // The object a standard relationship name points to (Opportunity "Account" -> Account). Owner, CreatedBy and the like point to User.
    public static String referencedObjectOfRelationship(Map<String, Schema.SObjectField> fieldMap, String relationshipName) {
        for (Schema.SObjectField field : fieldMap.values()) {
            Schema.DescribeFieldResult described = field.getDescribe();
            if (described.getRelationshipName() == relationshipName && !described.getReferenceTo().isEmpty()) {
                return described.getReferenceTo()[0].getDescribe().getName();
            }
        }
        return 'User';
    }

    public static string getReferenceObjectAPIName(String fromObjName, String lkpField)  {
        try {            
            Schema.DescribeFieldResult scehmaMap = Schema.getGlobalDescribe().get(fromObjName).getDescribe().fields.getMap().get(lkpField).getDescribe();
            for(Schema.SObjectType reference : scehmaMap.getReferenceTo()) {
                return reference.getDescribe().getName();
            }
        }
        catch(Exception ex)  {
            LogHandler.createLog((Id) null,'ROsectionAutomationController.getReferenceObjectAPIName()','Template Id- '+ relatedObjectSectionID + ' ' + ex.getLineNumber() + ex.getStackTraceString() + ex.getCause(),ex.getMessage(),'Exception');
        }
        return '';
    } 
    
    public static void dataFetchFromCurrentRecord(List<Object> selectedFieldAsHeaderAPIList, Sobject currRecord, Map<String,String> fieldNameType)  {
        dataFetchFromCurrentRecord(selectedFieldAsHeaderAPIList, currRecord, fieldNameType, false, parseScale(currencyFormat), null, null, null, null);
    }

    private static void dataFetchFromCurrentRecord(
        List<Object> selectedFieldAsHeaderAPIList,
        Sobject currRecord,
        Map<String,String> fieldNameType,
        Boolean isMixedList,
        Integer currencyScale,
        Map<String, Map<String, Decimal>> mixedTotals,
        Map<String, Map<String, Decimal>> mixedSubTotals,
        DxCurrencyFormat.CurrencySettings currencySettings,
        String resolvedDocIso
    )  {
        TransactionLog__c[] logList = new TransactionLog__c[] {};
        // The cells of the row are joined once at the end: appending every cell to the growing table text made long tables very slow.
        List<String> rowCells = new List<String>();
        try{
            // The record as a map, once for the row (it was rebuilt for every cell, which is most of the time of a long table).
            Map<String, Object> currRecordLkpData = (Map<String, Object>) JSON.deserializeUntyped(JSON.serialize(currRecord));
            for(Object field : selectedFieldAsHeaderAPIList) {
                Object recVal;   
                String fieldStr = (String) field;
                String fieldTypeAsText = (fieldNameType.containsKey(fieldStr) && fieldNameType.get(fieldStr) != null) ? ((String) fieldNameType.get(fieldStr)).toUpperCase() : 'STRING'; // a field whose type could not be found prints as text

                if (isMixedList && fieldTypeAsText == 'CURRENCY') {
                    SObject ownerRecord = resolveOwnerRecord(currRecord, fieldStr);
                    Object rawCurrencyVal = ownerRecord == null ? null : ownerRecord.get(leafFieldName(fieldStr));
                    if (rawCurrencyVal == null) {
                        rowCells.add('<td scope="col" width="70px" style="border: 1px solid black; text-align: center;"> </td>');
                    } else {
                        Decimal numVal = toDecimal(rawCurrencyVal);
                        String isoCode = DxCurrencyFormat.currencyOf(ownerRecord);
                        addMixedTotal(mixedTotals, fieldStr, isoCode, numVal);
                        addMixedTotal(mixedSubTotals, fieldStr, isoCode, numVal);
                        String mixedText = currencySettings != null
                            ? formatSectionCurrencyAmount(numVal, isoCode, currencyScale, currencySettings, true)
                            : formatMixedCurrencyValue(isoCode, numVal, currencyScale);
                        rowCells.add('<td scope="col" width="' + amountWidth(mixedText) + '" style="border: 1px solid black; text-align: center; white-space: nowrap;">' + mixedText + '</td>');
                    }
                    continue;
                }
                
                if(fieldStr.contains('__r')) {
                    List<String> lkpFieldSplit = fieldStr.split('\\.');
                    Map<String, Object> childLkpData = resolveLookupMap(currRecordLkpData, lkpFieldSplit);
                    if(childLkpData != null) {	
                        recVal = childLkpData.get(lkpFieldSplit[lkpFieldSplit.size() - 1]);
                        
                        if(currencyFieldTotals.containsKey(fieldStr))  {
                            if(recVal == null) {recVal = 0;}
                            
                            Decimal tempValueTotal = currencyFieldTotals.get(fieldStr) + (Decimal) recVal;
                            currencyFieldTotals.put(fieldStr, tempValueTotal);
                            
                            Decimal tempValueSubTotal = currencyFieldSubTotals.get(fieldStr) + (Decimal) recVal;
                            currencyFieldSubTotals.put(fieldStr, tempValueSubTotal);
                        } 
                    }
                    else {
                        recVal = ' ';
                    }
                }
                else if(!fieldStr.contains('__r') && fieldStr.contains('.'))  {
                    List<String> lkpFieldSplit = fieldStr.split('\\.');
                    Map<String, Object> childLkpData = resolveLookupMap(currRecordLkpData, lkpFieldSplit);
                    recVal = childLkpData == null ? null : childLkpData.get(lkpFieldSplit[lkpFieldSplit.size() - 1]);
                    
                    if(currencyFieldTotals.containsKey(fieldStr)) {
                        if(recVal == null) {recVal = 0;}
                        
                        Decimal tempValueTotal = currencyFieldTotals.get(fieldStr) + (Decimal) recVal;
                        currencyFieldTotals.put(fieldStr, tempValueTotal);
                        
                        Decimal tempValueSubTotal = currencyFieldSubTotals.get(fieldStr) + (Decimal) recVal;
                        currencyFieldSubTotals.put(fieldStr, tempValueSubTotal);
                    }
                }
                else {
                    recVal = currRecord.get(fieldStr);
                    if(currencyFieldTotals.containsKey(fieldStr))  {
                        if(recVal == null) {recVal = 0;}
                        
                        Decimal tempValueTotal = currencyFieldTotals.get(fieldStr) + (Decimal) recVal;
                        currencyFieldTotals.put(fieldStr, tempValueTotal);
                        
                        Decimal tempValueSubTotal = currencyFieldSubTotals.get(fieldStr) + (Decimal) recVal;
                        currencyFieldSubTotals.put(fieldStr, tempValueSubTotal);
                    } 
                }
                String cellTDwidth = '70px';

                if(recVal!=null){
                    String returnedFormattedValue = String.valueOf(recVal);
                    Boolean nowrapCell = false;
                    cellTDwidth = (fieldTypeAsText == 'BOOLEAN') ? '30px' : '70px';

                    if(fieldTypeAsText == 'DATETIME') {
                        List<String> dateList = returnedFormattedValue.split(' ')[0].split('-');
                        String timeStr = returnedFormattedValue.split(' ')[1];
                        returnedFormattedValue = handleDateTimeFormatAsSelectedbyUser(dateList,timeStr,-1);
                    }
                    else if (fieldTypeAsText == 'TIME') {
                        String timeStr = returnedFormattedValue.split('\\.')[0];
                        returnedFormattedValue = handleDateTimeFormatAsSelectedbyUser(null,timeStr,0);
                    }
                    else if (fieldTypeAsText == 'DATE') {
                        List<String> dateList = returnedFormattedValue.split(' ')[0].split('-');
                        returnedFormattedValue = handleDateTimeFormatAsSelectedbyUser(dateList,null,0);
                    }
                    else if (fieldTypeAsText == 'NUMBER') {
                        returnedFormattedValue = String.valueOf(handleCurrencyNumberFormat(returnedFormattedValue, numberFormat));
                        cellTDwidth = '30px';
                    }
                    else if (fieldTypeAsText == 'CURRENCY') {
                        if (currencySettings != null && String.isNotBlank(returnedFormattedValue)) {
                            String effectiveIso = (!DxCurrencyFormat.isMultiCurrency() && String.isNotBlank(resolvedDocIso))
                                ? resolvedDocIso
                                : DxCurrencyFormat.currencyOf(resolveOwnerRecord(currRecord, fieldStr));
                            returnedFormattedValue = formatSectionCurrencyAmount(toDecimal(recVal), effectiveIso, currencyScale, currencySettings, false);
                            nowrapCell = String.isNotBlank(returnedFormattedValue);
                        } else {
                            returnedFormattedValue = String.valueOf(handleCurrencyNumberFormat(returnedFormattedValue, currencyFormat));
                        }
                        cellTDwidth = '30px';
                    }
                    
                    /* Check for Image and styling the TD accordingly */
                    if(returnedFormattedValue.contains('servlet.shepherd/version/download/')){
                        rowCells.add('<td scope="col" width="100px" style="border: 1px solid black; text-align: center;"> <img style="max-height:100% ; max-width:100%; height:40px; width:40px;" src= '+ returnedFormattedValue +'> </td>');
                    } else {
                        cellTDwidth = nowrapCell ? amountWidth(returnedFormattedValue) : cellTDwidth;
                        rowCells.add('<td scope="col" width=\"' + cellTDwidth +'\" style="border: 1px solid black; text-align: center;' + (nowrapCell ? ' white-space: nowrap;' : '') + '">' + returnedFormattedValue + '</td>');
                    }
                } else {
                    rowCells.add('<td scope="col" width=\"' + cellTDwidth +'\" style="border: 1px solid black; text-align: center;"> </td>');
                }                 
            }
        }
        catch(Exception ex) {
            sectionFailure = 'A related list row could not be generated: ' + ex.getMessage();
            if(errorTypeCaught==null) {
                errorTypeCaught = ex.getTypeName();
                System.debug(errorTypeCaught);
                LogHandler.createLog((Id) null,'ROsectionAutomationController.dataFetchFromCurrentRecord()','Template Id- '+ relatedObjectSectionID + ' ' + ex.getLineNumber() + ex.getStackTraceString() + ex.getCause(),ex.getMessage(),'Exception');
            }
            else if(ex.getTypeName()!=errorTypeCaught) {
                LogHandler.createLog((Id) null,'ROsectionAutomationController.dataFetchFromCurrentRecord()','Template Id- '+ relatedObjectSectionID + ' ' + ex.getLineNumber() + ex.getStackTraceString() + ex.getCause(),ex.getMessage(),'Exception');
            }
            else { // same error repeating multiple times
                System.debug('Error Type : '+ ex.getTypeName());
                System.debug('Error Message : ' + ex.getMessage());
                System.debug('Error Line Number : ' + ex.getLineNumber());
            }
        } finally {
            ROHtmlContent += String.join(rowCells, '');
        }
    }

    /** Returns SOQL CurrencyIsoCode fields (direct and parent) needed for currency columns in multi-currency orgs. */
    public static Set<String> currencyQueryFields(String baseObjName, List<String> fieldsList, Map<String, String> fieldNameType) {
        Set<String> extraFields = new Set<String>();
        if (!UserInfo.isMultiCurrencyOrganization() || String.isBlank(baseObjName) || fieldsList == null || fieldNameType == null) {
            return extraFields;
        }
        Schema.SObjectType baseType = Schema.getGlobalDescribe().get(baseObjName);
        if (baseType == null) {
            return extraFields;
        }
        Schema.DescribeSObjectResult baseDescribe = baseType.getDescribe();
        for (String fieldStr : fieldsList) {
            if (String.isBlank(fieldStr) || !'CURRENCY'.equalsIgnoreCase(fieldNameType.get(fieldStr))) {
                continue;
            }
            if (!fieldStr.contains('.')) {
                if (hasAccessibleCurrencyIsoCode(baseDescribe)) {
                    extraFields.add('currencyisocode');
                }
            } else {
                String relPath = fieldStr.substringBeforeLast('.');
                Schema.DescribeSObjectResult targetDescribe = describeRelationshipTarget(baseDescribe, relPath);
                if (targetDescribe != null && hasAccessibleCurrencyIsoCode(targetDescribe)) {
                    extraFields.add((relPath + '.CurrencyIsoCode').toLowerCase());
                }
            }
        }
        return extraFields;
    }

    private static Boolean hasAccessibleCurrencyIsoCode(Schema.DescribeSObjectResult objDescribe) {
        if (objDescribe == null) {
            return false;
        }
        Schema.SObjectField isoField = objDescribe.fields.getMap().get('currencyisocode');
        return isoField != null && isoField.getDescribe().isAccessible();
    }

    private static Schema.DescribeSObjectResult describeRelationshipTarget(Schema.DescribeSObjectResult currentDescribe, String relPath) {
        if (currentDescribe == null || String.isBlank(relPath)) {
            return null;
        }
        Schema.DescribeSObjectResult cursor = currentDescribe;
        for (String seg : relPath.split('\\.')) {
            if (cursor == null || String.isBlank(seg)) {
                return null;
            }
            Schema.DescribeFieldResult relField = findRelationshipField(cursor, seg.trim());
            if (relField == null) {
                return null;
            }
            List<Schema.SObjectType> refs = relField.getReferenceTo();
            // Polymorphic relationships (e.g., Owner, Who, What) do not expose CurrencyIsoCode in SOQL.
            if (refs == null || refs.size() != 1) {
                return null;
            }
            cursor = refs[0].getDescribe();
        }
        return cursor;
    }

    private static Schema.DescribeFieldResult findRelationshipField(Schema.DescribeSObjectResult objDescribe, String relName) {
        for (Schema.SObjectField f : objDescribe.fields.getMap().values()) {
            Schema.DescribeFieldResult dfr = f.getDescribe();
            if (dfr.getRelationshipName() != null && dfr.getRelationshipName().equalsIgnoreCase(relName)) {
                return dfr;
            }
        }
        return null;
    }

    /** Returns true when non-null currency cells in the list span more than one distinct currency code. */
    public static Boolean detectMixedCurrencies(List<SObject> records, List<String> fieldsList, Map<String, String> fieldNameType) {
        if (!UserInfo.isMultiCurrencyOrganization() || records == null || records.isEmpty() || fieldsList == null || fieldNameType == null) {
            return false;
        }
        List<String> currencyFields = new List<String>();
        for (String fieldStr : fieldsList) {
            if ('CURRENCY'.equalsIgnoreCase(fieldNameType.get(fieldStr))) {
                currencyFields.add(fieldStr);
            }
        }
        if (currencyFields.isEmpty()) {
            return false;
        }
        Set<String> isoCodes = new Set<String>();
        for (SObject rec : records) {
            for (String fieldStr : currencyFields) {
                SObject owner = resolveOwnerRecord(rec, fieldStr);
                if (owner == null) {
                    continue;
                }
                if (owner.get(leafFieldName(fieldStr)) != null) {
                    isoCodes.add(DxCurrencyFormat.currencyOf(owner));
                }
            }
        }
        return DxCurrencyFormat.isMixed(new List<String>(isoCodes));
    }

    /** Walks relationship segments on an SObject to return the record owning the terminal field. */
    public static SObject resolveOwnerRecord(SObject rootRecord, String fieldPath) {
        if (rootRecord == null || String.isBlank(fieldPath)) {
            return null;
        }
        if (!fieldPath.contains('.')) {
            return rootRecord;
        }
        List<String> parts = fieldPath.split('\\.');
        SObject cursor = rootRecord;
        for (Integer i = 0; i < parts.size() - 1; i++) {
            if (cursor == null) {
                return null;
            }
            cursor = cursor.getSObject(parts[i]);
        }
        return cursor;
    }

    /** Walks relationship segments in a JSON-deserialized record map, returning null if any parent is absent. */
    public static Map<String, Object> resolveLookupMap(Map<String, Object> rootMap, List<String> pathParts) {
        if (rootMap == null || pathParts == null || pathParts.size() < 2) {
            return null;
        }
        Map<String, Object> cursor = rootMap;
        for (Integer i = 0; i < pathParts.size() - 1; i++) {
            Object nextObj = cursor.get(pathParts[i]);
            if (!(nextObj instanceof Map<String, Object>)) {
                return null;
            }
            cursor = (Map<String, Object>) nextObj;
        }
        return cursor;
    }

    public static String leafFieldName(String fieldPath) {
        return fieldPath.contains('.') ? fieldPath.substringAfterLast('.') : fieldPath;
    }

    public static Decimal toDecimal(Object rawValue) {
        if (rawValue == null) {
            return null;
        }
        return rawValue instanceof Decimal ? (Decimal) rawValue : Decimal.valueOf(String.valueOf(rawValue));
    }

    public static Integer parseScale(String currencyFormatPattern) {
        if (String.isBlank(currencyFormatPattern)) {
            return 2;
        }
        try {
            Integer scale = Integer.valueOf(currencyFormatPattern.trim());
            return scale < 0 ? 0 : scale;
        } catch (Exception ignored) {
            return 2;
        }
    }

    public static String formatMixedCurrencyValue(String isoCode, Decimal amount, Integer scale) {
        if (amount == null) {
            return null;
        }
        String safeIso = String.isBlank(isoCode) ? UserInfo.getDefaultCurrency() : isoCode;
        // yen and other currencies without a minor unit print no decimals, whatever the section is set to
        Integer safeScale = DxCurrencyFormat.decimals(safeIso, (scale == null || scale < 0) ? 2 : scale);
        Decimal scaled = amount.setScale(safeScale, RoundingMode.HALF_UP);
        // a non-breaking space: a narrow column must not put the code and its number on separate lines
        String prefix = String.isBlank(safeIso) ? '' : safeIso + '\u00A0';
        return prefix + scaled.toPlainString();
    }

    public static void addMixedTotal(Map<String, Map<String, Decimal>> totalsByField, String fieldStr, String isoCode, Decimal amount) {
        if (totalsByField == null || !totalsByField.containsKey(fieldStr) || amount == null) {
            return;
        }
        String key = String.isBlank(isoCode) ? '' : isoCode;
        Map<String, Decimal> byIso = totalsByField.get(fieldStr);
        Decimal existing = byIso.containsKey(key) ? byIso.get(key) : 0;
        byIso.put(key, existing + amount);
    }

    public static List<String> formatMixedTotalLines(Map<String, Decimal> perCurrencyTotals, Integer scale) {
        List<String> lines = new List<String>();
        if (perCurrencyTotals == null || perCurrencyTotals.isEmpty()) {
            return lines;
        }
        List<String> codes = new List<String>(perCurrencyTotals.keySet());
        codes.sort();
        for (String code : codes) {
            Decimal total = perCurrencyTotals.get(code);
            if (total != null) {
                lines.add(formatMixedCurrencyValue(code, total, scale));
            }
        }
        return lines;
    }

    // an amount that may not wrap needs a column wide enough for it, or it runs into the next cell
    private static String amountWidth(String text) {
        return String.valueOf(Math.max(30, String.valueOf(text).length() * 7 + 12)) + 'px';
    }

    private static String formatTotalCell(
        String fieldKey,
        String stylePrefix,
        Boolean isMixedList,
        Map<String, Map<String, Decimal>> mixedTotals,
        Map<String, Decimal> scalarTotals,
        Map<String, String> fieldNameType,
        Map<String, String> singleIsoByField,
        Integer currencyScale,
        DxCurrencyFormat.CurrencySettings currencySettings
    ) {
        String cellText;
        Boolean nowrap = false;
        if (isMixedList && mixedTotals.containsKey(fieldKey)) {
            cellText = String.join(formatSectionMixedTotalLines(mixedTotals.get(fieldKey), currencyScale, currencySettings), '<br/>');
            nowrap = String.isNotBlank(cellText);
        } else if (currencySettings != null && 'CURRENCY'.equalsIgnoreCase(fieldNameType.get(fieldKey))) {
            cellText = formatSectionCurrencyAmount(scalarTotals.get(fieldKey), singleIsoByField.get(fieldKey), currencyScale, currencySettings, false);
            nowrap = String.isNotBlank(cellText);
        } else {
            cellText = String.valueOf(scalarTotals.get(fieldKey));
        }
        return '<td colspan="1" scope="col" style="' + stylePrefix + (nowrap ? ' white-space: nowrap;' : '') + '">' + cellText + '</td>';
    }

    private static Map<String, Decimal> roundCurrencyChartValues(
        Map<String, Decimal> pointValues,
        String objName,
        List<String> fieldsList,
        List<String> headerLabels,
        Map<String, String> fieldNameType
    ) {
        Map<String, Decimal> rounded = new Map<String, Decimal>();
        if (pointValues == null) {
            return rounded;
        }
        for (String key : pointValues.keySet()) {
            Decimal val = pointValues.get(key);
            if (val != null && isChartCurrencyField(key, objName, fieldsList, headerLabels, fieldNameType)) {
                val = val.setScale(0, RoundingMode.HALF_UP);
            }
            rounded.put(key, val);
        }
        return rounded;
    }

    public static Boolean isChartCurrencyField(String chartField, String objName, List<String> fieldsList, List<String> headerLabels, Map<String, String> fieldNameType) {
        if (String.isBlank(chartField)) {
            return false;
        }
        if (fieldNameType != null) {
            for (String key : fieldNameType.keySet()) {
                if (key != null && key.equalsIgnoreCase(chartField)) {
                    return 'CURRENCY'.equalsIgnoreCase(fieldNameType.get(key));
                }
            }
        }
        if (headerLabels != null && fieldsList != null && fieldNameType != null) {
            for (Integer i = 0; i < headerLabels.size() && i < fieldsList.size(); i++) {
                if (headerLabels[i] != null && headerLabels[i].equalsIgnoreCase(chartField)) {
                    return 'CURRENCY'.equalsIgnoreCase(fieldNameType.get(fieldsList[i]));
                }
            }
        }
        if (String.isBlank(objName)) {
            return false;
        }
        Map<String, String> extraTypes = getObjectFieldTypeMap(objName, new List<String>{ chartField });
        return 'CURRENCY'.equalsIgnoreCase(extraTypes.get(chartField));
    }

    private static String resolveFirstChartSeriesField(Map<String, Object> chartSpec, String chartYAxis) {
        List<Object> rawSeries = chartSpec != null && chartSpec.get('series') instanceof List<Object>
            ? (List<Object>) chartSpec.get('series')
            : new List<Object>();
        for (Object itemObj : rawSeries) {
            if (itemObj instanceof Map<String, Object>) {
                String seriesField = String.valueOf(((Map<String, Object>) itemObj).get('field'));
                if (String.isNotBlank(seriesField)) {
                    return seriesField;
                }
            }
        }
        return chartYAxis;
    }

    private static Boolean hasCurrencyChartSeries(
        Map<String, Object> chartSpec,
        String chartYAxis,
        String objName,
        List<String> fieldsList,
        List<String> headerLabels,
        Map<String, String> fieldNameType
    ) {
        List<Object> rawSeries = chartSpec != null && chartSpec.get('series') instanceof List<Object>
            ? (List<Object>) chartSpec.get('series')
            : new List<Object>();
        Boolean checkedSeries = false;
        for (Object itemObj : rawSeries) {
            if (itemObj instanceof Map<String, Object>) {
                String seriesField = String.valueOf(((Map<String, Object>) itemObj).get('field'));
                if (String.isNotBlank(seriesField)) {
                    checkedSeries = true;
                    if (isChartCurrencyField(seriesField, objName, fieldsList, headerLabels, fieldNameType)) {
                        return true;
                    }
                }
            }
        }
        return !checkedSeries && isChartCurrencyField(chartYAxis, objName, fieldsList, headerLabels, fieldNameType);
    }

    
    /*Functions to handle to the Date Time Style for the field value.*/
    public static String handleDateTimeFormatAsSelectedbyUser(List<String> dateList, String timeStr, Integer valKey)  { 
        String dateFormatSep; 
        String dateFormatted = '';
        String timeFormatted = '';     
        Integer numDateFormat ; 
        String dateFormatStr = dateFormat;  
        String timeFormatStr = timeFormat;
        List<String> timer = new List<String> {};
        List<Integer> dateIndex = new List<Integer> {};
        List<String> monthLstHalf = new List<String>{'', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'June', 'July', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'};
        List<String> monthLstFull = new List<String>{'', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'};
        
        try{
            if (dateList != null && dateFormatStr != null) {          
                
                if(dateFormatStr.contains('*'))  {
                    numDateFormat = Integer.valueOf(dateFormatStr.substring(0, dateFormatStr.length() - 2));
                    Integer charIndex = (dateFormatStr.length() - 2); 
                    dateFormatSep = dateFormatStr.substring(charIndex,charIndex+1);
                }
                else {
                    numDateFormat = Integer.valueOf(dateFormatStr.substring(0, dateFormatStr.length() - 1));
                    Integer charIndex = (dateFormatStr.length() - 2); 
                    dateFormatSep = dateFormatStr.substring(charIndex+1); 
                }  
                
                while (numDateFormat > 0) {
                    Integer rem = Math.mod(numDateFormat, 10);
                    if (((Integer)(rem - 4)) <= 0) { dateIndex.add(0); }
                    else {
                        Integer key = rem - 4;
                        dateIndex.add(key);
                    }
                    numDateFormat = (Integer)Math.floor(numDateFormat / 10);
                }
                
                if (dateFormatStr.contains('4') && !dateFormatStr.contains('*')) {             
                    dateFormatted = dateList[dateIndex[2]] + dateFormatSep + dateList[dateIndex[1]] + dateFormatSep + dateList[dateIndex[0]];
                }
                else if (dateFormatStr.contains('2') && !dateFormatStr.contains('*')) {
                    dateFormatted = dateList[dateIndex[2]] + dateFormatSep + dateList[dateIndex[1]] + dateFormatSep + dateList[dateIndex[0]].substring(2);
                }
                else if (dateFormatStr.contains('4') && dateFormatStr.contains('*')) {
                    Integer mnthIndex = dateIndex.indexOf(1);
                    dateList[dateIndex[mnthIndex]] = monthLstHalf[(Integer.valueOf(dateList[1]))];
                    dateFormatted = dateList[dateIndex[2]] + dateFormatSep + dateList[dateIndex[1]] + dateFormatSep + dateList[dateIndex[0]];
                }
                else if (dateFormatStr.contains('2') && dateFormatStr.contains('*')) {
                    Integer mnthIndex = dateIndex.indexOf(1);
                    dateList[dateIndex[mnthIndex]] = monthLstHalf[(Integer.valueOf(dateList[1]))];
                    dateFormatted = dateList[dateIndex[2]] + dateFormatSep + dateList[dateIndex[1]] + dateFormatSep + dateList[dateIndex[0]].substring(2);
                }
            }
            
            if (timeStr != null && timeFormatStr != null) {
                if (timeFormatStr.contains('4')) {                    
                    timer = (List<String>)(timeStr).split(':');
                    Integer hr = (Integer.valueOf((timeStr).split(':')[0]));

                    if (hr <= 12) {
                        if (timeFormatStr.contains('3')) { timeFormatted = timeStr + ' AM'; }
                        else { timeFormatted = timer[0] + ':' + timer[1] + ' AM'; }
                    }
                    else {
                        hr = (Integer.valueOf(timeStr.split(':')[0])); 
                        hr = (Integer)hr - 12;                     
                        if (timeFormatStr.contains('3')) { timeFormatted = String.valueOf(hr + ':' + (String)timeStr.split(':')[1]) + ':' + (String)timeStr.split(':')[2] + ' PM'; }
                        else { timeFormatted = String.valueOf(hr) + ':' +(String)timeStr.split(':')[1]  + ' PM'; }
                    }
                }
                else {
                    if (timeFormatStr.contains('3')) { timeFormatted = timeStr; }
                    else { timeFormatted = (String)timeStr.split(':')[0] + ':' + (String)timeStr.split(':')[1] ; }
                }
            }
            
            if (valKey == 0) {
                return dateFormatted + ' ' + timeFormatted;
            }
            else if (valKey < 0) {
                return dateFormatted;
            }
            else if (valKey > 0) {
                return timeFormatted;
            }
        }
        catch(Exception ex)  {
            System.debug('Exception occured at ' + ex.getLineNumber());
            System.debug('Error Message : ' + ex.getMessage());
            throw new AuraHandledException(ex.getMessage());
        }
        return '';
    }        
    
    /* Format the Number or Currency Field Value to User Selected Format */
    public static Object handleCurrencyNumberFormat(String fieldValue, String roundPattern)  {
        try {
            Decimal value = (Decimal.valueOf(fieldValue)).setScale(Integer.valueOf(roundPattern));
            return (Object) value;
        }
        catch(Exception ex)  {
            return (Object) 'Error';
        }
    }

    /* Header Content Stored on the RO Template Section Record - called from Automation Class */
    public static String getHeaderContent(Id ROTemplateSectionId)  {
        try {
            String query = 'Select Header_Content__c from Document_Template_Section__c where Id =\'' + ROTemplateSectionId +'\' limit 1';
            Document_Template_Section__c ROTemplateSection = Database.query(query);
            return ROTemplateSection.Header_Content__c == null ? '' : ROTemplateSection.Header_Content__c; // a section made outside the designer has no saved header row
        }
        catch(Exception ex)  {
            LogHandler.createLog((Id) null,'ROsectionAutomationController.getHeaderContent()','Template Id- '+ ROTemplateSectionId + ' ' + ex.getLineNumber() + ex.getStackTraceString() + ex.getCause(),ex.getMessage(),'Exception');   
            sectionFailure = 'The header row of a related list could not be read: ' + ex.getMessage();
            return '<p> Error while querying header Content through Automation - Log is generated </p>';
        }
    }

    /**
     * Unwraps the stored Header_Content__c markup so <thead> becomes a direct child of the outer related-list <table>,
     * even when LWC scope attributes (<table lwc-...="">) prevented naive '<table>' replacement.
     */
    public static String unwrapHeaderTable(String headerHtml) {
        if (String.isBlank(headerHtml)) {
            return '';
        }
        String low = headerHtml.toLowerCase();
        Integer theadStart = low.indexOf('<thead');
        if (theadStart >= 0) {
            Integer theadClose = low.indexOf('</thead>', theadStart);
            if (theadClose >= 0) {
                return headerHtml.substring(theadStart, theadClose + 8);
            }
        }
        List<String> parts = new List<String>();
        Integer pos = 0;
        while (pos < low.length()) {
            Integer openTable = low.indexOf('<table', pos);
            Integer closeTable = low.indexOf('</table', pos);
            Integer nextTag = -1;
            if (openTable >= 0 && closeTable >= 0) {
                nextTag = Math.min(openTable, closeTable);
            } else {
                nextTag = Math.max(openTable, closeTable);
            }
            if (nextTag < 0) {
                break;
            }
            Integer afterName = nextTag + (nextTag == openTable ? 6 : 7);
            String boundary = afterName < low.length() ? low.substring(afterName, afterName + 1) : '>';
            if (boundary != '>' && boundary != '/' && !boundary.isWhitespace()) {
                parts.add(headerHtml.substring(pos, afterName));
                pos = afterName;
                continue;
            }
            Integer gt = low.indexOf('>', nextTag);
            if (gt < 0) {
                break;
            }
            parts.add(headerHtml.substring(pos, nextTag));
            pos = gt + 1;
        }
        parts.add(headerHtml.substring(pos));
        return String.join(parts, '');
    }
    
    public class SafeClassException extends Exception { }
}