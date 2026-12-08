# DxTemplates: Functional Design

Audience: product owner, testers, consultants. State of the product: 2026-12-08. Feature numbers match the [Architecture](01-architecture.md) and [Technical Design](02-technical-design.md).

**Where a feature lives:** **[Both]** classic and canvas designers; **[Classic]** packaged classic designer; **[Canvas]** new canvas designer, which customers cannot install yet.

## Roles and main journey

| Role | Does |
|---|---|
| Admin | Installs, gives access, configures help links, language field, automation |
| Template designer | Builds and activates templates, keeps clauses |
| User | Generates PDFs on records |
| Portal user | Generates PDFs on a site record page |
| Automation | Flow or Apex generating without a screen |

```mermaid
flowchart TB
    A[Create template] --> B[Add header, sections, footer]
    B --> C[Page settings, watermark, translations]
    C --> D[Preview]
    D --> E[Activate]
    E --> F[Generate on records]
    E -. change needed .-> G[New version]
    G --> B
```

## F1 Template management and versions [Both]

**Purpose:** keep templates per object and change them safely.

| Function | Behaviour |
|---|---|
| Create | Name, Related To Type, description; optionally an Apex class or Flow (F11) |
| Find | List with search; the canvas home also filters by object and shows version and status |
| Edit properties | Name, description, process type |
| Clone | "New Version" (same family, next number) or "New Template" (new family) |
| Activate / Deactivate | One active version per family |
| Delete | Confirmation first; permanent |
| Samples | Added on first install |

**Rules:** a template that was ever active is locked for editing, even after deactivation. Make a new version to change it.
**Open:** the screen does not say why editors are greyed out after deactivation.

## F2 Designers and page layout

| Function | Where |
|---|---|
| Add Text, Related Objects, Clause, Table sections, one header, one footer | Both |
| Reorder by drag | Both (canvas also Move up / Move down) |
| Start a section on a new page | Text, Clause, Related Objects; Table in the new table editor |
| Custom CSS for Text, Clause, Table, with examples and checks | Both |
| Page view with page breaks, zoom, outline list | Canvas |
| Live record values and preview language | Canvas |
| Real PDF preview | Canvas (classic has a template preview) |
| Free text block, pinned picture or text, Space block (1 to 100 mm) | Canvas, saved with **Save layout** |

**Rules:** custom CSS is not offered for related lists, header, footer, canvas text or space. In a table, a cell's own colour and alignment win over section CSS.

## F3 Text (Context) section [Both]

Rich text: font, size, bold, italic, underline, strikethrough, colour, alignment, lists, links, pictures from Files, picture resize, merge fields. Name is required.
**Known issues:** the first click into long text can jump to the end; the Font and Size boxes do not show the values of the clicked text.

## F4 Clause section [Both]

A designer picks a Document Clause (maintained in the Document Clause tab) and its text appears in the section. Formatting and merge fields work as in a Text section.

## F5 Header [Both]

* 1, 2 or 3 columns of text, pictures and merge fields.
* Show on: all pages, first page only, or all except the first.
* Optional different first-page header.
* Height, colours, line, spacing: Page settings (F15).

**Known issue (canvas):** large empty space in the header editor, growing in full screen.

## F6 Footer [Both]

1 to 3 columns, optional page numbering. The footer's position is set by the page's bottom margin.

## F7 Table section

| Function | Where |
|---|---|
| Create by rows and columns; add, delete, merge cells; column widths; header row; serial numbers | Both |
| Fonts, header and body colours, cell fill, borders, pictures, merge fields | Both |
| Visibility rule on the whole table | Both |
| Embed a table into another section with `##Table name##` | Both |
| Undo/redo, design presets, banded rows, paste from Excel or Word, split cells, help panel | Canvas |
| Repeat a row for each related record, sort, limit, totals | Canvas (runtime is in the package code) |
| Show or hide rows and columns by rules | Canvas |
| Chart from the related rows | Canvas |

**Note:** the PDF prints three font looks: sans-serif, serif and monospace.

## F8 Related Objects section [Both]

Choose a child object and fields (with order), group by a category, filter records, number rows, format dates, times, numbers and currency, show subtotals and totals, set colours and font, add a bar chart (vertical, horizontal, stacked; optional new page, value labels, legend).
**Known difference:** the same section looks slightly different when generated on screen and by automation.
**If the list cannot be built:** on screen the document shows "This section could not be generated. Please contact your administrator." in its place; automation makes no PDF.

## F9 Charts

| Type | Related Objects | Table (canvas) |
|---|---|---|
| Bar, column, stacked column | Yes | Yes |
| Pie, donut, line, gauge | No | Yes |

Colour sets: DxTemplates, Default, Brand, Gray, Colour safe, Custom. A chart that fails prints "Chart unavailable" and the PDF is still produced.

## F10 Merge fields and placeholders [Both]

| What the designer types | Prints |
|---|---|
| `{!Account.Name}` (picked from the list) | The record's value, formatted for the user's locale; blank if empty |
| `##Pricing table##` | The Table section with that name |
| `%%productName%%` | A value from the template's Apex class or Flow |
| `<<Total>>` | The translation of "Total" |

## F11 Values from an Apex class or Flow [Both]

For data a merge field cannot reach. The developer's class or the admin's Flow returns names and values; lists repeat table rows. A template with a class or Flow shows it in its properties.

## F12 Visibility rules and filters [Both]

* **Section visibility:** show a Text, Clause, Table or Related Objects section only when the record meets conditions.
* **Data filter:** choose which child records a related list shows.
* Conditions can be combined with AND, OR and brackets. If a rule is incomplete the section is shown.
* In the canvas, hiding by the eye of a preview affects the preview only; the rule decides the PDF.

## F13 Translations [Both]

* Per template and language: a list of words or values and their translations; CSV import (canvas also CSV download).
* The document language is the language on the record; without one, the language of the user generating, with English (US) filling gaps.
* Translation text is typed or imported. There is no automatic translation.

## F14 Watermark [Both]

Text or picture; colour, size or scaling, rotation, opacity; all pages or all except the first; "Primary" decides which of the two prints.

## F15 Page settings [Both]

The new layout is in the canvas; the classic dialog keeps the older fields.

| Tab | Settings |
|---|---|
| Page | Paper size (A3, A4, A5, B4, B5, Letter, Legal, Ledger), orientation, margins, line spacing |
| Header (and First page, if unique) | Height, background colour, line spacing, line under the header (colour, thickness), margin and padding |
| Footer | Picture height limit, line spacing, line above the footer, margin and padding (top, right, left) |

* Units: px, mm, cm, inch, %.
* Line spacing: Normal, 1, 1.15, 1.5, 2. [Canvas]
* The page top margin applies only to pages without a header. The bottom margin is the footer's space.
* Left and right padding are never less than 10px.
* Classic dialog fields "Line Height" and "Border Opacity" have no effect on the PDF.

## F16 Generate PDF on a record [packaged]

1. Search for an active template of the record's object (an admin can preselect one).
2. Choose page size and orientation.
3. **Generate PDF**, then **Preview PDF**.
4. Name the document and **Save as Attachment**.

## F17 Automation [packaged]

Generate one PDF, one PDF per record, or one combined PDF from Flow or Apex; optionally call a customer class afterwards (for example to e-mail the file). The package sends no e-mail itself.

Two Flow actions are offered. "Generate PDF Document through Flow." returns nothing. "Generate PDF Document (returns the result)" returns Success and a Message so the Flow can react.

| Rule | Behaviour |
|---|---|
| Success | The document was built and the PDF job started. It does not prove the PDF was saved |
| A related list cannot be built | No PDF; nothing incomplete is saved or sent |
| A chart fails | The PDF is made and says "Chart unavailable" |
| One PDF per record, some records fail | PDFs for the others; the result says how many |
| Combined PDF, a related list fails | No PDF |
| Job stops on a Salesforce limit | No PDF; a Transaction Log records it |

| Case | Limit today |
|---|---|
| One PDF per record | 50 records per call |
| Combined PDF | 50 records |
| Templates with repeating tables | Can fail above about 30 records |
| Flow processing many records at once (record-triggered) | No PDF is produced |

Failures appear in Transaction Logs. With the older action the Flow reports success even when no PDF is made.

## F18 PDF output

Printed by Salesforce's PDF engine. What you design with web-only styling (shadows, see-through colours, special fonts, flex layouts) is not printed.

## F19 Import and export [Both]

Export selected templates to a file and import it in another org (sandbox to production). Everything the templates use travels with them, including pictures up to about 2.5 MB. Import never overwrites: it creates a new version or a new family. Warnings list what to check (for example an Apex class or Flow that must exist).

## F20 Experience Cloud [packaged]

Portal users generate and preview PDFs on a record page; they see only data they have access to. Related data they cannot read is left out.
**Open:** "Save as Attachment" fails when the user cannot edit the record. Picture sharing on activation awaits owner confirmation. Guest users, high-volume Customer Community licences and LWR sites are untested.

## F21 Security and permissions

Designers, users and portal users get different permission sets. Merge fields respect the running user's access.

## F22 Install, logging, housekeeping

Sample content on install; Transaction Logs for errors; a monthly job removes old working PDFs. Old log rows are not deleted automatically yet.
When saving, deleting or a rule fails in a section editor, a message says so, and support details appear in the browser console.

## Test focus list

| Area | Check |
|---|---|
| Parity | Same template on screen, Flow and Apex: values, visibility, translations, related lists, charts |
| Locking | Active and previously active templates cannot be edited |
| Pages | Each paper size and orientation, headers on first and other pages, page numbers |
| Access | User and portal permission sets, import/export as a non-admin |
| Bulk | The limits above |
| Failures | Broken related list on screen and by automation; both Flow actions; wrong template id; missing record id |

Open defects: [full test log](../testing/full-test-2026-12-08.md).
