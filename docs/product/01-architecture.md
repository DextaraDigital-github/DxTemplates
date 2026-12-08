# DxTemplates: Architecture Design

Audience: architects and developers. State of the code: 2026-12-08, branch `feature/document-engine-foundation`.

The feature numbers (F1 to F22) are the same in this document, the [Technical Design](02-technical-design.md) and the [Functional Design](03-functional-design.md).

## Feature index

| No. | Feature | No. | Feature |
|---|---|---|---|
| F1 | Template management and versions | F12 | Visibility rules and filters |
| F2 | Designers and page layout | F13 | Translations |
| F3 | Text (Context) section | F14 | Watermark |
| F4 | Clause section | F15 | Page settings |
| F5 | Header | F16 | Generate PDF on a record |
| F6 | Footer | F17 | Automation (Flow, Apex, chaining) |
| F7 | Table section | F18 | PDF rendering |
| F8 | Related Objects section | F19 | Import and export |
| F9 | Charts | F20 | Experience Cloud |
| F10 | Merge fields and placeholders | F21 | Security and permissions |
| F11 | Values from an Apex class or Flow | F22 | Install, logging, housekeeping |

## A. System overview

DxTemplates is a Salesforce package (namespace `DxCPQ`). Users design a template once and produce a PDF for any record of the template's object. Everything runs inside Salesforce: Lightning Web Components, Apex, one Visualforce page and the platform's PDF engine. No data is sent to an outside renderer or service.

```mermaid
flowchart TB
    subgraph People
        D[Template designer<br/>admin]
        U[User on a record]
        P[Portal user]
        A[Flow / Apex / API]
    end
    subgraph Salesforce org
        UI1[Classic designer<br/>packaged]
        UI2[Canvas designer<br/>not packaged yet]
        GEN[DXTemplates PDF Generator<br/>component]
        AUTO[Flow action and<br/>global Apex]
        CORE[Merge, rules, translations,<br/>repeating tables, charts]
        VF[Visualforce page<br/>renderAsPdfLWC]
        BLOB[Blob.toPdf<br/>optional]
        DB[(Templates, sections,<br/>rules, translations)]
        OUT[(PDF attachment)]
    end
    D --> UI1 & UI2 --> DB
    U --> GEN
    P --> GEN
    A --> AUTO
    GEN --> CORE
    AUTO --> CORE
    CORE --> DB
    CORE --> VF --> OUT
    CORE -.automation only,<br/>if switched on.-> BLOB --> OUT
```

### Layers

| Layer | Contents |
|---|---|
| Presentation | Classic designer (`dxTemplateSetup`, `templateDesignerCMP` and section editors), canvas designer (`canvas/`, `dxc*` components), generator (`dxtemplateSelectorCmp`) |
| Service (Apex) | Template and section services, merge engine, visibility, translation, chart drawing, import/export, automation |
| Rendering | Visualforce page `renderAsPdfLWC` and its controller `DisplayPDFController`; `PdfEngine` for the optional direct engine |
| Data | Custom objects, custom metadata, Salesforce Files and Attachments |

### Source layout and packaging

| Directory | Contents | Packaged |
|---|---|---|
| `force-app/` | The product: classic designer, generator, Apex, objects, permission sets | Yes (2GP, several package entries in `sfdx-project.json`) |
| `canvas/` | Canvas designer, its Apex, its tab and permission set, chart experiments | No |

## B. Data model

```mermaid
erDiagram
    Document_Template__c ||--o{ Document_Template_Section__c : "master-detail"
    Document_Template_Section__c }o--o| Document_Clause__c : "uses"
    Document_Template_Section__c }o--o| Rule__c : "visibility rule"
    Document_Template_Section__c }o--o| Rule__c : "data filter (RuleId)"
    Document_Template_Section__c }o--o| Document_Template_Section__c : "parent section"
    Rule__c ||--o{ Rule_Condition__c : "master-detail"
    Document_Template__c ||--o{ Translator__c : "translations"
    Document_Template__c ||--o{ Document__c : "generated from"
    Document_Clause__c }o--o| Product2 : "optional"

    Document_Template__c {
        picklist Related_To_Type__c
        number Version_Number__c
        text Parent_Template__c
        checkbox IsActive__c
        checkbox Previously_Active__c
        text ClassId__c
        text FlowId__c
        longtext PDF_Page_Properties__c
        longtext Watermark_Data__c
    }
    Document_Template_Section__c {
        text Type__c
        number Sequence__c
        longtext Section_Content__c
        longtext Section_Details__c
        longtext Layout_Details__c
        checkbox New_Page__c
    }
    Rule__c {
        longtext Rule_Expression__c
    }
    Rule_Condition__c {
        text Condition_Field__c
        picklist Operator__c
        text Value__c
    }
    Translator__c {
        text Language__c
        text FieldValue__c
        html Translated_Value__c
    }
    Document__c {
        longtext Document_Body__c
        longtext Document_Content__c
        number Sequence__c
        text Object_Id__c
        longtext Token_Data__c
    }
```

`Parent_Template__c` holds the id of the first version; `Previously_Active__c` locks editing. `Section_Content__c` is HTML or JSON, `Section_Details__c` the editor settings, `Layout_Details__c` the canvas layout. `Rule_Expression__c` looks like `A && (B || C)`. `TransactionLog__c` (not linked) holds errors and information messages.

`Document__c` is a working record: it holds the merged HTML of one generated document so the Visualforce page can read it. Long documents are split into one parent and several child records of up to 100,000 characters.

### Configuration (custom metadata)

| Type | Purpose |
|---|---|
| `DxTemplates_PDFLink__mdt` | Address behind each "Need Help?" icon |
| `DxTemplates_VF_Style__mdt` | CSS of the PDF page, header and footer |
| `ChartAutomationStyleResources__mdt` | CSS of bar charts |
| `Document_Translation__mdt` | Which field of an object holds the document language |
| `DXTemplates_HandlerClass__mdt` | Apex class to call after an automated PDF |
| `DXTemplates_PdfEngine__mdt` | Switch for the direct PDF engine |

## C. Main flows

### Generate on a record (screen)

```mermaid
sequenceDiagram
    actor U as User
    participant G as Generator<br/>(LWC)
    participant AP as DisplayPDF<br/>Controller
    participant M as MergeFields<br/>Class
    participant CH as PdfChart<br/>Service
    participant VF as renderAs<br/>PdfLWC
    U->>G: pick template,<br/>size, orientation
    G->>AP: getTemplateSections<br/>(template, record)
    AP->>AP: run the template's<br/>Apex class / Flow
    AP->>M: translate, repeat rows,<br/>embed tables, merge
    AP-->>G: sections, rules,<br/>page properties
    G->>G: apply visibility rules
    G->>AP: generateDocument(HTML)<br/>creates Document__c
    G->>CH: drawCharts (only if image charts)
    G->>AP: generatePDFAttachment
    AP->>VF: render
    AP-->>G: temporary PDF for preview
    U->>G: Save as Attachment
    G->>AP: savePDFtoQuote:<br/>attach to the record
```

### Generate by automation (no screen)

```mermaid
sequenceDiagram
    participant F as Flow / Apex
    participant C as document<br/>Automation<br/>Controller
    participant Q as sendEmail<br/>Automation<br/>(Queueable)
    participant E as PdfEngine
    participant H as Your handler<br/>class<br/>(optional)
    F->>C: template, record id(s),<br/>name, size, orientation
    C->>C: merge, visibility,<br/>translations, Document__c
    C->>Q: enqueue
    Q->>Q: draw image charts,<br/>then queue itself again
    Q->>E: render
    E-->>Q: PDF
    Q->>Q: save attachment
    Q->>H: execute(recordId,<br/>attachmentId, ...)
```

## D. Feature-by-feature architecture

### F1 Template management and versions
A template belongs to one object. Versions of a template form a family keyed by `Parent_Template__c` (the first version's id). Only one version of a family is active. A template that was ever active stays locked; changes are made on a new version.

```mermaid
stateDiagram-v2
    state "Inactive (locked)" as Inactive_locked
    [*] --> Draft: create or clone
    Draft --> Active: Activate
    Active --> Inactive_locked: Deactivate
    Inactive_locked --> Active: Activate
    Active --> Draft: New Version (copy)
    Inactive_locked --> Draft: New Version (copy)
```

### F2 Designers and page layout
Two designers write the same records.

| | Classic (packaged) | Canvas (not packaged) |
|---|---|---|
| Entry | DxTemplates tab | DX Canvas tab |
| View | Stack of section editors | Page-like view with live record preview and real PDF preview |
| Extra layout items | none | Text block, pinned picture or text, Space block |
| Table editor | Classic | New editor (classic still reachable) |

The canvas reuses the classic editors for Text, Clause, Header, Footer and Related Objects. Canvas-only items are stored as ordinary sections with `Layout_Details__c` describing them, so the PDF path prints them.

### F3 Text section and F4 Clause section
Both are rich-text sections stored as HTML. A Clause section points to a reusable `Document_Clause__c` record and shows its body.

### F5 Header and F6 Footer
One header and one footer section per template, in 1 to 3 columns, stored as JSON. The Visualforce page places them as running page elements, so they repeat on every page.

### F7 Table section
A static table designed cell by cell, optionally with repeating rows from a child relationship, row and column filters, totals and a chart (new editor). The stored HTML is expanded for each record at generation time.

### F8 Related Objects section
A generated table of child records, defined by fields, grouping, formats, filters, totals and a bar chart. It has two renderers: one in the browser (`displayRelatedObjectsData`, Generate screen) and one in Apex (`ROsectionAutomationController`, automation). Their output looks slightly different (open item).

### F9 Charts
Two techniques:
* Bar and column charts are HTML and CSS.
* Pie, donut, gauge and line charts are PNG images drawn in Apex. Because the PDF engine can only read an image that is already committed, generation takes two steps.

### F10 Merge fields and placeholders
Four syntaxes, applied in this order: translation of `<<word>>`, repeating table rows, `##Section##` embedding, `%%value%%`, then `{!Object.Field}`.

### F11 Values from an Apex class or Flow
A template can name one Apex class (interface `DXHandlerInterface`) or one autolaunched Flow that returns extra values.

### F12 Visibility rules and filters
`Rule__c` holds a boolean expression over `Rule_Condition__c` rows. It has two evaluators: JavaScript (Generate screen) and Apex `SectionVisibility` (automation).

### F13 Translations
Word list per template and language. The language comes from a field on the record, else from the user, with `en_US` as fallback.

### F14 Watermark and F15 Page settings
JSON on the template record (`Watermark_Data__c`, `PDF_Page_Properties__c`), read by the PDF page controller. Watermark images are Salesforce Files.

### F16 Generate PDF on a record
Component "DXTemplates PDF Generator" for app, home, record, quick action and Experience pages.

### F17 Automation
Two invocable actions and global Apex methods, followed by a Queueable. The package itself sends no e-mail; a customer's handler class can.

Failure policy: automation does not save or send a document with a broken related list. If one cannot be built, no PDF is made for that document; the screen instead prints a visible note in its place. This rule covers related lists only: a failed chart prints "Chart unavailable", and a merge error is logged while the document continues. The newer Flow action returns whether the PDF is on its way. A finalizer on the PDF job records jobs that stop on a limit.

```mermaid
flowchart TB
    A[Flow or Apex call] --> B{Document built?}
    B -- no --> C[No PDF<br/>log row<br/>new action returns the reason]
    B -- yes --> D[Job queued<br/>new action returns success]
    D --> E{Job finishes?}
    E -- yes --> F[PDF saved]
    E -- no --> G[No PDF<br/>log row written]
```

### F18 PDF rendering

```mermaid
flowchart TD
    A[Merged HTML in Document__c] --> B{Automation and<br/>direct engine on?}
    B -- no --> V[renderAsPdfLWC<br/>getContentAsPDF]
    B -- yes --> H[Same page as HTML] --> N[Clean up HTML] --> T[Blob.toPdf]
    T -- fails --> V
    V --> P[PDF]
    T --> P
```

Engine limits that shape the whole product: CSS is roughly 2.1 level; only generic font families print distinctly (sans-serif, serif, monospace); `rgba()` colours are ignored; images must be committed Salesforce files or attachments. Text in scripts such as Chinese or Japanese switches the document to Arial Unicode MS.

### F19 Import and export
A JSON file with the selected templates and everything they use, including pictures. Import runs in one transaction and creates new versions; it never overwrites.

### F20 Experience Cloud
Only the generator is meant for portal users. The designers are internal tools. Portal licences need their own permission set and explicit record sharing.

### F21 Security and permissions
Three permission sets (full, user, portal). Template records follow org sharing. Activating a template shares the pictures it prints with all users (trigger `DocumentTemplateActivation`; this behaviour is awaiting the owner's confirmation before release).

### F22 Install, logging, housekeeping
A post-install script loads sample templates and schedules a monthly cleanup. Errors are written to `TransactionLog__c` by a logger that never throws; components also print one support line in the browser console. A log row written in a transaction that is then rolled back is lost, and old rows are not deleted automatically.

## E. Quality attributes and known limits

| Topic | State |
|---|---|
| Bulk | One PDF per record: up to 50 records in one Flow call (51 fails, queueable limit). Combined PDF: up to 50 (100 and more fails on query limits). Templates with repeating tables can fail above about 30. A Flow call carrying more than one request produces no PDF. Parked by the owner. |
| Failures | Automation stops a document with a broken related list; the screen marks the missing part. Some failures that must throw still leave no log row |
| Screen versus automation | Two renderers for Related Objects and two rule evaluators must be kept in step |
| Fonts and CSS | Limited by the platform PDF engine |
| Packaging | The canvas designer is not in a package |

Details: [full test log](../testing/full-test-2026-12-08.md), [earlier overview](../architecture/overview.md), [engine switch](../architecture/pdf-engine-switch.md).
