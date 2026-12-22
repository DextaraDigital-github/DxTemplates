// Manages TrueType fonts in the Font library: list grouped by family, validate and store uploads, and remove uploaded fonts.
public with sharing class DxFontController {
    public static final Integer MAX_FONT_BYTES = 2621440; // 2.5 MB: the largest font that fits one server request (base64 grows it by a third)
    public static final Set<String> ALLOWED_FACES = new Set<String>{
        'Regular', 'Bold', 'Italic', 'Bold Italic'
    };

    private static final String HEX_TTF_1 = '00010000';
    private static final String HEX_TTF_TRUE = '74727565'; // 'true'
    private static final String HEX_OTF = '4f54544f';      // 'OTTO'
    private static final String HEX_TTC = '74746366';      // 'ttcf'
    private static final String HEX_WOFF = '774f4646';     // 'wOFF'
    private static final String HEX_WOFF2 = '774f4632';    // 'wOF2'

    public class FontFamilyInfo implements Comparable {
        @AuraEnabled public String familyName;
        @AuraEnabled public List<FaceInfo> faces;
        @AuraEnabled public Long totalSize;
        @AuraEnabled public String source;
        @AuraEnabled public String status;
        @AuraEnabled public Integer usedBy;
        @AuraEnabled public Boolean canRemove;

        public Integer compareTo(Object otherObj) {
            FontFamilyInfo other = (FontFamilyInfo) otherObj;
            String n1 = this.familyName == null ? '' : this.familyName;
            String n2 = other.familyName == null ? '' : other.familyName;
            Integer ci = n1.toLowerCase().compareTo(n2.toLowerCase());
            return ci != 0 ? ci : n1.compareTo(n2);
        }
    }

    public class FaceInfo {
        @AuraEnabled public String id;
        @AuraEnabled public String face;
        @AuraEnabled public String source;
        @AuraEnabled public Long fileSize;
        @AuraEnabled public String fileName;
        @AuraEnabled public String uploadedBy;
        @AuraEnabled public Datetime uploadedOn;
    }

    public class FontUsageInfo {
        @AuraEnabled public String familyName;
        @AuraEnabled public Integer usedBy;
        @AuraEnabled public List<String> templateNames;
    }

    public class FontUsageResult {
        @AuraEnabled public Boolean complete;
        @AuraEnabled public List<FontUsageInfo> families;
    }

    private class FontMetadata {
        public String family;
        public String typographicFamily;
        public String subfamily;
        public String face;
        public Integer weight;
        public Boolean isBold;
        public Boolean isItalic;
        public Boolean embeddingAllowed;
        public Boolean licenceConfirmed;
    }

    @AuraEnabled
    public static List<FontFamilyInfo> listFonts() {
        List<Dx_Font__c> rows = [
            SELECT Id, Family__c, Face__c, Source__c, File_Size__c, File_Name__c, CreatedBy.Name, CreatedDate
            FROM Dx_Font__c
            WITH USER_MODE
            ORDER BY Family__c ASC, Face__c ASC
            LIMIT 500
        ];

        Map<String, List<Dx_Font__c>> byFamily = new Map<String, List<Dx_Font__c>>();
        List<String> familyOrder = new List<String>();
        for (Dx_Font__c row : rows) {
            String fam = row.Family__c;
            if (DxIncludedFonts.isIncluded(fam)) {
                continue;
            }
            // "Roboto" and "roboto" are one family: group on the lower-case name, show the first spelling
            String key = fam == null ? '' : fam.toLowerCase();
            if (!byFamily.containsKey(key)) {
                byFamily.put(key, new List<Dx_Font__c>());
                familyOrder.add(key);
            }
            byFamily.get(key).add(row);
        }

        List<FontFamilyInfo> result = new List<FontFamilyInfo>();
        for (String key : familyOrder) {
            List<Dx_Font__c> familyRows = byFamily.get(key);
            String fam = familyRows[0].Family__c;
            FontFamilyInfo info = new FontFamilyInfo();
            info.familyName = fam;
            info.faces = new List<FaceInfo>();
            info.totalSize = 0;
            info.usedBy = 0; // counted separately by getFontUsage: listFonts is also called by every editor and must stay cheap

            Boolean hasBold = false;
            Boolean hasItalic = false;
            Boolean hasUploaded = false;
            Boolean hasIncluded = false;

            for (Dx_Font__c row : familyRows) {
                FaceInfo faceInfo = new FaceInfo();
                faceInfo.id = row.Id;
                faceInfo.face = row.Face__c;
                faceInfo.source = row.Source__c;
                faceInfo.fileSize = row.File_Size__c == null ? 0 : row.File_Size__c.longValue();
                faceInfo.fileName = row.File_Name__c;
                faceInfo.uploadedBy = row.CreatedBy != null ? row.CreatedBy.Name : null;
                faceInfo.uploadedOn = row.CreatedDate;
                info.faces.add(faceInfo);

                info.totalSize += faceInfo.fileSize;
                if (row.Face__c == 'Bold' || row.Face__c == 'Bold Italic') {
                    hasBold = true;
                }
                if (row.Face__c == 'Italic' || row.Face__c == 'Bold Italic') {
                    hasItalic = true;
                }
                if (row.Source__c == 'Uploaded') {
                    hasUploaded = true;
                } else if (row.Source__c == 'Included') {
                    hasIncluded = true;
                }
            }

            info.source = hasIncluded ? 'Included' : 'Uploaded';
            info.canRemove = hasUploaded && !hasIncluded && DxAccess.isAdmin();
            info.status = (!hasBold && !hasItalic) ? 'noBoldItalic' : 'ready';
            result.add(info);
        }

        appendIncludedFamilies(result);
        result.sort();
        return result;
    }

    private static void appendIncludedFamilies(List<FontFamilyInfo> result) {
        Map<String, FontFamilyInfo> includedByFamily = new Map<String, FontFamilyInfo>();
        List<String> includedOrder = new List<String>();
        for (DxIncludedFonts.Face inc : DxIncludedFonts.all()) {
            FontFamilyInfo info = includedByFamily.get(inc.family);
            if (info == null) {
                info = new FontFamilyInfo();
                info.familyName = inc.family;
                info.faces = new List<FaceInfo>();
                info.totalSize = 0;
                info.source = 'Included';
                info.status = 'ready';
                info.usedBy = 0;
                info.canRemove = false;
                includedByFamily.put(inc.family, info);
                includedOrder.add(inc.family);
            }
            FaceInfo faceInfo = new FaceInfo();
            faceInfo.id = null;
            faceInfo.face = inc.face;
            faceInfo.source = 'Included';
            faceInfo.fileSize = inc.fileSize;
            faceInfo.fileName = inc.resourceName + '.ttf';
            faceInfo.uploadedBy = null;
            faceInfo.uploadedOn = null;
            info.faces.add(faceInfo);
            info.totalSize += inc.fileSize;
        }
        for (String fam : includedOrder) {
            result.add(includedByFamily.get(fam));
        }
    }

    /**
     * The bytes of one uploaded face, as base64, for the library preview: the browser may not read the File itself.
     * Only the File of a Dx_Font__c record can be asked for. Null when the file is too big for one request.
     */
    @AuraEnabled
    public static String getFontData(Id fontId) {
        if (fontId == null || fontId.getSObjectType() != Dx_Font__c.SObjectType) {
            throw handled('Font not found.');
        }
        List<Dx_Font__c> rows = [
            SELECT Content_Version_Id__c
            FROM Dx_Font__c
            WHERE Id = :fontId AND Source__c = 'Uploaded'
            WITH USER_MODE
            LIMIT 1
        ];
        if (rows.isEmpty() || String.isBlank(rows[0].Content_Version_Id__c)) {
            throw handled('Font not found.');
        }
        String versionId = rows[0].Content_Version_Id__c;
        // the size first, without the bytes: running out of heap cannot be caught
        List<ContentVersion> sizes = [SELECT ContentSize FROM ContentVersion WHERE Id = :versionId WITH USER_MODE LIMIT 1];
        if (sizes.isEmpty()) {
            throw handled('Font not found.');
        }
        if (!fitsInHeap(sizes[0].ContentSize, Limits.getLimitHeapSize() - Limits.getHeapSize())) {
            return null;
        }
        // encoded straight from the query, so the bytes are held only once
        return EncodingUtil.base64Encode(
            [SELECT VersionData FROM ContentVersion WHERE Id = :versionId WITH USER_MODE LIMIT 1].VersionData
        );
    }

    // The bytes and their base64 text (four thirds of them) are on the heap together, with a little to spare.
    @TestVisible
    private static Boolean fitsInHeap(Integer fileBytes, Integer freeHeap) {
        return fileBytes != null && fileBytes + ((fileBytes + 2) / 3) * 4 + 20000 <= freeHeap;
    }

    /** How many templates use each font of the library. complete is false when the org is too large to check in one go. */
    @AuraEnabled
    public static FontUsageResult getFontUsage() {
        Set<String> names = new Set<String>();
        for (FontFamilyInfo info : listFonts()) {
            names.add(info.familyName);
        }
        DxFontUsage.UsageScan scan = DxFontUsage.scan(names);
        FontUsageResult result = new FontUsageResult();
        result.complete = scan.complete;
        result.families = new List<FontUsageInfo>();
        for (String name : names) {
            FontUsageInfo info = new FontUsageInfo();
            info.familyName = name;
            info.usedBy = scan.countFor(name);
            info.templateNames = DxFontUsage.templateNames(scan.templatesByFamily.get(name.toLowerCase()));
            result.families.add(info);
        }
        return result;
    }

    /** Fonts a template asks for that the PDF cannot use, for the designer banner. */
    @AuraEnabled
    public static List<String> getMissingFonts(Id templateId) {
        if (templateId == null) {
            return new List<String>();
        }
        return DxFontUsage.missingFamilies(DxFontUsage.templateTexts(templateId, null));
    }

    @AuraEnabled
    public static Id saveFont(String fileName, String base64Data, String metadataJson) {
        DxAccess.requireAdmin();
        FontMetadata meta = parseMetadata(metadataJson);
        if (meta.licenceConfirmed != true) {
            throw handled('Confirm that the font licence allows PDF embedding.');
        }

        String cleanFileName = fileName == null ? '' : fileName.trim();
        if (String.isBlank(cleanFileName) || !cleanFileName.toLowerCase().endsWith('.ttf')) {
            throw handled('Only TrueType (.ttf) files are supported.');
        }

        String cleanFamily = meta.family == null ? '' : meta.family.trim();
        if (String.isBlank(cleanFamily) || cleanFamily.length() > 255) {
            throw handled('Font family name is missing or too long.');
        }
        if (DxIncludedFonts.isIncluded(cleanFamily)) {
            throw handled('This font is already included.');
        }

        String face = meta.face == null ? '' : meta.face.trim();
        if (!ALLOWED_FACES.contains(face)) {
            throw handled('Font face must be Regular, Bold, Italic, or Bold Italic.');
        }

        if (String.isBlank(base64Data)) {
            throw handled('This file is not a TrueType font.');
        }

        validateHeaderFromBase64(base64Data);

        if (estimateDecodedBytes(base64Data) > MAX_FONT_BYTES) {
            throw handled('This file is larger than 2.5 MB.');
        }

        Blob fontBlob;
        try {
            fontBlob = EncodingUtil.base64Decode(base64Data);
        } catch (Exception ex) {
            throw handled('The uploaded font file could not be read.');
        }

        Integer byteSize = fontBlob == null ? 0 : fontBlob.size();
        if (byteSize <= 0) {
            throw handled('This file is not a TrueType font.');
        }
        if (byteSize > MAX_FONT_BYTES) {
            throw handled('This file is larger than 2.5 MB.');
        }

        List<Dx_Font__c> existing = [
            SELECT Id
            FROM Dx_Font__c
            WHERE Family__c = :cleanFamily AND Face__c = :face
            WITH USER_MODE
            LIMIT 1
        ];
        if (!existing.isEmpty()) {
            throw handled('This font already has a ' + face + ' face.');
        }

        Savepoint sp = Database.setSavepoint();
        try {
            String title = cleanFileName.substring(0, cleanFileName.length() - 4);
            ContentVersion cv = new ContentVersion(
                Title = title.left(255),
                PathOnClient = cleanFileName.left(255),
                VersionData = fontBlob
            );
            insert as user cv;

            // Share the font File with all internal users so any user can generate PDFs that embed it.
            Id contentDocId = [
                SELECT ContentDocumentId
                FROM ContentVersion
                WHERE Id = :cv.Id
                WITH USER_MODE
                LIMIT 1
            ].ContentDocumentId;
            insert as user new ContentDocumentLink(
                ContentDocumentId = contentDocId,
                LinkedEntityId = UserInfo.getOrganizationId(),
                ShareType = 'V',
                Visibility = 'AllUsers'
            );

            String recordName = (cleanFamily + ' - ' + face).left(80);
            Dx_Font__c fontRecord = new Dx_Font__c(
                Name = recordName,
                Family__c = cleanFamily,
                Typographic_Family__c = String.isBlank(meta.typographicFamily) ? null : meta.typographicFamily.trim().left(255),
                Face__c = face,
                Weight__c = meta.weight,
                Is_Bold__c = meta.isBold == true,
                Is_Italic__c = meta.isItalic == true,
                Source__c = 'Uploaded',
                Content_Version_Id__c = cv.Id,
                File_Size__c = byteSize,
                File_Name__c = cleanFileName.left(255),
                Licence_Confirmed__c = true,
                Embedding_Allowed__c = meta.embeddingAllowed == true
            );
            SObjectAccessDecision decision = Security.stripInaccessible(
                AccessType.CREATABLE,
                new List<Dx_Font__c>{ fontRecord }
            );
            List<Dx_Font__c> cleanRecords = (List<Dx_Font__c>) decision.getRecords();
            insert as user cleanRecords;
            return cleanRecords[0].Id;
        } catch (AuraHandledException ahe) {
            Database.rollback(sp);
            throw ahe;
        } catch (Exception ex) {
            Database.rollback(sp);
            LogHandler.error('DxFontController.saveFont', null, ex, 'fileName=' + cleanFileName);
            throw handled('The font could not be saved.');
        }
    }

    @AuraEnabled
    public static void deleteFont(Id fontId) {
        DxAccess.requireAdmin();
        if (fontId == null) {
            throw handled('Font id is required.');
        }
        List<Dx_Font__c> rows = [
            SELECT Id, Family__c, Source__c, Content_Version_Id__c
            FROM Dx_Font__c
            WHERE Id = :fontId
            WITH USER_MODE
            LIMIT 1
        ];
        if (rows.isEmpty()) {
            throw handled('Font not found.');
        }
        Dx_Font__c fontRecord = rows[0];
        if (fontRecord.Source__c != 'Uploaded') {
            throw handled('Included fonts cannot be removed.');
        }
        ensureRemovable(fontRecord);

        Id contentDocId;
        if (String.isNotBlank(fontRecord.Content_Version_Id__c)) {
            List<ContentVersion> versions = [
                SELECT ContentDocumentId
                FROM ContentVersion
                WHERE Id = :fontRecord.Content_Version_Id__c
                WITH USER_MODE
                LIMIT 1
            ];
            if (!versions.isEmpty()) {
                contentDocId = versions[0].ContentDocumentId;
            }
        }

        delete as user fontRecord;
        if (contentDocId != null) {
            delete as user new ContentDocument(Id = contentDocId);
        }
    }

    // Another face may go; the last face of a family may not while a template uses the family.
    private static void ensureRemovable(Dx_Font__c fontRecord) {
        String family = fontRecord.Family__c;
        Integer others = [SELECT COUNT() FROM Dx_Font__c WHERE Family__c = :family AND Id != :fontRecord.Id WITH USER_MODE];
        if (others > 0 || DxIncludedFonts.isIncluded(family)) {
            return;
        }
        DxFontUsage.UsageScan scan = DxFontUsage.scan(new Set<String>{ family });
        Integer count = scan.countFor(family);
        if (count > 0) {
            throw handled(family + ' cannot be removed. It is used by ' + count + (count == 1 ? ' template: ' : ' templates: ')
                + String.join(DxFontUsage.templateNames(scan.templatesByFamily.get(family.toLowerCase())), ', ') + '.');
        }
        if (!scan.complete) {
            throw handled(family + ' cannot be removed: there are too many templates to check that none of them uses it.');
        }
    }

    private static FontMetadata parseMetadata(String metadataJson) {
        if (String.isBlank(metadataJson)) {
            throw handled('Font metadata is required.');
        }
        try {
            FontMetadata meta = (FontMetadata) JSON.deserialize(metadataJson, FontMetadata.class);
            if (meta == null) {
                throw handled('Font metadata is required.');
            }
            return meta;
        } catch (AuraHandledException ahe) {
            throw ahe;
        } catch (Exception ex) {
            throw handled('Font metadata is invalid.');
        }
    }

    // Inspect only the first 4 bytes without hex-encoding the full blob in Apex heap.
    private static void validateHeaderFromBase64(String base64Data) {
        String prefix = base64Data.length() >= 8 ? base64Data.substring(0, 8) : base64Data;
        Blob headerBlob;
        try {
            headerBlob = EncodingUtil.base64Decode(prefix);
        } catch (Exception ex) {
            throw handled('The uploaded font file could not be read.');
        }
        if (headerBlob == null || headerBlob.size() < 4) {
            throw handled('This file is not a TrueType font.');
        }
        String headerHex = EncodingUtil.convertToHex(headerBlob).substring(0, 8).toLowerCase();
        if (headerHex == HEX_OTF) {
            throw handled('This is an OpenType (CFF) font. Only TrueType (.ttf) fonts can be used in PDF documents.');
        }
        if (headerHex == HEX_TTC) {
            throw handled('Font collections (.ttc) are not supported. Upload a single .ttf file.');
        }
        if (headerHex == HEX_WOFF || headerHex == HEX_WOFF2) {
            throw handled('Web fonts (.woff) are not supported. Upload the .ttf file.');
        }
        if (headerHex != HEX_TTF_1 && headerHex != HEX_TTF_TRUE) {
            throw handled('This file is not a TrueType font.');
        }
    }

    private static Integer estimateDecodedBytes(String base64Data) {
        Integer len = base64Data.length();
        Integer padding = base64Data.endsWith('==') ? 2 : (base64Data.endsWith('=') ? 1 : 0);
        return (len / 4) * 3 - padding;
    }

    private static AuraHandledException handled(String message) {
        AuraHandledException e = new AuraHandledException(message);
        e.setMessage(message);
        return e;
    }
}