/* The MergeFieldsClass assists in merging record fields into templates, handles title case conversions, 
 * and retrieves object fields for dynamic form generation.
 * Error handling ensures robustness. 
 * It integrates with Salesforce Aura components, offering versatile 
 * functionality for template customization and data presentation. 
 * With features like field merging and dynamic form 
 * generation, it enhances user experience and 
 * streamlines data management within Salesforce applications.
*/


/**
 * @description Represents the MergeFieldsClass, which is a class with sharing.
 *              This class provides functionality related to merging fields.
 */
public with sharing class MergeFieldsClass {
    private static final String VIRTUAL_CURRENCY_CODE = '__dx_currency_code__';
    private static final String VIRTUAL_CURRENCY_SYMBOL = '__dx_currency_symbol__';

    private static Boolean isVirtualCurrencyTokenPath(String fieldPath) {
        return fieldPath == VIRTUAL_CURRENCY_CODE || fieldPath == VIRTUAL_CURRENCY_SYMBOL;
    }
    /**
     * @description    The language keys of the translations to apply, as stored in Translator__c.Language__c (a user
     *                 language key such as en_US or fr), weakest first. The language of the record wins (a regional language is
     *                 filled from its base language). Without one the language of the user generating the document applies.
     *                 In both cases en_US fills what is not translated.
     * @param          documentLanguage  value of the language field of the record, or null
     * @param          userLanguage      language of the running user
     * @return         List<String> language keys, a later one overrides an earlier one
     */
    public static List<String> translationLocales(String documentLanguage, String userLanguage) {
        List<String> locales = new List<String>{ 'en_US' };
        if (String.isNotBlank(documentLanguage)) {
            String language = documentLanguage.trim();
            // a regional language (fr_CA) is filled from its base language (fr), and both from en_US
            if (language.contains('_') && language != 'en_US' && !locales.contains(language.substringBefore('_'))) { locales.add(language.substringBefore('_')); }
            if (!locales.contains(language)) { locales.add(language); }
            return locales;
        }
        if (String.isNotBlank(userLanguage) && userLanguage != 'en_US') { locales.add(userLanguage); }
        return locales;
    }

    // The rows in the order of the locales, weakest first, so that the later (stronger) language wins in translationMap.
    public static List<Translator__c> inLocaleOrder(List<Translator__c> rows, List<String> locales) {
        List<Translator__c> ordered = new List<Translator__c>();
        for (String locale : locales) {
            for (Translator__c row : rows) {
                if (row.Language__c == locale) { ordered.add(row); }
            }
        }
        return ordered;
    }

    /**
     * @description    Merges fields from the specified record into the selected template contents
     * @param          selectedTemplateContents  List of Document_Template_Section__c representing selected template contents
     * @param          recordId                  Id of the record from which fields will be merged
     * @return         List<Document_Template_Section__c> The modified template contents with merged fields
     */
      
     public static List<Document_Template_Section__c> mergefieldsMethod(List<Document_Template_Section__c> selectedTemplateContents, Id recordId, Map<String,Object> replaceData) {   
        try{
            Id templateSectionId = selectedTemplateContents != null && !selectedTemplateContents.isEmpty()
                ? selectedTemplateContents[0].Id
                : null;
            String objectName = recordId.getSObjectType().getDescribe().getName();
            String mainstr;
            Id docTemplate;
            String rawCurrencySettings;
            if (templateSectionId != null) {
                List<Document_Template_Section__c> sectionRows = [
                    SELECT Id, Document_Template__c, Document_Template__r.Currency_Settings__c
                    FROM Document_Template_Section__c
                    WHERE Id = :templateSectionId
                    LIMIT 1
                ];
                if (!sectionRows.isEmpty()) {
                    docTemplate = sectionRows[0].Document_Template__c;
                    rawCurrencySettings = sectionRows[0].Document_Template__r == null
                        ? null
                        : sectionRows[0].Document_Template__r.Currency_Settings__c;
                }
            } else if (selectedTemplateContents != null && !selectedTemplateContents.isEmpty()
                && selectedTemplateContents[0].Document_Template__c != null) {
                docTemplate = selectedTemplateContents[0].Document_Template__c;
                rawCurrencySettings = DxCurrencyFormat.loadSettingsJson(docTemplate);
            }
            DxCurrencyFormat.CurrencySettings currencySettings = DxCurrencyFormat.parseSettings(rawCurrencySettings);
            String currencyStyle = currencySettings == null ? null : currencySettings.style;
            String resolvedDocIso;
            Map<String, String> nameTransValueMap;
            //getting Document Language from the Custom Metadata
            List<String> locales = translationLocales(LanguageTranslatorClass.getLanguageSelected(recordId), UserInfo.getLanguage());
            
            List<Translator__c> translatorList = [select id, DocumentTemplate__c, Name, DxCPQ__FieldValue__c, Translated_Value__c, Language__c  from Translator__c where Language__c IN :locales and DocumentTemplate__c=:docTemplate WITH SECURITY_ENFORCED];
            List<Translator__c> ordered = inLocaleOrder(translatorList, locales);
            nameTransValueMap = MultiRecordSections.translationMap(ordered);
            for (Document_Template_Section__c sec : selectedTemplateContents) {
                sec.Section_Content__c = MultiRecordSections.translate(sec.Section_Content__c, nameTransValueMap);
            }
            String mainObject=objectName;
            // A table placed inside another section with ##Section name## is embedded first (tables of this template only), then the
            // values of a Flow or Apex class (%%token%%) are placed; the merge fields of the record come last so that fields inside
            // an embedded table are found too.
            if (currencySettings != null && !DxCurrencyFormat.isMultiCurrency()) {
                SObject sourceRec = queryCurrencySourceRecord(mainObject, recordId, currencySettings);
                resolvedDocIso = DxCurrencyFormat.resolveEffectiveCurrency(currencySettings, sourceRec, null, true);
            }
            expandDynamicTables(selectedTemplateContents, recordId, currencySettings, resolvedDocIso);
            Set<String> embeddedNames = embedTables(selectedTemplateContents);
            for (Document_Template_Section__c sec : selectedTemplateContents) {
                sec.Section_Content__c = customLogic(replaceData == null ? new Map<String, Object>() : replaceData, sec.Section_Content__c);
            }
            List<String> childTablesNames = new List<String>(embeddedNames);
            selectedTemplateContents = withoutEmbeddedTables(selectedTemplateContents, embeddedNames);
            mainstr = null;
            for (Document_Template_Section__c sec : selectedTemplateContents) {
                mainstr = mainstr == null ? sec.Section_Content__c : mainstr + sec.Section_Content__c;
            }
            if (mainstr == null) { mainstr = ''; }
            
            Map<String, String> tokenToFieldPath = collectMergeTokens(mainstr, mainObject);
            String mainfields = buildSoqlFields(mainObject, tokenToFieldPath);

            if (mainfields != null) {
                String mainSOQL = 'Select ' + String.escapeSingleQuotes(mainfields) + ' from ' + String.escapeSingleQuotes(mainObject) + ' where Id= \'' + recordId + '\' WITH SECURITY_ENFORCED';
                SObject qrec = Database.query(mainSOQL);
                Map<String, Object> mainMap = (Map<String, Object>) JSON.deserializeUntyped(JSON.serialize(qrec));
                for (Document_Template_Section__c sec : selectedTemplateContents) {
                    DxMergeCollector.setSection(sec.Id, sec.Name);   // pre-flight only; does nothing otherwise
                    sec.Section_Content__c = replaceMergeTokens(sec.Section_Content__c, qrec, mainMap, mainObject, tokenToFieldPath, nameTransValueMap, false, resolvedDocIso, currencyStyle);
                }
                DxMergeCollector.setSection(null, null);
            }
            
        } catch(Exception ex) {
            DxMergeCollector.recordError(ex.getMessage());   // pre-flight only
            LogHandler.createLog((Id) null,'MergeFieldsClass Error',ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
        }        
        return selectedTemplateContents;
    }
    
    /**
     * @description    Converts a phrase to title case
     * @param          phrase String to be converted to title case
     * @return         String Phrase converted to title case
     */
    public static String toTitleCase(String phrase){
        String titlePhrase = '';
        try{
            Set<String> forceLower = new Set<String>{'of', 'the', 'for', 'and', 'a', 'to', 'at' ,'an', 'but', 'if', 'or', 'nor'};
                if(phrase != null && phrase.length() > 0){
                    String[] splitPhrase = phrase.trim().split(' ');                
                    for(integer i = 0; i < splitPhrase.size(); i++){
                        if(!forceLower.contains(splitPhrase[i].toLowerCase()) || i == 0 || i == (splitPhrase.size()-1) ){
                            titlePhrase += (splitPhrase[i].substring(0,1).toUpperCase())+(splitPhrase[i].substring(1).toLowerCase())+' ';
                        }else{
                            titlePhrase += splitPhrase[i].toLowerCase()+' ';
                        }
                    }
                }
        } catch(Exception ex){
            LogHandler.createLog((Id) null,'MergeFieldsClass Error',ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
        }
        return titlePhrase.trim();
    }
    
    /**
     * @description    Retrieves the fields of a selected object
     * @param          selectedObject String name of the selected object
     * @return         List<FieldWrap> List of FieldWrap objects representing the fields of the selected object
     */
    @AuraEnabled
    public static List<FieldWrap> getFields(String selectedObject){
        Map<String, Schema.SObjectType> gd = Schema.getGlobalDescribe(); 
        Schema.SObjectType ctype = gd.get(selectedObject); 
        Map<String, Schema.SobjectField> fmap = ctype.getDescribe().fields.getMap();   
        List<FieldWrap> strList = new List<FieldWrap>();
        try{
            for(String fieldName: fmap.keySet()) {
                FieldWrap wmp = new FieldWrap();
                String dType = String.valueOf(fmap.get(fieldName).getDescribe().getType());
                wmp.name = fmap.get(fieldName).getDescribe().getLabel(); 
                wmp.apiName = fmap.get(fieldName).getDescribe().getName();
                
                wmp.dataType = String.valueOf(fmap.get(fieldName).getDescribe().getType()); 
                if(dType== 'REFERENCE'){
                    wmp.name=wmp.name+'>';
                    Schema.DescribeFieldResult f = fmap.get(fieldName).getDescribe();
                    for(Schema.SObjectType reference : f.getReferenceTo()) {
                        wmp.sObjectName = String.valueOf(reference.getDescribe().getName());
                    }
                    wmp.relationshipName=String.valueOf(fmap.get(fieldName).getDescribe().getRelationshipName());
                }
                
                if(wmp.dataType=='PICKLIST'){
                    
                    List<String> plistValues = new List<String> ();
                    List<Schema.PicklistEntry> plist = fmap.get(fieldName).getDescribe().getPickListValues();
                    for(Schema.PicklistEntry pl : plist){
                        plistValues.add(pl.getValue());
                    }
                    wmp.values = plistValues;
                }   
                strList.add(wmp);
            }
        } catch(Exception ex) {
            LogHandler.createLog((Id) null,'MergeFieldsClass Error',ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
        }
        return strList;    
    }
    
    /**
     * @description Represents a wrapper class used to encapsulate field information.
     *              This class provides properties to store metadata about a field, such as its name, API name,
     *              data type, values, sObject name, and relationship name.
     */
    public class FieldWrap{
        /**
         * @description Represents the name of the field.
         */
        @AuraEnabled
        public String name{get;set;}
        
        /**
         * @description Represents the API name of the field.
         */
        @AuraEnabled
        public String apiName{get;set;}
        
        /**
         * @description Represents the data type of the field.
         */
        @AuraEnabled
        public String dataType{get;set;}
        
        /**
         * @description Represents the list of values associated with the field.
         */
        @AuraEnabled
        public List<String> values{get;set;}
        
        /**
         * @description Represents the API name of the sObject to which the field belongs.
         */
        @AuraEnabled
        public String sObjectName{get;set;}
        
        /**
         * @description Represents the relationship name of the field (if it's a related field).
         */
        @AuraEnabled
        public String relationshipName{get;set;}
    }    

     /**
     * @description    Merges fields from the specified record into the selected template contents
     * @param          selectedTemplateContents  List of Document_Template_Section__c representing selected template contents
     * @param          recordIds                  List of Ids of the records from which fields will be merged
     * @return         List<Document_Template_Section__c> The modified template contents with merged fields
     */
    // A related list prints once for each record, so the sections have to be repeated for each record even without merge fields.
    private static Boolean hasRelatedList(List<Document_Template_Section__c> sections) {
        for (Document_Template_Section__c section : sections) {
            if (section.Type__c == 'Related Objects') { return true; }
        }
        return false;
    }

    public static List<Document_Template_Section__c> mergefieldsMethodMultiple(List<Document_Template_Section__c> selectedTemplateContents, List<String> recordIds) {   
        try{
            if (hasDynamicTables(selectedTemplateContents)) {
                return mergeDynamicTablesMultiple(selectedTemplateContents, recordIds);
            }
            selectedTemplateContents = withoutEmbeddedTables(selectedTemplateContents, embedTables(selectedTemplateContents));   // ##Section## tables, as in the single record path
            for (Document_Template_Section__c section : selectedTemplateContents) { section.Section_Content__c = customLogic(new Map<String, Object>(), section.Section_Content__c); }   // values of a Flow or class belong to one record: no placeholder text is left over
            List<Document_Template_Section__c> docsTempLst = new List<Document_Template_Section__c>();
				String objectName = ((Id)recordIds[0]).getSObjectType().getDescribe().getName();
				String mainstr;
				for(Document_Template_Section__c sec: selectedTemplateContents) {
					if(mainstr==null){
						mainstr=sec.Section_Content__c;
					}else{
						mainstr=mainstr+sec.Section_Content__c;
					}
				}
				String mainObject = objectName;
				MultiRecordSections perRecord = new MultiRecordSections(selectedTemplateContents, recordIds);
				DxCurrencyFormat.CurrencySettings currencySettings = perRecord.getCurrencySettings();
				String currencyStyle = currencySettings == null ? null : currencySettings.style;
				Map<String, String> tokenToFieldPath = collectMergeTokens((mainstr == null ? '' : mainstr) + perRecord.translatedText(), mainObject);
				String mainfields = buildSoqlFields(mainObject, tokenToFieldPath, currencySettings, false);
				if (mainfields == null) {
					if (!perRecord.isNeeded() && !hasRelatedList(selectedTemplateContents)) { return selectedTemplateContents; }
					mainfields = 'Id';
				}
            Integer executeHeadFoot = 0;
            	string mainSOQL='Select '+String.escapeSingleQuotes(mainfields)+' from '+String.escapeSingleQuotes(mainObject)+' where Id IN :recordIds WITH SECURITY_ENFORCED';
            // in the order the records were given: the related lists of a combined document are matched to them in that order
            Map<Id, SObject> found = new Map<Id, SObject>(Database.query(mainSOQL));
            for (String chosen : recordIds) {
                SObject qrec = found.remove((Id) chosen);
                if (qrec == null) { continue; }
                String resolvedDocIso = (currencySettings != null && !DxCurrencyFormat.isMultiCurrency())
                    ? DxCurrencyFormat.resolveEffectiveCurrency(currencySettings, qrec, null, true)
                    : null;
                    
                    Boolean executeVar = false;
                        Map<String, Object> mainMap = (Map<String, Object>) JSON.deserializeUntyped(JSON.serialize(qrec));
                        for(Document_Template_Section__c tempSec: perRecord.forRecord(copySections(selectedTemplateContents), qrec.Id)) {
                            if(executeHeadFoot == 0){
                                executeVar = true;
                            } else{
                                if(!tempSec.Type__c.equals('Header') && !tempSec.Type__c.equals('Footer')){
                                    executeVar = true;
                            	} else{
                                    executeVar = false;
                                }
                            }
                            if(executeVar){
                                tempSec.Section_Content__c = replaceMergeTokens(tempSec.Section_Content__c, qrec, mainMap, mainObject, tokenToFieldPath, null, false, resolvedDocIso, currencyStyle);
                                docsTempLst.add(tempSec);
                            }
                            executeVar = false;
                            
                        }   
                        
                   executeHeadFoot = executeHeadFoot + 1; 
                } 
                mainstr = '';
            selectedTemplateContents = docsTempLst;
        } catch(Exception ex) {
            LogHandler.createLog((Id) null,'MergeFieldsClass Error',ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
        }        
        return selectedTemplateContents;
    }
    
    public static Map<Id,List<Document_Template_Section__c>> mergefieldsMethodMultiplePdf(List<Document_Template_Section__c> selectedTemplateContents, List<String> recordIds) {
        Map<Id,List<Document_Template_Section__c>> docsTempLstMap = new Map<Id,List<Document_Template_Section__c>>();
        try{
            if (hasDynamicTables(selectedTemplateContents)) {
                return mergeDynamicTablesMultiplePdf(selectedTemplateContents, recordIds);
            }
            selectedTemplateContents = withoutEmbeddedTables(selectedTemplateContents, embedTables(selectedTemplateContents));   // ##Section## tables, as in the single record path
            for (Document_Template_Section__c section : selectedTemplateContents) { section.Section_Content__c = customLogic(new Map<String, Object>(), section.Section_Content__c); }   // values of a Flow or class belong to one record: no placeholder text is left over
            List<Document_Template_Section__c> docsTempLst = new List<Document_Template_Section__c>();
            //List<Map<String,Object>> docsTempLstMap = new List<Map<String,Object>>();
            String objectName = ((Id)recordIds[0]).getSObjectType().getDescribe().getName();
            String mainstr;
            for(Document_Template_Section__c sec: selectedTemplateContents) {
                if(mainstr==null){
                    mainstr=sec.Section_Content__c;
                }else{
                    mainstr=mainstr+sec.Section_Content__c;
                }
            }
            String mainObject = objectName;
            MultiRecordSections perRecord = new MultiRecordSections(selectedTemplateContents, recordIds);
            DxCurrencyFormat.CurrencySettings currencySettings = perRecord.getCurrencySettings();
            String currencyStyle = currencySettings == null ? null : currencySettings.style;
            Map<String, String> tokenToFieldPath = collectMergeTokens((mainstr == null ? '' : mainstr) + perRecord.translatedText(), mainObject);
            String mainfields = buildSoqlFields(mainObject, tokenToFieldPath, currencySettings, false);
            if (mainfields == null) {
                if (!perRecord.isNeeded()) { return docsTempLstMap; }
                mainfields = 'Id';
            }
            Integer executeHeadFoot = 0;
            string mainSOQL='Select '+String.escapeSingleQuotes(mainfields)+' from '+String.escapeSingleQuotes(mainObject)+' where Id IN :recordIds WITH SECURITY_ENFORCED';
            for(Sobject qrec : Database.query(mainSOQL)){
                String resolvedDocIso = (currencySettings != null && !DxCurrencyFormat.isMultiCurrency())
                    ? DxCurrencyFormat.resolveEffectiveCurrency(currencySettings, qrec, null, true)
                    : null;
                Boolean executeVar = false;
                    Map<String, Object> mainMap = (Map<String, Object>) JSON.deserializeUntyped(JSON.serialize(qrec));
                    for(Document_Template_Section__c tempSec: perRecord.forRecord(copySections(selectedTemplateContents), qrec.Id)) {
                        if(executeHeadFoot == 0){
                            executeVar = true;
                        } else{
                            if(!tempSec.Type__c.equals('Header') && !tempSec.Type__c.equals('Footer')){
                                executeVar = true;
                            } else{
                                executeVar = false;
                            }
                        }
                        if(executeVar){
                            tempSec.Section_Content__c = replaceMergeTokens(tempSec.Section_Content__c, qrec, mainMap, mainObject, tokenToFieldPath, null, false, resolvedDocIso, currencyStyle);
                            docsTempLst.add(tempSec);
                        }
                        executeVar = false;
                        
                    }   
                    
                //executeHeadFoot = executeHeadFoot + 1;
                docsTempLstMap.put(qrec.Id,docsTempLst);
                docsTempLst =  new List<Document_Template_Section__c>();
            }
            mainstr = '';
            system.debug('docsTempLstMap '+docsTempLstMap);
        } catch(Exception ex) {
            LogHandler.createLog((Id) null,'MergeFieldsClass Error',ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
        }        
        return docsTempLstMap;
    }
    
     /* <customLogic places the values of a Flow or an Apex class (the map mp) into the text of one section:
         - %%List.Field%% in the row of a table: one row for each item of the list (the first row of the table is the pattern),
         - %%Name%% (or %%Path.To.Value%%) anywhere else: the value, and nothing when there is none.
         Text of the data is made safe for the PDF page (& and < are escaped), a value that is HTML is kept.> */
     public static String customLogic(Map<String, Object> mp, String mainstr) {
        if (String.isBlank(mainstr) || !mainstr.contains('%%')) { return mainstr; }
        String result = mainstr;

        // The table body is found by position: a regular expression over a long table fails with "Regex too complicated".
        Integer bodyOpen = mainstr.indexOf('<tbody');
        Integer bodyStart = bodyOpen < 0 ? -1 : mainstr.indexOf('>', bodyOpen) + 1;
        Integer bodyEnd = bodyStart > 0 ? mainstr.indexOf('</tbody>', bodyStart) : -1;
        if (bodyStart > 0 && bodyEnd >= 0) {
            String body = mainstr.substring(bodyStart, bodyEnd);
            List<String> tokens = tokensIn(body);
            List<String> listTokens = new List<String>();
            for (String token : tokens) { if (token.contains('.')) { listTokens.add(token); } }

            if (!listTokens.isEmpty()) {
                Matcher trMatcher = Pattern.compile('<tr([^>]*)>').matcher(body);
                String trAttributes = trMatcher.find() ? trMatcher.group(1) : '';
                Boolean hasSNoColumn = mainstr.contains('S.No');
                Matcher tdMatcher = Pattern.compile('<td([^>]*)>([\\s\\S]*?)</td>').matcher(body);
                List<String> tdAttributes = new List<String>();
                List<String> tdContent = new List<String>();
                while (tdMatcher.find()) {
                    tdAttributes.add(tdMatcher.group(1));
                    tdContent.add(tdMatcher.group(2));
                }

                List<String> rows = new List<String>();
                Integer serialNumber = 1;
                for (Map<String, Object> data : getDataFromMap(mp, listTokens)) {
                    List<String> rowCells = new List<String>();
                    Integer index = 0;
                    if (hasSNoColumn) {
                        rowCells.add('<td' + (tdAttributes.size() > index ? tdAttributes[index] : '') + '>' + serialNumber + '</td>');
                        index++;
                    }
                    for (String token : tokens) {
                        String value = token.contains('.') ? getTokenValue(data, token) : valueOf(mp, token);
                        String tdAttr = tdAttributes.size() > index ? tdAttributes[index] : '';
                        String tdInnerContent = tdContent.size() > index ? tdContent[index] : '';
                        tdInnerContent = tdInnerContent.replace('%%' + token + '%%', safeText(value));
                        rowCells.add('<td' + tdAttr + '>' + tdInnerContent + '</td>');
                        index++;
                    }
                    while (index < tdContent.size()) {
                        rowCells.add('<td' + (tdAttributes.size() > index ? tdAttributes[index] : '') + '></td>');
                        index++;
                    }
                    rows.add('<tr' + trAttributes + '>' + String.join(rowCells, '') + '</tr>');
                    serialNumber++;
                }
                result = mainstr.substring(0, bodyStart) + String.join(rows, '') + mainstr.substring(bodyEnd);
            }
        }
        return replaceScalars(mp, result).trim();
    }

    // Every {!Object.Field} merge field of a text (the text of the match, braces included). Found by position, not by a regular
    // expression: a regular expression over a long text fails with "Regex too complicated".
    private static List<String> mergeFieldsIn(String text) {
        List<String> fields = new List<String>();
        Integer start = text.indexOf('{!');
        while (start >= 0) {
            Integer finish = text.indexOf('}', start + 2);
            if (finish < 0) { break; }
            String inside = text.substring(start + 2, finish);
            if (!inside.contains('\n') && !inside.contains('\r') && inside.length() > 0) {
                fields.add(text.substring(start, finish + 1));
                start = text.indexOf('{!', finish + 1);
            } else {
                start = text.indexOf('{!', start + 2);
            }
        }
        return fields;
    }

    /**
     * @description Parses {!Object.Field} tokens from text, matching mainObject case-insensitively
     *              and trimming spaces inside braces. Unknown fields are skipped so they remain literal.
     * @param text Combined template HTML text
     * @param mainObject Canonical API name of the target SObject
     * @return Map from exact token string to normalized field/relationship path
     */
    private static Map<String, String> collectMergeTokens(String text, String mainObject) {
        Map<String, String> tokenToFieldPath = new Map<String, String>();
        if (String.isBlank(text) || String.isBlank(mainObject)) {
            return tokenToFieldPath;
        }
        for (String mergeField : mergeFieldsIn(text)) {
            if (tokenToFieldPath.containsKey(mergeField)) {
                continue;
            }
            String inside = mergeField.substring(2, mergeField.length() - 1).trim();
            Integer dotIdx = inside.indexOf('.');
            if (dotIdx <= 0) {
                continue;
            }
            String tokenObj = inside.substring(0, dotIdx).trim();
            String fieldPath = inside.substring(dotIdx + 1).replaceAll('(\\s+)', '');
            if (String.isBlank(fieldPath)) {
                continue;
            }
            if (tokenObj.equalsIgnoreCase(mainObject) && MergeValueFormatter.describePath(mainObject, fieldPath) != null) {
                tokenToFieldPath.put(mergeField, fieldPath);
            } else if (tokenObj.equalsIgnoreCase('Currency')) {
                if (fieldPath.equalsIgnoreCase('Code')) {
                    tokenToFieldPath.put(mergeField, VIRTUAL_CURRENCY_CODE);
                } else if (fieldPath.equalsIgnoreCase('Symbol')) {
                    tokenToFieldPath.put(mergeField, VIRTUAL_CURRENCY_SYMBOL);
                }
            }
        }
        return tokenToFieldPath;
    }

    /**
     * @description Builds a deduplicated comma-separated SOQL field list from resolved paths,
     *              including CurrencyIsoCode in multi-currency orgs when present on the object.
     * @param mainObject Canonical API name of the queried SObject
     * @param tokenToFieldPath Map of token to resolved field path
     * @return Comma-separated SOQL field list, or null when no valid tokens exist
     */
    private static String buildSoqlFields(String mainObject, Map<String, String> tokenToFieldPath) {
        return buildSoqlFields(mainObject, tokenToFieldPath, null, false);
    }

    private static String buildSoqlFields(
        String mainObject,
        Map<String, String> tokenToFieldPath,
        DxCurrencyFormat.CurrencySettings currencySettings
    ) {
        return buildSoqlFields(mainObject, tokenToFieldPath, currencySettings, true);
    }

    private static String buildSoqlFields(
        String mainObject,
        Map<String, String> tokenToFieldPath,
        DxCurrencyFormat.CurrencySettings currencySettings,
        Boolean includeSettingsWithoutTokens
    ) {
        Boolean hasTokens = tokenToFieldPath != null && !tokenToFieldPath.isEmpty();
        Boolean hasVirtualCurrencyTokens = false;
        Map<String, String> lowerToPath = new Map<String, String>();
        if (hasTokens) {
            for (String fieldPath : tokenToFieldPath.values()) {
                if (isVirtualCurrencyTokenPath(fieldPath)) {
                    hasVirtualCurrencyTokens = true;
                    continue;
                }
                String key = fieldPath.toLowerCase();
                if (!lowerToPath.containsKey(key)) {
                    lowerToPath.put(key, fieldPath);
                }
                String currencyPath = MergeValueFormatter.currencyCodePath(mainObject, fieldPath);
                if (String.isNotBlank(currencyPath) && !lowerToPath.containsKey(currencyPath.toLowerCase())) {
                    lowerToPath.put(currencyPath.toLowerCase(), currencyPath);
                }
            }
        }
        Boolean hasSettingsField = !DxCurrencyFormat.isMultiCurrency()
            && currencySettings != null
            && String.isNotBlank(currencySettings.field)
            && (hasTokens || includeSettingsWithoutTokens);
        if (!hasTokens && !hasSettingsField) {
            return null;
        }
        if (hasSettingsField) {
            if (MergeValueFormatter.describePath(mainObject, currencySettings.field) == null) {
                DxCurrencyFormat.addWarning('Currency source field ' + currencySettings.field + ' does not exist on ' + mainObject + '; using fallback.');
            } else {
                String settingsKey = currencySettings.field.trim().toLowerCase();
                if (!lowerToPath.containsKey(settingsKey)) {
                    lowerToPath.put(settingsKey, currencySettings.field.trim());
                }
            }
        }
        if (lowerToPath.isEmpty() && !hasVirtualCurrencyTokens) {
            return null;
        }
        if (UserInfo.isMultiCurrencyOrganization()) {
            Schema.SObjectType sObjType = Schema.getGlobalDescribe().get(mainObject.toLowerCase());
            if (sObjType != null && sObjType.getDescribe().fields.getMap().containsKey('currencyisocode')
                && !lowerToPath.containsKey('currencyisocode')) {
                lowerToPath.put('currencyisocode', 'CurrencyIsoCode');
            }
        }
        if (lowerToPath.isEmpty()) {
            lowerToPath.put('id', 'Id');
        }
        return String.join(lowerToPath.values(), ', ');
    }

    private static SObject queryCurrencySourceRecord(
        String mainObject,
        Id recordId,
        DxCurrencyFormat.CurrencySettings settings
    ) {
        if (recordId == null || settings == null || String.isBlank(settings.field)) {
            return null;
        }
        Schema.DescribeFieldResult dfr = MergeValueFormatter.describePath(mainObject, settings.field);
        if (dfr == null) {
            DxCurrencyFormat.addWarning('Currency source field ' + settings.field + ' does not exist on ' + mainObject + '; using fallback.');
            return null;
        }
        String query = 'SELECT Id, ' + String.escapeSingleQuotes(settings.field.trim())
            + ' FROM ' + String.escapeSingleQuotes(mainObject)
            + ' WHERE Id = :recordId WITH SECURITY_ENFORCED LIMIT 1';
        List<SObject> rows = Database.query(query);
        return rows.isEmpty() ? null : rows[0];
    }

    /**
     * @description Replaces all resolved merge tokens in section content, preferring raw-value
     *              translations before formatting via MergeValueFormatter.
     * @param content Section HTML content
     * @param record Queried SObject record (used as currencyHolder)
     * @param recordMap Untyped JSON map of the queried SObject
     * @param mainObject Canonical API name of the SObject
     * @param tokenToFieldPath Map of token to resolved field path
     * @param nameTransValueMap Optional raw-value translation map
     * @return Updated section HTML content
     */
    private static String replaceMergeTokens(
        String content,
        SObject record,
        Map<String, Object> recordMap,
        String mainObject,
        Map<String, String> tokenToFieldPath,
        Map<String, String> nameTransValueMap
    ) {
        return replaceMergeTokens(content, record, recordMap, mainObject, tokenToFieldPath, nameTransValueMap, false);
    }

    private static String replaceMergeTokens(
        String content,
        SObject record,
        Map<String, Object> recordMap,
        String mainObject,
        Map<String, String> tokenToFieldPath,
        Map<String, String> nameTransValueMap,
        Boolean forceIsoCode
    ) {
        return replaceMergeTokens(content, record, recordMap, mainObject, tokenToFieldPath, nameTransValueMap, forceIsoCode, null, null);
    }

    private static String replaceMergeTokens(
        String content,
        SObject record,
        Map<String, Object> recordMap,
        String mainObject,
        Map<String, String> tokenToFieldPath,
        Map<String, String> nameTransValueMap,
        Boolean forceIsoCode,
        String overrideIsoCode,
        String currencyStyle
    ) {
        if (String.isBlank(content) || tokenToFieldPath == null || tokenToFieldPath.isEmpty()) {
            return content;
        }
        for (String token : tokenToFieldPath.keySet()) {
            if (!content.contains(token)) {
                continue;
            }
            String fieldPath = tokenToFieldPath.get(token);
            String replacement = '';
            if (isVirtualCurrencyTokenPath(fieldPath)) {
                String effectiveIso = String.isNotBlank(overrideIsoCode)
                    ? overrideIsoCode
                    : DxCurrencyFormat.currencyOf(record);
                if (fieldPath == VIRTUAL_CURRENCY_CODE) {
                    replacement = String.isBlank(effectiveIso) ? '' : effectiveIso.trim().toUpperCase().escapeHtml4();
                } else {
                    replacement = DxCurrencyFormat.symbolForStyle(effectiveIso, currencyStyle);   // fixed symbols or a checked 3-letter code, printed like the amounts
                }
            } else {
                Object rawValue = resolveRawValue(recordMap, fieldPath);
                if (rawValue != null) {
                    String rawText = String.valueOf(rawValue);
                    if (nameTransValueMap != null && nameTransValueMap.get(rawText) != null) {
                        replacement = String.valueOf(nameTransValueMap.get(rawText));
                    } else {
                        Schema.DescribeFieldResult fieldDescribe = MergeValueFormatter.describePath(mainObject, fieldPath);
                        SObject currencyHolder = resolveCurrencyHolder(record, fieldPath);
                        replacement = MergeValueFormatter.format(fieldDescribe, rawValue, currencyHolder, forceIsoCode, overrideIsoCode, currencyStyle);
                    }
                }
            }
            if (String.isEmpty(replacement)) { DxMergeCollector.recordBlank(token); }   // pre-flight only
            String bracketToken = '&lt;&lt;' + token + '&gt;&gt;';
            if (content.contains(bracketToken)) {
                content = content.replace(bracketToken, replacement);
            }
            content = content.replace(token, replacement);
        }
        return content;
    }

    @TestVisible
    private static SObject resolveCurrencyHolder(SObject record, String fieldPath) {
        if (record == null || String.isBlank(fieldPath) || !fieldPath.contains('.')) {
            return record;
        }
        List<String> parts = fieldPath.split('\\.');
        SObject current = record;
        for (Integer i = 0; i < parts.size() - 1; i++) {
            if (current == null) {
                return null;
            }
            try {
                current = current.getSObject(parts[i].trim());
            } catch (Exception ignored) {
                return null;
            }
        }
        return current;
    }

    private static Object resolveRawValue(Map<String, Object> recordMap, String fieldPath) {
        if (recordMap == null || String.isBlank(fieldPath)) {
            return null;
        }
        List<String> parts = fieldPath.split('\\.');
        Map<String, Object> current = recordMap;
        for (Integer i = 0; i < parts.size(); i++) {
            Object val = getIgnoreCase(current, parts[i]);
            if (i == parts.size() - 1) {
                return val;
            }
            if (!(val instanceof Map<String, Object>)) {
                return null;
            }
            current = (Map<String, Object>) val;
        }
        return null;
    }

    private static Object getIgnoreCase(Map<String, Object> source, String key) {
        if (source.containsKey(key)) {
            return source.get(key);
        }
        for (String existingKey : source.keySet()) {
            if (existingKey.equalsIgnoreCase(key)) {
                return source.get(existingKey);
            }
        }
        return null;
    }

    // The next %%token%% at or after fromIndex on one line: {start of the opening %%, end after the closing %%}, or null.
    // Found by position and not by a regular expression, which fails with "Regex too complicated" on a long text.
    private static List<Integer> nextToken(String text, Integer fromIndex) {
        Integer start = text.indexOf('%%', fromIndex);
        while (start >= 0) {
            Integer finish = text.indexOf('%%', start + 2);
            if (finish < 0) { return null; }
            String name = text.substring(start + 2, finish);
            if (!name.contains('\n') && !name.contains('\r')) { return new List<Integer>{ start, finish + 2 }; }
            start = text.indexOf('%%', start + 1);
        }
        return null;
    }

    private static List<String> tokensIn(String text) {
        List<String> tokens = new List<String>();
        List<Integer> found = nextToken(text, 0);
        while (found != null) {
            tokens.add(text.substring(found[0] + 2, found[1] - 2));
            found = nextToken(text, found[1]);
        }
        return tokens;
    }

    // The value of a token that is not a list: a plain name, or a path through nested maps. Lists and maps give nothing.
    private static String valueOf(Map<String, Object> mp, String token) {
        Object value = token.contains('.') ? getDataFromMap(mp, token.split('\\.'), 0) : mp.get(token);
        return (value == null || value instanceof List<Object> || value instanceof Map<String, Object>) ? '' : String.valueOf(value);
    }

    // Every %%token%% that is still in the text becomes its value, or nothing.
    private static String replaceScalars(Map<String, Object> mp, String text) {
        List<String> parts = new List<String>();
        Integer startAt = 0;
        List<Integer> found = nextToken(text, 0);
        while (found != null) {
            parts.add(text.substring(startAt, found[0]));
            parts.add(safeText(valueOf(mp, text.substring(found[0] + 2, found[1] - 2))));
            startAt = found[1];
            found = nextToken(text, startAt);
        }
        parts.add(text.substring(startAt));
        return String.join(parts, '');
    }

    // Text from a Flow or Apex class goes into XHTML: & and < must not break the PDF page. A value that holds real HTML tags (a known list, not any <word>) is kept.
    private static String safeText(String value) {
        if (value == null) { return ''; }
        String safe = Pattern.compile('&(?!#?\\w+;)').matcher(value).replaceAll('&amp;');
        if (!Pattern.compile('(?i)</?(p|br|b|i|u|s|strong|em|span|div|a|img|ul|ol|li|table|thead|tbody|tfoot|tr|th|td|h[1-6]|sub|sup|font|hr|blockquote|pre|code|small|big)(\\s[^>]*)?/?>').matcher(safe).find()) {
            safe = safe.replace('<', '&lt;').replace('>', '&gt;');
        }
        return safe;
    }

    // ##Section name## inside a section is replaced by the Table section of that name in the same template (never one of another
    // template or version). A table inside a paragraph on its own replaces the paragraph. Tables may contain further placeholders.
    // Returns the names of the tables that were embedded (they are not printed a second time).
    private static Set<String> embedTables(List<Document_Template_Section__c> sections) {
        Map<String, String> tables = new Map<String, String>();
        for (Document_Template_Section__c section : sections) {
            if (!section.isSet('Name') || !section.isSet('Type__c')) { continue; }
            if (section.Type__c == 'Table' && String.isNotBlank(section.Section_Content__c) && !tables.containsKey(section.Name)) {
                tables.put(section.Name, section.Section_Content__c);
            }
        }
        for (String tableName : tables.keySet()) {
            if (hasTableCycle(tableName, tables, new Set<String>(), new Set<String>())) {
                System.debug(LoggingLevel.WARN, 'MergeFieldsClass.embedTables: cyclic Table embedding detected from ##' + tableName + '##; the existing five-pass expansion limit is unchanged.');
                break;
            }
        }
        Set<String> used = new Set<String>();
        Set<String> warnedMissing = new Set<String>();
        for (Integer pass = 0; pass < 5; pass++) {
            Boolean changed = false;
            for (Document_Template_Section__c section : sections) {
                String content = section.Section_Content__c;
                if (!section.isSet('Name') || String.isBlank(content) || !content.contains('##')) { continue; }
                Boolean jsonContent = isJsonObjectOrArray(content);
                for (String referencedName : tablePlaceholders(content)) {
                    if (!tables.containsKey(referencedName) && !warnedMissing.contains(referencedName)) {
                        System.debug(LoggingLevel.WARN, 'MergeFieldsClass.embedTables: no Table section named "' + referencedName + '" for placeholder ##' + referencedName + '## in section "' + section.Name + '".');
                        warnedMissing.add(referencedName);
                    }
                }
                for (String name : tables.keySet()) {
                    String token = '##' + name + '##';
                    if (name == section.Name || !content.contains(token)) { continue; }
                    content = jsonContent
                        ? content.replace(token, jsonStringContents(tables.get(name)))
                        : replaceToken(content, token, tables.get(name));
                    used.add(name);
                    changed = true;
                }
                section.Section_Content__c = content;
                if (section.Type__c == 'Table' && tables.containsKey(section.Name)) { tables.put(section.Name, content); }
            }
            if (!changed) { break; }
        }
        return used;
    }

    private static List<String> tablePlaceholders(String content) {
        List<String> names = new List<String>();
        Integer start = content.indexOf('##');
        while (start >= 0) {
            Integer finish = content.indexOf('##', start + 2);
            if (finish < 0) { break; }
            String name = content.substring(start + 2, finish);
            if (!String.isBlank(name) && !name.contains('\n') && !name.contains('\r') && !names.contains(name)) {
                names.add(name);
            }
            start = content.indexOf('##', finish + 2);
        }
        return names;
    }

    private static Boolean hasTableCycle(String name, Map<String, String> tables, Set<String> visiting, Set<String> visited) {
        if (visiting.contains(name)) { return true; }
        if (visited.contains(name)) { return false; }
        visiting.add(name);
        for (String dependency : tablePlaceholders(tables.get(name))) {
            if (tables.containsKey(dependency) && hasTableCycle(dependency, tables, visiting, visited)) { return true; }
        }
        visiting.remove(name);
        visited.add(name);
        return false;
    }

    private static Boolean isJsonObjectOrArray(String content) {
        String value = content == null ? '' : content.trim();
        if (!(value.startsWith('{') || value.startsWith('['))) { return false; }
        try {
            Object parsed = JSON.deserializeUntyped(value);
            return parsed instanceof Map<String, Object> || parsed instanceof List<Object>;
        } catch (Exception ignored) {
            return false;
        }
    }

    private static String jsonStringContents(String value) {
        String quoted = JSON.serialize(value == null ? '' : value);
        return quoted.substring(1, quoted.length() - 1);
    }

    private static List<Document_Template_Section__c> withoutEmbeddedTables(List<Document_Template_Section__c> sections, Set<String> embeddedNames) {
        List<Document_Template_Section__c> kept = new List<Document_Template_Section__c>();
        for (Document_Template_Section__c section : sections) {
            if (!(section.isSet('Name') && section.Type__c == 'Table' && embeddedNames.contains(section.Name))) { kept.add(section); }
        }
        return kept;
    }

    // Literal replacement (no regular expression, so $ and \ in the table are kept); a paragraph that holds only the token goes away with it.
    private static String replaceToken(String content, String token, String replacement) {
        String result = '';
        Integer startAt = 0;
        while (true) {
            Integer at = content.indexOf(token, startAt);
            if (at < 0) { break; }
            Integer pOpen = content.lastIndexOf('<p', at);
            Integer pOpenEnd = pOpen >= 0 ? content.indexOf('>', pOpen) : -1;
            Integer pClose = content.indexOf('</p>', at + token.length());
            Boolean alone = pOpen >= startAt && pOpenEnd >= 0 && pOpenEnd < at && pClose >= 0
                && (content.substring(pOpen, pOpen + 3) == '<p>' || content.substring(pOpen, pOpen + 3) == '<p ')
                && blankText(content.substring(pOpenEnd + 1, at)) && blankText(content.substring(at + token.length(), pClose));
            if (alone) {
                result += content.substring(startAt, pOpen) + replacement;
                startAt = pClose + 4;
            } else {
                result += content.substring(startAt, at) + replacement;
                startAt = at + token.length();
            }
        }
        return result + content.substring(startAt);
    }

    private static Boolean blankText(String text) {
        return String.isBlank(text.replace('<br>', '').replace('<br/>', '').replace('<br />', '').replace('&nbsp;', ''));
    }

    private static Boolean hasDynamicTables(List<Document_Template_Section__c> sections) {
        for (Document_Template_Section__c section : sections) {
            if (section.Type__c != 'Table' || String.isBlank(section.Section_Details__c)) { continue; }
            Map<String, Object> details = (Map<String, Object>) JSON.deserializeUntyped(section.Section_Details__c);
            Object extensionValue = details.get('dxTableV1');
            if (extensionValue instanceof Map<String, Object>) {
                Map<String, Object> extension = (Map<String, Object>) extensionValue;
                Object repeatValue = extension.get('repeat');
                if (repeatValue instanceof Map<String, Object> && Boolean.valueOf(String.valueOf(((Map<String, Object>) repeatValue).get('enabled')))) {
                    return true;
                }
                Object filtersValue = extension.get('filters');
                if (filtersValue instanceof Map<String, Object>) {
                    Map<String, Object> filters = (Map<String, Object>) filtersValue;
                    Object columnsValue = filters.get('columns');
                    if (columnsValue instanceof Map<String, Object> && !((Map<String, Object>) columnsValue).isEmpty()) { return true; }
                    Object rowsValue = filters.get('rows');
                    if (rowsValue instanceof Map<String, Object> && !((Map<String, Object>) rowsValue).isEmpty()) { return true; }
                }
            }
        }
        return false;
    }

    private static List<Document_Template_Section__c> copySections(List<Document_Template_Section__c> sections) {
        List<Document_Template_Section__c> copies = new List<Document_Template_Section__c>();
        for (Document_Template_Section__c section : sections) {
            copies.add(section.clone(true, true, true, true));
        }
        return copies;
    }

    private static void expandDynamicTables(
        List<Document_Template_Section__c> sections,
        Id parentId,
        DxCurrencyFormat.CurrencySettings currencySettings,
        String resolvedDocIso
    ) {
        if (parentId == null) { return; }
        Map<String, Object> parentRuleValues = tableParentRuleValues(sections, parentId);
        Map<String, Schema.SObjectField> parentFields = parentId.getSObjectType().getDescribe().fields.getMap();
        for (Document_Template_Section__c section : sections) {
            if (section.Type__c != 'Table' || String.isBlank(section.Section_Details__c) || String.isBlank(section.Section_Content__c)) { continue; }
            Map<String, Object> details = (Map<String, Object>) JSON.deserializeUntyped(section.Section_Details__c);
            Object extensionValue = details.get('dxTableV1');
            if (!(extensionValue instanceof Map<String, Object>)) { continue; }
            Map<String, Object> extension = (Map<String, Object>) extensionValue;
            Object filtersValue = extension.get('filters');
            Map<String, Object> filters = filtersValue instanceof Map<String, Object>
                ? (Map<String, Object>) filtersValue
                : new Map<String, Object>();
            Object columnRulesValue = filters.get('columns');
            if (columnRulesValue instanceof Map<String, Object>) {
                section.Section_Content__c = applyTableColumnFilters(
                    section.Section_Content__c,
                    (Map<String, Object>) columnRulesValue,
                    parentRuleValues,
                    parentFields
                );
            }
            Object repeatValue = extension.get('repeat');
            if (!(repeatValue instanceof Map<String, Object>)) { continue; }
            Map<String, Object> repeat = (Map<String, Object>) repeatValue;
            if (!Boolean.valueOf(String.valueOf(repeat.get('enabled')))) { continue; }
            Object chartValue = details.get('dxChartV1');
            Map<String, Object> chartSpec = chartValue instanceof Map<String, Object>
                ? (Map<String, Object>) chartValue
                : null;
            Object rowRulesValue = filters.get('rows');
            String rowId = repeat.get('templateRowId') == null ? '' : String.valueOf(repeat.get('templateRowId'));
            Object rowRuleValue = rowRulesValue instanceof Map<String, Object>
                ? ((Map<String, Object>) rowRulesValue).get(rowId)
                : null;
            DxMergeCollector.setSection(section.Id, section.Name);   // pre-flight only
            section.Section_Content__c = expandDynamicTable(
                section.Section_Content__c,
                repeat,
                rowRuleValue instanceof Map<String, Object> ? (Map<String, Object>) rowRuleValue : null,
                chartSpec,
                parentId,
                currencySettings,
                resolvedDocIso
            );
        }
    }

    private static List<Rule_Condition__c> tableRuleConditions(Map<String, Object> definition) {
        List<Rule_Condition__c> conditions = new List<Rule_Condition__c>();
        if (definition == null || !(definition.get('conditions') instanceof List<Object>)) { return conditions; }
        for (Object value : (List<Object>) definition.get('conditions')) {
            if (!(value instanceof Map<String, Object>)) { continue; }
            Map<String, Object> condition = (Map<String, Object>) value;
            String name = condition.get('conditionName') == null ? '' : String.valueOf(condition.get('conditionName'));
            String field = condition.get('selectedField') == null ? '' : String.valueOf(condition.get('selectedField'));
            if (String.isBlank(name) || String.isBlank(field)) { continue; }
            conditions.add(new Rule_Condition__c(
                Name = name,
                Condition_Field__c = field,
                Operator__c = condition.get('operator') == null ? '' : String.valueOf(condition.get('operator')),
                Value__c = condition.get('value') == null ? '' : String.valueOf(condition.get('value'))
            ));
        }
        return conditions;
    }

    private static String tableRuleExpression(Map<String, Object> definition) {
        return definition == null || definition.get('expression') == null ? '' : String.valueOf(definition.get('expression'));
    }

    private static Boolean tableRuleFieldsReadable(List<Rule_Condition__c> conditions, Map<String, Schema.SObjectField> fields) {
        if (conditions.isEmpty()) { return false; }
        for (Rule_Condition__c condition : conditions) {
            String fieldName = condition.Condition_Field__c == null ? '' : condition.Condition_Field__c.trim();
            if (!Pattern.matches('[a-zA-Z][a-zA-Z0-9_]*', fieldName)) { return false; }
            Schema.SObjectField field = fields.get(fieldName.toLowerCase());
            if (field == null || !field.getDescribe().isAccessible()) { return false; }
        }
        return true;
    }

    private static Map<String, Object> tableParentRuleValues(List<Document_Template_Section__c> sections, Id parentId) {
        Map<String, Object> values = new Map<String, Object>();
        Map<String, Schema.SObjectField> fields = parentId.getSObjectType().getDescribe().fields.getMap();
        Set<String> selected = new Set<String>{ 'Id' };
        for (Document_Template_Section__c section : sections) {
            if (section.Type__c != 'Table' || String.isBlank(section.Section_Details__c)) { continue; }
            Map<String, Object> details = (Map<String, Object>) JSON.deserializeUntyped(section.Section_Details__c);
            Object extensionValue = details.get('dxTableV1');
            if (!(extensionValue instanceof Map<String, Object>)) { continue; }
            Object filtersValue = ((Map<String, Object>) extensionValue).get('filters');
            if (!(filtersValue instanceof Map<String, Object>)) { continue; }
            Object columnsValue = ((Map<String, Object>) filtersValue).get('columns');
            if (!(columnsValue instanceof Map<String, Object>)) { continue; }
            for (Object ruleValue : ((Map<String, Object>) columnsValue).values()) {
                if (!(ruleValue instanceof Map<String, Object>)) { continue; }
                List<Rule_Condition__c> conditions = tableRuleConditions((Map<String, Object>) ruleValue);
                for (Rule_Condition__c condition : conditions) {
                    String fieldName = condition.Condition_Field__c.trim();
                    Schema.SObjectField field = fields.get(fieldName.toLowerCase());
                    if (Pattern.matches('[a-zA-Z][a-zA-Z0-9_]*', fieldName) && field != null && field.getDescribe().isAccessible()) {
                        selected.add(field.getDescribe().getName());
                    } else {
                        System.debug(LoggingLevel.WARN, 'MergeFieldsClass: a table column rule field is not readable on the parent record; that rule is skipped.');
                    }
                }
            }
        }
        if (selected.size() == 1) { return values; }
        String objectName = parentId.getSObjectType().getDescribe().getName();
        String query = 'SELECT ' + String.join(new List<String>(selected), ', ') + ' FROM ' + objectName
            + ' WHERE Id = :parentId WITH SECURITY_ENFORCED';
        List<SObject> records = Database.query(query);
        if (!records.isEmpty()) {
            values = (Map<String, Object>) JSON.deserializeUntyped(JSON.serialize(records[0]));
        }
        return values;
    }

    private static String applyTableColumnFilters(
        String content,
        Map<String, Object> columnRules,
        Map<String, Object> parentValues,
        Map<String, Schema.SObjectField> parentFields
    ) {
        String result = content;
        for (String columnId : columnRules.keySet()) {
            Object ruleValue = columnRules.get(columnId);
            if (!(ruleValue instanceof Map<String, Object>)) { continue; }
            Map<String, Object> definition = (Map<String, Object>) ruleValue;
            List<Rule_Condition__c> conditions = tableRuleConditions(definition);
            String expression = tableRuleExpression(definition);
            if (String.isBlank(expression) || !tableRuleFieldsReadable(conditions, parentFields)) {
                System.debug(LoggingLevel.WARN, 'MergeFieldsClass: an invalid or unreadable table column rule was skipped.');
                continue;
            }
            if (SectionVisibility.isVisible(expression, conditions, parentValues)) { continue; }
            Matcher columnMatcher = Pattern.compile('(?i)^Header\\s+([1-9][0-9]*)$').matcher(columnId);
            if (!columnMatcher.matches()) { continue; }
            String columnNumber = columnMatcher.group(1);
            result = hideTableCell(result, 'data-headercell', columnId);
            Matcher bodyCells = Pattern.compile('data-bodycell="[^"]*col' + columnNumber + '"').matcher(result);
            Set<String> cellIds = new Set<String>();
            while (bodyCells.find()) {
                String matched = bodyCells.group();
                cellIds.add(matched.substring('data-bodycell="'.length(), matched.length() - 1));
            }
            for (String cellId : cellIds) { result = hideTableCell(result, 'data-bodycell', cellId); }
        }
        return result;
    }

    private static String hideTableCell(String content, String attribute, String value) {
        String needle = attribute + '="' + value + '"';
        Integer searchAt = 0;
        String result = content;
        while (true) {
            Integer attributeAt = result.indexOf(needle, searchAt);
            if (attributeAt < 0) { return result; }
            Integer tagStart = result.lastIndexOf('<', attributeAt);
            Integer tagEnd = result.indexOf('>', attributeAt);
            if (tagStart < 0 || tagEnd < 0) { return result; }
            String tag = result.substring(tagStart, tagEnd + 1);
            Matcher styleMatcher = Pattern.compile('(?i)\\bstyle\\s*=\\s*"([^"]*)"').matcher(tag);
            String replacementTag;
            if (styleMatcher.find()) {
                String style = styleMatcher.group(1);
                String nextStyle = style.toLowerCase().contains('display: none')
                    ? style
                    : style + (String.isBlank(style) ? '' : ' ') + 'display: none;';
                replacementTag = tag.substring(0, styleMatcher.start(1)) + nextStyle + tag.substring(styleMatcher.end(1));
            } else {
                replacementTag = tag.substring(0, tag.length() - 1) + ' style="display: none;">';
            }
            result = result.substring(0, tagStart) + replacementTag + result.substring(tagEnd + 1);
            searchAt = tagStart + replacementTag.length();
        }
        return result;
    }

    private static List<Document_Template_Section__c> mergeDynamicTablesMultiple(
        List<Document_Template_Section__c> sourceSections,
        List<String> recordIds
    ) {
        List<Document_Template_Section__c> output = new List<Document_Template_Section__c>();
        if (recordIds == null || recordIds.isEmpty()) { return output; }
        String mainObject = ((Id) recordIds[0]).getSObjectType().getDescribe().getName();
        String combined = '';
        for (Document_Template_Section__c section : sourceSections) { combined += section.Section_Content__c; }
        MultiRecordSections perRecord = new MultiRecordSections(sourceSections, recordIds);
        DxCurrencyFormat.CurrencySettings currencySettings = perRecord.getCurrencySettings();
        Map<String, String> parentTokens = collectMergeTokens(combined + perRecord.translatedText(), mainObject);
        String fields = buildSoqlFields(mainObject, parentTokens, currencySettings);
        String query = 'SELECT ' + (String.isBlank(fields) ? 'Id' : fields) + ' FROM ' + mainObject
            + ' WHERE Id IN :recordIds WITH SECURITY_ENFORCED';
        Integer recordIndex = 0;
        for (SObject parentRecord : Database.query(query)) {
            List<Document_Template_Section__c> rendered = renderDynamicSectionsForRecord(sourceSections, parentRecord, mainObject, parentTokens, perRecord, currencySettings);
            for (Document_Template_Section__c section : rendered) {
                if (recordIndex == 0 || (section.Type__c != 'Header' && section.Type__c != 'Footer')) {
                    output.add(section);
                }
            }
            recordIndex++;
        }
        return output;
    }

    private static Map<Id, List<Document_Template_Section__c>> mergeDynamicTablesMultiplePdf(
        List<Document_Template_Section__c> sourceSections,
        List<String> recordIds
    ) {
        Map<Id, List<Document_Template_Section__c>> output = new Map<Id, List<Document_Template_Section__c>>();
        if (recordIds == null || recordIds.isEmpty()) { return output; }
        String mainObject = ((Id) recordIds[0]).getSObjectType().getDescribe().getName();
        String combined = '';
        for (Document_Template_Section__c section : sourceSections) { combined += section.Section_Content__c; }
        MultiRecordSections perRecord = new MultiRecordSections(sourceSections, recordIds);
        DxCurrencyFormat.CurrencySettings currencySettings = perRecord.getCurrencySettings();
        Map<String, String> parentTokens = collectMergeTokens(combined + perRecord.translatedText(), mainObject);
        String fields = buildSoqlFields(mainObject, parentTokens, currencySettings);
        String query = 'SELECT ' + (String.isBlank(fields) ? 'Id' : fields) + ' FROM ' + mainObject
            + ' WHERE Id IN :recordIds WITH SECURITY_ENFORCED';
        for (SObject parentRecord : Database.query(query)) {
            output.put(parentRecord.Id, renderDynamicSectionsForRecord(sourceSections, parentRecord, mainObject, parentTokens, perRecord, currencySettings));
        }
        return output;
    }

    private static List<Document_Template_Section__c> renderDynamicSectionsForRecord(
        List<Document_Template_Section__c> sourceSections,
        SObject parentRecord,
        String mainObject,
        Map<String, String> parentTokens,
        MultiRecordSections perRecord,
        DxCurrencyFormat.CurrencySettings currencySettings
    ) {
        String currencyStyle = currencySettings == null ? null : currencySettings.style;
        String resolvedDocIso = (currencySettings != null && !DxCurrencyFormat.isMultiCurrency())
            ? DxCurrencyFormat.resolveEffectiveCurrency(currencySettings, parentRecord, null, true)
            : null;
        List<Document_Template_Section__c> sections = copySections(sourceSections);
        expandDynamicTables(sections, parentRecord.Id, currencySettings, resolvedDocIso);
        sections = perRecord.forRecord(withoutEmbeddedTables(sections, embedTables(sections)), parentRecord.Id);
        for (Document_Template_Section__c section : sections) {
            section.Section_Content__c = customLogic(new Map<String, Object>(), section.Section_Content__c);
        }
        Map<String, Object> parentMap = (Map<String, Object>) JSON.deserializeUntyped(JSON.serialize(parentRecord));
        for (Document_Template_Section__c section : sections) {
            section.Section_Content__c = replaceMergeTokens(
                section.Section_Content__c,
                parentRecord,
                parentMap,
                mainObject,
                parentTokens,
                null,
                false,
                resolvedDocIso,
                currencyStyle
            );
        }
        return sections;
    }

    private static String expandDynamicTable(
        String content,
        Map<String, Object> config,
        Map<String, Object> rowRule,
        Map<String, Object> chartSpec,
        Id parentId,
        DxCurrencyFormat.CurrencySettings currencySettings,
        String resolvedDocIso
    ) {
        String relationshipName = config.get('relationship') == null ? '' : String.valueOf(config.get('relationship')).trim();
        String templateRowId = config.get('templateRowId') == null ? '' : String.valueOf(config.get('templateRowId')).trim();
        String sortFieldName = config.get('sortField') == null ? '' : String.valueOf(config.get('sortField')).trim();
        String sortDirection = config.get('sortDirection') == null ? 'ASC' : String.valueOf(config.get('sortDirection')).trim().toUpperCase();
        Integer rowLimit = 100;
        if (config.get('limit') != null) {
            try { rowLimit = Integer.valueOf(String.valueOf(config.get('limit'))); } catch (Exception ignored) { rowLimit = 0; }
        }
        if (String.isBlank(relationshipName) || !Pattern.matches('(?i)row[1-9][0-9]*', templateRowId)
            || (sortDirection != 'ASC' && sortDirection != 'DESC') || rowLimit < 1 || rowLimit > 200) {
            System.debug(LoggingLevel.WARN, 'MergeFieldsClass.expandDynamicTable: invalid dxTableV1 repeat configuration; section left unchanged.');
            return content;
        }

        Schema.DescribeSObjectResult parentDescribe = parentId.getSObjectType().getDescribe();
        Schema.ChildRelationship configuredRelationship;
        for (Schema.ChildRelationship candidate : parentDescribe.getChildRelationships()) {
            if (candidate.getRelationshipName() != null && candidate.getRelationshipName().equalsIgnoreCase(relationshipName)) {
                configuredRelationship = candidate;
                break;
            }
        }
        if (configuredRelationship == null || configuredRelationship.getField() == null) {
            System.debug(LoggingLevel.WARN, 'MergeFieldsClass.expandDynamicTable: child relationship "' + relationshipName + '" is not available from ' + parentDescribe.getName() + '.');
            return content;
        }

        Schema.DescribeSObjectResult childDescribe = configuredRelationship.getChildSObject().getDescribe();
        Schema.SObjectField lookupField = configuredRelationship.getField();
        Schema.DescribeFieldResult lookupDescribe = lookupField.getDescribe();
        if (!childDescribe.isAccessible() || !lookupDescribe.isAccessible() || !lookupDescribe.isFilterable()) {
            System.debug(LoggingLevel.WARN, 'MergeFieldsClass.expandDynamicTable: child relationship "' + relationshipName + '" is not readable for this user.');
            // As with no records: the headings stay, the repeating row goes, and no merge code is ever printed to this reader.
            List<String> rows = topLevelTableRows(content);
            Integer rowNumber = Integer.valueOf(templateRowId.substring(3));
            DxMergeCollector.recordEmptyList(null, null);   // pre-flight only
            String shown = rowNumber <= rows.size() ? content.replace(rows[rowNumber - 1], '') : content;
            return shown.replaceAll('(?i)\\{![^{}]*\\b' + childDescribe.getName() + '\\.[^{}]*\\}', '');
        }
        String childObject = childDescribe.getName();
        Map<String, Schema.SObjectField> childFields = childDescribe.fields.getMap();
        String canonicalSortField = '';
        if (String.isNotBlank(sortFieldName)) {
            Schema.SObjectField sortField = childFields.get(sortFieldName.toLowerCase());
            if (sortField == null || !sortField.getDescribe().isAccessible() || !sortField.getDescribe().isSortable()) {
                System.debug(LoggingLevel.WARN, 'MergeFieldsClass.expandDynamicTable: sort field "' + sortFieldName + '" is not available on ' + childObject + '.');
                return content;
            }
            canonicalSortField = sortField.getDescribe().getName();
        }

        Integer templateRowNumber = Integer.valueOf(templateRowId.substring(3));
        List<String> originalRows = topLevelTableRows(content);
        if (templateRowNumber < 1 || templateRowNumber > originalRows.size()) {
            System.debug(LoggingLevel.WARN, 'MergeFieldsClass.expandDynamicTable: template row "' + templateRowId + '" was not found.');
            return content;
        }
        String templateRow = originalRows[templateRowNumber - 1];
        Map<String, String> tokenToFieldPath = collectMergeTokens(templateRow, childObject);
        Map<String, String> pathByLowercase = new Map<String, String>();
        for (String path : tokenToFieldPath.values()) {
            if (isVirtualCurrencyTokenPath(path)) {
                continue;
            }
            pathByLowercase.put(path.toLowerCase(), path);
            String relCurrencyPath = MergeValueFormatter.currencyCodePath(childObject, path);
            if (String.isNotBlank(relCurrencyPath)) {
                pathByLowercase.put(relCurrencyPath.toLowerCase(), relCurrencyPath);
            }
        }
        String chartCategoryField = '';
        Map<String, String> chartSeriesFields = new Map<String, String>();
        Boolean renderChart = chartSpec != null && 'true' == String.valueOf(chartSpec.get('enabled'));
        if (renderChart) {
            String requestedCategory = chartSpec.get('categoryField') == null ? '' : String.valueOf(chartSpec.get('categoryField')).trim();
            Schema.SObjectField categoryField = childFields.get(requestedCategory.toLowerCase());
            if (categoryField == null && requestedCategory == '' && 'gauge' == String.valueOf(chartSpec.get('type'))) {
                chartCategoryField = '';   // a gauge shows one total and needs no category
            } else if (categoryField == null || !categoryField.getDescribe().isAccessible()) {
                System.debug(LoggingLevel.WARN, 'MergeFieldsClass.expandDynamicTable: chart category field is unavailable; chart omitted.');
                renderChart = false;
            } else {
                chartCategoryField = categoryField.getDescribe().getName();
                pathByLowercase.put(chartCategoryField.toLowerCase(), chartCategoryField);
            }
            Object rawSeries = chartSpec.get('series');
            if (!(rawSeries instanceof List<Object>) || ((List<Object>) rawSeries).isEmpty()) { renderChart = false; }
            if (renderChart) {
                for (Object rawSeriesItem : (List<Object>) rawSeries) {
                    if (!(rawSeriesItem instanceof Map<String, Object>)) { renderChart = false; break; }
                    Map<String, Object> item = (Map<String, Object>) rawSeriesItem;
                    String requestedField = item.get('field') == null ? '' : String.valueOf(item.get('field')).trim();
                    Schema.SObjectField seriesField = childFields.get(requestedField.toLowerCase());
                    if (seriesField == null || !seriesField.getDescribe().isAccessible()
                        || !new Set<Schema.DisplayType>{ Schema.DisplayType.CURRENCY, Schema.DisplayType.DOUBLE, Schema.DisplayType.INTEGER, Schema.DisplayType.LONG, Schema.DisplayType.PERCENT }.contains(seriesField.getDescribe().getType())) {
                        System.debug(LoggingLevel.WARN, 'MergeFieldsClass.expandDynamicTable: chart series field "' + requestedField + '" is unavailable or not numeric; chart omitted.');
                        renderChart = false;
                        break;
                    }
                    String canonicalField = seriesField.getDescribe().getName();
                    chartSeriesFields.put(requestedField, canonicalField);
                    pathByLowercase.put(canonicalField.toLowerCase(), canonicalField);
                }
            }
        }

        List<Rule_Condition__c> rowConditions = tableRuleConditions(rowRule);
        String rowExpression = tableRuleExpression(rowRule);
        Boolean applyRowRule = String.isNotBlank(rowExpression);
        if (applyRowRule && !tableRuleFieldsReadable(rowConditions, childFields)) {
            System.debug(LoggingLevel.WARN, 'MergeFieldsClass.expandDynamicTable: an invalid or unreadable child-row rule was skipped.');
            applyRowRule = false;
        }
        if (applyRowRule) {
            for (Rule_Condition__c condition : rowConditions) {
                Schema.SObjectField field = childFields.get(condition.Condition_Field__c.toLowerCase());
                pathByLowercase.put(field.getDescribe().getName().toLowerCase(), field.getDescribe().getName());
            }
        }

        Map<String, Schema.DescribeFieldResult> totalFields = new Map<String, Schema.DescribeFieldResult>();
        Matcher totalsMatcher = Pattern.compile('(?i)\\{\\{total:([a-zA-Z0-9_]+)\\}\\}').matcher(content);
        while (totalsMatcher.find()) {
            String requestedField = totalsMatcher.group(1);
            Schema.SObjectField totalField = childFields.get(requestedField.toLowerCase());
            if (totalField == null || !totalField.getDescribe().isAccessible()
                || !new Set<Schema.DisplayType>{ Schema.DisplayType.CURRENCY, Schema.DisplayType.DOUBLE, Schema.DisplayType.INTEGER, Schema.DisplayType.LONG, Schema.DisplayType.PERCENT }.contains(totalField.getDescribe().getType())) {
                System.debug(LoggingLevel.WARN, 'MergeFieldsClass.expandDynamicTable: total field "' + requestedField + '" is not a readable numeric field on ' + childObject + '.');
                continue;
            }
            String canonicalName = totalField.getDescribe().getName();
            totalFields.put(canonicalName, totalField.getDescribe());
            pathByLowercase.put(canonicalName.toLowerCase(), canonicalName);
        }

        List<String> selectFields = new List<String>{ 'Id' };
        for (String path : pathByLowercase.values()) {
            if (!selectFields.contains(path)) { selectFields.add(path); }
        }
        if (UserInfo.isMultiCurrencyOrganization() && childFields.containsKey('currencyisocode')
            && !selectFields.contains('CurrencyIsoCode')) {
            selectFields.add('CurrencyIsoCode');
        }
        String query = 'SELECT ' + String.join(selectFields, ', ') + ' FROM ' + childObject
            + ' WHERE ' + lookupDescribe.getName() + ' = :parentId WITH SECURITY_ENFORCED ORDER BY ';
        query += String.isBlank(canonicalSortField)
            ? 'Id ASC'
            : canonicalSortField + ' ' + sortDirection + ' NULLS LAST, Id ASC';
        query += ' LIMIT ' + rowLimit;
        List<SObject> queriedChildRows = Database.query(query);
        List<SObject> childRows = new List<SObject>();
        for (SObject child : queriedChildRows) {
            if (applyRowRule) {
                Map<String, Object> childValues = (Map<String, Object>) JSON.deserializeUntyped(JSON.serialize(child));
                if (!SectionVisibility.isVisible(rowExpression, rowConditions, childValues)) { continue; }
            }
            childRows.add(child);
        }

        if (childRows.isEmpty()) { DxMergeCollector.recordEmptyList(null, null); }   // pre-flight only
        DxMergeCollector.setSection(null, null);   // the tokens of the repeated rows are not reported one by one
        String currencyStyle = currencySettings == null ? null : currencySettings.style;
        Boolean useResolvedDocIso = currencySettings != null && !DxCurrencyFormat.isMultiCurrency() && String.isNotBlank(resolvedDocIso);
        List<String> rowIsoCodes = new List<String>();
        for (SObject child : childRows) {
            rowIsoCodes.add(useResolvedDocIso ? resolvedDocIso : DxCurrencyFormat.currencyOf(child));
        }
        Boolean mixedCurrencies = DxCurrencyFormat.isMixed(rowIsoCodes);

        List<String> replacementRows = new List<String>();
        Integer expandedRowNumber = 0;
        for (Integer rowIndex = 0; rowIndex < originalRows.size(); rowIndex++) {
            if (rowIndex != templateRowNumber - 1) {
                replacementRows.add(originalRows[rowIndex]);
                continue;
            }
            for (SObject child : childRows) {
                expandedRowNumber++;
                Map<String, Object> childMap = (Map<String, Object>) JSON.deserializeUntyped(JSON.serialize(child));
                String repeatedRow = replaceMergeTokens(templateRow, child, childMap, childObject, tokenToFieldPath, null, mixedCurrencies, useResolvedDocIso ? resolvedDocIso : null, currencyStyle);
                repeatedRow = repeatedRow.replace('data-rowvalue="' + templateRowNumber + '"', 'data-rowvalue="' + expandedRowNumber + '"');
                repeatedRow = replaceSerialNumber(repeatedRow, expandedRowNumber);
                replacementRows.add(repeatedRow);
            }
        }

        Integer tbodyOpen = content.toLowerCase().indexOf('<tbody');
        Integer tbodyStart = tbodyOpen < 0 ? -1 : content.indexOf('>', tbodyOpen);
        Integer tbodyEnd = tbodyStart < 0 ? -1 : content.toLowerCase().indexOf('</tbody>', tbodyStart);
        if (tbodyStart < 0 || tbodyEnd < 0) {
            System.debug(LoggingLevel.WARN, 'MergeFieldsClass.expandDynamicTable: table body is missing; dynamic rows were not expanded.');
            return content;
        }
        String rebuilt = content.substring(0, tbodyStart + 1) + String.join(replacementRows, '')
            + content.substring(tbodyEnd);
        SObject emptyCurrencyHolder = !useResolvedDocIso && childRows.isEmpty() && hasCurrencyTotalField(totalFields)
            ? queryParentCurrencyHolder(parentId)
            : null;
        rebuilt = replaceDynamicTotals(rebuilt, childRows, totalFields, emptyCurrencyHolder, useResolvedDocIso ? resolvedDocIso : null, currencyStyle);
        if (renderChart) {
            // A chart must never stop the document: its table and merge fields still print.
            try {
                rebuilt += renderDynamicTableChart(chartSpec, chartCategoryField, chartSeriesFields, childRows, useResolvedDocIso ? resolvedDocIso : null, currencyStyle);
            } catch (Exception error) {
                LogHandler.createLog((Id) null, 'MergeFieldsClass.expandDynamicTable()', 'chart', error.getMessage(), 'Exception');
                rebuilt += PdfChartRenderer.unavailable();
            }
        }
        return rebuilt;
    }

    @TestVisible
    private static String renderDynamicTableChart(
        Map<String, Object> configuredSpec,
        String categoryField,
        Map<String, String> seriesFields,
        List<SObject> rows
    ) {
        return renderDynamicTableChart(configuredSpec, categoryField, seriesFields, rows, null, null);
    }

    private static String renderDynamicTableChart(
        Map<String, Object> configuredSpec,
        String categoryField,
        Map<String, String> seriesFields,
        List<SObject> rows,
        String resolvedDocIso,
        String currencyStyle
    ) {
        List<Object> rendererSeries = new List<Object>();
        Object rawSeries = configuredSpec.get('series');
        for (Object rawItem : (List<Object>) rawSeries) {
            Map<String, Object> item = (Map<String, Object>) rawItem;
            String requestedField = String.valueOf(item.get('field'));
            String canonicalField = seriesFields.get(requestedField);
            if (canonicalField == null) { continue; }
            rendererSeries.add(new Map<String, Object>{
                'field' => canonicalField,
                'label' => item.get('label') == null ? canonicalField : item.get('label'),
                'color' => item.get('color')
            });
        }

        String chartSymbol = '';
        String chartIso = '';
        Set<String> currencySeriesFields = new Set<String>();
        if (!rows.isEmpty() && !rendererSeries.isEmpty()) {
            Map<String, Schema.SObjectField> rowFields = rows[0].getSObjectType().getDescribe().fields.getMap();
            Boolean hasCurrencySeries = false;
            for (Object rawItem : rendererSeries) {
                String field = String.valueOf(((Map<String, Object>) rawItem).get('field'));
                Schema.SObjectField described = rowFields.get(field.toLowerCase());
                if (described != null && described.getDescribe().getType() == Schema.DisplayType.CURRENCY) {
                    hasCurrencySeries = true;
                    currencySeriesFields.add(field);
                }
            }
            List<String> rowIsoCodes = new List<String>();
            for (SObject row : rows) {
                rowIsoCodes.add(String.isNotBlank(resolvedDocIso) ? resolvedDocIso : DxCurrencyFormat.currencyOf(row));
            }
            chartSymbol = resolveChartCurrencySymbol(hasCurrencySeries, rowIsoCodes, currencyStyle);
            if (chartSymbol == null) {
                return '';
            }
            if (hasCurrencySeries) {
                for (String code : rowIsoCodes) {
                    if (String.isNotBlank(code)) {
                        chartIso = code;
                        break;
                    }
                }
            }
        }

        Map<String, Map<String, Decimal>> groupedValues = new Map<String, Map<String, Decimal>>();
        for (SObject row : rows) {
            String category = categoryField == '' ? 'Total' : row.get(categoryField) == null ? 'Other' : String.valueOf(row.get(categoryField));
            if (!groupedValues.containsKey(category)) { groupedValues.put(category, new Map<String, Decimal>()); }
            Map<String, Decimal> values = groupedValues.get(category);
            for (String configuredField : seriesFields.keySet()) {
                String field = seriesFields.get(configuredField);
                Object rawValue = row.get(field);
                Decimal amount = rawValue == null ? 0 : Decimal.valueOf(String.valueOf(rawValue));
                values.put(field, (values.containsKey(field) ? values.get(field) : 0) + amount);
            }
        }
        List<String> categories = new List<String>(groupedValues.keySet());
        categories.sort();
        Boolean roundZeroDecimals = String.isNotBlank(chartIso) && DxCurrencyFormat.decimals(chartIso, 2) == 0;
        List<PdfChartRenderer.Point> points = new List<PdfChartRenderer.Point>();
        for (String category : categories) {
            Map<String, Decimal> pointValues = groupedValues.get(category);
            if (roundZeroDecimals) {
                for (String currencyField : currencySeriesFields) {
                    if (pointValues.containsKey(currencyField) && pointValues.get(currencyField) != null) {
                        pointValues.put(currencyField, pointValues.get(currencyField).setScale(0, RoundingMode.HALF_UP));
                    }
                }
            }
            points.add(new PdfChartRenderer.Point(category, pointValues));
        }

        Map<String, Object> rendererSpec = new Map<String, Object>();
        rendererSpec.putAll(configuredSpec);
        rendererSpec.put('series', rendererSeries);
        rendererSpec.put('currencySymbol', chartSymbol);
        return PdfChartRenderer.render(rendererSpec, points, 'true' == String.valueOf(configuredSpec.get('pageBreak')));
    }

    @TestVisible
    private static String resolveChartCurrencySymbol(Boolean hasCurrencySeries, List<String> rowIsoCodes) {
        return resolveChartCurrencySymbol(hasCurrencySeries, rowIsoCodes, null);
    }

    private static String resolveChartCurrencySymbol(Boolean hasCurrencySeries, List<String> rowIsoCodes, String currencyStyle) {
        if (!hasCurrencySeries || rowIsoCodes == null || rowIsoCodes.isEmpty()) {
            return '';
        }
        if (DxCurrencyFormat.isMixed(rowIsoCodes)) {
            DxCurrencyFormat.addWarning('Mixed currencies in chart rows; chart omitted.');
            System.debug(LoggingLevel.WARN, 'MergeFieldsClass.renderDynamicTableChart: mixed currencies in chart rows; chart omitted.');
            return null;
        }
        for (String code : rowIsoCodes) {
            if (String.isNotBlank(code)) {
                return String.isNotBlank(currencyStyle)
                    ? DxCurrencyFormat.prefixForStyle(code, currencyStyle)
                    : DxCurrencyFormat.prefix(code);
            }
        }
        return '';
    }

    private static Boolean hasCurrencyTotalField(Map<String, Schema.DescribeFieldResult> totalFields) {
        if (totalFields == null || totalFields.isEmpty()) {
            return false;
        }
        for (Schema.DescribeFieldResult dfr : totalFields.values()) {
            if (dfr != null && dfr.getType() == Schema.DisplayType.CURRENCY) {
                return true;
            }
        }
        return false;
    }

    private static SObject queryParentCurrencyHolder(Id parentId) {
        if (parentId == null || !UserInfo.isMultiCurrencyOrganization()) {
            return null;
        }
        Schema.DescribeSObjectResult parentDescribe = parentId.getSObjectType().getDescribe();
        Schema.SObjectField currencyField = parentDescribe.fields.getMap().get('currencyisocode');
        if (currencyField == null || !currencyField.getDescribe().isAccessible()) {
            return null;
        }
        List<SObject> parents = Database.query(
            'SELECT CurrencyIsoCode FROM ' + String.escapeSingleQuotes(parentDescribe.getName())
            + ' WHERE Id = :parentId WITH SECURITY_ENFORCED LIMIT 1'
        );
        return parents.isEmpty() ? null : parents[0];
    }

    private static List<String> topLevelTableRows(String content) {
        List<String> rows = new List<String>();
        Integer tbodyOpen = content.toLowerCase().indexOf('<tbody');
        Integer bodyStart = tbodyOpen < 0 ? -1 : content.indexOf('>', tbodyOpen) + 1;
        Integer bodyEnd = bodyStart < 0 ? -1 : content.toLowerCase().indexOf('</tbody>', bodyStart);
        if (bodyStart < 0 || bodyEnd < 0) { return rows; }
        String body = content.substring(bodyStart, bodyEnd);
        String lowerBody = body.toLowerCase();
        Integer pos = 0;
        Integer depth = 0;
        Integer start = -1;
        while (pos < body.length()) {
            Integer opening = lowerBody.indexOf('<tr', pos);
            Integer closing = lowerBody.indexOf('</tr', pos);
            if (opening >= 0 && (closing < 0 || opening < closing)) {
                Integer afterName = opening + 3;
                if (afterName < body.length() && !Pattern.matches('[\\s>]', body.substring(afterName, afterName + 1))) {
                    pos = afterName;
                    continue;
                }
                if (depth == 0) { start = opening; }
                depth++;
                Integer openEnd = body.indexOf('>', opening);
                pos = openEnd < 0 ? body.length() : openEnd + 1;
            } else if (closing >= 0) {
                Integer closeEnd = body.indexOf('>', closing);
                depth--;
                pos = closeEnd < 0 ? body.length() : closeEnd + 1;
                if (depth == 0 && start >= 0) {
                    rows.add(body.substring(start, pos));
                    start = -1;
                }
            } else {
                break;
            }
        }
        return rows;
    }

    private static String replaceSerialNumber(String row, Integer serialNumber) {
        Integer cellStart = row.toLowerCase().indexOf('class="serialnumber"');
        if (cellStart < 0) { return row; }
        Integer divStart = row.toLowerCase().indexOf('<div', cellStart);
        Integer divOpenEnd = divStart < 0 ? -1 : row.indexOf('>', divStart);
        Integer divEnd = divOpenEnd < 0 ? -1 : row.toLowerCase().indexOf('</div>', divOpenEnd);
        if (divOpenEnd < 0 || divEnd < 0) { return row; }
        return row.substring(0, divOpenEnd + 1) + serialNumber + row.substring(divEnd);
    }

    private static String replaceDynamicTotals(
        String content,
        List<SObject> childRows,
        Map<String, Schema.DescribeFieldResult> totalFields,
        SObject emptyCurrencyHolder,
        String resolvedDocIso,
        String currencyStyle
    ) {
        Matcher matcher = Pattern.compile('(?i)\\{\\{total:([a-zA-Z0-9_]+)\\}\\}').matcher(content);
        List<String> parts = new List<String>();
        Integer cursor = 0;
        List<String> rowIsoCodes;
        while (matcher.find()) {
            String requestedField = matcher.group(1);
            Schema.DescribeFieldResult fieldDescribe;
            for (String knownField : totalFields.keySet()) {
                if (knownField.equalsIgnoreCase(requestedField)) { fieldDescribe = totalFields.get(knownField); break; }
            }
            String formatted;
            if (fieldDescribe == null) {
                formatted = '';
            } else if (fieldDescribe.getType() == Schema.DisplayType.CURRENCY) {
                if (rowIsoCodes == null) {
                    rowIsoCodes = new List<String>();
                    for (SObject child : childRows) {
                        rowIsoCodes.add(String.isNotBlank(resolvedDocIso) ? resolvedDocIso : DxCurrencyFormat.currencyOf(child));
                    }
                }
                List<Decimal> values = new List<Decimal>();
                for (SObject child : childRows) {
                    Object raw = child.get(fieldDescribe.getName());
                    values.add(raw == null ? null : Decimal.valueOf(String.valueOf(raw)));
                }
                String emptyIso = String.isNotBlank(resolvedDocIso) ? resolvedDocIso : DxCurrencyFormat.currencyOf(emptyCurrencyHolder);
                formatted = formatCurrencyTotal(fieldDescribe, values, rowIsoCodes, emptyIso, currencyStyle);
            } else {
                Decimal total = 0;
                for (SObject child : childRows) {
                    Object value = child.get(fieldDescribe.getName());
                    if (value != null) { total += Decimal.valueOf(String.valueOf(value)); }
                }
                formatted = MergeValueFormatter.format(fieldDescribe, total, childRows.isEmpty() ? null : childRows[0]);
            }
            parts.add(content.substring(cursor, matcher.start()));
            parts.add(formatted);
            cursor = matcher.end();
        }
        if (cursor == 0) { return content; }
        parts.add(content.substring(cursor));
        return String.join(parts, '');
    }

    @TestVisible
    private static String formatCurrencyTotal(
        Schema.DescribeFieldResult fieldDescribe,
        List<Decimal> values,
        List<String> rowIsoCodes,
        String emptyIsoCode
    ) {
        return formatCurrencyTotal(fieldDescribe, values, rowIsoCodes, emptyIsoCode, null);
    }

    @TestVisible
    private static String formatCurrencyTotal(
        Schema.DescribeFieldResult fieldDescribe,
        List<Decimal> values,
        List<String> rowIsoCodes,
        String emptyIsoCode,
        String currencyStyle
    ) {
        if (fieldDescribe == null) {
            return '';
        }
        if (values == null || values.isEmpty()) {
            return MergeValueFormatter.formatCurrency(fieldDescribe, 0, emptyIsoCode, false, currencyStyle);
        }
        if (!DxCurrencyFormat.isMixed(rowIsoCodes)) {
            Decimal total = 0;
            for (Decimal value : values) {
                if (value != null) {
                    total += value;
                }
            }
            String singleCode;
            if (rowIsoCodes != null) {
                for (String code : rowIsoCodes) {
                    if (String.isNotBlank(code)) {
                        singleCode = code;
                        break;
                    }
                }
            }
            return MergeValueFormatter.formatCurrency(fieldDescribe, total, singleCode, false, currencyStyle);
        }
        Map<String, Decimal> totalsByCode = new Map<String, Decimal>();
        for (Integer i = 0; i < values.size(); i++) {
            if (values[i] == null) {
                continue;
            }
            String rawCode = (rowIsoCodes != null && i < rowIsoCodes.size()) ? rowIsoCodes[i] : null;
            String code = String.isBlank(rawCode) ? UserInfo.getDefaultCurrency() : rawCode.trim().toUpperCase();
            totalsByCode.put(code, (totalsByCode.containsKey(code) ? totalsByCode.get(code) : 0) + values[i]);
        }
        if (totalsByCode.isEmpty()) {
            return '';
        }
        List<String> sortedCodes = new List<String>(totalsByCode.keySet());
        sortedCodes.sort();
        List<String> lines = new List<String>();
        for (String code : sortedCodes) {
            lines.add(MergeValueFormatter.formatCurrency(fieldDescribe, totalsByCode.get(code), code, true, currencyStyle));
        }
        return String.join(lines, '<br/>');
    }

    // Recursive method to navigate through the map or list structure
    private static Object getDataFromMap(Object current, List<String> path, Integer index) {
        if (index >= path.size()) {
            return null;
        }
        String keyOrIndex = path[index];
        if (index == path.size() - 1) {
            if (current instanceof Map<String, Object>) {
                return ((Map<String, Object>) current).get(keyOrIndex);
            } else {
                return current;
            }
        }
    
        if (current instanceof Map<String, Object>) {
            Map<String, Object> currentMap = (Map<String, Object>) current;
            current = currentMap.get(keyOrIndex);
            return getDataFromMap(current, path, index + 1);
        }
    
        if (current instanceof List<Object>) {
            try {
                Integer listIndex = Integer.valueOf(path[index + 1]);
                List<Object> currentList = (List<Object>) current;
                if (listIndex >= 0 && listIndex < currentList.size()) {
                    current = currentList.get(listIndex);
                    return getDataFromMap(current, path, index + 2);
                } else {
                    return null;
                }
            } catch (Exception e) {
                return null;
            }
        }
        return null;
    }
    
    // Method to retrieve data based on the token path
    private static List<Map<String, Object>> getDataFromMap(Map<String, Object> mp, List<String> tokens) {
        if (tokens.isEmpty()) {
            return new List<Map<String, Object>>();
        }
        List<String> path = tokens[0].split('\\.');
        Object result = getDataFromMap(mp, path, 0);
    
        if (result instanceof List<Object>) {
            List<Object> resultList = (List<Object>) result;
            List<Map<String, Object>> finalResultList = new List<Map<String, Object>>();
            for (Object item : resultList) {
                if (item instanceof Map<String, Object>) {
                    finalResultList.add((Map<String, Object>) item);
                } else {
                    System.debug('Item in list is not a Map<String, Object>: ' + item);
                }
            }
            return finalResultList;
        } else {
            return new List<Map<String, Object>>();
        }
    }
    
    // Helper method to get the token value from the data map
    private static String getTokenValue(Map<String, Object> data, String token) {
        List<String> parts = token.split('\\.');
        String lastPart = parts[parts.size() - 1];
        return data.containsKey(lastPart) ? String.valueOf(data.get(lastPart)) : '';
    }
}
