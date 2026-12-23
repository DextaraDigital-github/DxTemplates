const { Guide } = require('../lib');

const g = new Guide(7, 'Guide-Watermark', 'Watermark', 'Print a text or picture watermark behind the content of every page, or only some pages.');

g.h1('1. Purpose');
g.p('A watermark is a faint word or picture printed behind the content, for example DRAFT, CONFIDENTIAL or a company logo. DxTemplates offers two kinds: a **Text** watermark and an **Image** watermark. A template keeps one of each, but only the one marked **Primary** is printed.');

g.h1('2. Where to find it');
g.steps([
    'Open a template on the canvas.',
    'Choose **Watermark** in the left panel. The Watermark settings window opens.',
    'Alternatively click the note "Watermark: all pages" under the header on the canvas, or use the pencil on the watermark note ("Edit watermark").',
    'The window has two tabs: **Text** and **Image**. Fill in one or both and choose **Save**.'
]);
g.shot('Canvas, Watermark in the left panel', 'Left panel with the Watermark item highlighted; the sheet shows the faint watermark and the note "Watermark: all pages".');
g.shot('Watermark settings, Text tab', 'Window open on the Text tab with text DRAFT, colour grey, size 22, rotation -35, opacity 0.5, Primary ticked and the preview square.');

g.h1('3. Text watermark');
g.table(['Option', 'What it does', 'Default'], [
    ['Watermark Text', 'The words to print.', 'Empty'],
    ['Color', 'Colour of the text.', 'Black'],
    ['Font Size', 'Choose 8 to 28 in steps of 2. The watermark is drawn on a fixed 600 x 600 canvas, so even the largest size is modest on an A4 page.', '22'],
    ['Rotation', 'Degrees to turn the text. Use a negative value for a rising diagonal (for example -35).', '0'],
    ['Opacity', '1.0 (fully visible) down to 0.0 in steps of 0.1. Use 0.2 to 0.5 so the page stays readable.', '1.0'],
    ['Primary', 'Marks the text watermark as the one printed. When you tick it on the Text tab the Image watermark stops being primary, and the other way round.', 'On for text'],
    ['Pages', 'All Pages; All Pages Except First Page; Only First Page.', 'All Pages']
], [2300, 5400, 1660]);
g.steps([
    'Open the **Text** tab and type the **Watermark Text**.',
    'Set Color, Font Size, Rotation and Opacity. The preview draws the text as you change the values.',
    'Make sure **Primary** is ticked and choose the page option.',
    'Choose **Save**. A message confirms. The canvas redraws with the watermark behind the content.'
]);

g.h1('4. Image watermark');
g.table(['Option', 'What it does', 'Default'], [
    ['Choose File', 'Pick a picture (PNG or JPG) from your computer. It is stored in Files.', 'None'],
    ['Image Scaling %', 'Scales the picture, from smaller than 100 up to 200 percent.', '100'],
    ['Opacity', '1.0 to 0.0 in steps of 0.1.', '1.0'],
    ['Rotation', 'Degrees.', '0'],
    ['Primary', 'The picture is printed when ticked.', 'Off'],
    ['Pages', 'All Pages; All Pages Except First Page; Only First Page.', 'All Pages']
], [2300, 5400, 1660]);
g.steps([
    'Open the **Image** tab and choose a file.',
    'Set Image Scaling, Opacity and Rotation. The preview shows the result.',
    'Tick **Primary** (this makes the Image the printed watermark; the Text watermark is no longer primary).',
    'Choose the page option and **Save**.'
]);
g.shot('Watermark settings, Image tab', 'Window on the Image tab with a logo chosen, scaling 161, opacity 0.5, rotation -35, Primary ticked, "All Pages Except First Page" chosen, and the preview.');
g.note('Pictures', 'Use a PNG with a transparent background or a light picture. A picture that is too dark makes the text above it hard to read; lower the opacity.');

g.h1('5. How it prints');
g.bullets([
    'The watermark is centred on the page and printed behind the content, on every page the page option selects. It follows the page size and orientation (A4, Letter, Ledger, landscape and others were checked: the centre of the watermark equals the centre of the page).',
    'The canvas shows the primary watermark behind the sheet at its natural size, centred, and it cannot be selected. A note under the header reads "Watermark: all pages" (or the chosen page option). [VERIFY ON SCREEN] wording of the note for the other options.',
    'Only the primary watermark is used. If neither is primary no watermark prints.'
]);

g.h1('6. Cancel, reopen and locked templates');
bulletsFor();
function bulletsFor() {
    g.bullets([
        '**Cancel** closes the window without saving.',
        'Reopen the window to change the values; saved values are loaded. The Image tab preview may stay blank until you choose a picture again, although the saved picture is still used.',
        'Every save stores new files for the text and image entries, so the Files library can gain "WatermarkImage" versions. Do not save repeatedly without need.',
        'On an active (or previously active) template all fields are disabled, there is no Save, and the saved text is shown. Use Save as to edit a new version.',
        'When you export a template the watermark pictures travel in the file, and an import recreates them. [VERIFY ON SCREEN] in your org after an import.'
    ]);
}

g.h1('7. Tips');
g.bullets([
    'For DRAFT stamps use a large size, red or grey, rotation -35 and opacity 0.3.',
    'Use All Pages Except First Page when page 1 already has a large logo.',
    'Preview the PDF: a strong opacity makes text hard to read.'
]);
g.h1('8. Limits');
g.table(['Item', 'Limit'], [
    ['Font size', '8 to 28'],
    ['Opacity', '0.0 to 1.0 in steps of 0.1'],
    ['Position', 'Always centred; it cannot be placed or dragged'],
    ['Number of printed watermarks', 'One (the primary)'],
    ['Pages', 'All, all except the first, only the first']
], [4000, 5360]);
g.h1('9. Troubleshooting');
g.table(['Problem', 'What to check'], [
    ['Nothing prints', 'Neither watermark is Primary, or the text is empty, or the page option excludes that page.'],
    ['The text is too small', 'The maximum font size is 28 on a fixed canvas. Use an Image watermark for a large mark.'],
    ['The image prints blank', 'The saved picture may be blank or a very light picture with a low opacity. Choose the file again and save.'],
    ['Cannot change anything', 'The template is locked.'],
    ['Image is missing after import', 'Check the import warnings, then choose the file again and save.']
], [3200, 6160]);

module.exports = g;
