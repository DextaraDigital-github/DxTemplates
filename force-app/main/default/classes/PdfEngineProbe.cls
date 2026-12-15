// Tells whether Salesforce's accessible (tagged) PDF engine makes the PDFs of this org. The release update "Render Visualforce Pages as Accessible
// (Tagged) PDFs" switches the engine per org, with no setting that code can read, so a tiny PDF is made and its first bytes are looked at:
// the current engine writes the comment bytes e2 e3 cf d3 after the header, the tagged engine f6 e4 fc df.
//
// Why it matters: with the page's rule "tr { page-break-inside: avoid }" the tagged engine silently drops the first row of a table that continues
// on a new page (found 2026-12-15 with 90-row tables). Setting "-fs-table-paginate: paginate" on tables fixes that, but it changes the layout of
// the current engine, so the page applies it only when this class says the engine is the tagged one. Orgs on the current engine print exactly as before.
public with sharing class PdfEngineProbe {
    @TestVisible private static Boolean testTagged;
    private static Boolean cached;

    // First 15 bytes of a PDF made by the tagged engine: "%PDF-1.4", a line feed, "%" and the four comment bytes (base64, 20 characters).
    private static final String TAGGED_HEAD = EncodingUtil.base64Encode(EncodingUtil.convertFromHex('255044462d312e340a25f6e4fcdf0a'));

    public static Boolean isTagged() {
        if (testTagged != null) {
            return testTagged;
        }
        if (cached == null) {
            cached = false;
            if (!Test.isRunningTest()) {
                try {
                    String head = EncodingUtil.base64Encode(Blob.toPdf('<html><body><p>.</p></body></html>')).left(TAGGED_HEAD.length());
                    cached = head == TAGGED_HEAD;
                } catch (Exception ex) {
                    // an unknown or failing engine is treated as the current one: the page prints as it always did
                    cached = false;
                }
            }
        }
        return cached;
    }
}
