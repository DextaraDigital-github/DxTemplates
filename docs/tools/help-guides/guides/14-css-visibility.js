const { Guide } = require('../lib');

const g = new Guide(14, 'Guide-Custom-CSS-and-Section-Visibility', 'Custom CSS and Section Visibility', 'Style a whole section with a few lines of CSS, and print a section only for the records that meet a rule.');

g.h1('1. Purpose');
g.p('Two features that work on a **whole section**:');
g.bullets([
    '**Custom CSS** gives a section a look of its own: a shaded box, a border, space inside, centred text or a text colour.',
    '**Section visibility** (the Filter rule) decides for which records the section prints at all. For example print a "Discount terms" section only when the Opportunity Amount is above 10000.'
]);

g.h1('2. Custom CSS');
g.h2('2.1 Where to find it');
g.p('Text, Clause and Table sections have a **Custom CSS** icon next to the section Name in their editors (tooltips: "Custom Section CSS" and, for tables, "Custom CSS: style the whole table section"). Header, Footer and Related Objects sections have none.');
g.shot('Section editor, Custom CSS icon', 'Name row of a Text section with the Custom CSS icon highlighted.');
g.h2('2.2 Write the CSS');
g.steps([
    'Open the section editor and choose the Custom CSS icon. The window **Section Custom CSS** opens. It reads: "Styles the whole section as one box. Write one "property: value;" per line."',
    'Click an example under **Add an example** to add its line, or type your own lines in the **Section CSS** box. Clicking an example twice does not add it twice: it replaces the line that sets the same property.',
    'Fix any message shown in red. **Save** is disabled while there is an error. Messages in orange are warnings: the CSS saves, but that part will not print.',
    'Choose **Save** ("Use this CSS, then save the section"), or **Cancel** to close without changing.',
    '**Save the section itself** in its editor. Closing the CSS window does not store the section; if you leave without saving the style is lost.'
]);
g.shot('Section Custom CSS window', 'Window with two lines typed (border and padding), the five example buttons, no errors, Save enabled.');
g.table(['Example button', 'Line it adds'], [
    ['Shaded box', '`background-color: #f2f2f2;` (not offered for Table sections: set table colours in Table design)'],
    ['Border', '`border: 1px solid #666666;`'],
    ['Space inside', '`padding: 10px;`'],
    ['Centre the text', '`text-align: center;`'],
    ['Text colour', '`color: #1f4e79;`']
], [3000, 6360]);
g.h2('2.3 Rules the window checks');
g.table(['Message (errors, Save disabled)', 'Meaning'], [
    ['Line n: only styles go here, without { } or class names', 'Write plain "property: value;" lines, not selectors or blocks.'],
    ['the signs < and > are not allowed', 'No HTML.'],
    ['a quote or a bracket is not closed', 'Close it.'],
    ['a ":" is missing / does not start with a style name / has no value / a ";" is missing', 'Fix the line.'],
    ['"x" is not a style name, check the spelling', 'The browser does not know the property.'],
    ['"v" is not a valid value for "p"', 'The value is wrong for that property.'],
    ['use the New Page box for this', '`page-break-before` is set with the New Page checkbox.']
], [4600, 4760]);
g.table(['Warning (saves, but does not print)', 'What to do'], [
    ['"box-shadow", "text-shadow", "transform", "transition", "animation...", "flex...", "grid...", "gap", "justify-content", "align-items", "opacity", "filter" will not show in the PDF', 'Use plain borders, padding and colours instead.'],
    ['see-through colours are not printed, use a colour such as #f2f2f2', 'Replace rgba() or hsla() with a solid colour.'],
    ['end the font list with sans-serif, serif or monospace', 'Add a generic font at the end, for example `font-family: Arial, sans-serif;`.']
], [5200, 4160]);
g.h2('2.4 Good to know');
g.bullets([
    'The lines are stored as one style attribute on a box around the section. Double quotes are changed to single quotes.',
    'The PDF engine understands CSS 2.1 only. Colours, borders, padding, margins, text alignment and fonts are safe.',
    'Custom CSS styles the section as a whole. Use the editor toolbar for single words, and **Table design** for table colours.',
    'On a locked template the window opens read only.'
]);

g.h1('3. Section visibility');
g.h2('3.1 Where to find it');
g.p('Visibility rules can be set on Text, Clause, Table and Related Objects sections. On the canvas select the section and choose **Filter** on its floating toolbar; in the List view use the Filter icon of the row. A filter icon appears in the outline (and in the list) for sections that have a rule. The section editors themselves do not show the filter button in the new builder.');
g.shot('Canvas, section toolbar', 'A section selected with its toolbar: Edit, Move up, Move down, Filter, Duplicate, Copy to another template, Delete.');
g.shot('Outline with filter icons', 'Outline (left) with one section marked by the visibility filter icon.');
g.h2('3.2 Create a rule');
g.steps([
    'Select the section and choose **Filter**. The rule window opens (title names the section).',
    'In **Take Action When** choose how the conditions combine: **All Conditions Are Met** or **Any Condition Is Met**.',
    'In the first row choose **Object Name** (the template object is offered), **Field Name**, **Operator** and **Value**.',
    'Add more rows with the add buttons. Each row after the first joins with **AND** or **OR**; you can add a group to build brackets. Delete a row with the bin.',
    'Choose **Save**. The window closes and the filter icon appears for the section.'
]);
g.shot('Section visibility rule window', 'Rule window with two conditions (Amount Greater than 10000 AND StageName Equals Closed Won), Cancel, Clear rule and Save buttons.');
g.table(['Control', 'Detail'], [
    ['Operators', 'Equals, Not Equal to, Less than, Less or Equal, Greater than, Greater or Equal.'],
    ['Value', 'Typed, picked from the picklist, or a checkbox value depending on the field type.'],
    ['Clear rule', 'Removes the rule; the section prints for every record again.'],
    ['Cancel', 'Closes without changing.'],
    ['Read only', 'On a locked template the rule can be read but not changed.']
], [2600, 6760]);
g.h2('3.3 What a rule does');
g.bullets([
    'When the rule is **true for the record** the section prints. When it is false the section is **left out of the PDF**, and the following sections move up.',
    'The rule is evaluated by the server for every PDF, for one record or many (one PDF per record or combined). A section is judged per record.',
    'Only fields of the template object (and fields reachable from it that the rule editor offers) can be used. Choose readable fields; a rule on a field the user cannot read does not work as intended. [VERIFY ON SCREEN] behaviour with an unreadable field.',
    'Related Objects sections can also have a **record filter** (which child records list); that is a different rule. See the Related Objects guide.',
    'Tables have extra **Filters** for repeated rows and for columns (see the Table guide).'
]);
g.h2('3.4 See the effect on the canvas');
g.steps([
    'Choose **Live data** in the top bar and pick a record. A banner says "Showing real values from <record>".',
    'A section whose rule is false for that record shows dimmed with the chip **Hidden for this record**. Its tooltip says: "This section is hidden by its visibility rule for this record and will be omitted from the PDF."',
    'Choose another record to compare. **Preview PDF** shows the real result.'
]);
g.shot('Canvas with Live data', 'Live data on a record that does not meet the rule: the filtered section dimmed with the chip "Hidden for this record".');
g.h2('3.5 Rules and copies');
g.bullets([
    'Clone and Save as keep the rules (each copy gets its own rule).',
    'Copy Section copies the rule when the target template is for the same object. If the objects differ the rule is removed and the section will always print; the check tells you and asks you to acknowledge.',
    'Export and Import carry rules and conditions.'
]);
g.note('Embedded tables', 'A Table section that is hidden by a visibility rule can still print when it is embedded in a visible section with `##Table name##`. Put the rule on the section that contains the token instead.');

g.h1('4. Tips');
g.bullets([
    'Use a visibility rule instead of making two templates that differ in one paragraph.',
    'Name the section after its condition ("Terms over 10k") so the outline tells the story.',
    'Test with Live data on one record that meets the rule and one that does not.',
    'Keep Custom CSS simple; use a border and padding to make a note stand out.'
]);
g.h1('5. Troubleshooting');
g.table(['Problem', 'What to check'], [
    ['A section is missing in the PDF', 'Its visibility rule is false for that record. Check the rule against the record fields.'],
    ['The CSS has no effect', 'The window warning said it does not print, or you did not save the section after closing the CSS window.'],
    ['I cannot save the CSS', 'Read the red error under the box; fix the line it names.'],
    ['The filter icon is missing', 'You are on a Header, Footer or a locked template, or the rule was cleared.'],
    ['The rule offers only one object', 'Rules use the template object. Choose fields from it.']
], [3400, 5960]);

module.exports = g;
