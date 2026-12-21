// Safe-to-rerun seed script creating multi-resolution PNG ContentVersions and Document Clauses.
// Only touches records named 'ZZ ...'. Compiles and runs in both packaging and subscriber orgs.

// 1. Clean up prior ZZ assets and clauses
List<ContentDocument> oldDocs = [SELECT Id FROM ContentDocument WHERE Title LIKE 'ZZ %'];
if (!oldDocs.isEmpty()) {
    delete oldDocs;
}
delete [SELECT Id FROM DxCPQ__Document_Clause__c WHERE Name LIKE 'ZZ Clause %'];

// 2. Pure-Apex indexed PNG generator (fixed Huffman DEFLATE, mirrors DxCPQ PdfChartImage pattern)
final Long ADLER_MOD = 65521L;
List<Integer> LEN_BASE = new List<Integer>{
    3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258
};
List<Integer> LEN_EXTRA = new List<Integer>{
    0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0
};
List<Long> CRC_TABLE = new List<Long>();
for (Integer idx = 0; idx < 256; idx++) {
    Long v = idx;
    for (Integer b = 0; b < 8; b++) {
        v = Math.mod(v, 2) == 1 ? (3988292384L ^ (v >>> 1)) : (v >>> 1);
    }
    CRC_TABLE.add(v);
}

String byteHex(Integer val) {
    String d = '0123456789abcdef';
    return d.substring((val >>> 4) & 15, ((val >>> 4) & 15) + 1) + d.substring(val & 15, (val & 15) + 1);
}
String wordHex(Long val) {
    return byteHex((Integer)((val >>> 24) & 255)) + byteHex((Integer)((val >>> 16) & 255))
        + byteHex((Integer)((val >>> 8) & 255)) + byteHex((Integer)(val & 255));
}
Integer hexVal(String ch) {
    return '0123456789abcdef'.indexOf(ch.toLowerCase());
}
String pngChunk(String cType, String dataHex) {
    String tHex = EncodingUtil.convertToHex(Blob.valueOf(cType));
    Long crc = 4294967295L;
    String allHex = tHex + dataHex;
    for (Integer i = 0; i < allHex.length(); i += 2) {
        Integer b = hexVal(allHex.substring(i, i + 1)) * 16 + hexVal(allHex.substring(i + 1, i + 2));
        crc = CRC_TABLE[(Integer)((crc ^ b) & 255)] ^ (crc >>> 8);
    }
    crc = crc ^ 4294967295L;
    return wordHex(dataHex.length() / 2) + tHex + dataHex + wordHex(crc);
}

// Builds a striped/bordered indexed PNG of dimensions w x h using 5 palette colors:
// 0=white, 1=navy (#003366), 2=blue (#007cba), 3=slate (#e2e8f0), 4=coral (#c23934)
Blob makeTestPng(Integer w, Integer h, Integer accentColor) {
    Long bitBuf = 0;
    Integer bitCnt = 0;
    Long adlerA = 1;
    Long adlerB = 0;
    List<String> outBytes = new List<String>();

    // Helper state in local lists to mutate inside closures isn't supported in Apex, so use a tiny loop-based encoder
    // Write BFINAL=1, BTYPE=01 (fixed Huffman)
    bitBuf = 1L | (1L << 1);
    bitCnt = 3;

    // Build run stream of (value, count) pairs
    List<Integer> runVals = new List<Integer>();
    List<Integer> runCnts = new List<Integer>();
    Integer border = Math.max(2, Math.min(8, h / 12));
    for (Integer y = 0; y < h; y++) {
        runVals.add(0); runCnts.add(1); // PNG filter byte = 0
        if (y < border || y >= h - border) {
            runVals.add(1); runCnts.add(w);
        } else if (y >= h / 3 && y < (h * 2) / 3) {
            runVals.add(1); runCnts.add(border);
            runVals.add(accentColor); runCnts.add(w - border * 2);
            runVals.add(1); runCnts.add(border);
        } else {
            runVals.add(1); runCnts.add(border);
            runVals.add(3); runCnts.add(w - border * 2);
            runVals.add(1); runCnts.add(border);
        }
    }

    for (Integer r = 0; r < runVals.size(); r++) {
        Integer val = runVals[r];
        Integer cnt = runCnts[r];
        adlerB = Math.mod(adlerB + cnt * adlerA + val * cnt * (cnt + 1) / 2, ADLER_MOD);
        adlerA = Math.mod(adlerA + cnt * val, ADLER_MOD);

        // Emit first literal
        Integer litSym = val <= 143 ? 48 + val : 400 + val - 144;
        Integer litLen = val <= 143 ? 8 : 9;
        Integer revLit = 0;
        for (Integer k = 0; k < litLen; k++) { revLit = (revLit << 1) | ((litSym >>> k) & 1); }
        bitBuf = bitBuf | (((Long) revLit) << bitCnt);
        bitCnt += litLen;
        while (bitCnt >= 8) {
            outBytes.add(byteHex((Integer)(bitBuf & 255)));
            bitBuf = bitBuf >>> 8;
            bitCnt -= 8;
        }

        Integer rem = cnt - 1;
        while (rem >= 3) {
            Integer mLen = Math.min(258, rem);
            Integer trail = rem - mLen;
            if (trail == 1 || trail == 2) { mLen -= (3 - trail); }
            Integer lc = 0;
            for (Integer idx = 0; idx < LEN_BASE.size(); idx++) {
                Integer eb = LEN_EXTRA[idx];
                if (mLen <= LEN_BASE[idx] + (eb == 0 ? 0 : (1 << eb) - 1)) { lc = idx; break; }
            }
            Integer sym = 257 + lc;
            Integer symLen = sym <= 279 ? 7 : 8;
            Integer symCode = sym <= 279 ? sym - 256 : 192 + sym - 280;
            Integer revSym = 0;
            for (Integer k = 0; k < symLen; k++) { revSym = (revSym << 1) | ((symCode >>> k) & 1); }
            bitBuf = bitBuf | (((Long) revSym) << bitCnt);
            bitCnt += symLen;
            if (LEN_EXTRA[lc] > 0) {
                Long extra = (Long)(mLen - LEN_BASE[lc]);
                bitBuf = bitBuf | (extra << bitCnt);
                bitCnt += LEN_EXTRA[lc];
            }
            // Distance 1 => code 0 (5 bits of 0)
            bitCnt += 5;
            while (bitCnt >= 8) {
                outBytes.add(byteHex((Integer)(bitBuf & 255)));
                bitBuf = bitBuf >>> 8;
                bitCnt -= 8;
            }
            rem -= mLen;
        }
        while (rem > 0) {
            bitBuf = bitBuf | (((Long) revLit) << bitCnt);
            bitCnt += litLen;
            while (bitCnt >= 8) {
                outBytes.add(byteHex((Integer)(bitBuf & 255)));
                bitBuf = bitBuf >>> 8;
                bitCnt -= 8;
            }
            rem--;
        }
    }
    // End of block symbol 256 (7 bits of 0)
    bitCnt += 7;
    while (bitCnt >= 8) {
        outBytes.add(byteHex((Integer)(bitBuf & 255)));
        bitBuf = bitBuf >>> 8;
        bitCnt -= 8;
    }
    if (bitCnt > 0) {
        outBytes.add(byteHex((Integer)(bitBuf & 255)));
    }

    Long adler = (adlerB << 16) | adlerA;
    String palette = 'ffffff003366007cbae2e8f0c23934';
    String pngHex = '89504e470d0a1a0a'
        + pngChunk('IHDR', wordHex((Long) w) + wordHex((Long) h) + '0803000000')
        + pngChunk('PLTE', palette)
        + pngChunk('IDAT', '7801' + String.join(outBytes, '') + wordHex(adler))
        + pngChunk('IEND', '');
    return EncodingUtil.convertFromHex(pngHex);
}

// 3. Insert multi-resolution PNG ContentVersions
List<ContentVersion> images = new List<ContentVersion>{
    new ContentVersion(Title = 'ZZ Icon 32x32', PathOnClient = 'zz_icon_32.png', VersionData = makeTestPng(32, 32, 2)),
    new ContentVersion(Title = 'ZZ Logo 160x80', PathOnClient = 'zz_logo_160.png', VersionData = makeTestPng(160, 80, 2)),
    new ContentVersion(Title = 'ZZ Graphic 320x180', PathOnClient = 'zz_graphic_320.png', VersionData = makeTestPng(320, 180, 4)),
    new ContentVersion(Title = 'ZZ Banner 640x360', PathOnClient = 'zz_banner_640.png', VersionData = makeTestPng(640, 360, 2)),
    new ContentVersion(Title = 'ZZ Watermark 300x300', PathOnClient = 'zz_watermark_300.png', VersionData = makeTestPng(300, 300, 3))
};
insert images;

// 4. Insert 6 Document Clauses across categories and statuses
List<DxCPQ__Document_Clause__c> clauses = new List<DxCPQ__Document_Clause__c>{
    new DxCPQ__Document_Clause__c(
        Name = 'ZZ Clause Standard Terms',
        DxCPQ__Category__c = 'Terms',
        DxCPQ__Status__c = 'Approved',
        DxCPQ__IsActive__c = true,
        DxCPQ__External_ID__c = 'ZZ-CLAUSE-TERMS-01',
        DxCPQ__Body__c = '<p><strong>1. Standard Terms &amp; Conditions</strong></p><p>This agreement governs deliverables produced under DxTemplates &amp; related services. Payment is net 30 days from invoice issuance.</p>'
    ),
    new DxCPQ__Document_Clause__c(
        Name = 'ZZ Clause Charges and Fees',
        DxCPQ__Category__c = 'Charges & Fees',
        DxCPQ__Status__c = 'Approved',
        DxCPQ__IsActive__c = true,
        DxCPQ__External_ID__c = 'ZZ-CLAUSE-FEES-02',
        DxCPQ__Body__c = '<p><strong>2. Charges &amp; Late Fees</strong></p><p>Overdue balances accrue interest at 1.5% per month or the maximum permitted by law. Taxes and regulatory surcharges are billed separately.</p>'
    ),
    new DxCPQ__Document_Clause__c(
        Name = 'ZZ Clause Confidentiality and IP',
        DxCPQ__Category__c = 'Trademark & Ownership',
        DxCPQ__Status__c = 'Approved',
        DxCPQ__IsActive__c = true,
        DxCPQ__External_ID__c = 'ZZ-CLAUSE-IP-03',
        DxCPQ__Body__c = '<p><strong>3. Intellectual Property &amp; Confidentiality</strong></p><p>All proprietary trademarks, templates, and software remain the exclusive property of the licensor. Confidential information shall remain protected for five (5) years.</p>'
    ),
    new DxCPQ__Document_Clause__c(
        Name = 'ZZ Clause SLA and Complaints',
        DxCPQ__Category__c = 'Complaints',
        DxCPQ__Status__c = 'In Review',
        DxCPQ__IsActive__c = true,
        DxCPQ__External_ID__c = 'ZZ-CLAUSE-SLA-04',
        DxCPQ__Body__c = '<p><strong>4. Service Levels &amp; Dispute Resolution</strong></p><p>Support tickets are acknowledged within 4 business hours. Any billing dispute must be raised in writing within 15 days of receipt.</p>'
    ),
    new DxCPQ__Document_Clause__c(
        Name = 'ZZ Clause Extended Liability',
        DxCPQ__Category__c = 'Terms',
        DxCPQ__Status__c = 'Approved',
        DxCPQ__IsActive__c = true,
        DxCPQ__External_ID__c = 'ZZ-CLAUSE-LIAB-05',
        DxCPQ__Body__c = '<p><strong>5. Limitation of Liability</strong></p><p>Aggregate liability under this schedule shall not exceed the fees paid in the preceding twelve (12) months. Neither party is liable for indirect or consequential damages.</p>'
    ),
    new DxCPQ__Document_Clause__c(
        Name = 'ZZ Clause Renewal Notice',
        DxCPQ__Category__c = 'Terms',
        DxCPQ__Status__c = 'Approved',
        DxCPQ__IsActive__c = true,
        DxCPQ__External_ID__c = 'ZZ-CLAUSE-REN-06',
        DxCPQ__Body__c = '<p><strong>6. Auto-Renewal &amp; Termination</strong></p><p>Subscriptions renew annually unless written notice of non-renewal is delivered at least 30 days prior to the end of the current term.</p>'
    )
};
insert clauses;

System.debug('ZZ ASSETS SEEDED: images=' + images.size() + ', clauses=' + clauses.size());
