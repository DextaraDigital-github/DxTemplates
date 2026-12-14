/* Class			: DisplayRelatedObjects
* Developer			:          
* Created Date		: 05/01/2023
* Description		: This class creates the data-wrapper require for the pdf generation. This class performs the dataquery, numerical calculation on QLIs, gathers the ConfigAttributes thereby passing it to the VF Page.
The associated test class is in SectionSetupCtrl_Test
* Last Modified Date: 15/02/2023
*/
public with sharing class DisplayRelatedObjects {    
    
    public static Map<String,Decimal> currencyFieldSubTotals; 
    public static Map<String,Decimal> currencyFieldTotals; 
    public static String errType = null;
    public static Id currTemplate;
    public static String ROHtmlContent = '<tbody>';
    
    @AuraEnabled
    public static string getsectionData(String recordid,String templatesectionid){
        currTemplate = templatesectionid;
        List<RowWrapper> rowWrapperList=new List<RowWrapper>(); 
        
        List<sObject> childRecords=new List<sObject>();
        try
        {
            Document_Template_Section__c dsrec=[select id,Section_Content__c from Document_Template_Section__c where id=:templatesectionid WITH SECURITY_ENFORCED];
            if (String.isBlank(dsrec.Section_Content__c)) {
                return null; // never set up: nothing to print, which is not a failure
            }
            DxCurrencyFormat.CurrencySettings currencySettings = DxCurrencyFormat.parseSettings(
                DxCurrencyFormat.loadSettingsJson(dsrec.Id)
            );
            String resolvedDocIso = ROsectionAutomationController.resolveSectionCurrencyIso(currencySettings, recordid);
            Map<string,Object> jsonMap = (Map<string,Object>)JSON.deserializeUntyped(dsrec.Section_Content__c);   
            String objectName = 'Document_Template_Section__c';
            List<Object> fieldsObjList = (List<Object>) jsonMap.get('tablelistValues');
            List<Object> fieldsObjListValues = (List<Object>) jsonMap.get('tablelistLabels');
            Map<String,Object> tableStyleList = (Map<String,Object>) jsonMap.get('style');
            
            // User Selected fields for Subtotal Calculation
            List<Object> subTotFieldNames = (List<Object>) jsonMap.get('subTotal');
            if (subTotFieldNames == null) {
                subTotFieldNames = new List<Object>();
            }
            list<string> productIds = new list<String>();
            
            Boolean newPage = (Boolean) jsonMap.get('newPage');
            Boolean serialNumber = (Boolean) jsonMap.get('SerialNumber');
            String dateFormat = (String) jsonMap.get('dateFormat');
            String timeFormat = (String) jsonMap.get('timeFormat');
            String numberFormat = (String) jsonMap.get('numberFormat');
            String currencyFormat = (String) jsonMap.get('currencyFormat');
            String phoneFormat = (String) jsonMap.get('phoneFormat');
            String selGraphvalue = (String) jsonMap.get('selGraphvalue');
            Boolean displayChart = (Boolean) jsonMap.get('displayChart');
            String chartLabel = (String) jsonMap.get('chartLabel');
            Boolean chartNewPage = (Boolean) jsonMap.get('chartNewPage');
            String grpby = String.valueof(jsonMap.get('grouping'));
            String childObject = String.valueof(jsonMap.get('mainChildObject'));
            String barChartColor = String.valueOf(jsonMap.get('chartBarColor'));
            
            // Where Clause in the Query
            String whereClauseinQuery = '';
            if(jsonMap.get('whereClause')!='' && jsonMap.get('whereClause')!=null &&  jsonMap.get('whereClause')!='()'){
                whereClauseinQuery = ' AND ' + (String) jsonMap.get('whereClause');
            }
            
            List<String> headerStyles = new List<String>();
            List<String> recordStyles = new List<String>();
            
            for(Object styleType : tableStyleList.keySet())
            {
                String atrType = (String) styleType;
                Map<String,Object> styleAttributes = (Map<String,Object>) tableStyleList.get(atrType);
                for(Object attribute : styleAttributes.keySet())
                {
                    String attributeType = (String) attribute;
                    String attributeVal = (String) styleAttributes.get(attributeType);
                    if(atrType == 'header')
                    {
                        headerStyles.add(attributeVal);
                    }
                    else
                    {
                        recordStyles.add(attributeVal);
                    }
                }
            }                        
            List<string> fieldsList= new List<string> ();
            for(Object rec: fieldsObjList){
                fieldsList.add(String.valueOf(rec));
            }
            string fieldString = string.join(fieldsList,',');
            Map<String,String> fieldNameType = getObjectFieldTypeMap(childObject, fieldsList);
            
            currencyFieldTotals = new Map<String,Decimal> {};
            Map<String, Map<String, Decimal>> mixedCurrencyFieldTotals = new Map<String, Map<String, Decimal>>();
            Map<String, Map<String, Decimal>> mixedCurrencyFieldSubTotals = new Map<String, Map<String, Decimal>>();
            for(Object currTempField : subTotFieldNames)
            {
                String totalField = (String) currTempField;
                currencyFieldTotals.put(totalField, 0);
                if ('CURRENCY'.equalsIgnoreCase(fieldNameType.get(totalField))) {
                    mixedCurrencyFieldTotals.put(totalField, new Map<String, Decimal>());
                    mixedCurrencyFieldSubTotals.put(totalField, new Map<String, Decimal>());
                }
            }
            currencyFieldSubTotals = currencyFieldTotals.clone();
            Set<String> extraCurrencyFields = ROsectionAutomationController.currencyQueryFields(childObject, fieldsList, fieldNameType);
            Integer currencyScale = ROsectionAutomationController.parseScale(currencyFormat);
            Boolean isMixedList = false;
            Map<String, String> singleIsoByField = new Map<String, String>();
            
            List<string> headerValues= new List<string> ();
            for(Object rec: fieldsObjListValues){
                headerValues.add(String.valueOf(rec));
            }
            
            String securityEnforced=' WITH SECURITY_ENFORCED';
            //if grouping category is selected
            if(grpby!=null && grpby!='')
            {
                Set<String> fieldStringSet = new Set<String>();
                for(String field : fieldsList)
                {
                    fieldStringSet.add(field.tolowercase());
                }
                fieldStringSet.add(grpby.tolowercase());
                fieldStringSet.addAll(extraCurrencyFields);
                
                String fieldStringquery = String.join(new List<String>(fieldStringSet), ', ');    
                String recordsQuery = 'select '+String.escapeSingleQuotes(fieldStringquery)+' from '+String.escapeSingleQuotes(childObject)+' where '+String.escapeSingleQuotes(string.valueof(jsonMap.get('childLookupfieldAPIname')))+'='+'\''+String.escapeSingleQuotes(recordid)+'\''+' '+ whereClauseinQuery+' '+String.escapeSingleQuotes(securityEnforced)+' order by '+String.escapeSingleQuotes(grpby)+' asc nulls last';
                ChildRecords = Database.query(recordsQuery);
                isMixedList = ROsectionAutomationController.detectMixedCurrencies(ChildRecords, fieldsList, fieldNameType);
                singleIsoByField = ROsectionAutomationController.resolveSingleListCurrencies(
                    ChildRecords,
                    currencyFieldTotals.keySet(),
                    fieldNameType,
                    currencySettings,
                    resolvedDocIso,
                    String.isBlank(recordid) ? null : (Id) recordid
                );
                
                Map<Object, List<SObject>> recordCategoryMap = new Map<Object, List<SObject>>();
                String ptrfield = (String) grpby;
                for(Sobject ptrRecord : ChildRecords){
                    
                    if(!recordCategoryMap.containsKey(ptrRecord.get(ptrfield)) && ptrRecord.get(ptrfield)!=null){
                        List<SObject> recordList = new  List<SObject>();
                        recordList.add(ptrRecord);
                        recordCategoryMap.put(ptrRecord.get(ptrfield),recordList);
                    }
                    else if(recordCategoryMap.containsKey(ptrRecord.get(ptrfield)) && ptrRecord.get(ptrfield)!=null){
                        List<SObject> recordList= recordCategoryMap.get(ptrRecord.get(ptrfield));
                        recordList.add(ptrRecord); 
                        recordCategoryMap.put(ptrRecord.get(ptrfield),recordList);
                    }
                    else{
                        if(recordCategoryMap.containsKey('Others')){
                            List<SObject> recordList= recordCategoryMap.get('Others');
                            recordList.add(ptrRecord); 
                            recordCategoryMap.put('Others',recordList);    
                        }
                        else{
                            List<SObject> recordList = new  List<SObject>();
                            recordList.add(ptrRecord);
                            recordCategoryMap.put('Others',recordList);
                        }
                    }
                }      
                                
                for(Object key: recordCategoryMap.keyset()){
                    RowWrapper catType = new RowWrapper();
                    catType.addValue(key);
                    catType.type='Category';
                    rowWrapperList.add(catType);
                    
                    String ptrKey = (String) key;
                    List<Object> recordListofKey = recordCategoryMap.get(ptrKey);
                    
                    Integer count = recordListofKey.size();
                    for(Integer i=0; i<count; i++){
                        Sobject currRecord = (Sobject) recordListofKey[i];
                        //Function Call
                        RowWrapper recType = RecordDataWrapperCreation(fieldsObjList, currRecord, fieldNameType, isMixedList, currencyScale, mixedCurrencyFieldTotals, mixedCurrencyFieldSubTotals, currencySettings, resolvedDocIso);
                        //Function Call
                        rowWrapperList.add(recType);
                    }
                    
                    //Total and SubTotal insertion in RowWrapper
                    if(subTotFieldNames.size() > 0){
                        rowWrapperList.add(buildTotalRow(
                            'SubTotal',
                            fieldsObjList,
                            subTotFieldNames,
                            isMixedList,
                            mixedCurrencyFieldSubTotals,
                            currencyFieldSubTotals,
                            fieldNameType,
                            singleIsoByField,
                            currencyScale,
                            currencySettings
                        ));
                    }                    
                    
                    // Resetting the Subtotals to zero for next Category sub-total Calculation
                    for(String currTempField : currencyFieldTotals.keySet()){
                        currencyFieldSubTotals.put(currTempField,0);
                    }
                    for(String mixedKey : mixedCurrencyFieldSubTotals.keySet()){
                        mixedCurrencyFieldSubTotals.put(mixedKey, new Map<String, Decimal>());
                    }
                }
                
                //GrandTotals to wrapper
                if(subTotFieldNames.size() > 0){
                    rowWrapperList.add(buildTotalRow(
                        'Total',
                        fieldsObjList,
                        subTotFieldNames,
                        isMixedList,
                        mixedCurrencyFieldTotals,
                        currencyFieldTotals,
                        fieldNameType,
                        singleIsoByField,
                        currencyScale,
                        currencySettings
                    ));
                }
            }
            else{
                Set<String> fieldStringSet = new Set<String>();
                for(String field : fieldsList)
                {
                    fieldStringSet.add(field.toLowerCase());
                }
                fieldStringSet.addAll(extraCurrencyFields);
                String fieldStringquery = String.join(new List<String>(fieldStringSet), ', ');
                String recordsQuery = 'select '+String.escapeSingleQuotes(fieldStringquery)+' from '+String.escapeSingleQuotes(childObject)+' where '+String.escapeSingleQuotes(string.valueof(jsonMap.get('childLookupfieldAPIname')))+'='+'\''+String.escapeSingleQuotes(recordid)+'\''+' '+ whereClauseinQuery+' '+String.escapeSingleQuotes(securityEnforced);
                ChildRecords = Database.query(recordsQuery);
                isMixedList = ROsectionAutomationController.detectMixedCurrencies(ChildRecords, fieldsList, fieldNameType);
                singleIsoByField = ROsectionAutomationController.resolveSingleListCurrencies(
                    ChildRecords,
                    currencyFieldTotals.keySet(),
                    fieldNameType,
                    currencySettings,
                    resolvedDocIso,
                    String.isBlank(recordid) ? null : (Id) recordid
                );
                for(Sobject currRecord: ChildRecords) {
                    //qliRecIds.add(currRecord.get('Id'));
                    //Function Call
                    RowWrapper recType = RecordDataWrapperCreation(fieldsObjList, currRecord, fieldNameType, isMixedList, currencyScale, mixedCurrencyFieldTotals, mixedCurrencyFieldSubTotals, currencySettings, resolvedDocIso);
                    //Function Call
                    rowWrapperList.add(recType);
                }
                //Adding GrandTotals to WrapperList
                if(subTotFieldNames.size() > 0){
                    rowWrapperList.add(buildTotalRow(
                        'Total',
                        fieldsObjList,
                        subTotFieldNames,
                        isMixedList,
                        mixedCurrencyFieldTotals,
                        currencyFieldTotals,
                        fieldNameType,
                        singleIsoByField,
                        currencyScale,
                        currencySettings
                    ));
                }                
            }
            if (isMixedList && displayChart == true && ROsectionAutomationController.isChartCurrencyField(selGraphvalue, childObject, fieldsList, headerValues, fieldNameType)) {
                DxCurrencyFormat.addWarning('Mixed currencies in chart rows; chart omitted.');
                displayChart = false;
            }
            
            //Wrapper Creation
            Wrapper  masterWrapper =new Wrapper();
            masterWrapper.headers = headerValues;
            masterWrapper.rowWrapperList = rowWrapperList ;
            masterWrapper.newPage = newPage;
            
            masterWrapper.catFontClr = recordStyles[0]; 
            masterWrapper.catBgClr = recordStyles[1]; 
            masterWrapper.catFontFam = recordStyles[2];
            masterWrapper.catFontSize = recordStyles[3];
            
            masterWrapper.headFontClr = headerStyles[0]; 
            masterWrapper.headBgClr = headerStyles[1];
            masterWrapper.headFontFam = headerStyles[2]; 
            masterWrapper.headFontSize = headerStyles[3];
            
            masterWrapper.showSlNo = serialNumber;
            masterWrapper.dateFormat = dateFormat;
            masterWrapper.timeFormat = timeFormat;
            masterWrapper.numberFormat = numberFormat;
            masterWrapper.currencyFormat = currencyFormat;
            masterWrapper.phoneFormat = phoneFormat;
            masterWrapper.barChartColor = barChartColor;
            
            masterWrapper.selGraphvalue = selGraphvalue;
            masterWrapper.displayChart = displayChart;
            masterWrapper.chartLabel = chartLabel;
            masterWrapper.chartNewPage = chartNewPage;
              
            string jsonstring = JSON.serialize(masterWrapper);
            ROHtmlContent += '</tbody>'; 
            //return ROHtmlContent;
            return jsonstring;
        }
        catch(Exception ex)
        {
            LogHandler.createLog((Id) templatesectionid,'DisplayRelatedObjects.getsectionData()','Template Id- '+currTemplate+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');   
        }
        return '';
    }
    
    public class Wrapper{
        public List<RowWrapper> rowWrapperList;
        public List<String> headers;
        public Boolean newPage;
        
        public String catFontClr;
        public String catBgClr;
        public String catFontFam;
        public String catFontSize;
        
        public String headFontClr;
        public String headBgClr;
        public String headFontFam;
        public String headFontSize;
        
        public Boolean showSlNo;
        public Boolean displayChart;
        public String dateFormat;
        public String timeFormat;
        public String numberFormat;
        public String currencyFormat;
        public String phoneFormat;
        public String barChartColor;
        
        // Chart Params
        public Boolean chartNewPage;
        public String selGraphvalue;
        public String chartLabel;
    }
    
    
    private static RowWrapper buildTotalRow(
        String rowType,
        List<Object> fieldsObjList,
        List<Object> subTotFieldNames,
        Boolean isMixedList,
        Map<String, Map<String, Decimal>> mixedTotals,
        Map<String, Decimal> scalarTotals,
        Map<String, String> fieldNameType,
        Map<String, String> singleIsoByField,
        Integer currencyScale,
        DxCurrencyFormat.CurrencySettings currencySettings
    ) {
        TotalRowWrapper totalWithNumbers = currencySettings != null ? new TotalRowWrapper() : null;
        RowWrapper row = totalWithNumbers != null ? totalWithNumbers : new RowWrapper();
        row.type = rowType;
        for (Object fieldObj : fieldsObjList) {
            String fieldKey = (String) fieldObj;
            Object displayVal;
            Object numberVal;
            if (isMixedList && mixedTotals.containsKey(fieldKey) && subTotFieldNames.contains(fieldObj)) {
                displayVal = ROsectionAutomationController.formatSectionMixedTotalLines(mixedTotals.get(fieldKey), currencyScale, currencySettings);
                numberVal = displayVal;
            } else if (scalarTotals.containsKey(fieldKey) && subTotFieldNames.contains(fieldObj)) {
                Decimal rawTotal = scalarTotals.get(fieldKey);
                if (currencySettings != null && 'CURRENCY'.equalsIgnoreCase(fieldNameType.get(fieldKey))) {
                    displayVal = ROsectionAutomationController.formatSectionCurrencyAmount(rawTotal, singleIsoByField.get(fieldKey), currencyScale, currencySettings, false);
                } else {
                    displayVal = rawTotal;
                }
                numberVal = rawTotal;
            } else {
                displayVal = 'Empty';
                numberVal = 'Empty';
            }
            if (totalWithNumbers != null) {
                totalWithNumbers.addCell(displayVal, numberVal);
            } else {
                row.addValue(displayVal);
            }
        }
        return row;
    }

    public virtual class RowWrapper{
        // the values (cells) making up this row
        public List<Object> values;
        public String type;
        
        // constructor
        public RowWrapper(){
            values=new List<object>();
        }
        
        // append a value (cell) to the row
        public void addValue(Object value){
            values.add(value);
        }
    }

    public class TotalRowWrapper extends RowWrapper {
        public List<Object> numbers;

        public TotalRowWrapper() {
            super();
            numbers = new List<Object>();
        }

        public void addCell(Object displayValue, Object numericValue) {
            values.add(displayValue);
            numbers.add(numericValue);
        }
    }
    
    public static Map<String,String> getObjectFieldTypeMap(String objName, List<String> fieldList){
        Map<String,String> fieldNameType = new Map<String,String>();
        try {
            Map<String, Schema.SObjectType> schemaMap = Schema.getGlobalDescribe();
            Schema.SObjectType leadSchema = schemaMap.get(objName);
            Map<String, Schema.SObjectField> fieldMap = leadSchema.getDescribe().fields.getMap();
            
            for (String selfield: fieldList) {
                if(selfield.contains('.')){
                    List<String> tempfield = selfield.split('\\.');
                    String firstSegment = tempfield[0];
                    String targetObj = firstSegment.toLowerCase().endsWith('__r')
                        ? getLkpObjectApi(objName, firstSegment.substring(0, firstSegment.length() - 3) + '__c')
                        : ROsectionAutomationController.referencedObjectOfRelationship(fieldMap, firstSegment);
                    tempfield.remove(0);
                    String remainingPath = String.join(tempfield, '.');
                    Map<String,String> FieldnameTypeLookup = getObjectFieldTypeMap(targetObj, new List<String>{ remainingPath });
                    fieldNameType.put(selfield, FieldnameTypeLookup.get(remainingPath));
                }
                else{
                    Schema.SObjectField directField = fieldMap.get(selfield);
                    if (directField != null) {
                        fieldNameType.put(selfield, String.valueOf(directField.getDescribe().getType()));
                    }
                }
            }}
        catch(Exception ex){
            LogHandler.createLog((Id) null,'DisplayRelatedObjects.getObjectFieldTypeMap()','Template Id- '+currTemplate+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');   
        }
        return fieldNameType;
    }
    
    public static string getLkpObjectApi(String fromObjName, String lkpField){
        try{
            
            Schema.DescribeFieldResult scehmaMap = Schema.getGlobalDescribe().get(fromObjName).getDescribe().fields.getMap().get(lkpField).getDescribe();
            for(Schema.SObjectType reference : scehmaMap.getReferenceTo()) 
            {
                return reference.getDescribe().getName();
            }
        }
        catch(Exception ex){
            LogHandler.createLog((Id) null,'DisplayRelatedObjects.getLkpObjectApi()','Template Id- '+currTemplate+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
        }
        return '';
    }
    
    public Static RowWrapper RecordDataWrapperCreation(List<Object> fieldsObjList, Sobject currRecord, Map<String,String> fieldNameType){
        return RecordDataWrapperCreation(fieldsObjList, currRecord, fieldNameType, false, 2, null, null, null, null);
    }

    private static RowWrapper RecordDataWrapperCreation(
        List<Object> fieldsObjList,
        Sobject currRecord,
        Map<String,String> fieldNameType,
        Boolean isMixedList,
        Integer currencyScale,
        Map<String, Map<String, Decimal>> mixedTotals,
        Map<String, Map<String, Decimal>> mixedSubTotals,
        DxCurrencyFormat.CurrencySettings currencySettings,
        String resolvedDocIso
    ){
        RowWrapper recType = new RowWrapper();
        recType.type='Record';
        TransactionLog__c[] logList = new TransactionLog__c[] {};
        	try{
                // The record as a map, once for the row (it was rebuilt for every cell, which made long tables very slow).
                Map<String, Object> currRecordLkpData = (Map<String, Object>) JSON.deserializeUntyped(JSON.serialize(currRecord));
                for(Object field : fieldsObjList){
                    String fieldStr = (String) field;
                    Object recVal;             
                    String fieldType = fieldNameType.get(fieldStr);
                    recType.addValue(fieldType);

                    if (isMixedList && 'CURRENCY'.equalsIgnoreCase(fieldType)) {
                        SObject ownerRecord = ROsectionAutomationController.resolveOwnerRecord(currRecord, fieldStr);
                        Object rawCurrencyVal = ownerRecord == null ? null : ownerRecord.get(ROsectionAutomationController.leafFieldName(fieldStr));
                        if (rawCurrencyVal == null) {
                            recVal = null;
                        } else {
                            Decimal numVal = ROsectionAutomationController.toDecimal(rawCurrencyVal);
                            String isoCode = DxCurrencyFormat.currencyOf(ownerRecord);
                            ROsectionAutomationController.addMixedTotal(mixedTotals, fieldStr, isoCode, numVal);
                            ROsectionAutomationController.addMixedTotal(mixedSubTotals, fieldStr, isoCode, numVal);
                            recVal = currencySettings != null
                                ? ROsectionAutomationController.formatSectionCurrencyAmount(numVal, isoCode, currencyScale, currencySettings, true)
                                : ROsectionAutomationController.formatMixedCurrencyValue(isoCode, numVal, currencyScale);
                        }
                        recType.addValue(recVal);
                        continue;
                    }
                    
                    if(fieldStr.contains('__r')) {
                        List<String> lkpFieldSplit = fieldStr.split('\\.');
                        Map<String, Object> childLkpData = ROsectionAutomationController.resolveLookupMap(currRecordLkpData, lkpFieldSplit);
                        if(childLkpData != null) {	
                            recVal = childLkpData.get(lkpFieldSplit[lkpFieldSplit.size() - 1]);
                            
                            if(currencyFieldTotals.containsKey(fieldStr))
                            {
                                if(recVal == null) {recVal = 0;}
                                
                                Decimal tempValueTotal = currencyFieldTotals.get(fieldStr) + (Decimal) recVal;
                                currencyFieldTotals.put(fieldStr, tempValueTotal);
                                
                                Decimal tempValueSubTotal = currencyFieldSubTotals.get(fieldStr) + (Decimal) recVal;
                                currencyFieldSubTotals.put(fieldStr, tempValueSubTotal);
                            } 
                        }
                        else{
                            recVal = ' ';
                        }
                    }
                    else if(!fieldStr.contains('__r') && fieldStr.contains('.')){
                        List<String> lkpFieldSplit = fieldStr.split('\\.');
                        Map<String, Object> childLkpData = ROsectionAutomationController.resolveLookupMap(currRecordLkpData, lkpFieldSplit);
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
                    if (currencySettings != null && 'CURRENCY'.equalsIgnoreCase(fieldType) && recVal != null && !(recVal instanceof String)) {
                        String effectiveIso = (!DxCurrencyFormat.isMultiCurrency() && String.isNotBlank(resolvedDocIso))
                            ? resolvedDocIso
                            : DxCurrencyFormat.currencyOf(ROsectionAutomationController.resolveOwnerRecord(currRecord, fieldStr));
                        recVal = ROsectionAutomationController.formatSectionCurrencyAmount(ROsectionAutomationController.toDecimal(recVal), effectiveIso, currencyScale, currencySettings, false);
                    }
                    recType.addValue(recVal);
                }
            }
        Catch(Exception ex) {
            if(errType==null){
                errType = ex.getTypeName();
                LogHandler.createLog((Id) null,'DisplayRelatedObjects.RecordDataWrapperCreation()','Template Id- '+currTemplate+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
            }
            else if(ex.getTypeName()!=errType) {
                LogHandler.createLog((Id) null,'DisplayRelatedObjects.RecordDataWrapperCreation()','Template Id- '+currTemplate+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
            }
            else { // same error repeating multiple times
                System.debug('Error Type : '+ ex.getTypeName());
                System.debug('Error Message : ' + ex.getMessage());
                System.debug('Error Line Number : ' + ex.getLineNumber());
            }
        }
        return recType;
    }
}