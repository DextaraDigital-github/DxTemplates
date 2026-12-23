const { Guide } = require('../lib');

const g = new Guide(11, 'Guide-Copy-Section', 'Copy Section', 'Copy sections between templates, add sections from another template, or duplicate a section inside the same template, with a safety check before anything changes.');

g.h1('1. Purpose');
g.p('Copy Section lets you reuse work: a pricing table, a Related list, a header or footer, a Text section or a pinned picture can be copied to another template instead of being built again. It copies the content together with its settings: layout, New Page, visibility and filter rules (when the objects match), the link to a clause, and optionally the matching translations.');
g.p('There are three related actions:');
g.table(['Action', 'What it does', 'Where'], [
    ['Copy to another template', 'Sends one or more sections of the open template to another template.', 'Section toolbar > **Copy to another template** (also in the List view)'],
    ['Add from another template', 'Pulls sections of another template into the open template.', '**Add section** menu > **Add Existing Section**'],
    ['Duplicate', 'Copies a section inside the same template.', 'Section toolbar > **Duplicate**']
], [2600, 3900, 2860]);
g.note('Compared with a clause', 'A clause holds shared text only. Copy Section works for every section type (Table, Related list, Header, Footer, Text, Spaces and pinned items) and copies a snapshot: later edits to one copy do not change the other.');

g.h1('2. Rules in short');
g.bullets([
    'The **target** template must be an editable draft. Active templates and templates that were active are locked and are not offered: "No other unlocked draft templates are available as a target."',
    'You cannot copy into the same template. Use **Duplicate** for that.',
    'Header and Footer sections cannot be duplicated inside a template (a template has one of each); you can copy them to another template.',
    'Nothing changes until you press the final **Copy** button, and the copy runs as a single operation: if something fails nothing is left half copied.',
    'After a copy you can **Undo** it from the banner as long as the target has not been activated or changed.'
]);

g.h1('3. Copy sections to another template');
g.steps([
    'Open the template that holds the sections (the source) on the canvas.',
    'Select the section and choose **Copy to another template** on its toolbar. The window **Copy to another template** opens, step **1. Choose**.',
    'In **Copy to template** choose the target (placeholder "Choose a draft template..."). The list shows the editable draft templates with name, version and object.',
    'The section list appears with a checkbox for every section, grouped as **Sections**, **Header and footer** and **Pinned on the page**. The section you started from is ticked. Tick more sections if you want. Click a name to see its preview on the right.',
    'Choose **Next: check (n)**. Step **2. Check and copy** opens.',
    'Read the summary and the **Warnings** (section 5). Each section is a card with a status: **Ready**, **Needs attention** or **Will not work there**. Notes under a card explain, for example `Will become "Pricing Summary (Copy)"`, `Has a rule`, `Includes 2 pinned item(s)`.',
    'Set the options (section 4) and tick the acknowledgement if one appears.',
    'Choose **Copy n sections**. A banner shows what was copied with **Open template** and **Undo this copy**.'
]);
g.shot('Copy to another template, step 1', 'Window with target chosen, section list grouped by Sections and Header and footer, one section ticked and the preview pane on the right; Next: check (1) visible.');
g.shot('Copy to another template, step 2', 'Check step: summary line, a Warnings box, three cards with Ready, Needs attention and Will not work there badges, the option controls and the Copy button.');
g.shot('Canvas, copy banner', 'Banner after a copy showing the message with Open template and Undo this copy buttons.');

g.h1('4. Add sections from another template');
g.steps([
    'On the canvas of the **destination** template choose **Add section** and then **Add Existing Section**. The window is titled **Add from another template**.',
    'In **Copy from template** choose the source template (placeholder "Choose a template to copy from...").',
    'Tick the sections you want and choose **Put them** to say where they go: **At the end of the template** (default) or after a chosen section. Body sections cannot be inserted after a header or a footer.',
    'Choose **Next: check (n)**, review the cards and warnings, then **Copy n sections**.'
]);
g.h2('Options on the check step');
g.table(['Option', 'Effect', 'Default'], [
    ['Header and footer: **Keep existing** / **Replace with copied**', 'Shown only when you copy a header or footer and the target already has one. Keep skips it; Replace swaps the target header or footer and Undo brings the old one back. If nothing else is copied the message is "No sections will be copied because selected Header/Footer sections already exist on the target template."', 'Keep existing'],
    ['**Copy matching translations (n to add)**', 'Adds the translations the copied sections use that the target lacks. Existing target translations are never overwritten. **Translation notes** list conflicts.', '[VERIFY ON SCREEN]'],
    ['Acknowledgement', 'When source and target objects differ you must tick "This template is for X, not Y. I have read the warnings above." before copying.', 'Unticked']
], [3300, 4700, 1360]);

g.h1('5. What is copied and what the check can tell you')
g.table(['Item', 'Behaviour'], [
    ['Content and settings', 'Name, type, content, details, New Page, layout and pinned items.'],
    ['Name collision', 'If the target already has a section with the same name the copy is renamed with " (Copy)", then " (Copy 2)" and so on. The card says "Will become ...". Names stay within the 80 character limit. [VERIFY ON SCREEN]'],
    ['Embedded table references', 'References like `##Name##` in copied sections are updated automatically when the table they point to was renamed in the same copy. References to tables that exist neither in the source nor the target produce a warning.'],
    ['Visibility and filter rules', 'Cloned for the copy so the two templates do not share a rule. **If the target is for another object** the rule is removed: the card says "Rule removed for cross-object copy (A to B): this section will ALWAYS print in the target template." and needs your acknowledgement.'],
    ['Merge fields', 'Copied exactly as written. If the target object differs, fields of the source object print blank until you edit them. The check warns about this.'],
    ['Clause link', 'A Clause section keeps its link to the same Document Clause.'],
    ['Pictures', 'Files are referenced, not duplicated.'],
    ['Translations', 'Only if you tick Copy matching translations.'],
    ['Repeating tables', 'A warning appears if the repeating relationship does not exist on the target object.'],
    ['Apex class / Flow', 'If source and target use different classes or flows, `%%name%%` values may print blank (warning).'],
    ['Currency', 'Amounts follow the target template currency settings (warning when they differ).'],
    ['Page setup', 'Warnings when orientation, header height or footer height differ.']
], [2800, 6560]);
g.h2('Card statuses');
g.table(['Status', 'Meaning'], [
    ['Ready', 'Nothing special; it will copy as is.'],
    ['Needs attention', 'It will copy but something may look different; read the notes. Some need your acknowledgement and start unticked.'],
    ['Will not work there', 'It cannot be copied (for example a header when the target already has one and you kept it). The box cannot be ticked.']
], [2600, 6760]);

g.h1('6. Undo');
g.p('The banner after a copy has **Undo this copy**. It removes the sections, rules and translations created by that copy and restores a replaced header or footer. It is refused with a message beginning "Cannot undo copy:" if the target has been locked, if a copied section was deleted or changed ownership, or if a copied rule is now used by another section. After you leave the page the Undo button is gone; use Delete section on the copies instead.');

g.h1('7. Duplicate a section in the same template');
g.steps([
    'Select the section and choose **Duplicate** on its toolbar (or in the List view).',
    'A copy named like the original with " (Copy)" (then " (Copy 2)") appears. [VERIFY ON SCREEN] its position.'
]);
g.p('Header and Footer cannot be duplicated, and a pinned item attached to a section cannot be duplicated alone ("duplicate the section they belong to"). The template must be editable.');

g.h1('8. Tips');
g.bullets([
    'Build one template as a library of good sections and add from it with **Add Existing Section**.',
    'Open the target afterwards and use Live data or Preview PDF to check merge fields.',
    'To make a new version of the whole template use **Save as** instead.'
]);
g.h1('9. Troubleshooting');
g.table(['Problem', 'What to check'], [
    ['The target template is not in the list', 'It is active or was active, or it is the open template.'],
    ['A card says Will not work there', 'Read its note; a header or footer already exists on the target and Keep existing is chosen.'],
    ['I cannot press Copy', 'Tick at least one section, and tick the acknowledgement for different objects.'],
    ['Merge fields are empty in the copy', 'The target template is for another object. Edit the merge fields.'],
    ['Cannot undo', 'The target was changed or locked since the copy.']
], [3400, 5960]);

module.exports = g;
