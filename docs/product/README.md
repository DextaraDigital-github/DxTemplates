# DxTemplates: Product documentation

State: 2026-12-08, first version. Screenshots are placeholders (`[Screenshot ...]`) until the screens are final.

The Markdown files are the source. Word copies for reading are in the `word` folder.

| Document | For |
|---|---|
| [01 Architecture](01-architecture.md) | Architects, developers |
| [02 Technical design](02-technical-design.md) | Developers |
| [03 Functional design](03-functional-design.md) | Product owner, testers, consultants |
| [04 Administrator guide](04-admin-guide.md) | Customers' Salesforce admins |
| [05 User guide](05-user-guide.md) | Template builders and users; content for the Need Help links |

Features F1 to F22 have the same number in documents 01, 02 and 03.

## Need Help links

Addresses come from `DxTemplates_PDFLink__mdt`. All are Google Drive PDFs; all eight opened without sign-in on 2026-12-08. Their text was reviewed; their pictures were not. They appear in the classic builder and in the classic editors the canvas hosts.

| Help icon (record label) | Current link | Outdated or missing in it | New section |
|---|---|---|---|
| DxTemplates (main toolbar) | [93 pages](https://drive.google.com/file/d/1L3gou7FycGda0fZxihubXVMfmSGcG9_A/view) | Permission set named `Dx_Templates_Access` (it is `Dx_Template_Access`); user and portal sets absent; translation tokens given as `%%text%%` (code uses `<<word>>`); says the Apex class must be global (testing found it need not be); lists page options that do nothing. Missing: Flow action, import/export, custom CSS, charts, table embedding and repeating rows, portal, engine switch | [1 to 3](05-user-guide.md#1-getting-started-help-dxtemplates), [10 to 17](05-user-guide.md#10-merge-fields-and-translations-words); admin topics in [04](04-admin-guide.md) |
| Header | [3 pages](https://drive.google.com/file/d/1LdPMzkFIp_gJXwhae5f0mwTcCmVSe2FK/view) | Only columns and text formatting. Missing: show-on options, first-page header, pictures | [4](05-user-guide.md#4-header-help-header) |
| Footer | [2 pages](https://drive.google.com/file/d/1LZH71vFr6tLoEWrnsw8-TjqVne9k47jd/view) | Missing: bottom margin decides the footer room | [5](05-user-guide.md#5-footer-help-footer) |
| Context | [2 pages](https://drive.google.com/file/d/1LgC3Ws4VSj0SLvBjarbD47zmChnZhbkB/view) | Missing: images and resize, custom CSS, new page, visibility rules | [6](05-user-guide.md#6-text-section-help-context) |
| Clause | [4 pages](https://drive.google.com/file/d/1LbzGhkLhFmpW8frvPIw6_tQ5ckAMJObu/view) | Missing: visibility rules, custom CSS | [7](05-user-guide.md#7-clause-section-help-clause) |
| Table | [27 pages](https://drive.google.com/file/d/1BldmPHEAsLZYoGzLlRgXgv9MFGRdsy0H/view) | Offers fonts that print alike; "Header Font Color" described as background. Missing: table embedding, new editor, repeating rows, filters, charts, custom CSS | [8](05-user-guide.md#8-table-section-help-table) |
| Related Objects (two icons) | [6 pages](https://drive.google.com/file/d/1LRz0SlBtuWhgUMIGaBXMuzhfTxd_Moef/view) | Missing: charts | [9](05-user-guide.md#9-related-objects-section-help-related-objects) |
| Watermark Settings | [12 pages](https://drive.google.com/file/d/1JNW6Nj8yYj8i4EvYGWlTVUQU9DHape-S/view) | Broadly matches the dialog's fields | [13](05-user-guide.md#13-watermark-help-watermark-settings) |

The five section PDFs also share an introduction that does not mention the Table section.

The drive documents were not changed.

## Waiting for the owner

* The owner will decide where the user guide is hosted and whether it replaces the Drive documents.
* Still to be given, marked as blanks in the guides: **installation link**, **package version**, **support contact**.

## Open questions for the owner

1. `TemplateMigration`, `ImportExportData` and `ScreenshotController` are not in the permission sets' class access. Should they be added? Not tested with a non-admin.
2. The monthly cleanup deletes the files of the 500 oldest generation records with no age limit. Intended?
3. The package ships a language setting that points at a field it does not contain. Ship the field, or remove the record? (review-later RL-3)
4. Portal picture sharing on activation and portal "Save as Attachment" are still open decisions; the admin guide describes today's behaviour.
5. The global Apex methods do not attach the PDF to the record (the three-argument form saves a file for the handler; the map forms appear to set no parent record). Is that what customers should be told, and which forms should be documented?
6. When is the canvas designer to be packaged? Until then the guides mark canvas-only features.
7. Should the new canvas table editor's built-in help and the Need Help icons point to the same content?
