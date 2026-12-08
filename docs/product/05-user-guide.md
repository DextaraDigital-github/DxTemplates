# DxTemplates: User Guide

Build a template once, then create a PDF from any matching record.

**Need Help? topics:** [Getting started](#1-getting-started-help-dxtemplates) · [Header](#4-header-help-header) · [Footer](#5-footer-help-footer) · [Text](#6-text-section-help-context) · [Clause](#7-clause-section-help-clause) · [Table](#8-table-section-help-table) · [Related Objects](#9-related-objects-section-help-related-objects) · [Watermark](#13-watermark-help-watermark-settings)

## 1. Getting started (Help: DxTemplates)

1. Open the **DxTemplates** app tab.
2. Create a template.
3. Add a header, sections and a footer.
4. Preview, then **Activate**.
5. Open a record and generate the PDF.

> [Screenshot U-01: the DxTemplates screen with the template list]

## 2. Create and manage templates

**Create:** select **Add New Template**, enter a name, choose **Related To Type** (the object the PDF is for) and a description. Choose an Apex class or Flow only if your admin gave you one.

| To | Do this |
|---|---|
| Change name or description | **Edit Properties** |
| Copy | **Clone**, then choose a new version of this template or a new template |
| Make it usable | **Activate**. Only one version of a template is active at a time |
| Change an activated template | Clone it as a new version. A template that has been active stays locked |
| Remove | **Delete**. This is permanent |
| Move to another org | **Export**, then **Import** in the other org |

> [Screenshot U-02: template toolbar]

## 3. Sections

A PDF is made of your sections, from top to bottom. Add **Context** (text), **Related Objects**, **Clause** or **Table** sections, plus one header and one footer. Drag sections to reorder them. Give each a clear name and save it.

* **New Page:** starts the section on a new page.
* **Custom CSS** (Text, Clause, Table): select an example (shaded box, border, space inside, centre, text colour) or type your own. Mistakes are shown and must be fixed before saving. After closing the CSS window, **save the section** as well, or the style is lost.

> [Screenshot U-03: sections list]

## 4. Header (Help: Header)

1. Add the header and choose 1, 2 or 3 columns.
2. Type text, add pictures and merge fields in each column.
3. **Show header on:** all pages, the first page only, or all pages except the first.
4. Tick **Unique First Page Header** to give page one its own header.
5. **Save**.

Set the header's height, background and line in [Page settings](#14-page-settings). If text is cut off, increase the height.

> [Screenshot U-04: header editor]

## 5. Footer (Help: Footer)

1. Add the footer and choose 1 to 3 columns.
2. Type text, pictures and merge fields.
3. Tick **Display Page Number Sequence** for page numbers.
4. **Save**.

The page's **bottom margin** is the room for the footer.

> [Screenshot U-05: footer editor]

## 6. Text section (Help: Context)

Use it for addresses, letters, terms and notes.

1. Enter a name.
2. Type and format: font, size, bold, italic, underline, strikethrough, colour, alignment, lists, links.
3. **Add Image** picks a picture from Files (upload it to Files first). **Resize Image** changes its size.
4. **Add Merge Field** inserts a value from the record.
5. **Save**.

> [Screenshot U-06: text editor]

## 7. Clause section (Help: Clause)

A clause is text you write once and use in many templates, for example terms and conditions.

1. Create the clause: App Launcher → **Document Clauses** → **New**.
2. In your template, add a **Clause** section and search for the clause.
3. Check the text, tick **New Page** if wanted, and **Save**.

> [Screenshot U-07: choosing a clause]

## 8. Table section (Help: Table)

### Make the table
1. Add a **Table** section and name it.
2. Enter the number of rows and columns.
3. Type in the cells. Use **Add Merge Field** or **Add Image** as needed.
4. **Save**.

### Shape and style
* Add or delete rows and columns; merge cells; set column widths; swap columns.
* Include a header row or serial numbers.
* Choose fonts, header and body colours, cell fill, borders (none, all, outside, thick outside, thick outside and all) and border colour.
* **Clear Cell** empties one cell; **Clear Table** empties the table.

The PDF shows three font styles: sans-serif (Arial, Verdana look the same), serif (Times) and fixed width (Courier).

> [Screenshot U-08: table editor]

### Show the table only sometimes
Select the filter icon, **Apply Visibility Filter(s)**, add conditions and save the rule (section 11).

### Put the table inside text
Type `##Table name##` in another section. The table appears there instead of on its own.

### New table editor (available only where your admin has enabled the new canvas designer)
Undo and redo, ready-made designs, paste from Excel or Word, split cells, and:
* **Repeat rows from related records:** choose the relationship and the row to repeat, sort and limit the rows, add totals.
* **Filters:** hide rows or columns by rules.
* **Table chart:** a chart from the related rows (section 12).

## 9. Related Objects section (Help: Related Objects)

A table filled automatically with records related to yours, such as the contacts of an account.

1. Add a **Related Objects** section and name it.
2. Choose the related object.
3. Move the fields you want to the selected list and order them.
4. Optional: group by a category; number the rows; set header and category colours and fonts; choose date, time, number and currency formats; select fields for sub totals.
5. Optional: **Apply Filter(s)** to list only some records.
6. Optional: **Include Chart in PDF** (vertical, horizontal or stacked bars), with title, colours, value labels, legend or its own page.
7. **Save**.

> [Screenshot U-09: related objects editor]

## 10. Merge fields and translations words

| Type | Result |
|---|---|
| `{!Account.Name}` | The record's value. Use **Add Merge Field** so it is spelled right. Empty values print nothing |
| `##Table name##` | That table |
| `%%name%%` | A value supplied by your admin's class or flow |
| `<<word>>` | The translation of the word |

## 11. Show or hide a section

1. In a Text, Clause, Table or Related Objects section select the filter icon (**Apply Visibility Filter(s)**).
2. Choose a field, an operator (equal, not equal, less, greater) and a value. Combine several with AND and OR.
3. **Create Rule** (later **Update Rule**; **Reset Rule & Save** removes it).

The section prints only for records that meet the rule.

> [Screenshot U-10: rule builder]

## 12. Charts

Bar charts are available in Related Objects sections. The new table editor adds column, stacked, pie, donut, line and gauge charts with colour sets. A gauge compares a total with a target you type. A line chart holds up to 4 lines and 12 points.

> [Screenshot U-11: chart settings]

## 13. Watermark (Help: Watermark Settings)

1. Open **Watermark Settings**.
2. **Text:** type it, then set colour, size, rotation and opacity. **Image:** upload a picture, then set scaling, rotation and opacity.
3. Tick **Primary** on the one that should print.
4. Choose all pages or all pages except the first, and **Save**.

Preview the PDF: a strong opacity can make text hard to read.

> [Screenshot U-12: watermark dialog]

## 14. Page settings

Open **Configure Page properties**.

* **Page:** paper size, orientation, margins. The top margin matters only on pages without a header.
* **Header / First page:** height, background colour, line under the header, spacing around the text.
* **Footer:** line above the footer, spacing around the text.
* **Line spacing** (new canvas designer): Normal, 1, 1.15, 1.5 or 2.

In the older dialog, "Line Height" and "Border Opacity" have no effect.

> [Screenshot U-13: page settings (final layout)]

## 15. Translations

1. Type `<<word>>` where translated text should appear.
2. Select **Translate**, choose the language, and add each word with its translation (or import a CSV file).
3. Save.

The PDF uses the language set on the record; if there is none, your own language. Anything missing falls back to English where an English entry exists.

> [Screenshot U-14: translations]

## 16. Generate a PDF

1. Open a record and find **DXTemplates PDF Generator**.
2. Search for the template (only active ones for this kind of record appear).
3. Choose page size and orientation.
4. **Generate PDF**, then **Preview PDF**.
5. Change the document name if wanted and **Save as Attachment**.

> [Screenshot U-15: PDF Generator on a record]

## 17. If something looks wrong

| Problem | Try |
|---|---|
| Cannot edit a template | It has been active; clone it as a new version |
| Template not in the list on a record | Activate it; check its Related To Type |
| Section missing from the PDF | Check its visibility rule against the record |
| The PDF says "This section could not be generated" | A related list could not be built. Check that the section was set up and saved; otherwise tell your admin |
| "... was not saved" or "was not deleted" message | Try again; if it repeats, send your admin the message text |
| "PDF was not generated" message | Read the message; try a shorter template, then tell your admin |
| A `{!...}` value is blank | The record has no value, or you cannot see that field |
| Font or effect differs from the screen | The PDF engine supports a limited set of fonts and styles |
| Still stuck | Ask your admin to check Transaction Logs |

## 18. Support

Ask your Salesforce admin first. DxTemplates support: **[support contact: to be added]**.
