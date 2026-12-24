# Feature inventory: everything the product does today (parity checklist for the canvas)

Status updated 2026-12-02 (canvas milestones M1 to M4a, see canvas-build-plan.md). Built 2026-12-01 from the code (components, Apex calls, screen labels, entry points) and earlier test logs. **Standing rule (owner): nothing here may be lost.** The old components stay untouched;
the canvas is built as **new, cloned components**. A row is done only when the canvas does it and it has been verified. "Canvas" column: `todo`, `reuse` (the existing component or Apex is used as it is),
`clone` (copied and changed), `done`.

## A. Template list and lifecycle
| ID | Function | Where today | Canvas |
|---|---|---|---|
| A1 | List templates, filter by object, search | `dxTemplateSetup`, `menuSetup`, `menuSetupRow` | todo |
| A2 | New template: name, related object, description | `dxTemplateSetup`; `SaveDocumentTemplate.createDocumentTemplate` | todo |
| A3 | Delete template (and refresh) | `templateDesignerCMP`; `deleteTemplate` | done (Edge, 2026-12-02) |
| A4 | Clone / Save As (new template or new version) | `cloneDocumentCmp`; `cloneDocumentTemplate` (sections copied) | done (Edge, 2026-12-02) |
| A5 | Versions: version number per template family | `Parent_Template__c`, `Version_Number__c` | done (Edge, 2026-12-02) |
| A6 | Activate / deactivate: one active version per family; an activated template stays locked | `activateTemplate`, `Previously_Active__c` | done (Edge, 2026-12-02) |
| A7 | Export / import templates (select, preview, download, copy, paste JSON; new version or skip) with rules, clauses, translations, files | `dxTemplateSetup`; `TemplateMigration`, `ImportExportData` | todo |
| A8 | Warn about unsaved changes; read-only mode for active templates | `templateDesignerCMP` and section editors | todo |

## B. Template properties
| ID | Function | Where today | Canvas |
|---|---|---|---|
| B1 | Edit template name and description | `templateDesignerCMP`; `updateTemplateDetails` | done (Edge, 2026-12-02) |
| B2 | Process type: **Apex class** (`DXHandlerInterface`) or **autolaunched Flow** | class/flow pickers in `templateDesignerCMP` and `dxTemplateSetup`; `ClassId__c`, `FlowId__c` | done (Edge, 2026-12-02) |
| B3 | Watermark, text: text, colour, font size, rotation, opacity, primary | watermark dialog; `Watermark_Data__c` | done (Edge, 2026-12-02) |
| B4 | Watermark, image: upload, scaling, opacity, primary | same; `saveContentVersion` | cloned with B3; text watermark saved and found in the PDF, image upload not tried in the browser yet |
| B5 | Page properties: margins, line height | page properties dialog; `PDF_Page_Properties__c`, `DefaultPageProperties` | done (Edge, 2026-12-02) |
| B6 | Header and first-page header: height, background, border colour / opacity / weight, paddings | same | cloned with B5 (dialog opens with saved values, margin save verified); header and footer box fields not tried one by one |
| B7 | Footer: height, paddings, separate borders | same | cloned with B5 (see B6) |

## C. Sections (all types)
| ID | Function | Where today | Canvas |
|---|---|---|---|
| C1 | Section types: Header, Footer, Context, Table, Related Objects, Clause | `Document_Template_Section__c.Type__c` | reuse: existing editor in the canvas popup (open, edit, save verified for text, table, related list, header) |
| C2 | Add, name, delete a section | designer toolbar, section editors | reuse: existing editor in the canvas popup (open, edit, save verified for text, table, related list, header) |
| C3 | Reorder sections | designer list; `saveDocumentTemplateSectionSequences` | done: Move up, Move down, drag, Save section order (Edge) |
| C4 | Clone a section | `CloneTemplateSection` | todo |
| C5 | Start on a new page | `New_Page__c` | reuse: existing editor in the canvas popup (open, edit, save verified for text, table, related list, header) |
| C6 | Custom section CSS | `templateContentDetails` | todo |
| C7 | Show/hide rule with AND / OR and brackets (create, update, reset) | `conditioncmp`, `conditionRowcmp`, `conditionUtil`; `Rule__c`, `SectionVisibility` | todo |
| C8 | Help links | `DxTemplates_PDFLink__mdt` | todo |
| C8a | Help icon (Need Help?) in the canvas top bar, opens the "Canvas Builder" guide from `DxTemplates_PDFLink__mdt` (placeholder URL until the new guide exists); `dxcHelpButton` takes any MasterLabel for later table and section editor icons | `dxcHelpButton`, `ProductSetupCtrl.getPDFLinks` | built, Jest only, not yet seen on screen |

## D. Header and footer
| ID | Function | Where today | Canvas |
|---|---|---|---|
| D1 | One to three columns | `templateHeader`, `templateFooter` | reuse: existing editor in the canvas popup (open, edit, save verified for text, table, related list, header) |
| D2 | Unique first-page header | `templateHeader` | reuse: existing editor in the canvas popup (open, edit, save verified for text, table, related list, header) |
| D3 | Rich text, images from Files with search, merge fields | `templateHeaderType`, `templateFooterType` | reuse: existing editor in the canvas popup (open, edit, save verified for text, table, related list, header) |
| D4 | Page numbers "Page n of m" | footer option, `renderAsPdfLWC` | reuse: existing editor in the canvas popup (open, edit, save verified for text, table, related list, header) |

## E. Text (Context) and Clause sections
| ID | Function | Where today | Canvas |
|---|---|---|---|
| E1 | Formatting: font, size, bold, italic, underline, strike, lists, indent, alignment, link, image, table, header, colour, code block, super/subscript, direction | `templateContentDetails` | reuse: existing editor in the canvas popup (open, edit, save verified for text, table, related list, header) |
| E2 | Font family list | `dxPdfFonts` | reuse: existing editor in the canvas popup (open, edit, save verified for text, table, related list, header) |
| E3 | Merge fields picker, copy / insert | `dxLookupFieldsDisplaycmp`; `MergeFieldsClass.getFields` | reuse: existing editor in the canvas popup (open, edit, save verified for text, table, related list, header) |
| E4 | Insert images from Files; image editor (resize) | `templateContentDetails`, `imageResizeCMP`; `ScreenshotController` | reuse: existing editor in the canvas popup (open, edit, save verified for text, table, related list, header) |
| E5 | Clauses: pick and insert a clause body | `Document_Clause__c`; `ClauseBody` | reuse: existing editor in the canvas popup (open, edit, save verified for text, table, related list, header) |

## F. Table sections
| ID | Function | Where today | Canvas |
|---|---|---|---|
| F1 | Create with rows and columns; add / delete rows and columns; merge cells | `templateTableDetails` | reuse: existing editor in the canvas popup (open, edit, save verified for text, table, related list, header) |
| F2 | Font, size, header and body font and background colours, cell background | same | reuse: existing editor in the canvas popup (open, edit, save verified for text, table, related list, header) |
| F3 | Borders: none, all, outside, thick variants; border colour | same | reuse: existing editor in the canvas popup (open, edit, save verified for text, table, related list, header) |
| F4 | Header row on/off, serial numbers, resize columns, swap columns, automatic widths for new tables | same | reuse: existing editor in the canvas popup (open, edit, save verified for text, table, related list, header) |
| F5 | Rich text, images and merge fields in cells; clear cell / table | same | reuse: existing editor in the canvas popup (open, edit, save verified for text, table, related list, header) |
| F6 | Embed another section in a cell or text: `##Section name##` | merge step | reuse: existing editor in the canvas popup (open, edit, save verified for text, table, related list, header) |

## G. Related Objects sections
| ID | Function | Where today | Canvas |
|---|---|---|---|
| G1 | Pick the child object and fields, order the columns | `templateRelatedObjects`, `searchCategory` | reuse: existing editor in the canvas popup (open, edit, save verified for text, table, related list, header) |
| G2 | Group by a category field | same | reuse: existing editor in the canvas popup (open, edit, save verified for text, table, related list, header) |
| G3 | Record filters and visibility filters | `conditioncmp`; `RelatedObjectsClass` | reuse: existing editor in the canvas popup (open, edit, save verified for text, table, related list, header) |
| G4 | Styles: font, header and category colours | same | reuse: existing editor in the canvas popup (open, edit, save verified for text, table, related list, header) |
| G5 | Serial numbers; date, time, number and currency formats | same | reuse: existing editor in the canvas popup (open, edit, save verified for text, table, related list, header) |
| G6 | Sub totals and grand total | `ROsectionAutomationController` | reuse: existing editor in the canvas popup (open, edit, save verified for text, table, related list, header) |
| G7 | Chart (colours, label, field, own page) | same; `ChartAutomationStyleResources__mdt` | reuse: existing editor in the canvas popup (open, edit, save verified for text, table, related list, header) |

## H. Translations
| ID | Function | Where today | Canvas |
|---|---|---|---|
| H1 | Translate a template: language, search, Google Translate, upload file, create, reset | `templateDesignerCMP`, `transalatorLWC`; `LanguageTranslatorClass`, `Translator__c` | todo |
| H2 | Apply the record's language at generation | `MergeFieldsClass` (open questions RL-3, RL-4) | todo |

## I. Preview
| ID | Function | Where today | Canvas |
|---|---|---|---|
| I1 | Preview a template with a chosen record (browser rendering, not the PDF) | `dxShowSelectedTemplate` in a designer modal | done: real PDF in a popup (Edge) |

## J. Generation from the screen (not changed by the designer, must keep working)
| ID | Function | Where today |
|---|---|---|
| J1 | PDF Generator component (record, app, home page, quick action); default template, size, orientation | `dxtemplateSelectorCmp` |
| J2 | Eight page sizes, portrait / landscape; generate, preview, document name, save as attachment | same, `dxShowSelectedTemplate` |
| J3 | Templates related to child records | `dxSelectedRelatedObjectTemplateCmp`, `multiLookupComponent` |
| J4 | Generate button | `generatePDF` |

## K. Generation without a screen
| ID | Function | Where today |
|---|---|---|
| K1 | Flow action: record(s), template, name, orientation, size, multiple PDFs | `documentAutomationController` |
| K2 | Apex `generateDocument` (with optional e-mail and extra inputs) | same (`global`) |
| K3 | Chained handler class after saving | `DXTemplates_HandlerClass__mdt`, `DXHandlerInterface` |
| K4 | PDF engine switch (Visualforce / direct) | `PdfEngine`, `DXTemplates_PdfEngine__mdt` |

## L. Data merge and output rules
| ID | Function |
|---|---|
| L1 | `{!Object.Field}` merge fields, including related fields |
| L2 | `%%name%%` values from the template's Apex class or Flow, also as table rows |
| L3 | `##Section##` embedding |
| L4 | Automatic Unicode font and line breaks for Chinese/Japanese text; watermark; first-page header |

## M. Administration
| ID | Function |
|---|---|
| M1 | Sample templates installed with the package (`PostInstallDataCreation`) |
| M2 | Permission sets `Dx_Template_Access`, `Dx_Template_User_Access` |
| M3 | Settings in custom metadata: styles, help links, translation field, handler class, PDF engine |
| M4 | Clean-up of temporary attachments (`AttachmentDeletionBatch`); error log (`TransactionLog__c`); pop-up messages |

## Canvas additions
| ID | Function | Where | Canvas |
|---|---|---|---|
| N1 | Pinned items: image (upload ContentVersion, width/height mm with keep-proportions & reset, canvas preview, PDF print) | `dxcCanvas`, `DxcCanvasController`, `DxcCanvasLayoutController` | built (pending deploy & verification) |

## How this list is used
Before the canvas replaces any part, each row it covers is marked `reuse`, `clone` or `done` and verified. Rows J to M belong to generation and administration: the designer work must not change them.
Not verified line by line: this list comes from code structure and screen labels; behaviour details are in `docs/testing/`.
