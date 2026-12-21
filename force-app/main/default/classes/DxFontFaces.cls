// Builds @font-face CSS blocks for custom fonts actually referenced in a document's HTML.
public with sharing class DxFontFaces {
    @TestVisible
    private static final Integer MAX_FACES = 40;

    private static final Set<String> IGNORED_FAMILIES = new Set<String>{
        'serif', 'sans-serif', 'monospace', 'cursive', 'fantasy',
        'courier', 'verdana', 'arial', 'times', 'helvetica',
        'times new roman', 'arial unicode ms',
        'noto sans', 'noto sans thai', 'noto sans khmer',
        'noto sans arabic', 'noto sans bengali', 'noto sans armenian'
    };

    private static final Map<String, Integer> FACE_ORDER = new Map<String, Integer>{
        'Regular' => 0,
        'Bold' => 1,
        'Italic' => 2,
        'Bold Italic' => 3
    };

    private class FontFace implements Comparable {
        public String family;
        public String face;
        public Boolean isBold;
        public Boolean isItalic;
        public String source;
        public String contentVersionId;
        public String staticResourceName;

        public Integer compareTo(Object otherObj) {
            FontFace other = (FontFace) otherObj;
            String f1 = this.family == null ? '' : this.family;
            String f2 = other.family == null ? '' : other.family;
            if (f1 != f2) {
                return f1.compareTo(f2);
            }
            Integer r1 = faceRank(this.face);
            Integer r2 = faceRank(other.face);
            if (r1 != r2) {
                return r1 < r2 ? -1 : 1;
            }
            String n1 = this.face == null ? '' : this.face;
            String n2 = other.face == null ? '' : other.face;
            return n1.compareTo(n2);
        }
    }

    // Reads Dx_Font__c without requiring object/sharing access on the generating user.
    private without sharing class FontCatalogReader {
        public List<FontFace> findByFamilies(Set<String> families) {
            List<FontFace> results = new List<FontFace>();
            if (families == null || families.isEmpty()) {
                return results;
            }
            for (Dx_Font__c row : [
                SELECT Family__c, Face__c, Is_Bold__c, Is_Italic__c, Source__c,
                       Content_Version_Id__c, Static_Resource_Name__c
                FROM Dx_Font__c
                WHERE Family__c IN :families
                ORDER BY Family__c ASC, Face__c ASC
            ]) {
                FontFace item = new FontFace();
                item.family = row.Family__c;
                item.face = row.Face__c;
                item.isBold = row.Is_Bold__c == true;
                item.isItalic = row.Is_Italic__c == true;
                item.source = row.Source__c;
                item.contentVersionId = row.Content_Version_Id__c;
                item.staticResourceName = row.Static_Resource_Name__c;
                results.add(item);
            }
            return results;
        }
    }

    public static String buildCss(String html) {
        try {
            Set<String> families = extractFamilies(html);
            if (families.isEmpty()) {
                return '';
            }

            List<FontFace> candidates = new List<FontFace>();
            for (DxIncludedFonts.Face inc : DxIncludedFonts.forFamilies(families)) {
                FontFace item = new FontFace();
                item.family = inc.family;
                item.face = inc.face;
                item.isBold = inc.isBold == true;
                item.isItalic = inc.isItalic == true;
                item.source = 'Included';
                item.staticResourceName = inc.resourceName;
                candidates.add(item);
            }

            Set<String> customFamilies = new Set<String>();
            for (String fam : families) {
                if (!DxIncludedFonts.isIncluded(fam)) {
                    customFamilies.add(fam);
                }
            }
            if (!customFamilies.isEmpty()) {
                candidates.addAll(new FontCatalogReader().findByFamilies(customFamilies));
            }
            if (candidates.isEmpty()) {
                return '';
            }
            candidates.sort();

            Set<Id> readableVersionIds = queryReadableVersionIds(candidates);
            Set<String> existingResources = queryExistingResources(candidates);

            List<String> blocks = new List<String>();
            for (FontFace face : candidates) {
                if (blocks.size() >= MAX_FACES) {
                    break;
                }
                String url = resolveFontUrl(face, readableVersionIds, existingResources);
                if (String.isBlank(url)) {
                    continue;
                }
                blocks.add(formatFontFace(face, url));
            }
            return blocks.isEmpty() ? '' : String.join(blocks, '\n');
        } catch (Exception ex) {
            LogHandler.error('DxFontFaces.buildCss', null, ex, null);
            return '';
        }
    }

    public static Set<String> extractFamilies(String html) {
        Set<String> families = new Set<String>();
        if (String.isBlank(html)) {
            return families;
        }

        String lower = html.toLowerCase();
        Integer len = html.length();
        Integer pos = 0;
        while (pos < len) {
            Integer idx = lower.indexOf('font-family', pos);
            if (idx < 0) {
                break;
            }
            if (idx > 0 && isIdentifierChar(lower.charAt(idx - 1))) {
                pos = idx + 11;
                continue;
            }
            Integer cursor = skipWhitespace(lower, idx + 11);
            if (cursor >= len || lower.charAt(cursor) != 58) { // ':'
                pos = cursor;
                continue;
            }
            cursor++;
            Integer valueEnd = findDeclarationEnd(html, lower, cursor);
            addFamiliesFromValue(html.substring(cursor, valueEnd), families);
            pos = valueEnd + 1;
        }
        return families;
    }

    private static Integer findDeclarationEnd(String html, String lower, Integer startPos) {
        Integer len = html.length();
        Boolean inSingle = false;
        Boolean inDouble = false;
        Integer i = startPos;
        while (i < len) {
            Integer c = lower.charAt(i);
            if (c == 38) { // '&': skip HTML entities so their trailing ';' does not end the declaration
                Integer entityEnd = matchEntityEnd(lower, i);
                if (entityEnd > i) {
                    i = entityEnd;
                    continue;
                }
            } else if (c == 59 || c == 125 || c == 60 || c == 10 || c == 13) { // ';', '}', '<', '\n', '\r'
                return i;
            } else if (c == 39) { // '\''
                if (inSingle) {
                    inSingle = false;
                } else if (!inDouble) {
                    if (hasMatchingQuoteBeforeTagEnd(lower, i + 1, 39)) {
                        inSingle = true;
                    } else {
                        return i;
                    }
                }
            } else if (c == 34) { // '"'
                if (inDouble) {
                    inDouble = false;
                } else if (!inSingle) {
                    if (hasMatchingQuoteBeforeTagEnd(lower, i + 1, 34)) {
                        inDouble = true;
                    } else {
                        return i;
                    }
                }
            }
            i++;
        }
        return len;
    }

    private static Boolean hasMatchingQuoteBeforeTagEnd(String lower, Integer startPos, Integer quoteCode) {
        Integer len = lower.length();
        for (Integer i = startPos; i < len; i++) {
            Integer c = lower.charAt(i);
            if (c == quoteCode) {
                return true;
            }
            if (c == 59 || c == 125 || c == 60 || c == 62) { // ';', '}', '<', '>'
                return false;
            }
        }
        return false;
    }

    private static Integer matchEntityEnd(String lower, Integer ampPos) {
        Integer len = lower.length();
        if (ampPos + 6 <= len) {
            String six = lower.substring(ampPos, ampPos + 6);
            if (six == '&quot;' || six == '&apos;') {
                return ampPos + 6;
            }
        }
        if (ampPos + 5 <= len) {
            String five = lower.substring(ampPos, ampPos + 5);
            if (five == '&#39;' || five == '&amp;') {
                return ampPos + 5;
            }
        }
        return ampPos;
    }

    private static void addFamiliesFromValue(String rawValue, Set<String> families) {
        if (String.isBlank(rawValue)) {
            return;
        }
        String decoded = decodeHtmlEntities(rawValue);
        for (String part : decoded.split(',')) {
            String name = cleanFamilyToken(part);
            if (String.isNotBlank(name) && !IGNORED_FAMILIES.contains(name.toLowerCase())) {
                families.add(name);
            }
        }
    }

    private static String decodeHtmlEntities(String value) {
        return value
            .replace('&quot;', '"')
            .replace('&QUOT;', '"')
            .replace('&#39;', '\'')
            .replace('&apos;', '\'')
            .replace('&APOS;', '\'')
            .replace('&amp;', '&')
            .replace('&AMP;', '&');
    }

    private static String cleanFamilyToken(String token) {
        if (String.isBlank(token)) {
            return '';
        }
        String cleaned = token.trim();
        if (cleaned.toLowerCase().endsWith('!important')) {
            cleaned = cleaned.substring(0, cleaned.length() - 10).trim();
        }
        while (cleaned.length() >= 2 && (
            (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
            (cleaned.startsWith('\'') && cleaned.endsWith('\''))
        )) {
            cleaned = cleaned.substring(1, cleaned.length() - 1).trim();
        }
        return cleaned;
    }

    private static Integer skipWhitespace(String lower, Integer pos) {
        Integer len = lower.length();
        while (pos < len) {
            Integer c = lower.charAt(pos);
            if (c != 32 && c != 9 && c != 10 && c != 13) {
                break;
            }
            pos++;
        }
        return pos;
    }

    private static Boolean isIdentifierChar(Integer c) {
        return (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 45 || c == 95;
    }

    private static Integer faceRank(String face) {
        Integer rank = FACE_ORDER.get(face);
        return rank == null ? 4 : rank;
    }

    private static Set<Id> queryReadableVersionIds(List<FontFace> candidates) {
        Set<Id> versionIds = new Set<Id>();
        for (FontFace face : candidates) {
            if (face.source == 'Uploaded' && String.isNotBlank(face.contentVersionId)) {
                try {
                    versionIds.add((Id) face.contentVersionId.trim());
                } catch (Exception ignore) {
                    // Skip malformed Ids rather than failing the whole query.
                }
            }
        }
        Set<Id> readable = new Set<Id>();
        if (!versionIds.isEmpty()) {
            for (ContentVersion cv : [SELECT Id FROM ContentVersion WHERE Id IN :versionIds]) {
                readable.add(cv.Id);
            }
        }
        return readable;
    }

    private static Set<String> queryExistingResources(List<FontFace> candidates) {
        Set<String> resourceNames = new Set<String>();
        for (FontFace face : candidates) {
            if (face.source == 'Included' && String.isNotBlank(face.staticResourceName)) {
                resourceNames.add(face.staticResourceName.trim());
            }
        }
        Set<String> existing = new Set<String>();
        if (!resourceNames.isEmpty()) {
            for (StaticResource res : [SELECT Name FROM StaticResource WHERE Name IN :resourceNames]) {
                existing.add(res.Name);
            }
        }
        return existing;
    }

    private static String resolveFontUrl(FontFace face, Set<Id> readableVersionIds, Set<String> existingResources) {
        if (face.source == 'Uploaded') {
            if (String.isBlank(face.contentVersionId)) {
                return null;
            }
            try {
                Id cvId = (Id) face.contentVersionId.trim();
                return readableVersionIds.contains(cvId)
                    ? '/sfc/servlet.shepherd/version/download/' + cvId
                    : null;
            } catch (Exception ignore) {
                return null;
            }
        }
        if (face.source == 'Included' && String.isNotBlank(face.staticResourceName)) {
            String resName = face.staticResourceName.trim();
            if (!existingResources.contains(resName)) {
                return null;
            }
            try {
                return PageReference.forResource(resName).getUrl();
            } catch (Exception ignore) {
                return null;
            }
        }
        return null;
    }

    private static String formatFontFace(FontFace face, String url) {
        String safeFamily = face.family.replace('\\', '\\\\').replace('\'', '\\\'');
        String weight = (face.isBold || face.face == 'Bold' || face.face == 'Bold Italic') ? 'bold' : 'normal';
        String style = (face.isItalic || face.face == 'Italic' || face.face == 'Bold Italic') ? 'italic' : 'normal';
        return '@font-face { font-family: \'' + safeFamily + '\'; font-weight: ' + weight
            + '; font-style: ' + style + '; src: url("' + url
            + '?font.ttf"); -fs-pdf-font-embed: embed; -fs-pdf-font-encoding: Identity-H; }';
    }
}