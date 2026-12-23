const { Guide } = require('../lib');

const g = new Guide(1, 'Guide-Table-Section', 'Table Section', 'Build, style and fill tables with the new table editor: static tables, tables pasted from Excel or Word, and tables that repeat a row for every related record.');

g.h1('1. What this guide covers');
g.p('The Table section prints a table in your PDF. In the new builder it has its own editor (the table editor) that shows the table the way it will print. You can type into cells, add merge fields and pictures, style the whole table with ready-made designs, and make one row repeat for every related record (for example one row per Opportunity of an Account).');
g.p('Use a Table section when you need a fixed layout (an address block, a pricing grid, a signature box) or a layout whose rows come from related records and need totals or a chart. Use a Related Objects section instead when you only need a plain list of related records with sub totals (see the Related Objects guide).');
g.h2('Before you start');
g.bullets([
    'You need a template that is **not locked**. A template that is active, or was active once, opens read only: every control in the editor is disabled. Use **Save as** on the canvas to make a new version first.',
    'Upload any picture you want to print to **Files** first. The image picker lists files from the Files library.',
    'Merge fields come from the object the template is for ("Related To Type"). Choose that object when you create the template.'
]);

g.h1('2. Where to find the table editor');
g.steps([
    'Open **DxTemplates** and select a template in the list (or create one with **New template**).',
    'On the canvas, use **Add section** (left panel) and choose **Table**. The new section is added at the end of the page and the editor opens.',
    'To change an existing table, select it on the page and click the pencil (**Edit**) icon on its floating toolbar, double-click it, or use **Edit** in the List view.',
    'The editor opens in the builder area and switches to full screen so that the table has room. Use the back arrow at the top left to return to the page. **Save** (top right) stores the section.'
]);
g.shot('Canvas, template with several sections', 'Left panel showing Add text, Add pin, Add section; the Add section drop-down open with Table highlighted.');
g.shot('Table editor, new empty table', 'Full editor: breadcrumb "Template > Section (Table)", Save button, Name and New Page fields, the formatting bar and the Choose table size box visible.');

g.h2('The editor screen');
g.table(['Area', 'What it holds'], [
    ['Top bar', 'Back arrow, breadcrumb (Template > Section name (Table)) and **Save**.'],
    ['Name', 'Required. The name identifies the section in the outline and is the name used to embed this table elsewhere (see section 12).'],
    ['New Page', 'Starts the table on a new page of the PDF. Default: off.'],
    ['Custom CSS icon', 'Opens the Custom CSS window for the whole section (see the Custom CSS guide).'],
    ['Need Help? icon', 'Opens a short list of tips about selecting cells, merging, grips and Undo.'],
    ['Formatting bar', 'Undo, Redo, font, size, bold, italic, underline, strikethrough, text and fill colour, alignment, row and column commands, Merge cells, Split cell, Clear cell, Column widths, Table design, Table menu, Filters, Header row, Serial numbers, Add Merge Field, Insert currency symbol, Add Image, Insert section table.'],
    ['Table surface', 'The table as it prints. Column grips appear above it and row grips to its left when you hover.'],
    ['Repeat rows panel', 'Appears below the table. Turns one row into a row that repeats for each related record, with sorting, a row limit and totals.'],
    ['Table chart panel', 'Adds a chart built from the repeated rows (see the Charts guide).']
], [1800, 7560]);
g.shot('Table editor with a 3 x 4 table', 'Whole editor with the formatting bar, one cell selected, and the "Need Help?" tips open.');

g.h1('3. Create a table');
g.p('A new Table section starts empty and shows the **Choose table size** box. You have two ways to start. You can also replace the table later from the **Table** menu in the bar.');
g.h2('3.1 Insert a table with a size grid');
g.steps([
    'In the **Choose table size** box (or **Table > Insert table** later) move the pointer over the grid. The label shows the size you are pointing at.',
    'Click to choose the number of columns and rows. The grid goes up to **10 columns and 10 rows**; you can add more rows afterwards (see limits).',
    'The table is created with **Header row on**, equal column widths, 100% table width and the font Arial (sans-serif).',
    'If the editor already holds a table with content, a confirmation asks **Replace the current table and its contents?** Choose OK to replace, Cancel to keep it. You can undo the replacement.'
]);
g.shot('Table editor, Choose table size', 'The size grid with the pointer over 4 x 3 and the size label showing.');
g.h2('3.2 Paste a table from Excel or Word');
g.steps([
    'In Excel or Word, select the cells and copy them (Ctrl+C).',
    'In the empty editor choose **Paste from Excel or Word** (or **Table > Paste from Excel or Word**). A box labelled "Paste copied cells here" appears.',
    'Click in the box and paste (Ctrl+V). The editor builds a table from the copied cells: tab separated text from Excel, or an HTML table from Word. The first copied row becomes the header row. [VERIFY ON SCREEN]',
    'Check the result, then style it with Table design (section 7).'
]);
g.note('Limits when pasting', 'Only the first 10 columns and the first 20 body rows (plus the header row) are kept. Cell colours from Excel are not kept; apply colours in the editor.');
g.shot('Table editor, paste area', 'The "Paste copied cells here" box and, next to it, an Excel selection copied (show the Excel source too).');

g.h2('3.3 Type in the table');
g.bullets([
    'Click a cell and type. Each cell is rich text: bold, italic, underline, strikethrough, colour, font and size apply to the selected text.',
    '**Tab** moves to the next cell, **Shift+Tab** to the previous one. Pressing Tab in the last cell adds a new row (until the 20 row limit).',
    '**Esc** closes any open menu and returns to selecting the current cell.',
    '**Ctrl+Z** undoes and **Ctrl+Y** (or Ctrl+Shift+Z) redoes. The Undo and Redo buttons do the same. The editor remembers the last 100 steps.'
]);

g.h1('4. Select cells, rows and columns');
g.table(['To select', 'Do this'], [
    ['One cell', 'Click it.'],
    ['A range of cells', 'Click and drag across the cells, or click one cell and Shift-click another.'],
    ['A whole column', 'Click the grip (small bar) above the column. Its menu opens (see section 5).'],
    ['A whole row', 'Click the grip to the left of the row. Its menu opens.']
], [2600, 6760]);
g.p('Commands in the bar (font, colour, alignment, fill) apply to the selected cells or to the selected text inside the cell.');

g.h1('5. Rows and columns');
g.h2('5.1 Insert');
g.bullets([
    '**Hover between two rows or two columns.** A small plus button appears on the line; click it to insert there.',
    'In the bar: **Insert row above**, **Insert row below**, **Insert column left**, **Insert column right** act on the selected cell.',
    'The row and column grip menus also offer **Insert above / below** and **Insert left / right**.',
    'You cannot insert a row above the header row.'
]);
g.h2('5.2 Delete');
g.bullets([
    'Use **Delete row** or **Delete column** in the bar, or **Delete row / Delete column** in a grip menu.',
    'A table keeps at least one body row and one column.'
]);
g.h2('5.3 Move');
g.p('Open a column grip menu and choose **Move left** or **Move right**; open a row grip menu and choose **Move up** or **Move down**. The header row stays on top.');
g.h2('5.4 Fill, align and clear from a grip menu');
g.table(['Grip menu command', 'Effect'], [
    ['Fill colour', 'Sets the background colour of every cell in that row or column.'],
    ['Align left / center / right', 'Aligns the text of every cell in that row or column.'],
    ['Clear contents', 'Empties every cell of that row or column; the structure stays.']
], [3000, 6360]);
g.shot('Table editor, column grip menu', 'A column grip clicked: menu showing Insert left, Insert right, Delete column, Move left, Move right, Fill colour, alignment buttons, Clear contents.');
g.shot('Table editor, row grip menu', 'A row grip clicked: menu showing Insert above, Insert below, Delete row, Move up, Move down.');
g.h2('5.5 Limits');
g.table(['Limit', 'Value'], [
    ['Columns', '10. Adding an 11th column shows the warning "Maximum of 10 columns reached."'],
    ['Body rows', '20 (the header row is extra). Adding a 21st row shows "Maximum of 20 body rows reached."'],
    ['Column width', 'At least 40 px when you drag a column edge.']
], [2400, 6960]);

g.h1('6. Merge, split and clear cells');
g.steps([
    'Select two or more cells by dragging or Shift-clicking.',
    'Choose **Merge cells** in the bar, or right-click the selection and choose **Merge cells**. The cells become one cell that spans the range (colspan and rowspan).',
    'To undo a merge, click the merged cell and choose **Split cell**.',
    '**Clear cell** empties the selected cell (or cells) but keeps the cell itself. To empty every cell of the table use **Table > Clear table**; a confirmation asks "Clear all cell contents of this table? The structure stays; you can undo."'
]);
g.p('**Right-click menu.** Right-clicking a cell opens the Cell actions menu: Merge cells, Split cell, Insert row above, Insert row below, Insert column left, Insert column right, Clear cell. Merge is greyed out unless a range of two or more cells is selected.');
g.shot('Table editor, merged header cell', 'A header row where the first two cells are merged and filled; the Merge cells and Split cell buttons visible in the bar.');
g.shot('Table editor, right-click menu', 'A range of cells selected and the right-click Cell actions menu open.');

g.h1('7. Table design: presets, colours, borders, fonts');
g.p('Open **Table design** in the bar. The panel changes the whole table at once. Every change can be undone.');
g.h2('7.1 Style presets');
g.p('Eight ready-made designs use only solid colours and plain borders, so they print exactly as shown. Click one to apply it; the chosen one is marked Selected.');
g.table(['Preset', 'Header fill / text', 'Body fill / text', 'Borders and colour', 'Banded rows'], [
    ['Plain', '#FFFFFF / black', '#FFFFFF / black', 'No borders', 'No'],
    ['Grid', '#FFFFFF / black', '#FFFFFF / black', 'All borders, black', 'No'],
    ['Header Band', '#1B365D / white', '#FFFFFF / black', 'All borders, #D0D7DE', 'No'],
    ['Banded Rows', '#2B579A / white', '#FFFFFF with #F4F6F9 bands / black', 'All borders, #D0D7DE', 'Yes'],
    ['Minimal Lines', '#F8F9FA / #222222', '#FFFFFF / #222222', 'All borders, #CCCCCC', 'No'],
    ['Dark Header', '#222222 / white', '#FFFFFF / black', 'All borders, #444444', 'No'],
    ['Soft Colours', '#E8F0FE / #1A3B5D', '#F8FAFD / #1A3B5D', 'All borders, #C5D4E8', 'No'],
    ['Bordered Outside', '#EFEFEF / black', '#FFFFFF / black', 'Outside borders only, black', 'No']
], [1500, 1900, 2300, 2400, 1260]);
g.shot('Table editor, Table design panel', 'Panel open with the eight preset tiles; "Header Band" shown as Selected; the table behind it restyled.');
g.h2('7.2 Individual options');
g.table(['Option', 'What it does', 'Default'], [
    ['First column', 'Fills the first body column and prints it bold. The fill is #F2C94C in the PDF check; [VERIFY ON SCREEN] whether the colour is editable.', 'Off'],
    ['Banded rows', 'Alternates the body row fill with a light band colour.', 'Off (on in Banded Rows)'],
    ['Table font', 'Font of every cell. Arial (prints as Helvetica), Times New Roman (Times), Courier (Courier); fonts uploaded in the Fonts library are added to the list. [VERIFY ON SCREEN]', 'Arial'],
    ['Table size', 'Font size of every cell: 10, 12, 14, 16, 18, 20 or 24 px.', '12 px [VERIFY ON SCREEN]'],
    ['Header text / Header fill', 'Colour of the header row text and its background.', 'Text #333333, fill #EFEFEF when you never choose one (the colours the PDF prints for a table with no colours of its own)'],
    ['Body text / Body fill', 'Colour of the body text and background.', 'Text black, fill #F8F8F8 when never chosen'],
    ['Border color', 'Colour of all borders.', 'Black'],
    ['Borders', 'No Borders, All Borders, Outside Borders, Thick Outside Borders (3 px), Thick Outside All Borders (2.5 px outline and 1 px grid). Borders print at 1 px (about 0.75 pt).', 'Per preset']
], [1900, 5200, 2260]);
g.note('Tip', 'To colour a single cell, select it and use **Cell fill color** and **Text color** in the bar. A cell colour wins over the table colour.');
g.note('PDF fonts', 'The PDF engine prints three looks: sans-serif, serif and fixed width (Courier), plus fonts you upload to the Fonts library. A font name the PDF cannot print (for example Verdana alone) falls back to a serif font. The editor list only offers fonts that really look different in the PDF.');

g.h1('8. Header row, serial numbers and column widths');
g.h2('8.1 Header row');
g.p('**Header row** turns the first row into a header row (printed with the header colours). It is on for new tables. [VERIFY ON SCREEN] whether the header row repeats on every page when a long table runs over a page break. When you turn it off the first row becomes a normal body row.');
g.h2('8.2 Serial numbers');
g.p('**Serial numbers** adds a first column that numbers the body rows (1, 2, 3 ...) with the heading "S.No". The column width follows the font size. In a repeating table the number counts the printed rows only: rows removed by a row filter are not counted. Default: off.');
g.h2('8.3 Column widths');
g.steps([
    'Drag the edge of a column (the pointer shows "Drag to resize column") to resize it. The new widths are saved as percentages of the table width, so they print as shown on screen.',
    'Or open **Column widths**: choose the **Unit** (px or %) and type a width for each column; leave **Auto** for columns that should share the remaining space.',
    'Choose **Equal widths** ("Reset all columns to equal auto widths") to undo manual widths.'
]);
g.note('Mixed units', 'Changing the Unit does not convert the widths you already typed. Retype them in the new unit, or use Equal widths and start again. [VERIFY ON SCREEN]');
g.shot('Table editor, Column widths', 'Column widths panel open with Unit set to %, three columns typed (50, 30, 20), and the Equal widths button visible.');

g.h1('9. Merge fields, currency symbol, pictures');
g.h2('9.1 Merge fields');
g.steps([
    'Click in the cell where the value should print.',
    'Choose **Add Merge Field**. A window lists the fields of the template object and of the objects it points to (for example Account > Owner > Name).',
    'Select the field and choose **Insert**. A token such as `{!Account.Name}` is inserted at the cursor. Undo removes it.'
]);
g.p('In the PDF the token is replaced by the record value, formatted for the reader: currency with its symbol and separators (for example $125,000,000), numbers with thousands separators, dates and date-times in the user locale. Empty values print nothing. Unknown fields stay as literal text, so check the spelling. Lower-case object names (`{!account.name}`) also work.');
g.shot('Table editor, Add Merge Field window', 'Merge field window open on an Account template with the Name field selected.');
g.h2('9.2 Currency symbol');
g.p('**Insert currency symbol** opens a picker of currency symbols. Type a name or code in "Search by name or code (e.g. INR, rupee, 20B9)", choose a symbol under **Matching symbols** and it is inserted at the cursor as plain text. Use it for fixed text such as a price list. Merge fields of currency fields already print with the template currency (set in the template Properties, Currency block).');
g.h2('9.3 Pictures');
g.steps([
    'Click a cell and choose **Add Image**. The **Select Image** window lists the picture files in Files; use **Search files** to find one.',
    'Click the picture, set **Width (px)** and **Height (px)** if you want a size other than the original, then choose **Insert**.',
    'If the list shows "No files found. Upload an image under Files and try again.", upload the picture to Files first.'
]);
g.note('Same picture, different sizes', 'The PDF engine remembers a picture by its address and would print every use of it at the size of the first use. DxTemplates now adds a small number to repeated addresses so each size prints as set. Check the PDF if one picture appears twice at different sizes.');
g.shot('Table editor, Select Image window', 'Image list with one image selected, Width 120 and Height 40 typed, Insert enabled.');

g.h1('10. Repeat rows from related records');
g.p('Use this to print one row for every child record, for example the Opportunities of an Account or the Line Items of a Quote. You design one **template row**; at PDF time it is copied once per record.');
g.steps([
    'Design a table with a header row and at least one body row. Put the repeating values in one body row (the template row) using merge fields of the child object, for example `{!Opportunity.Name}` and `{!Opportunity.Amount}`.',
    'Under the table, tick **Repeat rows from related records**.',
    'Choose the **Child relationship**. The list holds the readable child relationships of the template object (for example Opportunities for an Account). A previously saved name that no longer exists is shown as "Unknown ... (saved)" and is kept.',
    'Choose which row is the **Template row**.',
    'Optional: choose **Sort by field** and **Sort direction** (Ascending or Descending). Records with the same value are ordered by Id so the order is stable.',
    'Optional: set **Maximum rows**. Allowed 1 to 200, default 100. A value outside the range is corrected when you leave the box.',
    'To put a child value into the template row: choose a **Child field to insert** and click **Insert child field**. It adds the merge field at the first cell of the template row.',
    'Save, then use **Preview PDF** on the canvas with a record that has related records.'
]);
g.table(['Setting', 'Default', 'Effect'], [
    ['Repeat rows from related records', 'Off', 'Turns the feature on. When off, the table prints as drawn.'],
    ['Child relationship', 'None', 'Which related records feed the rows.'],
    ['Template row', 'row1 (the first body row)', 'The row that is repeated. Other rows (such as a summary row) print once.'],
    ['Sort by field / direction', 'None / Ascending', 'Order of the printed rows.'],
    ['Maximum rows', '100', 'At most this many child records are read (1 to 200).']
], [3000, 2000, 4360]);
g.shot('Table editor, Repeat rows panel', 'Panel with the box ticked, relationship Opportunities, Sort by Amount descending, Maximum rows 100, and the template row highlighted in the table.');
g.note('Row template field limits', 'Use plain (scalar) fields of the child record in the repeated row, such as Name, Amount, CloseDate. Fields reached through a parent path are not supported in totals. [VERIFY ON SCREEN] whether parent paths work in the repeated cells.');

g.h2('10.1 Totals');
g.steps([
    'Add a fixed summary row below the template row (for example a last row with the text "Total").',
    'In the repeat panel choose **Numeric field for total** and the **Summary row for total**.',
    'Click **Insert total token in summary row**. A token like `{{total:Amount}}` is added to the first cell of the summary row.',
    'In the PDF the token prints the formatted total of the printed rows. Totals are calculated after sorting, limiting and row filters.'
]);
g.p('You can also type the token yourself: `{{total:FieldApiName}}`, with the API name of a numeric field of the child object.');
g.shot('Table editor, summary row total', 'A table with header, template row and a Total row; the Total cell holds {{total:Amount}}.');

g.h1('11. Filters on rows and columns');
g.p('The **Filters** button opens a large window to decide which rows or columns print. Rules use the same rule editor as section visibility: choose an object, field, operator and value and combine rules with AND or OR.');
g.table(['Filter type', 'Applies to', 'How it works'], [
    ['Row filter', 'A repeated template row', 'Runs once per child record. Records that do not match are dropped. Dropped rows do not count in serial numbers or totals. The sort and the row limit still choose the candidate records first.'],
    ['Column filter', 'One column (by its header)', 'Runs once on the parent record. When the rule is false the column header and every cell of that column are hidden. A column that stays is unchanged.']
], [1800, 2400, 5160]);
g.steps([
    'Choose **Filters** in the bar.',
    'Choose the row (a repeated row) or the column you want to filter.',
    'Add one or more conditions. Operators: Equals, Not Equal to, Less than, Less or Equal, Greater than, Greater or Equal. Join conditions with AND / OR.',
    '**Save** stores the rule inside the table. **Clear rule** removes it.'
]);
g.note('Limits', 'Only direct, readable fields are supported. A rule with an unreadable or invalid field is skipped when the PDF is made and a warning is logged, so the row or column prints. Row rules are offered only when Repeat rows is on.');
g.shot('Table editor, Filters window', 'Filters window on a row: condition StageName Equals Closed Won, Save and Clear rule buttons visible.');

g.h1('12. Put a table inside another section (section links)');
g.p('Any Table section can be printed inside a Text, Clause or another Table cell by writing its name between double hash marks, for example `##Pricing Table##`. The embedded table prints at that spot and no longer prints at its own place in the page.');
g.steps([
    'Name the table you want to reuse (for example Pricing Table).',
    'In the host section (a Text section or a cell of another table) place the cursor where it should print.',
    'In the table editor, choose **Insert section table** and pick the table from the list; the token `##Pricing Table##` is inserted. In a Text section, type the token yourself.',
    'The picker shows only Table sections of this template and never offers the table you are editing.'
]);
g.table(['Rule', 'Detail'], [
    ['Matching', 'Exact and case sensitive, spaces and punctuation included. `##pricing table##` does not match `Pricing Table`.'],
    ['Warnings', 'The picker shows missing names, case-only mismatches and circular references as non blocking warnings.'],
    ['Same table twice', 'Allowed: every token is replaced.'],
    ['Nesting', 'Tables can contain tables. The PDF resolves up to five levels; circular references stop at five passes and leave unfinished text.'],
    ['Duplicate names', 'If two tables have the same name only the first (by order) is used; the other is dropped. Give every table a unique name.'],
    ['Sources', 'Only Table sections can be embedded. Text, Clause and Related Objects sections cannot be embedded.'],
    ['Hosts', 'Text, Clause and Table cells can hold the token. Header and Footer can too, but check the PDF. A token in a Related Objects heading is not replaced.'],
    ['Other templates', 'Only tables of the same template are found.'],
    ['Pins and New Page', 'An embedded table does not bring its own pinned items or its New Page setting to the host.'],
    ['Visibility rules', 'A table hidden by its own visibility rule can still print inside a visible host. Put the rule on the host instead.']
], [2200, 7160]);
g.shot('Table editor, Insert section table', 'The section list popover open with two tables listed and a warning line below it.');

g.h1('13. Charts from the table');
g.p('When **Repeat rows from related records** is on, the **Table chart** panel offers **Add a chart from these related rows**. The chart uses the same sorted, filtered and limited child records as the table; values are summed per category. **Chart settings** opens the chart window (types, labels, colours, layout). See the Charts guide for every option.');

g.h1('14. Section visibility, Custom CSS and New Page');
g.bullets([
    '**Show or hide the whole table for some records:** on the canvas select the section and use **Filter** on its toolbar (Apply Visibility Filter). See the Custom CSS and Section Visibility guide.',
    '**Custom CSS** (icon next to Name) styles the whole table section as one box, for example a border or padding. The example "Shaded box" is not offered for tables because the table colours are set in Table design. See the same guide.',
    '**New Page** starts the table on a new page.'
]);

g.h1('15. Save, undo and leave');
g.bullets([
    '**Save** (top right) stores the section and returns to the page with the toast "Section ... was Saved".',
    'The back arrow with unsaved changes asks: "Changes are not saved. Save them in the editor, or leave without saving." Choose **Keep editing** or **Leave without saving**.',
    'Undo and Redo cover typing, formatting, structure changes, merges, inserts and design changes (last 100 steps).'
]);

g.h1('16. Tips');
g.bullets([
    'Start from a preset, then adjust colours. Presets are already checked in the real PDF.',
    'Set header row, serial numbers and widths before you type long text.',
    'Use **Equal widths** when a table looks uneven after many edits.',
    'Preview often with **Preview PDF** on the canvas, and with **Live data** to see real values while you design.',
    'Keep table names short and unique if you embed them.'
]);

g.h1('17. Limits at a glance');
g.table(['Item', 'Limit'], [
    ['Columns', '10'],
    ['Body rows (typed or pasted)', '20, plus the header row'],
    ['Size grid', '10 x 10'],
    ['Repeated rows read from the database', '1 to 200, default 100'],
    ['Undo steps', '100'],
    ['Nested table levels', '5'],
    ['Fonts that look different in the PDF', 'Arial (sans-serif), Times New Roman (serif), Courier, plus uploaded fonts'],
    ['Opacity, shadows, rgba colours in cells', 'Not printed by the PDF engine']
], [4200, 5160]);

g.h1('18. Troubleshooting');
g.table(['Problem', 'What to check'], [
    ['Everything is greyed out', 'The template is active or was active. Use Save as to make an editable version.'],
    ['Merge is greyed out', 'Select two or more cells first. Right-click on a selection keeps it selected.'],
    ['A merge field prints as {!...}', 'Check the spelling and that the object is the template object or one of its parents. Use Add Merge Field instead of typing.'],
    ['The related rows do not appear', 'Preview with a record that has related records. Check the Child relationship, the row filter and the Maximum rows.'],
    ['Totals look wrong', 'Totals sum only the printed rows (after the filter and the limit). Check the Numeric field and the Summary row.'],
    ['Embedded table does not appear', 'The token text must match the table name exactly, including capitals. Check the warnings in Insert section table.'],
    ['Columns print at different widths than on screen', 'Save the section after resizing; widths are stored as percentages.'],
    ['Picture prints too large or too small', 'Set Width and Height in the Select Image window; check the PDF again.'],
    ['An old table prints in a serif font', 'Tables created in the classic builder with Verdana print serif until you save them once in the new editor, which adds a sans-serif fallback.'],
    ['Page freezes or the table looks blank', 'Reload the page. If it repeats, send the browser console lines containing DxTemplates to your administrator.']
], [3000, 6360]);

module.exports = g;
