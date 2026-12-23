const { Guide } = require('../lib');

const g = new Guide(4, 'Guide-Related-Objects', 'Related Objects Section', 'Print the child records of a record as a table, with grouping, formats, sub totals, a grand total, filters and an optional chart.');

g.h1('1. Purpose');
g.p('A Related Objects section ("Related list" in the Add section menu) prints a table that fills itself with child records of the record the PDF is made for, for example the Contacts of an Account or the Opportunities of an Account. You choose the child object, the columns, the grouping and the number formats; at PDF time the section reads the records and prints one row per record.');
g.p('Choose it when you want a quick, standard list with optional groups, sub totals and a grand total. Choose a Table section with **Repeat rows from related records** when you need a custom layout around the rows (see the Table guide).');

g.h1('2. Where to find it');
g.steps([
    'Open a template on the canvas.',
    'Choose **Add section** and pick **Related list**. The editor opens in the builder area.',
    'To edit an existing section select it and choose **Edit**, double-click it, or use **Edit** in the List view. In the List view the Details column shows the child object name (for example "Contact").'
]);
g.shot('Canvas, Add section menu', 'Add section menu open with Related list highlighted.');
g.shot('Related Objects editor, new section', 'Whole editor: breadcrumb, Name, New Page, Select the Related Object box, empty field lists.');

g.h1('3. Build the section step by step');
g.steps([
    'Type a **Name**. It is required.',
    'In **Select the Related Object**, search and choose the child object. The list holds the child objects of the template object. Typing "Opportunity" lists Opportunity and related objects such as OpportunityPartner.',
    'Two lists appear: the available fields and the **chosen fields**. Select a field and use the arrows to **Add** it or **Remove** it. Use **Move up** and **Move down** to order the columns. A removed field returns to the top of the available list. Fields of a parent record can be added by drilling down (for example Account fields from a Contact).',
    'Optional: **Select the Category** to group the rows by a field (for example the Stage of an Opportunity). Groups follow the order of the picklist and each group gets a heading.',
    'Optional: set the style and formats (section 4).',
    'Optional: choose **Select fields for Sub Total calculation** for sub totals and a grand total (section 5).',
    'Optional: add a record filter (section 6) and a chart (section 7).',
    'Choose **Save**. The toast "Section ... was Saved" appears and the canvas shows the column headings. Use **Preview PDF** to see real rows.'
]);
g.shot('Related Objects editor, fields chosen', 'Child object Opportunity chosen; chosen fields Stage, Name, Amount; Category set to Stage; preview table with headings below.');
g.note('Preview in the editor', 'A preview table under the lists shows the headings and a "<data>" cell for each column, grouped when a category is chosen. Real values appear in the PDF preview or with Live data on the canvas. [VERIFY ON SCREEN] whether Live data fills Related Objects rows.');

g.h1('4. Style and formats');
g.table(['Option', 'What it does', 'Default'], [
    ['New Page', 'Starts the section on a new page.', 'Off'],
    ['Display Section Name', 'Prints the section name above the table. [VERIFY ON SCREEN]', ''],
    ['Font-Family', 'Arial, Verdana, Times New Roman, Georgia, Courier New or Brush Script MT in the list; the PDF prints sans-serif, serif or fixed width looks. Choose Arial, Times New Roman or Courier for a predictable result.', 'Verdana (prints sans-serif)'],
    ['Font-Size', 'Sizes 8, 9, 10, 12, 13, 14, 15, 16 px.', '[VERIFY ON SCREEN]'],
    ['H. Font / H. BG', 'Header row text colour and background colour.', ''],
    ['Cat. Font / Cat. BG', 'Category (group) heading text colour and background colour.', ''],
    ['Serial-Number', 'Adds a numbering column.', 'Off'],
    ['Date format', '24 patterns, for example mm/dd/yyyy, dd/MMM/yyyy, yyyy-mm-dd, dd-MMM-yy.', 'mm/dd/yyyy [VERIFY ON SCREEN]'],
    ['Time format', 'HH:MM XM (12 hr), HH:MM:SS XM (12 hr), HH:MM (24 hr), HH:MM:SS (24 hr).', ''],
    ['Number format', 'x, x.y, x.yz, x.yza (0 to 3 decimals).', ''],
    ['Currency format', 'x, x.y, x.yz, x.yza. New sections use x.yz (two decimals). Sections saved earlier keep their own setting.', 'x.yz']
], [2300, 5200, 1860]);
g.shot('Related Objects editor, style options', 'Style area with Font-Family, Font-Size, the four colour pickers, Serial-Number and the four format drop-downs.');

g.h1('5. Sub totals and grand total');
g.p('Choose one or more numeric fields under **Select fields for Sub Total calculation**. They show as pills. The PDF prints a **Sub Total** row after every group (or after the list when there is no category) and a **Grand Total** row at the end. Totals respect the record filter.');
g.p('Example: Opportunities grouped by Stage with Amount as sub total prints one group per stage, each with a Sub Total, then a Grand Total. Fields from a parent record (for example Account Annual Revenue) can also be used.');

g.h1('6. Record filter and visibility rule');
g.table(['Control', 'Purpose'], [
    ['Apply Filter(s) (record filter)', 'Limits which child records are listed. Choose Object, Field, Operator and Value, and join rules with AND / OR. Use **Create Rule**, later **Update Rule**, or **Reset Rule & Save** to remove it. Example: Amount Greater than 10000 lists only large Opportunities; totals and chart follow.'],
    ['Visibility rule (Filter on the section toolbar of the canvas)', 'Hides the whole section for records that do not meet the rule. See the Custom CSS and Section Visibility guide.']
], [3200, 6160]);
g.p('Operators: Equals, Not Equal to, Less than, Less or Equal, Greater than, Greater or Equal. The rule editor offers "All Conditions Are Met" or "Any Condition Is Met" and groups of conditions.');
g.shot('Related Objects editor, filter window', 'Filter window with one rule (Amount Greater than 10000), Create Rule button visible.');

g.h1('7. Chart');
g.p('Tick **Configure Chart** ("Include Chart in PDF") to add a bar chart built from the same records. Options: **Chart title**, **Bar chart type** (Vertical bar, Horizontal bar, Stacked bar), **Select a field to generate a graph** (a numeric field; it must be one of the sub total fields), **Fill Color**, **Chart in New Page**, **Show value labels**, **Show legend**. Charts show the groups of the category with their values and shares. See the Charts guide for the richer chart types that belong to the Table section.');
g.shot('Related Objects editor, chart options', 'Chart options open: title, Vertical bar, field Amount, Show legend ticked, sample chart below.');

g.h1('8. Limits and rules');
g.bullets([
    'A Related Objects section cannot be embedded in text or in a table cell with `##name##`; only Table sections can be embedded.',
    'The related list prints the records the user can see. [VERIFY ON SCREEN]',
    'If the list cannot be built the PDF prints "This section could not be generated". Check that the section was set up and saved; otherwise tell your administrator (Transaction Logs).',
    'Groups follow the picklist order of the category field, with empty values last.',
    'On an active template the editor opens read only.'
]);

g.h1('9. Tips');
g.bullets([
    'Pick the fields first, then the category, so the preview shows the groups.',
    'Use Courier for number columns that must line up.',
    'Set the date format once; every date column uses it.',
    'For a record filter that depends on the parent (for example only this account) nothing is needed: the section already lists children of the record.'
]);
g.h1('10. Troubleshooting');
g.table(['Problem', 'What to check'], [
    ['No rows in the PDF', 'The record has no children, the record filter excludes all, or the user cannot see them.'],
    ['Sub totals are blank after reopening and saving', 'Reselect the sub total field and save again, then check. (Earlier versions lost sub totals on re-save; fixed.)'],
    ['Amounts show one decimal', 'Currency format x.y. Choose x.yz.'],
    ['Section name appears twice or not at all', 'Check Display Section Name. [VERIFY ON SCREEN]'],
    ['Font looks different from the choice', 'The PDF supports three looks (sans-serif, serif, fixed width).']
], [3200, 6160]);

module.exports = g;
