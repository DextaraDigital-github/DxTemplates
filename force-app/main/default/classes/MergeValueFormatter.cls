/**
 * @description Formats raw SOQL/JSON field values into user-locale, HTML-safe strings
 *              for document merge output, and resolves dot-separated relationship paths
 *              to their target Schema.DescribeFieldResult.
 */
public with sharing class MergeValueFormatter {

    private static final Pattern UNESCAPED_AMP = Pattern.compile('&(?!#?\\w+;)');
    private static final Map<String, String> CURRENCY_SYMBOLS = new Map<String, String>{
        'USD' => '$',
        'EUR' => '€',
        'GBP' => '£',
        'INR' => '₹',
        'JPY' => '¥'
    };

    private static Map<String, Schema.SObjectType> globalDescribeCache;
    private static Map<String, Schema.DescribeSObjectResult> objectDescribeCache = new Map<String, Schema.DescribeSObjectResult>();
    private static Map<String, Map<String, Schema.DescribeFieldResult>> relationshipCache = new Map<String, Map<String, Schema.DescribeFieldResult>>();
    private static Map<String, Schema.DescribeFieldResult> pathCache = new Map<String, Schema.DescribeFieldResult>();

    /**
     * @description Resolves a field or relationship path (e.g. Account.Parent.AnnualRevenue)
     *              starting at objectApiName to its target DescribeFieldResult, using static
     *              describe caches. Returns null if the object or any segment is not found.
     * @param objectApiName API name of the starting SObject
     * @param path Dot-separated field or relationship path
     * @return Schema.DescribeFieldResult of the terminal field, or null
     */
    public static Schema.DescribeFieldResult describePath(String objectApiName, String path) {
        if (String.isBlank(objectApiName) || String.isBlank(path)) {
            return null;
        }
        String cacheKey = (objectApiName.trim() + '.' + path.trim()).toLowerCase();
        if (pathCache.containsKey(cacheKey)) {
            return pathCache.get(cacheKey);
        }

        Schema.DescribeSObjectResult currentDescribe = getObjectDescribe(objectApiName.trim());
        if (currentDescribe == null) {
            pathCache.put(cacheKey, null);
            return null;
        }

        List<String> segments = path.trim().split('\\.');
        for (Integer i = 0; i < segments.size(); i++) {
            String segment = segments[i].trim();
            if (String.isBlank(segment)) {
                pathCache.put(cacheKey, null);
                return null;
            }
            if (i == segments.size() - 1) {
                Schema.SObjectField targetField = currentDescribe.fields.getMap().get(segment.toLowerCase());
                Schema.DescribeFieldResult result = targetField == null ? null : targetField.getDescribe();
                pathCache.put(cacheKey, result);
                return result;
            }
            Schema.DescribeFieldResult relField = getRelationshipField(currentDescribe, segment);
            if (relField == null) {
                pathCache.put(cacheKey, null);
                return null;
            }
            List<Schema.SObjectType> refs = relField.getReferenceTo();
            if (refs == null || refs.isEmpty()) {
                pathCache.put(cacheKey, null);
                return null;
            }
            currentDescribe = refs[0].getDescribe();
        }
        pathCache.put(cacheKey, null);
        return null;
    }

    /**
     * @description Formats a raw field value according to its Schema.DisplayType and the
     *              running user's locale and time zone. Returns an empty string for null or
     *              unknown fields, and escapes HTML special characters for plain text values.
     * @param field DescribeFieldResult of the field being formatted
     * @param rawValue Raw value from SObject JSON deserialization or Apex
     * @param currencyHolder Optional SObject carrying CurrencyIsoCode in multi-currency orgs
     * @return Formatted, HTML-safe string representation
     */
    public static String format(Schema.DescribeFieldResult field, Object rawValue, SObject currencyHolder) {
        if (field == null || rawValue == null) {
            return '';
        }

        Schema.DisplayType displayType = field.getType();
        if (displayType == Schema.DisplayType.CURRENCY) {
            Decimal num = toDecimal(rawValue);
            if (num == null) {
                return '';
            }
            Integer scale = field.getScale() == null ? 2 : field.getScale();
            Decimal scaled = num.setScale(scale, RoundingMode.HALF_UP);
            String prefix = resolveCurrencyPrefix(currencyHolder);
            return scaled < 0
                ? '-' + prefix + formatDecimal(scaled.abs(), scale)
                : prefix + formatDecimal(scaled, scale);
        }

        if (displayType == Schema.DisplayType.DOUBLE
            || displayType == Schema.DisplayType.INTEGER
            || displayType == Schema.DisplayType.LONG) {
            Decimal num = toDecimal(rawValue);
            if (num == null) {
                return '';
            }
            Integer scale = (displayType == Schema.DisplayType.INTEGER || displayType == Schema.DisplayType.LONG)
                ? 0
                : (field.getScale() == null ? 0 : field.getScale());
            return formatDecimal(num, scale);
        }

        if (displayType == Schema.DisplayType.PERCENT) {
            Decimal num = toDecimal(rawValue);
            if (num == null) {
                return '';
            }
            Integer scale = field.getScale() == null ? 0 : field.getScale();
            return formatDecimal(num, scale) + '%';
        }

        if (displayType == Schema.DisplayType.DATE) {
            Date d = toDate(rawValue);
            return d == null ? '' : d.format();
        }

        if (displayType == Schema.DisplayType.DATETIME) {
            Datetime dt = toDatetime(rawValue);
            return dt == null ? '' : dt.format();
        }

        if (displayType == Schema.DisplayType.TIME) {
            return formatTime(rawValue);
        }

        if (displayType == Schema.DisplayType.BOOLEAN) {
            Boolean boolVal = (rawValue instanceof Boolean)
                ? (Boolean) rawValue
                : Boolean.valueOf(String.valueOf(rawValue));
            return boolVal ? 'Yes' : 'No';
        }

        if (displayType == Schema.DisplayType.PICKLIST) {
            return escapeHtml(picklistLabelMap(field).get(String.valueOf(rawValue)) != null
                ? picklistLabelMap(field).get(String.valueOf(rawValue))
                : String.valueOf(rawValue));
        }

        if (displayType == Schema.DisplayType.MULTIPICKLIST) {
            Map<String, String> labels = picklistLabelMap(field);
            List<String> resolved = new List<String>();
            for (String item : String.valueOf(rawValue).split(';')) {
                String trimmed = item.trim();
                resolved.add(labels.containsKey(trimmed) ? labels.get(trimmed) : trimmed);
            }
            return escapeHtml(String.join(resolved, ', '));
        }

        String text = String.valueOf(rawValue);
        if (displayType == Schema.DisplayType.TEXTAREA && field.isHtmlFormatted()) {
            return text;
        }
        return escapeHtml(text);
    }

    private static Schema.DescribeSObjectResult getObjectDescribe(String objectApiName) {
        String key = objectApiName.toLowerCase();
        if (objectDescribeCache.containsKey(key)) {
            return objectDescribeCache.get(key);
        }
        if (globalDescribeCache == null) {
            globalDescribeCache = Schema.getGlobalDescribe();
        }
        Schema.SObjectType sObjType = globalDescribeCache.get(key);
        Schema.DescribeSObjectResult result = sObjType == null ? null : sObjType.getDescribe();
        objectDescribeCache.put(key, result);
        return result;
    }

    private static Schema.DescribeFieldResult getRelationshipField(Schema.DescribeSObjectResult objDescribe, String relName) {
        String objKey = objDescribe.getName().toLowerCase();
        Map<String, Schema.DescribeFieldResult> relMap = relationshipCache.get(objKey);
        if (relMap == null) {
            relMap = new Map<String, Schema.DescribeFieldResult>();
            for (Schema.SObjectField f : objDescribe.fields.getMap().values()) {
                Schema.DescribeFieldResult dfr = f.getDescribe();
                if (dfr.getRelationshipName() != null) {
                    relMap.put(dfr.getRelationshipName().toLowerCase(), dfr);
                }
            }
            relationshipCache.put(objKey, relMap);
        }
        return relMap.get(relName.toLowerCase());
    }

    private static String resolveCurrencyPrefix(SObject currencyHolder) {
        String isoCode = null;
        if (currencyHolder != null && UserInfo.isMultiCurrencyOrganization()) {
            Map<String, Schema.SObjectField> fields = currencyHolder.getSObjectType().getDescribe().fields.getMap();
            if (fields.containsKey('currencyisocode') && currencyHolder.isSet('CurrencyIsoCode')) {
                isoCode = (String) currencyHolder.get('CurrencyIsoCode');
            }
        }
        if (String.isBlank(isoCode)) {
            isoCode = UserInfo.getDefaultCurrency();
        }
        if (String.isBlank(isoCode)) {
            return '';
        }
        return CURRENCY_SYMBOLS.containsKey(isoCode) ? CURRENCY_SYMBOLS.get(isoCode) : isoCode + ' ';
    }

    private static Decimal toDecimal(Object rawValue) {
        if (rawValue instanceof Decimal) {
            return (Decimal) rawValue;
        }
        String text = String.valueOf(rawValue);
        return String.isBlank(text) ? null : Decimal.valueOf(text);
    }

    private static String formatDecimal(Decimal value, Integer scale) {
        Integer safeScale = (scale == null || scale < 0) ? 0 : scale;
        Decimal scaled = value.setScale(safeScale, RoundingMode.HALF_UP);
        if (safeScale == 0) {
            return scaled.format();
        }
        // Decimal.format() drops trailing fractional zeros; format integer and fraction separately.
        String decimalSep = (1.5).format().substring(1, 2);
        String sign = scaled < 0 ? '-' : '';
        String plain = scaled.abs().toPlainString();
        Integer dotIdx = plain.indexOf('.');
        String intPart = dotIdx >= 0 ? plain.substring(0, dotIdx) : plain;
        String fracPart = dotIdx >= 0 ? plain.substring(dotIdx + 1) : '';
        if (fracPart.length() < safeScale) {
            fracPart = fracPart.rightPad(safeScale, '0');
        }
        return sign + Decimal.valueOf(intPart).format() + decimalSep + fracPart;
    }

    private static Date toDate(Object rawValue) {
        if (rawValue instanceof Date) {
            return (Date) rawValue;
        }
        String text = String.valueOf(rawValue);
        if (String.isBlank(text)) {
            return null;
        }
        return text.length() >= 10 ? Date.valueOf(text.substring(0, 10)) : Date.valueOf(text);
    }

    private static Datetime toDatetime(Object rawValue) {
        if (rawValue instanceof Datetime) {
            return (Datetime) rawValue;
        }
        String text = String.valueOf(rawValue);
        if (String.isBlank(text)) {
            return null;
        }
        return (Datetime) JSON.deserialize(JSON.serialize(text), Datetime.class);
    }

    private static String formatTime(Object rawValue) {
        if (rawValue instanceof Time) {
            Time t = (Time) rawValue;
            return String.valueOf(t.hour()).leftPad(2, '0') + ':' + String.valueOf(t.minute()).leftPad(2, '0');
        }
        String text = String.valueOf(rawValue);
        if (String.isBlank(text) || !text.contains(':')) {
            return text;
        }
        List<String> parts = text.split(':');
        return parts[0].trim().leftPad(2, '0') + ':' + parts[1].trim().leftPad(2, '0');
    }

    private static Map<String, String> picklistLabelMap(Schema.DescribeFieldResult field) {
        Map<String, String> labels = new Map<String, String>();
        for (Schema.PicklistEntry entry : field.getPicklistValues()) {
            labels.put(entry.getValue(), entry.getLabel());
        }
        return labels;
    }

    private static String escapeHtml(String value) {
        if (value == null) {
            return '';
        }
        String safe = UNESCAPED_AMP.matcher(value).replaceAll('&amp;');
        return safe.replace('<', '&lt;').replace('>', '&gt;');
    }
}
