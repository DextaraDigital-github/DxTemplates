const { Guide } = require('../lib');

const g = new Guide(10, 'Guide-Page-Properties', 'Page Properties', 'Set paper size, orientation, margins, line spacing and the look of the header and footer area.');

g.h1('1. Purpose');
g.p('Page properties control the paper and the spaces on it: the paper size and orientation, the margins around the content, the space kept for the header and the footer, the line under the header and above the footer, and the line spacing. They apply to the whole template.');

g.h1('2. Where to find it');
g.steps([
    'Open a template on the canvas.',
    'Click the **page size and orientation** button in the top bar (it reads for example "A4 - Portrait"; its tooltip says "Page size and orientation: click to change page settings").',
    'The window **Configure page properties** opens with three tabs: **Page Properties**, **Header Properties** and **Footer Properties**.',
    'Other ways: the template details window has a Page settings action, and Section Properties inside the header or footer editor opens the same settings. [VERIFY ON SCREEN] exact button names.'
]);
g.shot('Canvas top bar, page size button', 'Top bar with the "A4 - Portrait" button highlighted.');
g.shot('Configure page properties, Page Properties tab', 'Window on the Page Properties tab: Paper size, Orientation, the four margins with units, Line spacing, Cancel and Save.');

g.h1('3. Page Properties tab');
g.table(['Field', 'What it does', 'Default'], [
    ['Paper size', 'A3, A4, A5, B4, B5, Letter, Legal, Ledger. Printed sizes: A3 297 x 420, A4 210 x 297, A5 148 x 210, B4 250 x 353, B5 176 x 250, Letter 215.9 x 279.4, Legal 215.9 x 355.6, Ledger 279.4 x 431.8 mm.', 'A4'],
    ['Orientation', 'Portrait or Landscape. Landscape swaps width and height.', 'Portrait'],
    ['Top margin', 'Space at the top of the page. Used only on pages that have no header; with a header the body starts below the header height.', '0 px'],
    ['Right margin / Left margin', 'Space at the sides of the page.', '0 px'],
    ['Bottom margin', 'Space at the bottom. **It is also the room for the footer**, so increase it if the footer text is cut off.', '80 px'],
    ['Line spacing', 'Normal, 1, 1.15, 1.5 or 2 for the body text of the whole document.', 'Normal']
], [2400, 5400, 1560]);
g.p('Each margin has a number and a **unit**: px, mm, cm, inch or %. Numbers can have decimals (for example 2.5). Page margins cannot be negative; a value outside the allowed range is corrected when you leave the box.');
g.note('Page size from other places', 'The same paper size and orientation are chosen again on the Generate PDF screen of a record, where users can override them. The value saved here is the template default and also sets the size of the canvas sheet.');

g.h1('4. Header Properties tab');
g.p('When the header has a unique first page header the tab shows two blocks, **First page** and **Other pages**; otherwise one block.');
g.table(['Field', 'What it does', 'Default'], [
    ['Header Height', 'Space kept at the top of the page. Pictures in the header are not taller than this.', '100 px'],
    ['Background colour', 'Background of the header band.', 'White (#FFFFFF)'],
    ['Line spacing', 'Normal, 1, 1.15, 1.5 or 2 in the header text.', 'Normal'],
    ['Colour of line under header', 'Colour of the line under the header.', 'Black'],
    ['Line thickness (px)', '0 draws no line; maximum 20.', '1'],
    ['Margin (top, right, bottom, left)', 'Space outside the header content and its line. May be negative (down to -2000). The right margin insets the header line, background and right-aligned text from the right edge. The bottom margin moves the header text up a little inside the header area.', '0'],
    ['Padding (top, right, bottom, left)', 'Space around the text. Left and right are never less than 10 px.', 'Left and right 10 px']
], [2800, 4800, 1760]);
g.shot('Configure page properties, Header Properties tab', 'Header tab with First page and Other pages blocks, Header Height, Background colour, line colour and thickness, margin and padding rows.');

g.h1('5. Footer Properties tab');
g.table(['Field', 'What it does', 'Default'], [
    ['Picture height limit', 'Maximum height of pictures in the footer. The room for the footer itself is the page Bottom margin ("The footer\'s place at the bottom is set by the page\'s bottom margin").', '80 px'],
    ['Line spacing', 'Normal, 1, 1.15, 1.5 or 2.', 'Normal'],
    ['Colour of line above footer', 'Colour of the line above the footer.', 'Black'],
    ['Line thickness (px)', '0 draws no line; maximum 20.', '1'],
    ['Margin (top, right, left)', 'Space outside the footer content. The right margin insets the footer (a large value can push right-column text into the page number).', '0'],
    ['Padding (top, right, left)', 'Space around the text. There is no bottom row for the footer. Left and right are never less than 10 px.', 'Bottom 10 px kept, left and right 10 px']
], [2800, 4800, 1760]);

g.h1('6. Step by step: change the margins and header height');
g.steps([
    'Open **Configure page properties** from the top bar.',
    'On **Page Properties** set Left margin and Right margin to 20 mm (choose the unit **mm**).',
    'On **Header Properties** set Header Height to 25 mm and choose a Background colour.',
    'On **Footer Properties** leave the defaults; go back to Page Properties and set the Bottom margin to 25 mm to give the footer room.',
    'Choose **Save**. The message "Page Configurations are saved successfully!" appears and the canvas redraws with the new sheet.',
    'Check the PDF with **Preview PDF**.'
]);

g.h1('7. Rules, limits and locked templates');
g.bullets([
    'Values only take effect when you change them. Fields you never touch keep the old behaviour so existing PDFs do not change.',
    'The canvas sheet and the PDF both follow the paper size; the top bar shows it (for example "Ledger - Landscape").',
    'On an active (or previously active) template all fields are disabled and a warning explains it; Save is disabled. Use Save as.',
    'Some older fields are not shown any more because they changed nothing in the PDF (for example Footer height as a space, border opacity, border weight unit, separate borders). Their saved values are kept.',
    'Landscape and other sizes keep the positions of watermarks and pins relative to the page.'
]);
g.h1('8. Tips');
g.bullets([
    'Choose the unit mm for every field to avoid mixing units.',
    'If the header text is cut off, raise Header Height. If the footer is cut off, raise the page Bottom margin.',
    'Use Line spacing 1.15 or 1.5 to make long text easier to read.'
]);
g.h1('9. Troubleshooting');
g.table(['Problem', 'What to check'], [
    ['B5 prints as A4', 'Fixed: B5 prints 176 x 250 mm. If it does not, update to the current version.'],
    ['Decimal margins are refused', 'Fixed: numbers like 2.5 are accepted.'],
    ['The header band is too tall on page 1', 'The first page header has its own height block when Unique First Page Header is on.'],
    ['Footer overlaps the body', 'Raise the Bottom margin.'],
    ['Landscape header or footer looks different', 'Check Header Height and the page margins again after switching orientation. [VERIFY ON SCREEN]'],
    ['Values reset after reopening', 'Save the window with **Save**; Cancel discards.']
], [3400, 5960]);

module.exports = g;
