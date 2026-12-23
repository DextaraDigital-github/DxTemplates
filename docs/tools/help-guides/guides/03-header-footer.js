const { Guide } = require('../lib');

const g = new Guide(3, 'Guide-Header-Footer', 'Header and Footer', 'Print a logo, address, merge fields and page numbers at the top and bottom of every page, in one to three columns.');

g.h1('1. Purpose');
g.p('The Header section prints at the top of the pages of the PDF; the Footer section prints at the bottom. Use them for the company logo and address, the document title, the customer name (merge field), confidentiality notes and "Page n of m".');
g.p('A template has at most one Header and one Footer. Both are edited like text: each of up to three columns has its own rich text editor.');

g.h1('2. Where to find them');
g.steps([
    'Open a template on the canvas. The header band is shown above the first page and the footer band below the last page of the sheet, with the label "Header of every page" or "Footer of every page" and a pencil icon.',
    'If the template has none yet, the band offers to add one (the menu items are called Add header and Add footer in the test notes; [VERIFY ON SCREEN] exact wording); choose it. You can also pick **Header** or **Footer** in **Add section**. These two choices appear only while the template has no header or footer.',
    'To change an existing one click the band, or its pencil icon (**Edit the header** / **Edit the footer**), or use **Edit** in the List view.'
]);
g.shot('Canvas, header and footer strips', 'The page with the header strip on top and the footer strip at the bottom, each with its edit icon and the small notes (for example "Header: first page only").');
g.shot('Canvas, Add section menu with Header and Footer', 'The menu open on a template that has no header or footer.');

g.h1('3. The header editor');
g.table(['Control', 'What it does', 'Default'], [
    ['Name', 'Fixed to "Header" and cannot be changed.', 'Header'],
    ['Show header on', 'All pages; First page only; All pages except the first.', 'All pages [VERIFY ON SCREEN]'],
    ['Unique First Page Header', 'Gives page 1 its own header with its own column count and content. Without it page 1 uses the normal header.', 'Off'],
    ['(First page Header) Select column count', 'Shown when Unique First Page Header is on. 1, 2 or 3 columns for the first page header.', 'None chosen'],
    ['Select column count', '1, 2 or 3 columns for the normal header. Each column is a rich text editor labelled Left, Center and Right.', 'None chosen'],
    ['Section Properties', 'Opens the page setup for the header (height, background colour, line under the header, spacing). The same settings are in Page properties (see that guide).', ''],
    ['Save', 'Saves the header. Choose a column count first: a header saved without one has no content.', ''],
    ['Delete', 'Removes the header section. [VERIFY ON SCREEN] The Delete button was repaired for 0.26; confirm the label and the confirmation text.', '']
], [3000, 4900, 1460]);
g.shot('Header editor, three columns', 'Header editor with Show header on, Unique First Page Header ticked, column count 3, and Left, Center, Right editors holding a logo, merge field and text.');
g.h2('How the "Show header on" choices behave');
g.table(['Show header on', 'Unique first page header', 'Page 1', 'Pages 2 and later'], [
    ['All pages', 'Off', 'Normal header', 'Normal header'],
    ['All pages', 'On', 'First page header', 'Normal header'],
    ['First page only', 'Off', 'Normal header', 'No header band'],
    ['First page only', 'On', 'First page header', 'No header band'],
    ['All pages except the first', 'Off or On', 'No header', 'Normal header']
], [2400, 2200, 2300, 2460]);
g.note('Tip', 'A first page header with fewer columns than the normal header prints only its own columns on page 1. Choose the column count for each header separately.');

g.h1('4. The footer editor');
g.table(['Control', 'What it does', 'Default'], [
    ['Name', 'Fixed to "Footer".', 'Footer'],
    ['Display Page Number Sequence', 'Prints "Page n of m" in the footer on every page.', 'Off [VERIFY ON SCREEN]'],
    ['Select column count', '1, 2 or 3 columns, each a rich text editor (Left, Center, Right).', 'None chosen'],
    ['Section Properties', 'Page setup for the footer (see Page properties guide).', ''],
    ['Save / Delete', 'As for the header.', '']
], [3000, 4900, 1460]);
g.note('Room for the footer', 'The space the footer needs is the **bottom margin** of the page (Page properties). If the footer text is cut off, increase the Bottom margin. The Footer height in Page properties is only a limit for the height of pictures in the footer.');
g.shot('Footer editor', 'Footer editor with Display Page Number Sequence ticked, two columns, one holding a merge field.');

g.h1('5. Fill the columns');
g.steps([
    'Choose the column count (1, 2 or 3).',
    'Click in a column editor and type. Use the toolbar: font (Arial, Times New Roman, Courier and uploaded fonts), font size, bold, italic, underline, strikethrough, colours, alignment, lists.',
    'Choose **Add Merge Field** to insert a record value such as `{!Account.Name}`; **Insert** places it at the cursor. Merge fields in headers and footers are replaced with the record value in the PDF (tested for the header and footer).',
    'Choose **Add Image** to pick a picture from Files and insert it (upload it to Files first).',
    '**Insert currency symbol** adds a symbol from the searchable symbol list.',
    'Choose **Save**. A toast confirms and you return to the page.'
]);
g.bullets([
    'A picture in a header is not printed taller than the header height set in Page properties (default 100 px). If a logo looks cut off, enlarge the header height or give the picture a smaller height.',
    'Two spaces in a row are kept (they are stored as non-breaking spaces).',
    'Do not put a table into a header or footer unless you have tested it in the PDF; plain text, pictures and merge fields are the supported content.'
]);

g.h1('6. Pinned items in the header and footer');
g.p('On the canvas you can drag a pinned item (**Add pin**) into the header or footer band. The panel then says "Pinned to: Header, printed with the header, on every page the header prints". The pin stores its position inside the band (from left, from top, width). Pictures pinned in the band are clipped by the band, as in the PDF. If the template has no header or footer, the message asks you to add one first. [VERIFY ON SCREEN] exact wording.');
g.shot('Canvas, pin in the header band', 'A picture pin dragged into the header band with the floating toolbar showing "Pinned to: Header".');

g.h1('7. Look and size: Page properties');
g.table(['Setting (Page properties)', 'Effect on header or footer'], [
    ['Header Height', 'Space kept at the top of the page. Pictures in the header are not taller. Default 100 px.'],
    ['Background colour', 'Header background. Default white.'],
    ['Colour of line under header / above footer, and thickness (Line thickness)', 'A line between the band and the page body. Thickness 0 draws no line; maximum 20 px. Default black, 1 px.'],
    ['Margin and Padding', 'Space outside and around the header or footer text. Left and right padding are never less than 10 px.'],
    ['Line spacing', 'Normal, 1, 1.15, 1.5 or 2.'],
    ['Picture height limit (footer)', 'Maximum height of pictures in the footer. Default 80 px.']
], [3800, 5560]);
g.p('Header Properties has two blocks, **First page** and **Other pages**, when the header has a unique first page header.');

g.h1('8. Locked templates and import');
g.bullets([
    'On an active template the header and footer open read only. Use Save as to make a new version.',
    'When you copy sections to another template (see the Copy Section guide) a header or footer on the target is **kept** unless you choose **Replace with copied**.'
]);

g.h1('9. Tips');
g.bullets([
    'Use three columns for: logo on the left, title in the middle, reference number on the right.',
    'Use "All pages except the first" with a unique first page header when page 1 needs a large letterhead.',
    'Preview the PDF after changing heights; the first page margin depends on the first page header height.'
]);
g.h1('10. Troubleshooting');
g.table(['Problem', 'What to check'], [
    ['Header saved but nothing prints', 'No column count was chosen, or Show header on excludes that page.'],
    ['Logo is cut off or too big', 'Header height and the picture size. Set a width and height on the picture.'],
    ['Footer text overlaps the body or is cut off', 'Increase the page Bottom margin.'],
    ['Merge field prints as {!...}', 'Use the picker; check the object. Fields must belong to the template object.'],
    ['Two different picture sizes both print at the first size', 'Known PDF engine behaviour with the same file used twice; DxTemplates now makes repeated addresses unique. Preview to confirm.'],
    ['Cannot edit', 'The template is locked (active or previously active).']
], [3200, 6160]);

module.exports = g;
