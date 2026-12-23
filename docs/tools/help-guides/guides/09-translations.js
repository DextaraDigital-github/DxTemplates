const { Guide } = require('../lib');

const g = new Guide(9, 'Guide-Translations', 'Translations', 'Print the same template in several languages by writing words as tokens and translating them once.');

g.h1('1. Purpose');
g.p('A template is written once in your base language. To print it in another language you put **translation tokens** such as `<<Greeting>>` where translated text should appear, and then enter the translation of each token for each language. When the PDF is made, every token is replaced with the text of the language of the document.');
g.p('Translations belong to the template. They are used in every section type, in embedded tables and in the header and footer.');

g.h1('2. Where to find it');
g.steps([
    'Open a template on the canvas.',
    'Choose **Translations** in the top bar. The Translations window opens.',
    'The top bar also has **Preview language**: it chooses the language used by Preview PDF and Live data on the canvas.'
]);
g.note('Switched off?', 'An administrator can hide the translation tools under **Admin Settings > Features > Translation tools in the designer**. Off hides the tools, but saved translations are kept and still applied to documents.');
g.shot('Canvas top bar', 'Top bar with the Preview language drop-down and the Translations button highlighted.');
g.shot('Translations window', 'Whole window: language drop-down, Merge field area, Import CSV and Download CSV, the table with two rows, and Cancel / Save translations.');

g.h1('3. Write tokens in the template');
g.bullets([
    'Type `<<Word>>` in a Text, Clause, Table cell, header or footer. Use a short key such as `<<Greeting>>` or the full base text such as `<<Thank you for your order>>`.',
    'The text between the angle brackets is the **Source value**. It is matched exactly, so keep the spelling identical in the template and in the translation list.',
    'A template merge field such as `{!Account.Name}` can also be translated as a token (see the Merge field control below).'
]);

g.h1('4. Enter translations');
g.steps([
    'In **Preview and edit language** choose the language you are translating into. The list of words for that language is loaded. If the template already contains tokens that have no translation yet, they are listed so you can fill them in.',
    'To add a word choose **Add word**. A new row appears with three boxes: **Word name**, **Source value or token** and **Translated value**.',
    'Type the **Source value** (required). Type the **Translated value**.',
    'To add a merge field token, choose it in **Merge field** and select **Add field**; the token is added to the list. If the list is not shown, choose **Pick merge field** first.',
    'To delete a row choose the bin icon ("Delete this word").',
    'Choose **Save translations**. **Cancel** closes without saving.'
]);
g.table(['Rule', 'Detail'], [
    ['Source value', 'Required for every row: "Source value is required for every row."'],
    ['Duplicates', 'Each Source value can appear only once per language: "Duplicate Source value ..." Each Word name can only appear once.'],
    ['Empty list', 'If no tokens or translations exist for the language the window says to add a row or import a CSV.']
], [2200, 7160]);
g.shot('Translations window, French', 'Language French; three rows: Greeting / Hello / Bonjour etc.; Source value cells filled; Save translations enabled.');

g.h1('5. Import and download with CSV');
g.p('Use a CSV file to translate many words at once or to hand the list to a translator.');
g.steps([
    'Choose **Download CSV** to get a file of the words of the current language. The file is named `translations-<language>.csv` and has the columns Name, DxCPQ__FieldValue__c, DxCPQ__Translated_Value__c and DxCPQ__Language__c. It opens in Excel with accents intact.',
    'Fill in the translated column and save the file as CSV.',
    'Choose **Import CSV**, pick the file. The words are loaded into the list ("... loaded. Save to apply the imported words.").',
    'Check the list and choose **Save translations**.'
]);
g.table(['CSV rule', 'Detail'], [
    ['Header row', 'Required, followed by at least one row.'],
    ['Columns', 'Must include Field Value and Translated Value. The names DxCPQ__FieldValue__c and DxCPQ__Translated_Value__c (as in the classic builder) are accepted. Name and Language are optional.'],
    ['Language', 'If a Language column is present the rows use that language; an unknown language gives the error "Unknown language ... in CSV." Without it the rows go to the language chosen in the window. [VERIFY ON SCREEN] whether one file with several languages imports in one go.'],
    ['Empty rows', 'Rows without a Field Value are ignored.']
], [2200, 7160]);

g.h1('6. Which language is used in the PDF');
g.table(['Situation', 'Language printed'], [
    ['The record has a language in the field chosen in Admin Settings > Document language', 'That language.'],
    ['The record has no language value', 'The language of the user who generates the PDF. The window text says: "If the record has none, it uses your language, with English (en_US) for words your language does not have."'],
    ['A word is missing in the language', 'English (en_US) if an English entry exists; otherwise the token text.'],
    ['Preview on the canvas', 'The language in **Preview language** (an explicit override of the record language).']
], [4800, 4560]);
g.p('**Administrator step:** under **Admin Settings > Document language** choose, for each object, the field of the record that holds the language of its documents (for example an Account field). Choose **Set**. Changes are saved at once. If the configured field does not exist in the org the lookup falls back to the user language and then English, and a harmless error is logged. [VERIFY ON SCREEN]');
g.shot('Admin Settings, Document language', 'Document language block with Object = Account, Language field chosen, Set button.');

g.h1('7. Check the result');
g.steps([
    'Set **Preview language** to the language you translated.',
    'Choose **Preview PDF**. The PDF shows the translated words (for example "Bonjour").',
    'Set Preview language back to your base language to see the default text.'
]);

g.h1('8. Copying translations with sections');
g.p('When you copy sections to another template (see the Copy Section guide) you can tick **Copy matching translations**. Only words that the copied sections use and that are missing in the target are added; existing target translations are never overwritten, and notes list conflicts.');

g.h1('9. Tips');
g.bullets([
    'Use short, stable keys for headings so a wording change does not break translations.',
    'Translate all languages before you activate the template.',
    'Keep one CSV per language and import them in turn.'
]);
g.h1('10. Limits');
g.bullets([
    'Translations are matched by exact text, including capitals and spaces.',
    'The preview language does not change what end users get: end users get the record language (or their own).',
    'Right-to-left layout is not covered by this feature. [VERIFY ON SCREEN]'
]);
g.h1('11. Troubleshooting');
g.table(['Problem', 'What to check'], [
    ['The token prints as <<word>>', 'No entry for that Source value in the language and none in English, or the spelling differs.'],
    ['English prints instead of French', 'The record language field is empty or points to a missing field; set it in Admin Settings > Document language, or generate as a French user.'],
    ['Save translations fails with a duplicate message', 'Remove or rename the duplicate row.'],
    ['CSV import: "CSV columns must include Field Value and Translated Value."', 'Check the header row of the file.'],
    ['The Translations button is missing', 'The administrator turned the translation tools off.']
], [3600, 5760]);

module.exports = g;
