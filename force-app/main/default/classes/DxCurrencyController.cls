/**
 * @description Provides org-active currency ISO codes for the currency symbol picker
 *              without introducing a compile-time metadata dependency on CurrencyType.
 */
public with sharing class DxCurrencyController {

    public class Option implements System.Comparable {
        @AuraEnabled public String label;
        @AuraEnabled public String value;

        public Option(String label, String value) {
            this.label = label;
            this.value = value;
        }

        public Integer compareTo(Object other) {
            Option that = (Option) other;
            String a = this.label == null ? '' : this.label.toLowerCase();
            String b = that == null || that.label == null ? '' : that.label.toLowerCase();
            Integer cmp = a.compareTo(b);
            if (cmp != 0) {
                return cmp;
            }
            String va = this.value == null ? '' : this.value.toLowerCase();
            String vb = that == null || that.value == null ? '' : that.value.toLowerCase();
            return va.compareTo(vb);
        }
    }

    public class SettingsView {
        @AuraEnabled public String settingsJson;
        @AuraEnabled public Boolean multiCurrency;
        @AuraEnabled public List<Option> fieldOptions;
        @AuraEnabled public List<Option> currencyOptions;
    }

    // the message is set too, so that it can be read in Apex as well as in the component
    private static AuraHandledException failure(String message) {
        AuraHandledException problem = new AuraHandledException(message);
        problem.setMessage(message);
        return problem;
    }

    /**
     * @description Returns persisted template currency settings and selectable field/currency options.
     */
    @AuraEnabled
    public static SettingsView getSettings(Id templateId) {
        if (templateId == null) {
            throw failure('Template ID is required.');
        }
        if (!Schema.SObjectType.Document_Template__c.isAccessible()
            || !Schema.SObjectType.Document_Template__c.fields.Currency_Settings__c.isAccessible()
            || !Schema.SObjectType.Document_Template__c.fields.Related_To_Type__c.isAccessible()) {
            throw failure('Insufficient permissions to read Document Template currency settings.');
        }
        List<Document_Template__c> templates = [
            SELECT Id, Currency_Settings__c, Related_To_Type__c
            FROM Document_Template__c
            WHERE Id = :templateId
            WITH SECURITY_ENFORCED
            LIMIT 1
        ];
        if (templates.isEmpty()) {
            throw failure('Document Template not found.');
        }
        Document_Template__c tpl = templates[0];

        SettingsView view = new SettingsView();
        view.settingsJson = tpl.Currency_Settings__c;
        view.multiCurrency = multiCurrencyOverride != null
            ? multiCurrencyOverride
            : DxCurrencyFormat.isMultiCurrency();
        view.fieldOptions = buildFieldOptions(tpl.Related_To_Type__c);
        view.currencyOptions = buildCurrencyOptions();
        return view;
    }

    /**
     * @description Validates and persists per-template currency settings unless the template is locked.
     */
    @AuraEnabled
    public static void saveSettings(Id templateId, String settingsJson) {
        if (templateId == null) {
            throw failure('Template ID is required.');
        }
        if (!Schema.SObjectType.Document_Template__c.isAccessible()
            || !Schema.SObjectType.Document_Template__c.isUpdateable()
            || !Schema.SObjectType.Document_Template__c.fields.Currency_Settings__c.isAccessible()
            || !Schema.SObjectType.Document_Template__c.fields.Currency_Settings__c.isUpdateable()
            || !Schema.SObjectType.Document_Template__c.fields.IsActive__c.isAccessible()
            || !Schema.SObjectType.Document_Template__c.fields.Previously_Active__c.isAccessible()
            || !Schema.SObjectType.Document_Template__c.fields.Related_To_Type__c.isAccessible()) {
            throw failure('Insufficient permissions to update Document Template currency settings.');
        }
        List<Document_Template__c> templates = [
            SELECT Id, IsActive__c, Previously_Active__c, Related_To_Type__c
            FROM Document_Template__c
            WHERE Id = :templateId
            WITH SECURITY_ENFORCED
            LIMIT 1
        ];
        if (templates.isEmpty()) {
            throw failure('Document Template not found.');
        }
        Document_Template__c tpl = templates[0];
        if (tpl.IsActive__c == true || tpl.Previously_Active__c == true) {
            throw failure('Active or previously active templates cannot be edited. Create a new version to make changes.');
        }

        String normalizedJson = validateAndNormalizeSettings(settingsJson, tpl.Related_To_Type__c);
        tpl.Currency_Settings__c = normalizedJson;
        update tpl;
    }

    private static String validateAndNormalizeSettings(String settingsJson, String relatedObjectName) {
        if (String.isBlank(settingsJson)) {
            return null;
        }
        Object parsedObj;
        try {
            parsedObj = JSON.deserializeUntyped(settingsJson);
        } catch (Exception e) {
            throw failure('Invalid currency settings JSON.');
        }
        if (!(parsedObj instanceof Map<String, Object>)) {
            throw failure('Currency settings must be a JSON object.');
        }
        Map<String, Object> raw = (Map<String, Object>) parsedObj;
        String fieldPath = raw.get('field') == null ? '' : String.valueOf(raw.get('field')).trim();
        String fallback = raw.get('fallback') == null ? '' : String.valueOf(raw.get('fallback')).trim().toUpperCase();
        String style = DxCurrencyFormat.normalizeStyle(raw.get('style') == null ? null : String.valueOf(raw.get('style')));
        if (style == null) {
            throw failure('Currency style must be symbol, code, or country.');
        }
        if (String.isNotBlank(fallback) && !DxCurrencyFormat.isValidIsoCode(fallback)) {
            throw failure('Fallback currency "' + fallback + '" is not a recognized ISO 4217 currency code.');
        }
        if (String.isNotBlank(fieldPath)) {
            if (String.isBlank(relatedObjectName)) {
                throw failure('Template object is missing for field validation.');
            }
            Schema.DescribeFieldResult dfr = MergeValueFormatter.describePath(relatedObjectName, fieldPath);
            if (!isSupportedCurrencySourceField(dfr)) {
                throw failure('Selected currency field is not an accessible text or picklist field: ' + fieldPath);
            }
        }
        Map<String, String> normalized = new Map<String, String>{
            'field' => fieldPath,
            'fallback' => fallback,
            'style' => style
        };
        return JSON.serialize(normalized);
    }

    private static Boolean isSupportedCurrencySourceField(Schema.DescribeFieldResult dfr) {
        if (dfr == null || !dfr.isAccessible()) {
            return false;
        }
        Schema.DisplayType fieldType = dfr.getType();
        return fieldType == Schema.DisplayType.STRING || fieldType == Schema.DisplayType.PICKLIST;
    }

    private static List<Option> buildFieldOptions(String objectApiName) {
        List<Option> options = new List<Option>();
        if (String.isBlank(objectApiName)) {
            return options;
        }
        Schema.SObjectType rootType = resolveObjectType(objectApiName);
        if (rootType == null) {
            return options;
        }
        Schema.DescribeSObjectResult rootDescribe = rootType.getDescribe();
        if (!rootDescribe.isAccessible()) {
            return options;
        }
        for (Schema.SObjectField fieldToken : rootDescribe.fields.getMap().values()) {
            Schema.DescribeFieldResult dfr = fieldToken.getDescribe();
            if (isSupportedCurrencySourceField(dfr)) {
                options.add(new Option(dfr.getLabel(), dfr.getName()));
                continue;
            }
            if (!dfr.isAccessible() || dfr.getType() != Schema.DisplayType.REFERENCE) {
                continue;
            }
            String relName = dfr.getRelationshipName();
            List<Schema.SObjectType> parents = dfr.getReferenceTo();
            if (String.isBlank(relName) || parents == null || parents.size() != 1) {
                continue;
            }
            Schema.DescribeSObjectResult parentDescribe = parents[0].getDescribe();
            if (!parentDescribe.isAccessible()) {
                continue;
            }
            String relLabel = dfr.getLabel().removeEnd(' ID').trim();
            for (Schema.SObjectField parentFieldToken : parentDescribe.fields.getMap().values()) {
                Schema.DescribeFieldResult parentDfr = parentFieldToken.getDescribe();
                if (isSupportedCurrencySourceField(parentDfr)) {
                    options.add(new Option(relLabel + ' > ' + parentDfr.getLabel(), relName + '.' + parentDfr.getName()));
                }
            }
        }
        options.sort();
        return options;
    }

    private static Schema.SObjectType resolveObjectType(String objectApiName) {
        if (String.isBlank(objectApiName)) {
            return null;
        }
        Map<String, Schema.SObjectType> gd = Schema.getGlobalDescribe();
        Schema.SObjectType direct = gd.get(objectApiName.trim());
        if (direct != null) {
            return direct;
        }
        String lowerName = objectApiName.trim().toLowerCase();
        for (String key : gd.keySet()) {
            if (key.toLowerCase() == lowerName) {
                return gd.get(key);
            }
        }
        return null;
    }

    private static List<Option> buildCurrencyOptions() {
        Map<String, String> names = new Map<String, String>();
        Map<String, String> knownNames = DxCurrencyFormat.getKnownCurrencyNames();
        for (String code : knownNames.keySet()) {
            if (DxCurrencyFormat.isValidIsoCode(code)) {
                names.put(code.trim().toUpperCase(), knownNames.get(code));
            }
        }
        String orgDefault = DxCurrencyFormat.defaultCurrency();
        if (DxCurrencyFormat.isValidIsoCode(orgDefault)) {
            String normalizedDefault = orgDefault.trim().toUpperCase();
            if (!names.containsKey(normalizedDefault)) {
                names.put(normalizedDefault, normalizedDefault);
            }
        }
        CurrencyContext ctx = getActiveCurrencies();
        if (ctx != null && ctx.currencies != null) {
            for (ActiveCurrency ac : ctx.currencies) {
                if (ac != null && DxCurrencyFormat.isValidIsoCode(ac.isoCode)) {
                    String code = ac.isoCode.trim().toUpperCase();
                    if (!names.containsKey(code)) {
                        names.put(code, code);
                    }
                }
            }
        }
        List<String> codes = new List<String>(names.keySet());
        codes.sort();
        List<Option> options = new List<Option>();
        for (String code : codes) {
            String name = String.isNotBlank(names.get(code)) ? names.get(code) : code;
            options.add(new Option(code + ' - ' + name, code));
        }
        return options;
    }
    /**
     * @description Represents a single active currency entry from CurrencyType.
     */
    public class ActiveCurrency {
        @AuraEnabled public String isoCode;
        @AuraEnabled public Boolean isCorporate;

        public ActiveCurrency(String isoCode, Boolean isCorporate) {
            this.isoCode = isoCode;
            this.isCorporate = isCorporate;
        }
    }

    /**
     * @description Response wrapper indicating multi-currency status and active currencies.
     */
    public class CurrencyContext {
        @AuraEnabled public Boolean isMultiCurrency;
        @AuraEnabled public List<ActiveCurrency> currencies;

        public CurrencyContext(Boolean isMultiCurrency, List<ActiveCurrency> currencies) {
            this.isMultiCurrency = isMultiCurrency;
            this.currencies = currencies;
        }
    }

    @TestVisible
    private static Boolean multiCurrencyOverride;

    @TestVisible
    private static List<ActiveCurrency> activeCurrenciesOverride;

    /**
     * @description Returns active currency ISO codes ordered with the corporate currency first
     *              when multi-currency is enabled; returns an empty list otherwise.
     * @return CurrencyContext containing multi-currency flag and active ISO codes
     */
    @AuraEnabled(cacheable=true)
    public static CurrencyContext getActiveCurrencies() {
        Boolean isMulti = multiCurrencyOverride != null
            ? multiCurrencyOverride
            : UserInfo.isMultiCurrencyOrganization();
        if (!isMulti) {
            return new CurrencyContext(false, new List<ActiveCurrency>());
        }
        if (activeCurrenciesOverride != null) {
            return new CurrencyContext(true, activeCurrenciesOverride);
        }
        String soql = 'SELECT IsoCode, IsCorporate FROM CurrencyType WHERE IsActive = true WITH USER_MODE ORDER BY IsCorporate DESC, IsoCode ASC';
        return new CurrencyContext(true, toActiveCurrencies(Database.query(soql)));
    }

    @TestVisible
    private static List<ActiveCurrency> toActiveCurrencies(List<SObject> rows) {
        List<ActiveCurrency> currencies = new List<ActiveCurrency>();
        if (rows == null) {
            return currencies;
        }
        for (SObject row : rows) {
            String isoCode = (String) row.get('IsoCode');
            Boolean isCorporate = (Boolean) row.get('IsCorporate');
            if (String.isNotBlank(isoCode)) {
                currencies.add(new ActiveCurrency(isoCode, isCorporate == true));
            }
        }
        return currencies;
    }
}
