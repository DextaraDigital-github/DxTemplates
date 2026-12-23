const { Guide } = require('../lib');

const g = new Guide(8, 'Guide-Fonts-Library', 'Fonts Library', 'See the fonts available to templates, upload your own TrueType fonts, and remove fonts that are no longer used.');

g.h1('1. Purpose');
g.p('The PDF engine can only print fonts it has. The Fonts library is the list of fonts that templates can use. It holds **included fonts** that come with DxTemplates and **uploaded fonts** that your administrator adds, for example the corporate typeface. Once a family is in the library it appears in the font lists of the text editors and the table editor.');

g.h1('2. Where to find it');
g.table(['Place', 'How'], [
    ['Start screen', 'With no template open, choose **Fonts** next to New template and Import.'],
    ['Templates drawer', 'In the Templates drawer (list on the left of the canvas) choose **Fonts**.'],
    ['Admin Settings', 'On the canvas top bar choose **Admin Settings**, find the **Fonts** block ("Add or remove the fonts that templates can use") and choose **Open Fonts library**.']
], [2400, 6960]);
g.shot('Start screen with the Fonts button', 'Start screen: Design a document template; New template, Import and Fonts buttons.');
g.shot('Fonts library list', 'The library table with columns Font family, Faces, Source, Size, Used by, Status, Actions; at least one Included and one uploaded font shown.');

g.h1('3. The library list');
g.table(['Column', 'Meaning'], [
    ['Font family', 'The name used in the font lists.'],
    ['Faces', 'Which styles exist: Regular, Bold, Italic, Bold Italic. A family with a missing face prints that style with the nearest available one. [VERIFY ON SCREEN]'],
    ['Source', '**Included** (shipped with DxTemplates) or uploaded.'],
    ['Size', 'File size of the family.'],
    ['Used by', 'The templates that use the font.'],
    ['Status', 'State of the font. [VERIFY ON SCREEN] possible values.'],
    ['Actions', 'Remove (uploaded fonts only).']
], [2400, 6960]);
g.h2('Included fonts');
g.p('Eight families are included: Lato, Merriweather, Montserrat, Open Sans, Playfair Display, Roboto, Roboto Mono and Source Serif 4. Each has Regular, Bold, Italic and Bold Italic. Included fonts cannot be removed or uploaded again ("This font is already included.").');

g.h1('4. Upload a font');
g.note('Who can upload', 'Only DxTemplates administrators. Other users see the library but the Upload font button is not available, and the server refuses the request.');
g.steps([
    'Open the Fonts library and choose **Upload font**.',
    '**1. Choose a TrueType file (.ttf).** Select one file. Its name and size appear.',
    '**2. We read the font.** The window shows the **Family** and **Face** it found (for example "Family: Acme Sans, Face: Bold") and a green **TrueType** check, plus a preview of the text in that font.',
    'If the font file marks embedding as restricted, a note asks you to confirm that you hold a licence that permits PDF embedding.',
    'Tick **I have the right to embed this font in PDF documents (its licence allows it)**. This box is required.',
    'Choose **Add font**. When the font is saved the list reloads. Upload the other faces of the same family one at a time (Regular, Bold, Italic, Bold Italic).'
]);
g.shot('Upload a font, step 2', 'Upload dialog after choosing a .ttf: Family and Face read, TrueType check, preview, licence box ticked, Add font enabled.');
g.table(['Rule', 'Detail'], [
    ['File type', 'TrueType (.ttf) only. OpenType fonts with CFF outlines, web fonts (.woff, .woff2), collections (.ttc) and other formats are not accepted: "Only TrueType (.ttf) files are supported" or "This file is not a TrueType font."'],
    ['File size', 'At most 2.5 MB per file ("This file is larger than 2.5 MB."). The limit is the largest file that fits one server request.'],
    ['Licence', 'You must confirm the licence allows embedding in PDFs: "Confirm that the font licence allows PDF embedding."'],
    ['Faces', 'One file per face. A family cannot have two files for the same face: "This font already has a Regular face."'],
    ['Family name', 'Read from the file; a missing or too long name is refused.'],
    ['Cost', 'Large fonts make every PDF that uses them larger and slower.']
], [2000, 7360]);

g.h1('5. Use a font in a template');
g.bullets([
    'In the text editors (Text, Header, Footer, Clause) the **Font** list shows Arial, Times New Roman and Courier, followed by the uploaded and included families. Choose one and type.',
    'In the table editor the **Table font** and Font lists include the same families. [VERIFY ON SCREEN]',
    'Use **Preview PDF** to confirm the font prints; the PDF engine embeds the font only where it is used.',
    'Without a custom font the PDF prints three looks: sans-serif (Arial), serif (Times New Roman), fixed width (Courier). Text in Chinese or Japanese uses an automatic Unicode font.'
]);

g.h1('6. Remove a font');
g.steps([
    'In the library find the uploaded font and choose **Remove** in Actions.',
    'A confirmation asks you to **Remove** or **Cancel**.',
    'If any template uses the font, the removal is blocked with a message such as "Acme Sans cannot be removed. It is used by 2 templates: ..." Change those templates first. When there are too many templates to check, the removal is also refused for safety.'
]);
g.p('"Remove is blocked while a template uses the font." appears under the table as a reminder. Included fonts cannot be removed.');

g.h1('7. Tips');
g.bullets([
    'Upload at least Regular and Bold of a family, or text in bold prints in a substitute.',
    'Check the licence of the font before you upload; many free fonts allow embedding but some do not.',
    'Keep the number of fonts small: every font used in a template is embedded in the PDF.'
]);
g.h1('8. Troubleshooting');
g.table(['Problem', 'What to check'], [
    ['The Upload font button is missing', 'You are not a DxTemplates administrator.'],
    ['"This file is not a TrueType font."', 'The file is OpenType (CFF) or damaged. Use the .ttf version of the font.'],
    ['"This file is larger than 2.5 MB."', 'Use a lighter version of the font (a subset or regular weight).'],
    ['Font does not print as expected', 'The face is missing; upload Bold or Italic. Preview the PDF.'],
    ['Cannot remove a font', 'A template still uses it. Change the template, then remove it.'],
    ['Font missing in an imported template', 'Fonts are not carried by an export. Upload the font in the target org first. [VERIFY ON SCREEN]']
], [3400, 5960]);

module.exports = g;
