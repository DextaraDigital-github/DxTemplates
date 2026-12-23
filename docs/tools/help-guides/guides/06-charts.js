const { Guide } = require('../lib');

const g = new Guide(6, 'Guide-Charts', 'Charts', 'Add bar, column, stacked column, donut, pie, line and gauge charts to a PDF, drawn from the same related records as a table.');

g.h1('1. Purpose');
g.p('A chart turns the child records of a record into a picture in the PDF, for example Opportunity Amount by Stage as a column chart, or revenue against a target as a gauge. In the new builder charts belong to a **Table section** with repeated rows (the chart uses the rows the table prints). The Related Objects section has its own simpler bar chart (section 9).');
g.p('Charts are drawn by the PDF generator from the data at the time the PDF is made. They are not pictures stored in Files, so they always show current values.');

g.h1('2. Where to find it');
g.steps([
    'Open or create a **Table** section (see the Table guide).',
    'Under the table, tick **Repeat rows from related records** and choose the **Child relationship** (for example Opportunities). A chart needs the related rows.',
    'In the **Table chart** panel tick **Add a chart from these related rows**.',
    'A summary of the chart appears. Choose **Chart settings** ("Choose the chart type, data, labels and layout") to open the chart window.',
    'Choose **Apply** in the chart window, then **Save** the section.'
]);
g.note('Same rows as the table', 'The chart uses the same sorted, filtered and limited child records as the table. Values are summed per category. A row filter on the table also filters the chart.');
g.shot('Table editor, Table chart panel', 'Repeat rows panel filled in and the Table chart panel with the box ticked and the Chart settings button visible.');
g.shot('Chart settings window', 'Whole chart window open on Column with the preview (sample data) on the right and the left side showing Display as, Category, Values.');

g.h1('3. Chart types');
g.table(['Type (Display as)', 'Use it for', 'Data it needs', 'Notes'], [
    ['Bar', 'Comparing categories with long names', 'One category field, one or more numeric fields', 'Horizontal bars.'],
    ['Column', 'Comparing categories side by side', 'Same', 'Vertical bars.'],
    ['Stacked column', 'Showing parts of a total per category', 'Category and several numeric fields', 'Series are stacked in one column per category.'],
    ['Donut', 'Share of a whole', 'Category field and **one** numeric field', 'At most 6 slices. Can show the total in the centre.'],
    ['Pie', 'Share of a whole', 'Same as Donut', 'At most 6 slices.'],
    ['Line', 'A trend over ordered points', 'Category field (the points) and 1 to 4 numeric fields', 'Up to 4 lines and 12 points. With one line the values are written on the points.'],
    ['Gauge', 'One value against a target', 'One numeric field and a **Target**', 'The target is the full arc; the filled arc shows the sum of the value.']
], [1700, 2400, 2800, 2460]);
g.shot('Chart settings window, type drop-down', 'Display as list open showing Bar, Column, Stacked column, Donut, Pie, Line, Gauge.');

g.h1('4. Choose the data');
g.steps([
    'Choose **Display as** (the type).',
    'Choose the **Category** field (for a donut or pie it is called **Sliced by**). It groups the rows; the chart sums the values per group. The field is one of the child object fields; saved names that no longer exist show as "Unknown ... (saved)" and are kept.',
    'Choose the value fields. Bar, column, stacked column and line use a dual list: pick from **Available numeric fields** and move them to **In the chart**. Donut, pie and gauge take a single **Value**.',
    'For a **Gauge** type the **Target (the full arc)**: a number greater than 0. Without a target the chart cannot be applied.',
    'Choose **Sort by**: Category name, Value largest first, or Value smallest first.',
    'Optional: limit the groups. For bar, column and stacked column use **Maximum groups (blank for all)**; for a line **Maximum points (up to 12)**; for donut and pie **Maximum slices** (2 to 6, default 6).',
    'For a donut or pie you can tick **Combine small groups (3% or less) into Others** so that small slices merge into one slice named Others.'
]);
g.note('Apply is disabled?', 'Apply needs a Category and at least one value field, and for a gauge also a Target. The window says what is missing.');

g.h1('5. Labels');
g.table(['Option', 'Effect', 'Default'], [
    ['Show values', 'Writes the values on bars, slices or points. With a line chart it applies when the chart has a single line.', '[VERIFY ON SCREEN]'],
    ['Show percentages', 'Donut and pie slices show the percentage; when off they show the value. The legend shows both.', '[VERIFY ON SCREEN]'],
    ['Show total in the centre', 'Donut only: prints the total in the middle.', '[VERIFY ON SCREEN]'],
    ['Show legend', 'Prints a legend with the colour of each series or slice.', '[VERIFY ON SCREEN]'],
    ['Legend position', 'Below the chart or Right of the chart.', 'Below the chart [VERIFY ON SCREEN]']
], [2600, 4700, 2060]);

g.h1('6. Colours');
g.bullets([
    '**Palette**: DxTemplates (default set), Default, Brand, Gray, Colour safe (for readers with colour blindness) or Custom. Choosing a palette colours every series or slice.',
    'Each series (or the value) also has its own colour picker. Changing one colour switches the palette to **Custom**.',
    'For a gauge choose the **Arc colour** (the filled arc). Select a value to see its colour.',
    'Use solid colours. See-through colours are not printed.'
]);
g.shot('Chart settings window, Colours', 'Colours area with Palette set to Colour safe and the per-series colour boxes visible.');

g.h1('7. Layout');
g.table(['Option', 'Effect', 'Default'], [
    ['Title', 'Text above the chart.', 'Empty'],
    ['Subtitle', 'Text under the title.', 'Empty'],
    ['Footer', 'Text under the chart (for example the source).', 'Empty'],
    ['Size', 'Medium or Large.', 'Medium [VERIFY ON SCREEN]'],
    ['Start the chart on a new page', 'Prints the chart on its own page.', 'Off']
], [2600, 4700, 2060]);
g.p('The **Preview (sample data)** in the window shows how the chart is arranged using sample values, not your real records. Real values appear in **Preview PDF** on the canvas.');
g.shot('Chart settings window, Preview', 'Layout area with Title "Pipeline by stage", Size Large, and the sample preview showing a donut with a legend on the right.');

g.h1('8. Worked examples');
g.h2('8.1 Pipeline by stage (column chart)');
g.steps([
    'Table section on an Account template with a header row (Stage, Name, Amount) and one template row using the Opportunity fields.',
    'Repeat rows: relationship Opportunities, sort by Amount descending, Maximum rows 100.',
    'Chart: Display as Column, Category StageName, Values Amount, Sort by Value largest first, Show values on, Title "Pipeline by stage".',
    'Apply, Save, then Preview PDF on an Account with several Opportunities.'
]);
g.h2('8.2 Revenue against a target (gauge)');
g.steps([
    'Same table; chart Display as Gauge, Value Amount, Target 500000, Arc colour green.',
    'The PDF prints the arc filled to the total of the printed Amount rows against 500000.'
]);

g.h1('9. Chart in a Related Objects section');
g.p('The Related Objects section has its own chart: tick **Configure Chart** ("Include Chart in PDF"), then set **Chart title**, **Bar chart type** (Vertical bar, Horizontal bar, Stacked bar), the **field** (one of the sub total fields), **Fill Color**, **Chart in New Page**, **Show value labels** and **Show legend**. Only these three bar types exist there. See the Related Objects guide.');

g.h1('10. Limits');
g.bullets([
    'Charts are drawn with plain shapes that the PDF engine can print. Line, pie, donut and gauge geometry are approximations of a normal chart; check them in the PDF. [VERIFY ON SCREEN] pie, donut, line and gauge in a real PDF (the early test notes had these types switched off until they were checked).',
    'At most 4 lines and 12 points in a line chart; at most 6 slices in a donut or pie; one value in a donut, pie or gauge.',
    'A chart needs repeated rows; a plain static table has no chart option.',
    'The preview uses sample data.'
]);
g.h1('11. Troubleshooting');
g.table(['Problem', 'What to check'], [
    ['The chart does not print', 'Repeat rows must be on with a relationship, the section saved, and the record must have related rows.'],
    ['All slices are the same colour', 'Choose a Palette other than Custom or set the slice colours.'],
    ['A category I expect is missing', 'Maximum groups, Maximum slices or the Combine into Others option may have merged it. The row filter and Maximum rows also limit the data.'],
    ['Totals differ from my report', 'The chart sums only the printed rows (after filter, sort and the row limit).'],
    ['Apply is greyed', 'Pick a Category, at least one value, and for a gauge a Target.']
], [3200, 6160]);

module.exports = g;
