# G2 phase B: Claude's review (2026-12-02)

Result: accepted and merged into `feature/document-engine-foundation` (commits 7e60bc7, 71488ec). Whole dev org: 242 Apex tests pass, 0 fail (RunLocalTests); the new `DxcCanvasLayoutController` is 95% covered.

Round 1 followed the design: field `Layout_Details__c` (LongTextArea 32768) with field permissions in both permission sets; one-line field copies only in `SaveDocumentTemplate`, `SaveDocumentTemplatesection`,
`TemplateMigration`, `ImportExportData`; new `DxcCanvasLayoutController` (`saveItem`, `deleteItem`, `getItems`, lock for active or previously active templates, unique sequences, section pins placed right before their
target with the target's visibility rule); tests including "body from saved items equals `createPreview`" and merge fields through `getTemplateSectionsForRecord`.

Review found two gaps, fixed by Gemini in round 2 with the test written first:
1. a saved text item with New Page lost its page break at runtime (only `New_Page__c` was set); now wrapped exactly like `createPreview`, and an update with newPage false rebuilds without it;
2. a pin attached to a block without a valid target silently went to the end; now it is refused with a clear message.

Notes for later: each section pin has its own zero-height wrapper (the preview shares one wrapper for all first-page pins; the page looks the same); the report file Gemini was asked for was not written, this note replaces it.
Not done yet (next): the canvas screen using these methods (G3 and the LWC wiring), runtime check by generating the actual PDF from saved items (M7), and the browser test of the lock.
