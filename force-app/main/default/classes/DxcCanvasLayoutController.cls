// Server controller for saving, deleting, and reading canvas layout items on Document_Template_Section__c.
public with sharing class DxcCanvasLayoutController {
    private static final Integer BODY_INSET_LEFT_PX = 38;
    private static final Integer MIN_SIZE_MM = 5;
    private static final Integer MAX_SIZE_MM = 400;
    private static final Integer MIN_X_MM = -8;
    private static final Integer MAX_X_MM = 250;
    private static final Integer MIN_Y_MM = 0;
    private static final Integer MAX_PAGE_Y_MM = 292;
    private static final Integer MAX_SECTION_Y_MM = 400;
    private static final Integer MIN_BAND_X_MM = 0;
    private static final Integer MAX_BAND_X_MM = 210;
    private static final Integer MAX_PIN_TEXT_LENGTH = 10000;
    private static final Decimal MM_PER_PX = 25.4 / 96.0;

    public class CanvasItem {
        @AuraEnabled public Id sectionId;
        @AuraEnabled public String name;
        @AuraEnabled public Integer sequence;
        @AuraEnabled public Boolean newPage;
        @AuraEnabled public String kind;
        @AuraEnabled public String attach;
        @AuraEnabled public Integer xMm;
        @AuraEnabled public Integer yMm;
        @AuraEnabled public Integer widthMm;
        @AuraEnabled public Integer heightMm;
        @AuraEnabled public Boolean keepRatio;
        @AuraEnabled public String text;
        @AuraEnabled public Id imageId;
        @AuraEnabled public String sectionContent;
        @AuraEnabled public Id visibilityRuleId;
    }

    @AuraEnabled
    public static Id saveItem(Id templateId, String itemJson, Id beforeSectionId) {
        if (templateId == null || String.isBlank(itemJson)) {
            throw handled('Template Id and item payload are required.');
        }
        Document_Template__c t = [
            SELECT Id, IsActive__c, Previously_Active__c, PDF_Page_Properties__c
            FROM Document_Template__c
            WHERE Id = :templateId
            WITH USER_MODE
        ];
        ensureUnlocked(t);
        Map<String, Integer> bounds = DxcCanvasController.sheetBoundsMm(t.PDF_Page_Properties__c);

        Map<String, Object> item = (Map<String, Object>) JSON.deserializeUntyped(itemJson);
        String sectionIdStr = (String) item.get('sectionId');
        Id sectionId = String.isBlank(sectionIdStr) ? null : (Id) sectionIdStr;
        String kind = String.isBlank((String) item.get('kind')) ? 'text' : (String) item.get('kind');
        String attach = (String) item.get('attach');
        Integer xMm = number(item.get('xMm'));
        Integer yMm = number(item.get('yMm'));
        Integer widthMm = number(item.get('widthMm'));
        Integer heightMm = kind == 'pinned' ? validateHeight(item.get('heightMm')) : kind == 'space' ? spaceHeight(item.get('heightMm')) : null;
        Boolean keepRatio = item.get('keepRatio') == null ? true : item.get('keepRatio') == true;
        String text = (String) item.get('text');
        String imageIdStr = (String) item.get('imageId');
        Boolean newPage = item.get('newPage') == true;
        String customName = (String) item.get('name');

        if (kind != 'pinned' && kind != 'text' && kind != 'space') {
            throw handled('Unsupported canvas item kind: ' + kind);
        }
        if (kind == 'pinned' && attach != 'first' && attach != 'every' && attach != 'section') {
            throw handled('Unsupported pin attachment: ' + attach);
        }
        if (kind == 'pinned') {
            xMm = validateX(item.get('xMm'), bounds.get('maxX'));
            yMm = validateY(item.get('yMm'), attach, bounds.get('maxPageY'));
        }
        Id imageId = kind == 'pinned' ? validatePinImage(imageIdStr) : null;

        List<Document_Template_Section__c> allSections = [
            SELECT Id, Name, Type__c, Sequence__c, Section_Visibility_Rule__c
            FROM Document_Template_Section__c
            WHERE Document_Template__c = :templateId
            WITH USER_MODE
            ORDER BY Sequence__c ASC, CreatedDate ASC, Id ASC
        ];
        Map<Id, Document_Template_Section__c> byId = new Map<Id, Document_Template_Section__c>(allSections);

        List<Document_Template_Section__c> bodySections = new List<Document_Template_Section__c>();
        Integer existingIndex = null;
        for (Document_Template_Section__c s : allSections) {
            if (s.Type__c == 'Header' || s.Type__c == 'Footer') { continue; }
            if (sectionId != null && s.Id == sectionId) {
                existingIndex = bodySections.size();
                continue;
            }
            bodySections.add(s);
        }
        if (sectionId != null && existingIndex == null) {
            throw handled('Section not found on this template.');
        }

        if (kind == 'pinned' && attach == 'section') {
            Boolean foundTarget = false;
            if (beforeSectionId != null) {
                for (Document_Template_Section__c s : bodySections) {
                    if (s.Id == beforeSectionId) {
                        foundTarget = true;
                        break;
                    }
                }
            }
            if (!foundTarget) {
                throw handled('Section-attached pinned items require a valid body section on this template.');
            }
        }

        Document_Template_Section__c sec = sectionId == null
            ? new Document_Template_Section__c(Document_Template__c = templateId, Type__c = 'Context', Sequence__c = 0)
            : new Document_Template_Section__c(Id = sectionId);

        if (String.isNotBlank(customName)) {
            sec.Name = customName;
        } else if (sectionId == null) {
            sec.Name = kind == 'pinned' ? 'Canvas Pin (' + attach + ')' : kind == 'space' ? 'Space' : 'Canvas Text';
        } else if (kind == 'pinned') {
            Document_Template_Section__c existing = byId.get(sectionId);
            if (existing != null && existing.Name != null && existing.Name.startsWith('Canvas Pin (')) {
                sec.Name = 'Canvas Pin (' + attach + ')';
            }
        }
        if (kind == 'text' || item.containsKey('newPage')) {
            sec.New_Page__c = newPage;
        }

        sec.Section_Content__c = buildHtml(kind, attach, xMm, yMm, widthMm, heightMm, text, imageId, newPage);
        Map<String, Object> layout = new Map<String, Object>{
            'kind' => kind,
            'attach' => attach,
            'xMm' => xMm,
            'yMm' => yMm,
            'widthMm' => widthMm,
            'text' => text
        };
        if (heightMm != null) {
            layout.put('heightMm', heightMm);
        }
        if (kind == 'pinned') {
            layout.put('keepRatio', keepRatio);
        }
        if (imageId != null) {
            layout.put('imageId', imageId);
        }
        sec.Layout_Details__c = JSON.serialize(layout);

        if (kind == 'pinned' && attach == 'section') {
            Document_Template_Section__c target = beforeSectionId == null ? null : byId.get(beforeSectionId);
            sec.Section_Visibility_Rule__c = target == null ? null : target.Section_Visibility_Rule__c;
        }

        if (sectionId == null) {
            insert as user sec;
        } else {
            update as user sec;
        }

        Integer insertAt = targetIndex(bodySections, beforeSectionId, kind, attach, sectionId, existingIndex);
        if (insertAt >= bodySections.size()) {
            bodySections.add(sec);
        } else {
            bodySections.add(insertAt, sec);
        }
        renumberBodySections(bodySections);

        return sec.Id;
    }

    @AuraEnabled
    public static void deleteItem(Id sectionId) {
        if (sectionId == null) {
            throw handled('Section Id is required.');
        }
        Document_Template_Section__c sec = [
            SELECT Id, Document_Template__c, Document_Template__r.IsActive__c, Document_Template__r.Previously_Active__c
            FROM Document_Template_Section__c
            WHERE Id = :sectionId
            WITH USER_MODE
        ];
        ensureUnlocked(sec.Document_Template__r);
        Id templateId = sec.Document_Template__c;
        delete as user sec;

        List<Document_Template_Section__c> remaining = [
            SELECT Id, Type__c, Sequence__c
            FROM Document_Template_Section__c
            WHERE Document_Template__c = :templateId AND Type__c NOT IN ('Header', 'Footer')
            WITH USER_MODE
            ORDER BY Sequence__c ASC, CreatedDate ASC, Id ASC
        ];
        renumberBodySections(remaining);
    }

    // Saves all pinned items for the header or footer band inside that section's Section_Content__c JSON.
    // Header pins belong to the header variant shown on page 1 (first-page cells when Unique First Page Header is ticked, otherwise normal cells).
    @AuraEnabled
    public static void saveBandPins(Id templateId, String band, String pinsJson) {
        if (templateId == null) {
            throw handled('Template Id is required.');
        }
        if (band != 'header' && band != 'footer') {
            throw handled('Unsupported band: ' + band);
        }
        Document_Template__c t = [
            SELECT Id, IsActive__c, Previously_Active__c, PDF_Page_Properties__c
            FROM Document_Template__c
            WHERE Id = :templateId
            WITH USER_MODE
        ];
        ensureUnlocked(t);

        String sectionType = band == 'header' ? 'Header' : 'Footer';
        List<Document_Template_Section__c> bandSections = [
            SELECT Id, Section_Content__c
            FROM Document_Template_Section__c
            WHERE Document_Template__c = :templateId AND Type__c = :sectionType
            WITH USER_MODE
            ORDER BY Sequence__c ASC, CreatedDate ASC, Id ASC
            LIMIT 1
        ];
        if (bandSections.isEmpty()) {
            throw handled(band == 'header' ? 'Add a header first' : 'Add a footer first');
        }
        Document_Template_Section__c sec = bandSections[0];
        Map<String, Object> contentMap = String.isBlank(sec.Section_Content__c)
            ? new Map<String, Object>()
            : (Map<String, Object>) JSON.deserializeUntyped(sec.Section_Content__c);
        if (contentMap == null) {
            contentMap = new Map<String, Object>();
        }

        Decimal bandHeightMm = bandHeightInMm(t.PDF_Page_Properties__c, band, contentMap);
        Integer maxBandX = DxcCanvasController.sheetBoundsMm(t.PDF_Page_Properties__c).get('maxBandX');
        List<Object> rawPins = String.isBlank(pinsJson)
            ? new List<Object>()
            : (List<Object>) JSON.deserializeUntyped(pinsJson);
        List<Map<String, Object>> sanitized = new List<Map<String, Object>>();
        if (rawPins != null) {
            for (Object obj : rawPins) {
                Map<String, Object> p = (Map<String, Object>) obj;
                Integer xMm = validateBandX(p.get('xMm'), maxBandX);
                Integer yMm = validateBandY(p.get('yMm'), bandHeightMm);
                Integer widthMm = validateWidth(p.get('widthMm'));
                Integer heightMm = validateHeight(p.get('heightMm'));
                Id imageId = validatePinImage((String) p.get('imageId'));
                String text = p.get('text') == null ? '' : String.valueOf(p.get('text'));
                if (text.length() > MAX_PIN_TEXT_LENGTH) {
                    throw handled('Pin text cannot exceed ' + MAX_PIN_TEXT_LENGTH + ' characters.');
                }
                Boolean keepRatio = p.get('keepRatio') == null ? true : p.get('keepRatio') == true;
                Map<String, Object> entry = new Map<String, Object>{
                    'xMm' => xMm,
                    'yMm' => yMm,
                    'widthMm' => widthMm,
                    'heightMm' => heightMm,
                    'keepRatio' => keepRatio,
                    'text' => text,
                    'imageId' => imageId
                };
                if (p.get('key') != null && String.isNotBlank(String.valueOf(p.get('key')))) {
                    entry.put('key', String.valueOf(p.get('key')));
                }
                sanitized.add(entry);
            }
        }

        if (sanitized.isEmpty()) {
            contentMap.remove('pins');
        } else {
            contentMap.put('pins', sanitized);
        }
        sec.Section_Content__c = JSON.serialize(contentMap);
        update as user sec;
    }

    @AuraEnabled
    public static List<CanvasItem> getItems(Id templateId) {
        if (templateId == null) {
            return new List<CanvasItem>();
        }
        List<CanvasItem> result = new List<CanvasItem>();
        for (Document_Template_Section__c s : [
            SELECT Id, Name, Sequence__c, New_Page__c, Section_Content__c, Layout_Details__c, Section_Visibility_Rule__c
            FROM Document_Template_Section__c
            WHERE Document_Template__c = :templateId
            WITH USER_MODE
            ORDER BY Sequence__c ASC, CreatedDate ASC, Id ASC
        ]) {
            if (String.isBlank(s.Layout_Details__c)) { continue; }
            Map<String, Object> parsed = (Map<String, Object>) JSON.deserializeUntyped(s.Layout_Details__c);
            CanvasItem item = new CanvasItem();
            item.sectionId = s.Id;
            item.name = s.Name;
            item.sequence = s.Sequence__c == null ? 0 : s.Sequence__c.intValue();
            item.newPage = s.New_Page__c == true;
            item.kind = (String) parsed.get('kind');
            item.attach = (String) parsed.get('attach');
            item.xMm = number(parsed.get('xMm'));
            item.yMm = number(parsed.get('yMm'));
            item.widthMm = number(parsed.get('widthMm'));
            item.heightMm = nullableNumber(parsed.get('heightMm'));
            item.keepRatio = parsed.get('keepRatio') == null ? true : parsed.get('keepRatio') == true;
            item.text = (String) parsed.get('text');
            String imageIdStr = (String) parsed.get('imageId');
            item.imageId = String.isBlank(imageIdStr) ? null : (Id) imageIdStr;
            item.sectionContent = s.Section_Content__c;
            item.visibilityRuleId = s.Section_Visibility_Rule__c;
            result.add(item);
        }
        return result;
    }

    // Saves or updates a section's visibility rule through the product's RelatedObjectsClass and links the Rule__c to the section.
    @AuraEnabled
    public static Id saveSectionVisibilityRule(Id sectionId, String ruleConditions, String ruleExpression, List<Id> deleteIds) {
        Document_Template_Section__c sec = loadUnlockedSection(sectionId);
        String result = RelatedObjectsClass.createRuleCondition(ruleConditions, ruleExpression, deleteIds, sectionId, 'Section Visibility Rule');
        if (result == 'Error') {
            throw handled('Failed to save visibility rule.');
        }
        if (sec.Section_Visibility_Rule__c == null) {
            if (String.isBlank(result)) {
                throw handled('Failed to create visibility rule.');
            }
            Id ruleId = (Id) result;
            update as user new Document_Template_Section__c(
                Id = sec.Id,
                Section_Visibility_Rule__c = ruleId
            );
            return ruleId;
        }
        return sec.Section_Visibility_Rule__c;
    }

    // Clears a section's visibility rule link and deletes the Rule__c through RelatedObjectsClass.
    @AuraEnabled
    public static void clearSectionVisibilityRule(Id sectionId) {
        Document_Template_Section__c sec = loadUnlockedSection(sectionId);
        if (sec.Section_Visibility_Rule__c == null) {
            return;
        }
        Id ruleId = sec.Section_Visibility_Rule__c;
        update as user new Document_Template_Section__c(
            Id = sec.Id,
            Section_Visibility_Rule__c = null
        );
        String res = RelatedObjectsClass.handleTemplateRuleResetCondition(ruleId);
        if (res != 'Success') {
            throw handled('Failed to clear visibility rule.');
        }
    }

    private static Document_Template_Section__c loadUnlockedSection(Id sectionId) {
        if (sectionId == null || sectionId.getSObjectType() != Document_Template_Section__c.SObjectType) {
            throw handled('Valid section Id is required.');
        }
        List<Document_Template_Section__c> rows = [
            SELECT Id, Section_Visibility_Rule__c, Document_Template__r.IsActive__c, Document_Template__r.Previously_Active__c
            FROM Document_Template_Section__c
            WHERE Id = :sectionId
            WITH USER_MODE
            LIMIT 1
        ];
        if (rows.isEmpty()) {
            throw handled('Section not found.');
        }
        ensureUnlocked(rows[0].Document_Template__r);
        return rows[0];
    }

    private static void ensureUnlocked(Document_Template__c t) {
        if (t != null && (t.IsActive__c == true || t.Previously_Active__c == true)) {
            throw handled('Active or previously active templates cannot be modified.');
        }
    }

    private static Integer targetIndex(List<Document_Template_Section__c> bodySections, Id beforeSectionId, String kind, String attach, Id sectionId, Integer existingIndex) {
        if (beforeSectionId != null) {
            for (Integer i = 0; i < bodySections.size(); i++) {
                if (bodySections[i].Id == beforeSectionId) { return i; }
            }
        }
        if (kind == 'pinned' && (attach == 'first' || attach == 'every')) {
            return 0;
        }
        if (sectionId != null && existingIndex != null && existingIndex <= bodySections.size()) {
            return existingIndex;
        }
        return bodySections.size();
    }

    private static void renumberBodySections(List<Document_Template_Section__c> bodySections) {
        List<Document_Template_Section__c> updates = new List<Document_Template_Section__c>();
        for (Integer i = 0; i < bodySections.size(); i++) {
            if (bodySections[i].Sequence__c == null || bodySections[i].Sequence__c.intValue() != i) {
                updates.add(new Document_Template_Section__c(Id = bodySections[i].Id, Sequence__c = i));
            }
        }
        if (!updates.isEmpty()) {
            update as user updates;
        }
    }

    // Validates that a non-blank pin imageId is a ContentVersion the current user can read.
    private static Id validatePinImage(String rawId) {
        if (String.isBlank(rawId)) {
            return null;
        }
        Id cvId;
        try {
            cvId = Id.valueOf(rawId);
        } catch (StringException e) {
            throw handled('Invalid pin image Id.');
        }
        if (cvId.getSObjectType() != ContentVersion.SObjectType) {
            throw handled('Pin image must be a ContentVersion.');
        }
        List<ContentVersion> versions = [SELECT Id FROM ContentVersion WHERE Id = :cvId WITH USER_MODE LIMIT 1];
        if (versions.isEmpty()) {
            throw handled('Image not found or not accessible.');
        }
        return versions[0].Id;
    }

    // Matches DxcCanvasController.pinnedHtml / createPreview HTML output so saved Context sections render identically.
    private static String buildHtml(String kind, String attach, Integer xMm, Integer yMm, Integer widthMm, Integer heightMm, String text, Id imageId, Boolean newPage) {
        if (kind == 'space') {
            return spaceHtml(heightMm);
        }
        if (kind == 'text') {
            String innerHtml = '<div><p>' + toHtml(text) + '</p></div>';
            return newPage == true ? '<div style="page-break-before: always;">' + innerHtml + '</div>' : innerHtml;
        }
        String position = attach == 'every' ? 'fixed' : 'absolute';
        String inset = attach == 'every' ? ' margin-left:' + BODY_INSET_LEFT_PX + 'px;' : '';
        String body = '';
        if (imageId != null) {
            String heightStyle = heightMm == null ? 'auto' : heightMm + 'mm';
            body += '<img src="/sfc/servlet.shepherd/version/download/' + imageId + '" style="width:' + widthMm + 'mm; height:' + heightStyle + ';">';
        }
        if (String.isNotBlank(text) || imageId == null) {
            if (String.isNotBlank(body)) {
                body += '<br/>';
            }
            body += toHtml(text);
        }
        String innerDiv = '<div style="position:' + position + '; left:' + xMm + 'mm;' + inset + ' top:' + yMm + 'mm; width:' + widthMm + 'mm;">'
            + body + '</div>';
        return attach == 'every' ? innerDiv : '<div style="position:relative; height:0;">' + innerDiv + '</div>';
    }

    // Empty room between two sections, 1 to 100 mm. The non-breaking space keeps the PDF engine from dropping the box.
    public static String spaceHtml(Object heightMm) {
        return '<div style="height:' + spaceHeight(heightMm) + 'mm; font-size:0; line-height:0;">&#160;</div>';
    }

    private static Integer spaceHeight(Object value) {
        Integer mm = value == null || String.isBlank(String.valueOf(value)) ? 5 : Decimal.valueOf(String.valueOf(value)).round().intValue();
        return Math.max(1, Math.min(100, mm));
    }

    private static String toHtml(String text) {
        return String.valueOf(text == null ? '' : text).escapeHtml4().replace('\r', '').replace('\n', '<br/>');
    }

    private static Integer number(Object value) {
        return value == null ? 0 : Decimal.valueOf(String.valueOf(value)).intValue();
    }

    private static Integer nullableNumber(Object value) {
        return value == null || String.isBlank(String.valueOf(value)) ? null : Decimal.valueOf(String.valueOf(value)).intValue();
    }

    // Validates pin xMm: null/blank defaults to 0, otherwise must be within -8..maxX mm.
    private static Integer validateX(Object value, Integer maxX) {
        if (value == null || String.isBlank(String.valueOf(value))) {
            return 0;
        }
        Integer xMm;
        try {
            xMm = Decimal.valueOf(String.valueOf(value)).intValue();
        } catch (TypeException e) {
            throw handled('Horizontal offset must be between ' + MIN_X_MM + ' and ' + maxX + ' mm.');
        }
        if (xMm < MIN_X_MM || xMm > maxX) {
            throw handled('Horizontal offset must be between ' + MIN_X_MM + ' and ' + maxX + ' mm.');
        }
        return xMm;
    }

    // Validates pin yMm: null/blank defaults to 0, otherwise 0..400 mm for section pins or 0..maxPageY mm for first/every pins.
    private static Integer validateY(Object value, String attach, Integer maxPageY) {
        Integer maxY = attach == 'section' ? MAX_SECTION_Y_MM : maxPageY;
        if (value == null || String.isBlank(String.valueOf(value))) {
            return 0;
        }
        Integer yMm;
        try {
            yMm = Decimal.valueOf(String.valueOf(value)).intValue();
        } catch (TypeException e) {
            throw handled('Vertical offset must be between ' + MIN_Y_MM + ' and ' + maxY + ' mm.');
        }
        if (yMm < MIN_Y_MM || yMm > maxY) {
            throw handled('Vertical offset must be between ' + MIN_Y_MM + ' and ' + maxY + ' mm.');
        }
        return yMm;
    }

    // Validates optional pin heightMm: null/blank means automatic, otherwise must be within 5..400 mm.
    private static Integer validateHeight(Object value) {
        if (value == null || String.isBlank(String.valueOf(value))) {
            return null;
        }
        Integer heightMm;
        try {
            heightMm = Decimal.valueOf(String.valueOf(value)).intValue();
        } catch (TypeException e) {
            throw handled('Height must be between ' + MIN_SIZE_MM + ' and ' + MAX_SIZE_MM + ' mm.');
        }
        if (heightMm < MIN_SIZE_MM || heightMm > MAX_SIZE_MM) {
            throw handled('Height must be between ' + MIN_SIZE_MM + ' and ' + MAX_SIZE_MM + ' mm.');
        }
        return heightMm;
    }

    private static AuraHandledException handled(String message) {
        AuraHandledException e = new AuraHandledException(message);
        e.setMessage(message);
        return e;
    }

    // "12px", "30mm", "3cm", "1in", "1inch": the length in mm. A percentage or anything else that is not a length gives the default.
    @TestVisible
    private static Decimal lengthInMm(String raw, String fallback) {
        Matcher parts = Pattern.compile('(?i)^\\s*(\\d+(?:\\.\\d+)?)\\s*(px|mm|cm|inch|in)?\\s*$').matcher(String.isBlank(raw) ? '' : raw);
        if (!parts.matches()) {
            return raw == fallback ? 0 : lengthInMm(fallback, fallback);
        }
        Decimal amount = Decimal.valueOf(parts.group(1));
        String unit = parts.group(2) == null ? 'px' : parts.group(2).toLowerCase();
        if (unit == 'mm') { return amount; }
        if (unit == 'cm') { return amount * 10; }
        if (unit == 'in' || unit == 'inch') { return amount * 25.4; }
        return amount * MM_PER_PX;
    }

    private static Decimal bandHeightInMm(String pagePropsJson, String band, Map<String, Object> contentMap) {
        Map<String, Object> props = (Map<String, Object>) JSON.deserializeUntyped(
            String.isBlank(pagePropsJson) ? DefaultPageProperties.JSON_TEXT : pagePropsJson
        );
        String rawHeight;
        if (band == 'header') {
            Map<String, Object> headers = (Map<String, Object>) props.get('headerProperties');
            Object rawFirstCount = contentMap.get('sectionsFirstCount');
            Boolean hasFirst = rawFirstCount != null && String.isNotBlank(String.valueOf(rawFirstCount))
                && Decimal.valueOf(String.valueOf(rawFirstCount)) > 0;
            Map<String, Object> variant = headers == null ? null
                : (Map<String, Object>) headers.get(hasFirst ? 'firstPageHeaders' : 'normalHeaders');
            rawHeight = variant == null ? null : (String) variant.get('height');
            if (String.isBlank(rawHeight)) {
                rawHeight = '100px';
            }
        } else {
            Map<String, Object> footerProps = (Map<String, Object>) props.get('footerProperties');
            Map<String, Object> margins = (Map<String, Object>) props.get('pageMargins');
            rawHeight = footerProps == null ? null : (String) footerProps.get('height');
            if (String.isBlank(rawHeight) && margins != null) {
                rawHeight = (String) margins.get('margin-bottom');
            }
            if (String.isBlank(rawHeight)) {
                rawHeight = '80px';
            }
        }
        return lengthInMm(rawHeight, band == 'header' ? '100px' : '80px');
    }

    private static Integer validateBandX(Object value, Integer maxBandX) {
        if (value == null || String.isBlank(String.valueOf(value))) {
            return 0;
        }
        Decimal xVal;
        try {
            xVal = Decimal.valueOf(String.valueOf(value));
        } catch (TypeException e) {
            throw handled('Horizontal offset must be between ' + MIN_BAND_X_MM + ' and ' + maxBandX + ' mm.');
        }
        if (xVal < MIN_BAND_X_MM || xVal > maxBandX) {
            throw handled('Horizontal offset must be between ' + MIN_BAND_X_MM + ' and ' + maxBandX + ' mm.');
        }
        return xVal.intValue();
    }

    private static Integer validateBandY(Object value, Decimal bandHeightMm) {
        if (value == null || String.isBlank(String.valueOf(value))) {
            return 0;
        }
        Decimal yVal;
        try {
            yVal = Decimal.valueOf(String.valueOf(value));
        } catch (TypeException e) {
            throw handled('Vertical offset must be between 0 and ' + bandHeightMm.setScale(1) + ' mm.');
        }
        if (yVal < 0 || yVal > bandHeightMm) {
            throw handled('Vertical offset must be between 0 and ' + bandHeightMm.setScale(1) + ' mm.');
        }
        return yVal.intValue();
    }

    private static Integer validateWidth(Object value) {
        if (value == null || String.isBlank(String.valueOf(value))) {
            throw handled('Width must be between ' + MIN_SIZE_MM + ' and ' + MAX_SIZE_MM + ' mm.');
        }
        Integer widthMm;
        try {
            widthMm = Decimal.valueOf(String.valueOf(value)).intValue();
        } catch (TypeException e) {
            throw handled('Width must be between ' + MIN_SIZE_MM + ' and ' + MAX_SIZE_MM + ' mm.');
        }
        if (widthMm < MIN_SIZE_MM || widthMm > MAX_SIZE_MM) {
            throw handled('Width must be between ' + MIN_SIZE_MM + ' and ' + MAX_SIZE_MM + ' mm.');
        }
        return widthMm;
    }
}
