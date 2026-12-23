const { Guide } = require('../lib');

const g = new Guide(5, 'Guide-Clause', 'Clause Section', 'Store standard text once as a Document Clause and reuse it in many templates.');

g.h1('1. Purpose');
g.p('A clause is a piece of standard text, for example payment terms or a confidentiality statement, that you write once and use in many templates. A **Clause section** in a template picks a clause and copies its text into the section so you can see and adjust it in the template.');
g.note('Important', 'The section holds a **copy** of the clause text. If you later change the Document Clause record, templates that already used it do not change. To refresh a section, pick the clause again.');

g.h1('2. Create the clause (once)');
g.steps([
    'Open the **App Launcher** and search for **Document Clauses**.',
    'Choose **New**, give the clause a name and write its body (text, formatting, pictures, links, merge fields).',
    'Mark it **active**. Only active clauses are offered when you add a Clause section.',
    'Save. You can return to DxTemplates from the App Launcher.'
]);
g.shot('Salesforce, Document Clauses', 'New Document Clause form with a name and body filled in, Active ticked.');

g.h1('3. Add a Clause section to a template');
g.steps([
    'Open the template on the canvas and choose **Add section**, then **Clause**.',
    'In the **Document Clause** search box start typing the clause name (for example "ZZ"). Matching active clauses are listed.',
    'Select the clause. Its name fills the section **Name** (shown as a pill) and its text appears in the editor.',
    'Adjust the text if needed. All text formatting, pictures, links and merge fields of the Text section work here (see the Text Section guide).',
    'Tick **New Page** if the clause must start on a new page.',
    'Choose **Save**. The section is stored with a link to the clause record and a copy of its text.'
]);
g.shot('Clause section editor', 'Editor with the clause pill (name) shown, New Page ticked and the clause text in the editor.');
g.table(['Control', 'Effect', 'Default'], [
    ['Document Clause', 'Search and pick an active clause. Removing the pill clears the name and the text.', 'Empty'],
    ['Name', 'Filled from the clause when you pick it. You must pick a clause: with no clause the save is refused with "Please select a pre-defined Clause to save this section."', ''],
    ['New Page', 'Starts the section on a new page.', 'Off'],
    ['Custom CSS', 'Styles the section as one box (see the Custom CSS guide).', 'None'],
    ['Save', 'Stores the section.', '']
], [2400, 5400, 1560]);

g.h1('4. Change which clause a section uses');
g.steps([
    'Open the section and remove the pill (the x), or search and select another clause directly.',
    'Select the new clause. The name and the text are **replaced** without asking, also where you had typed changes.',
    'Save.'
]);

g.h1('5. Rules, limits and good to know');
g.bullets([
    'Only **active** Document Clauses are offered in the search.',
    'The picker shows only a small list box and no preview of the clause text before you pick it.',
    'The PDF prints the copied text stored in the section, not the clause record.',
    'A Clause section can contain a Table token (`##Table name##`); the table prints there. A Clause section cannot itself be embedded elsewhere.',
    'If the clause record is deleted later, the section keeps its text but loses its link.',
    'When you copy a Clause section to another template, its link to the clause is kept (see the Copy Section guide).',
    'Clauses and their translations can be shared with Experience Cloud (portal) users by your administrator; their default access is Private.'
]);

g.h1('6. Tips');
g.bullets([
    'Use clauses for legal text that several templates share. Use Copy Section when you need to reuse a Table, a Related list, a header or a footer, which cannot be clauses.',
    'Write merge fields in the clause body so the same clause works for every record.',
    'Give clauses clear names: the name becomes the section name.'
]);
g.h1('7. Troubleshooting');
g.table(['Problem', 'What to check'], [
    ['My clause is not in the search', 'It is not active, the name does not match what you typed, or you cannot read the record.'],
    ['I changed the clause but the PDF is old', 'The section holds a copy. Open the section, pick the clause again and save.'],
    ['Save says "Please select a pre-defined Clause to save this section."', 'The clause pill was removed. Pick a clause.'],
    ['New Page was lost on a second save', 'Fixed in earlier versions; re-tick it and save. [VERIFY ON SCREEN] if it recurs.'],
    ['Cannot edit', 'The template is locked. Use Save as.']
], [3400, 5960]);

module.exports = g;
