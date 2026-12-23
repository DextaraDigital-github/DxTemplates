const { Guide } = require('../lib');

const g = new Guide(2, 'Guide-Text-Section', 'Text Section', 'Write long text with formatting, merge fields, pictures and currency symbols; start sections on a new page and place free text on the canvas.');

g.h1('1. Purpose');
g.p('The Text section (also called the Context section) holds the long-form content of a document: the letter, the introduction, the terms, notes and address blocks. It is a rich text editor. The text can contain values from the record (merge fields), pictures, links, tables, and tokens that other features replace when the PDF is made.');
g.p('Two things are easy to confuse. A **Text section** is a saved section of the template with its own name and editor (this guide, sections 3 to 9). A **text block** added with **Add text** on the canvas is a quick plain-text box placed in the flow of the page (section 10).');

g.h1('2. Where to find it');
g.steps([
    'Open a template on the canvas.',
    'Choose **Add section** in the left panel and pick **Text section**. A new section named by you is added at the end of the page and the editor opens.',
    'To edit an existing one select it and click **Edit**, or double-click it, or use **Edit** in the List view.'
]);
g.shot('Canvas, Add section menu', 'Add section menu open listing Text section, Clause, Table, Related list (and Header or Footer when missing).');
g.shot('Text section editor', 'Whole editor: breadcrumb "Template > Section (Context)", Save, Name field, New Page box, Custom CSS and Need Help? icons, the rich text toolbar and some text.');

g.h1('3. The editor screen');
g.table(['Control', 'What it does', 'Default'], [
    ['Name', 'Required. Identifies the section in the outline, List view and anywhere it is referred to. Type a clear name; the editor asks for it before saving.', 'Empty'],
    ['New Page', 'The section starts on a new page of the PDF ("Displays this section in the next page of the PDF"). If the first section has New Page, page 1 is empty on purpose.', 'Off'],
    ['Custom Section CSS (icon)', 'Opens the CSS window to style the whole section as one box. See the Custom CSS and Section Visibility guide.', 'None'],
    ['Need Help? (icon)', 'Opens help for this section type.', ''],
    ['Rich text toolbar', 'See section 4.', ''],
    ['Save (top right)', 'Saves the section and returns to the page.', ''],
    ['Delete', 'Deletes the section from the template. [VERIFY ON SCREEN] whether it appears in the full-screen editor or only on the canvas toolbar.', '']
], [2300, 5500, 1560]);
g.note('Locked templates', 'If the template is active (or was active), the editor opens read only. Use **Save as** to create a new version and edit that.');

g.h1('4. Format the text');
g.table(['Button', 'Effect'], [
    ['Font', 'Arial (prints as Helvetica), Times New Roman (Times) or Courier. Fonts uploaded in the Fonts library are listed after these. See the Fonts Library guide.'],
    ['Font size', 'Sizes 8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48 and 72.'],
    ['Bold, italic, underline, strikethrough', 'Standard text formatting.'],
    ['Text colour and background', 'Colours for the selected text. Use solid colours; see-through (rgba) colours do not print.'],
    ['Bulleted and numbered lists, indent', 'Lists and nesting.'],
    ['Alignment', 'Left, center, right, justify. [VERIFY ON SCREEN] list of alignments.'],
    ['Add Link', 'Turns the selected text into a link.'],
    ['Add Merge Field', 'See section 5.'],
    ['Insert currency symbol', 'See section 7.'],
    ['Add Image', 'See section 6.'],
    ['Resize Image', 'Changes the size of a selected picture (width, height).'],
    ['Other formats', 'Headings, code block, superscript and subscript, text direction and tables are available in the editor toolbar. [VERIFY ON SCREEN] exact set in the canvas editor.']
], [3000, 6360]);
g.note('What the PDF prints', 'The PDF engine supports a limited set of CSS. Shadows, transforms, opacity, flexible layouts and see-through colours are not printed. A font that is not one of the supported looks falls back to serif.');
g.shot('Text section editor, toolbar', 'Close-up of the toolbar with tooltips visible on Font, Add Merge Field, Insert currency symbol and Add Image.');

g.h1('5. Merge fields');
g.steps([
    'Place the cursor where the value should print.',
    'Choose **Add Merge Field**. A window shows the fields of the template object and its related objects; use **Search** to find a field.',
    'Select a field. Choose **Insert** to put the token at the cursor, or **Copy to clipboard** to paste it elsewhere.',
    'The text now holds a token such as `{!Account.Name}` or `{!Account.Owner.Name}`.'
]);
g.p('When the PDF is made each token is replaced with the record value, formatted for the reader: currency with symbol and separators, numbers with thousands separators, dates and date-times in the locale and time zone of the user. You can follow lookups several levels up (for example `{!Opportunity.Account.Parent.Name}`); where nothing exists the result is empty. Object and field names are not case sensitive. Unknown fields stay in the PDF as written, so check for them in the preview.');
g.h2('Other kinds of tokens you can type');
g.table(['Token', 'Result'], [
    ['`{!Object.Field}`', 'The record value (use Add Merge Field so it is spelled correctly).'],
    ['`##Table name##`', 'The Table section with that exact name prints at this spot. Only Table sections can be embedded.'],
    ['`%%name%%`', 'A value supplied by the template Apex class or Flow (see the Flow Picker and Apex guide).'],
    ['`<<word>>`', 'The translation of the word for the language of the document (see the Translations guide).']
], [3000, 6360]);
g.shot('Text section editor, merge field window', 'Add Merge Field window with the Account object fields and Name selected, Insert button visible.');

g.h1('6. Pictures');
g.steps([
    'Upload the picture to **Files** in Salesforce first.',
    'In the editor choose **Add Image**. Use **Search** to find the file, select it and choose **Insert** (the dialog also has width and height boxes).',
    'To change the size later click the picture and choose **Resize Image**.'
]);
g.bullets([
    'Use pictures of sensible size: very large images make the PDF slower and larger.',
    'The PDF engine ignores `max-height`. Set an explicit width and height on the picture.',
    'If a picture appears blank in another org, remember that pictures are files of the source org. Re-insert them after importing a template.'
]);

g.h1('7. Currency symbol');
g.p('**Insert currency symbol** opens a searchable list of symbols. Type a name or code (for example INR, rupee, euro), pick a symbol, and it is inserted as plain text. For amounts that come from the record use a merge field instead: the value is printed with the template currency, which is set in the template **Properties** (Currency: take it from this field, if the field is empty, show currency as Symbol, Code or Symbol with country).');
g.shot('Text section editor, currency picker', 'Currency picker open with "rupee" typed in the search box and matching symbols listed.');

g.h1('8. Tables, links and other content inside text');
g.bullets([
    'Use a Table section for layouts. Embed it in the text with `##Table name##` (see the Table guide).',
    'Links created with **Add Link** are printed as underlined text; they stay clickable in the PDF only if the PDF viewer supports it. [VERIFY ON SCREEN]',
    'Paragraph and line spacing for the whole page body is set in Page properties (Line spacing: Normal, 1, 1.15, 1.5, 2).'
]);

g.h1('9. Save, preview and visibility');
g.steps([
    'Choose **Save** (top right). The toast "Section ... was Saved" appears and you return to the page.',
    'Use **Preview PDF** on the canvas to see the real PDF, or **Live data** to see real values on the canvas while you design.',
    'To show the section only for some records use **Filter** on the section toolbar (see the Custom CSS and Section Visibility guide).'
]);
g.p('If you leave the editor with unsaved changes it asks "Changes are not saved. Save them in the editor, or leave without saving."');

g.h1('10. Text blocks and spaces on the canvas');
g.p('The left panel of the canvas has quick items that are not sections:');
g.table(['Item', 'What it is'], [
    ['Add text', 'A plain text box in the page flow. The text is plain text (HTML typed in it is shown as text) and merge fields are replaced. Saved with **Save layout**.'],
    ['Add pin', 'A text or picture pinned to a place on the page (see the canvas test notes: pins can attach to a section, the first page, every page, or the header and footer band).'],
    ['Add space', 'An empty block with a **Height (mm)**, to leave room in the PDF.']
], [2000, 7360]);
g.p('Use a Text **section** when you need formatting, pictures or tables. Use **Add text** for a short plain line. These items are saved when you choose **Save layout**; a banner asks if you leave without saving.');
g.shot('Canvas, text block selected', 'A text block selected with its floating toolbar; the Save layout button visible in the left panel.');

g.h1('11. Tips');
g.bullets([
    'Give sections descriptive names; you need them for embedding and for the outline.',
    'Use New Page for terms and conditions that must start on a fresh page.',
    'Type merge fields with the picker; a typo prints as raw text.',
    'Check with Preview PDF before you activate: a font or effect may look different from the screen.'
]);
g.h1('12. Limits');
g.table(['Item', 'Limit or behaviour'], [
    ['Section name', 'Required.'],
    ['Merge field depth', 'Parent lookups of several levels work (tested up to six levels).'],
    ['Fonts that print differently', 'Arial, Times New Roman, Courier and uploaded fonts.'],
    ['Merged body size for a preview', 'Very large documents can be refused by the canvas preview. [VERIFY ON SCREEN] message text']
], [3500, 5860]);
g.h1('13. Troubleshooting');
g.table(['Problem', 'What to check'], [
    ['I cannot edit the section', 'The template is active. Use Save as for a new version.'],
    ['A merge field prints as {!...}', 'Wrong or unreadable field, or an object that is not the template object or its parent. Use the picker.'],
    ['A value is blank', 'The record has no value, or you cannot see that field.'],
    ['Picture missing in the PDF', 'The file is not available to the user, or the template came from another org. Insert it again.'],
    ['The look differs from the screen', 'The PDF engine supports a limited set of fonts and styles (section 4).'],
    ['Page 1 is empty', 'The first section has New Page ticked. Untick it if that is not wanted.']
], [3000, 6360]);

module.exports = g;
