const { Guide } = require('../lib');

const g = new Guide(12, 'Guide-Import-Export', 'Import and Export', 'Move templates between Salesforce orgs (for example sandbox to production) with one file.');

g.h1('1. Purpose');
g.p('Export packs one or more templates into a single JSON file: the template properties, all sections, visibility and filter rules and their conditions, clauses, translations, page properties and the watermark with its pictures. Import reads such a file in another org and creates the templates there as **new versions**. It never overwrites an existing template.');
g.p('Use it to build in a development or test org and promote to production, to back up a template, or to share templates between orgs.');

g.h1('2. Before you start');
g.bullets([
    'In the **target** org create what the templates rely on: custom fields and objects used in merge fields or rules, record types, picklist values (including the value in **Related To Type**), Apex classes, Flows, and uploaded fonts. These are not carried by the file.',
    'The **Related To Type** of every template in the file must exist as a choice in the target org. If not, the import stops with the message: "<Template> has the "Related to Type" value - <Object>. Please check if the value has been added in the picklist options."',
    'You need the permission set for DxTemplates administrators in both orgs.'
]);

g.h1('3. Where to find them');
g.table(['Place', 'Controls'], [
    ['Start screen (no template open)', '**Import** next to New template and Fonts.'],
    ['Templates drawer (list on the left of the canvas)', '**Import** and **Export** buttons. Export switches the list to selection mode: tick templates, then download.'],
    ['Templates list window (**Open the full list with filters and row actions**)', '**Export selected** and **Import**.']
], [3600, 5760]);
g.shot('Templates drawer', 'Drawer with search box, Sort, New, Import, Export and Fonts buttons, and the list of templates.');

g.h1('4. Export templates');
g.steps([
    'Open the Templates drawer and choose **Export**. The list goes into export mode.',
    'Tick the templates to export. A box at the top ticks or unticks every template in the list ("Tick or untick every template in the list below").',
    'Choose the download button ("Download the ticked templates as one file"). The browser saves `ExportedTemplates_<day>_<month>_<year>.json`.',
    'Choose **Cancel** ("Leave export mode") to leave without exporting.'
]);
g.p('In the full list window tick the templates and choose **Export selected**.');
g.shot('Templates drawer in export mode', 'Export mode: checkboxes on the rows, three templates ticked, the select-all box, Download and Cancel visible.');
g.note('The file', 'The file is plain JSON text. Do not edit it by hand. Keep it safe: it contains your template content and the pictures of watermarks.');

g.h1('5. Import templates');
g.steps([
    'In the target org open DxTemplates and choose **Import** (start screen, drawer or list window).',
    'Choose the JSON file. The file is read in the browser and checked.',
    'The import runs. When it ends you see **Templates have been successfully created** and an **Import summary**: one line per template ("Name (version n)") and a line of counts: sections, rules, conditions, clauses, translations, files.',
    'Read any **Warnings** (for example about something that could not be matched in this org).',
    'Choose **Open imported template** to go to the first imported template, or **Close**.',
    'Check the template with **Preview PDF**, correct merge fields, set the Apex class or Flow in Properties, upload missing fonts, and **activate** it yourself. Imported templates are not activated.'
]);
g.shot('Import summary', 'The window after an import: success message, summary lines, a Warnings box with one warning, Open imported template and Close buttons.');
g.table(['What', 'Behaviour'], [
    ['New versions', 'Every imported template becomes a new template or the next version of an existing family; nothing is overwritten. Importing the same file twice gives two copies. [VERIFY ON SCREEN] naming of the second import.'],
    ['All or nothing', 'If an error occurs the message ends "The import failed and nothing was created. Please check the file and try again."'],
    ['Rules and conditions', 'Recreated for the right sections.'],
    ['Clauses and translations', 'Created with their templates.'],
    ['Watermark and pictures', 'Pictures of the watermark and the pictures in sections are copied as files. [VERIFY ON SCREEN] pictures inside section text after an import in your org.'],
    ['Apex class and Flow', 'Not carried. Set them again in the template Properties of the target org.'],
    ['Fonts', 'Not carried. Upload the fonts in the target org (Fonts library).'],
    ['Status', 'Imported templates are drafts; activate them yourself.']
], [2600, 6760]);

g.h1('6. Error messages');
g.table(['Message', 'Cause and fix'], [
    ['Data is not in JSON format. Please try again', 'The file is not valid JSON. Export again; do not edit the file.'],
    ['Data is not in JSON format or does not contain Templates. Please check the data and try again', 'The file is not a DxTemplates export.'],
    ['<Name> has the "Related to Type" value - <Object>. Please check if the value has been added in the picklist options.', 'Add the object to the Related To Type choices in the target org, then import again.'],
    ['The file could not be read. Please try again.', 'The browser could not open the file.'],
    ['The import failed and nothing was created. ...', 'Read the details and Transaction Logs; fix and import again.']
], [4300, 5060]);

g.h1('7. Tips');
g.bullets([
    'Export a template before you change it in production; the file is a backup.',
    'Import into a sandbox first and preview the PDF there.',
    'After an import check the page properties and the watermark in the canvas.',
    'Use Save as inside one org to make versions; use Export and Import only between orgs.'
]);
g.h1('8. Limits');
g.bullets([
    'Very large files (many pictures) may be refused by the server. [VERIFY ON SCREEN] size limit.',
    'A template that points to fields that do not exist in the target org imports, but those fields print blank.',
    'Experience Cloud sharing of templates and pictures is set up separately by an administrator.'
]);
g.h1('9. Troubleshooting');
g.table(['Problem', 'What to check'], [
    ['Import button says nothing happens', 'Check the file type is .json and the browser allows file selection.'],
    ['The imported template has blank merge fields', 'Create the missing custom fields in the target org and give users field access.'],
    ['The watermark is missing', 'Open Watermark, choose the picture again, and save.'],
    ['The Apex class or Flow is empty', 'Select it again in Properties; they are org specific.']
], [3600, 5760]);

module.exports = g;
