// Adds the 0.23 sections to the Word documents and writes 10-Release-Notes-and-Test-Results.docx.
// Usage (repository root):  node docs/testing/tools/make-docs.js <docs-folder>
// Run it once per release on a clean copy of the documents: it APPENDS sections.
const fs = require('fs');
const path = require('path');
const T = require('./docx-tools.js');
const dir = process.argv[2] || 'docs/product/word';
const env = JSON.parse(fs.readFileSync('docs/testing/runbook/env-results.json', 'utf8'));
const V = env.version;
const { h, p, bullet, table } = T;

// ---------- 04 Administrator Guide ----------
const admin = [
  h('14. What is new in ' + V, 1),
  p('This part describes what changed for administrators since version 0.15.0.1. Nothing that worked before was removed.'),
  h('14.1 The new template builder and the switch', 2),
  p('Version ' + V + ' contains two builders: the classic builder (as before) and the new builder with the page layout view. Both are in the DXTemplates tab.'),
  bullet('**Users choose for themselves.** In the classic builder a banner offers “Switch to the new builder”. The switch is **one way**: there is no way back, and the screen says so before it asks for confirmation. Nothing is converted or lost: templates, sections, rules, translations and watermarks are the same records.'),
  bullet('**You can switch the whole org.** In the DXTemplates tab, select **Admin Settings** (only administrators see this button) and use the “New template builder” card. Then every user gets the new builder. Do this only after you tried it in a sandbox.'),
  bullet('**Locked templates.** A template that has been active is read-only. Use **Save as** to make a new version and edit that. The page settings, watermark and translation dialogs of a locked template open read-only with a note.'),
  h('14.2 Admin Settings', 2),
  p('Admin Settings is one window with two columns. It holds the PDF settings (where PDFs are saved, e-mail from the record, cleanup, checks before generating, autosave), the new-builder card and the **Fonts library**. Uploading fonts is for administrators only.'),
  h('14.3 Settings after an installation or an upgrade', 2),
  table([
    ['Setting', 'Fresh installation', 'Upgrade from 0.15.0.1'],
    ['Save the PDF as', 'File', 'Attachment (as before)'],
    ['E-mail from the record', 'On', 'Off'],
    ['Delete temporary PDFs after (days)', '30 (from 0.24.0.1; 0.23.0.8 left it empty)', '30'],
    ['Checks before generating', 'On', 'On'],
    ['Autosave in the builder', 'On', 'On'],
    ['New builder for the whole org', 'On', 'Off (you decide)'],
  ], [3200, 3080, 3080]),
  p('After an upgrade, review these settings once in Admin Settings.'),
  h('14.4 Permission sets', 2),
  table([
    ['Permission set', 'Give it to'],
    ['Dx_Template_Access', 'People who build and manage templates'],
    ['Dx_Template_Designer', 'Template designers: create and edit templates, sections, rules and translations, copy sections and generate PDFs. No Admin Settings, no font upload or removal'],
    ['Dx_Template_User_Access', 'People who only generate PDFs'],
    ['Dx_Template_Portal_Access', 'Experience Cloud (customer and partner) users'],
  ], [3600, 5760]),
  h('14.5 Limits you should know', 2),
  bullet('**Several records into one PDF.** Salesforce allows 100 database queries in one transaction. Every related-list section of a template needs about 5 queries per record. When a list of records is too long for the template, DxTemplates now stops before it starts and tells you how many records fit; send the records in smaller groups. Example: a template with 12 related lists can make a combined PDF of one record per call.'),
  bullet('**Flow and Apex placeholders in a combined PDF.** In a combined PDF of several records the values that come from an Apex class or a Flow are left empty, because they belong to one record. Use separate PDFs when you need them.'),
  bullet('**The Flow action takes one record per call.** A record-triggered flow calls it once per record.'),
  bullet('**Very large documents.** A document with many images and sections is stored in pieces and prints correctly; the 51-page test document with 64 sections took about 11 seconds to preview.'),
  h('14.6 Upgrading from 0.15.0.1', 2),
  p('An upgrade keeps all templates, sections, rules, translations, watermarks and generated documents. The installation sets the defaults of section 14.3. ' + env.upgradeSentence),
];

// ---------- 05 User Guide ----------
const user = [
  h('What is new in ' + V, 1),
  bullet('**New builder.** If your administrator allows it you can switch to the new builder (button in the classic builder). The switch is one way and keeps everything.'),
  bullet('**Preview with real data.** In the new builder, open the PDF preview, pick a record and see the document as it will be made. The 64-section test template previews in about 11 seconds.'),
  bullet('**Translations.** Import a file that contains several languages at once; the formatting of the text is kept.'),
  bullet('**Locked templates.** An active template is read-only. Choose **Save as** to make a new version you can edit.'),
  bullet('**Page numbers.** The page number no longer prints over the text in the right footer column.'),
  bullet('**Times.** 12:30 now prints as 12:30 PM and 00:15 as 12:15 AM.'),
  bullet('**Image watermark.** “Only First Page” now works for image watermarks, and the border color of the first-page header is kept.'),
  bullet('**No templates yet.** The list always shows the New button and the object filter, also when there are no templates.'),
];

// ---------- 08 Builder Migration Analysis ----------
const migration = [
  h('Addendum ' + env.date + ': correction and results', 1),
  p('**Correction of the baseline.** Section 1 compares the code with version 0.21.0. The version the customer actually has installed is **0.15.0.1** (04tQm0000023XXlIAM). The comparison with 0.15.0.1 was done by installing it and upgrading it.'),
  p('**Decisions since this analysis was written.** The switch is one way and per user; an administrator can switch the whole org; the old builder stays until a user or the administrator switches; templates that have been active are locked; the classic table editor option at section level was removed in favour of one setting per template; a post-install script sets the defaults for upgraded orgs.'),
  p('**Result of the upgrade test.** ' + env.upgradeSentence),
  p('**Problem found and fixed while testing.** The first upgrade attempt from 0.15.0.1 failed with “Cannot change the type of the existing Lightning Web Component action” on the component dxtemplateSelectorCmp. The record action definition was restored to the released form and the upgrade then succeeded. Every release candidate must be tested by upgrading from 0.15.0.1.'),
];

// ---------- 00 Index ----------
const index = [
  h('Added ' + env.date, 1),
  bullet('**09-Test-Runbook.xlsx**: every feature and sub-feature with its test cases, status and results; the runbook is updated with every change.'),
  bullet('**10-Release-Notes-and-Test-Results.docx**: what is in version ' + V + ', what testing found, the results per environment and the open decisions.'),
];

// ---------- 10 Release notes and test results ----------
const statusCount = {};
for (const r of JSON.parse(fs.readFileSync('docs/testing/runbook/results.json', 'utf8'))) statusCount[r.status] = (statusCount[r.status] || 0) + 1;
const notes = [
  T.h('DxTemplates ' + V + ': release notes and test results', 1),
  p('Written for: the product owner and the administrators who decide whether to install or upgrade. Date: ' + env.date + '. Package version ' + V + ' (' + env.packageId + '), code coverage ' + env.coverage + '.'),
  h('1. In short', 2),
  p(env.summary),
  h('2. Problems found by testing, and fixed', 2),
  table([
    ['#', 'What a customer would have seen', 'Fixed'],
    ['F1', 'The upgrade from 0.15.0.1 stopped with an error about a component action.', 'Yes. Upgrade verified.'],
    ['F2', 'A large template with images produced no PDF at all (an internal “Regex too complicated” stop).', 'Yes'],
    ['F3', 'A template with a header or footer column that had no style stored crashed the PDF, and the real cause was hidden because writing the error log stopped the page.', 'Yes'],
    ['F4', 'Times at 12 o’clock printed as AM, and midnight as 00 AM.', 'Yes'],
    ['F5', 'An installation or upgrade could fail in an org that cannot send e-mail.', 'Yes'],
    ['F6', 'The page number printed on top of the right footer text.', 'Yes. Seen on screen.'],
    ['F7', 'With no templates the New button and the object filter disappeared; the first template could not be created.', 'Yes'],
    ['F8', 'Image watermark “Only First Page” was saved as a text option; the first-page header border color could not be changed.', 'Yes'],
    ['F9', 'The builder preview refused documents over 131,072 characters.', 'Yes'],
    ['F10', 'Header and footer heights in mm, cm or inches broke saving; very long translated texts could fail to save.', 'Yes'],
    ['F11', 'A combined or separate PDF of several records with related lists crashed with a database-limit error and no explanation.', 'Partly: now refused up front with the number that fits (see section 4).'],
  ], [700, 6360, 2300]),
  h('3. Test results by environment', 2),
  table([['Environment', 'What was tested', 'Result']].concat(env.rows), [2500, 4460, 2400]),
  p('Test cases: the workbook 09-Test-Runbook.xlsx holds ' + env.caseCount + ' cases. Results recorded in this round (series D, combinations and stress): ' + Object.entries(statusCount).map(([k, v]) => v + ' ' + k.toLowerCase()).join(', ') + '. Every case not listed there is “Not run”, which is not a pass.'),
  h('3a. Translation stress test (large company, many languages)', 2),
  p('A template with 41 sections and 160 words was translated into 14 languages in 10 scripts (2,400 translations) and merged for accounts of each language. 48 PDFs were made for 48 accounts of different languages. Each document needs 9 database queries and about 100 ms of processor time, so a transaction holds at most 8 documents (the Salesforce limit is 100 queries).'),
  table([
    ['Finding', 'What happened', 'State'],
    ['English did not fill the gaps', 'A record with a language printed <<word>> for each word missing in that language, though the User Guide says English fills the gaps. fr_CA did not use fr.', 'Fixed in the next version'],
    ['Untranslated words printed with brackets', 'A word with no translation printed as <<Invoice>>.', 'Fixed: it prints Invoice; the check before generating still lists it as missing'],
    ['Slow replacement of many words', '3,000 words on 300 KB of text took 3 seconds.', 'Fixed: 75 milliseconds'],
    ['Arabic and Hebrew', 'Letters join correctly inside a word, but the words of a sentence run left to right. Single words and labels are fine.', 'Workaround in 0.24.0.1: short lines (up to 120 characters) are put in reading order. Long wrapped paragraphs stay as the engine prints them'],
    ['Hindi', 'The vowel sign i lands on the wrong letter in some words.', 'Open: limit of the PDF engine'],
    ['Japanese, Chinese, Korean, Thai, Russian, Greek, Turkish, French, German, Spanish, Portuguese', 'Correct.', 'Passed'],
  ], [2400, 4960, 2000]),
  h('3b. Changes made after 0.23.0.8 (versions 0.24.0.1, 0.25.0.1 and 0.26.0.1 are released; 0.26.0.1 was promoted on 2026-12-23)', 2),
  bullet('The Delete button in the header and footer editors now works.'),
  bullet('A fresh installation deletes temporary PDF copies after 30 days, like an upgrade.'),
  bullet('Translation fixes of section 3a.'),
  bullet('Arabic and Hebrew lines of up to 120 characters now read right to left in the PDF.'),
  bullet('Version 0.25.0.1 (04tQm000003EAk9IAG) adds: the PDF preview popup works in orgs with Lightning Web Security (0.24.0.1 left it spinning); the Flow action Generate PDF Document (returns the result) has a Warning output when a combined PDF has Apex or Flow values; the language-field fallback no longer logs a failed query; fixes of the old builder and the table editor found in a code review (rule values with dots or dashes are saved, the repeat row follows its row, failed deletes and activations show an error, translate Cancel and .csv upload work).'),
  bullet('Version 0.26.0.1 (04tQm000003EAtpIAG, code coverage 86%, built 2026-12-23, NOT yet released) adds: Save as copies the rules of all sections together (60 sections use 5 queries; before, a copy failed past about 24 sections that have both a data rule and a visibility rule); the PDF preview merges all typed texts and pins in one call (before, about 10 blocks plus 10 pins reached the limit of 100 queries); the live preview leaves out the pins of a section the record hides, like the PDF; the old builder: rotation slider names, first-page header alignment after removing a column, an error message when a table section is not saved, and one font family for names that differ only in capitals. Clause text in a language preview was checked and is fine. Tested: installed over 0.25.0.1 in two orgs and fresh in a new org, Save as of 30 rule sections and a preview with 30 merge texts on screen (D-061 to D-066).'),
  bullet('Package version 0.24.0.1 (04tQm000003EAiXIAW) was built after 0.23.0.8, installed in a fresh and an upgraded test org, and released. The number 0.23.0.9 was not used because 0.23.0.x was already released.'),
  h('4. Open decisions and known limits', 2),
  bullet('**Combined PDFs blank Apex and Flow placeholders** (by design). From 0.25.0.1 the Flow action returns a Warning. Running the class or flow for every record is a future enhancement (costs database queries per record).'),
  bullet('**Phones and tablets:** the phone layout of Create a document was tested with the phone mode forced in code on the community site (PDF made and saved, Download button, no embedded preview). It was not run on a real phone or in the Salesforce mobile app (the test browsers cannot be set to a phone); please try it once on a real phone.'),
  bullet('**Many records with related lists** are limited by Salesforce to about 100 queries per transaction. The product now says how many records fit. Spreading the work over several background jobs would remove the limit but is a larger change; decision needed.'),
  bullet('**Community screens:** the portal user generated and saved a PDF on the site. The embedded PDF preview frame stayed grey in Edge; the Download button is offered. Needs a look in another browser.'),
  bullet('**Font upload size** stays at 2.5 MB (decided).'),
  h('5. Notes on behavior that is by design', 2),
  bullet('A fresh installation saves PDFs as Files, has e-mail from the record on and the new builder on for the whole org. An upgrade keeps Attachments, e-mail off and the old builder until someone switches.'),
  bullet('Temporary PDF copies (the working copies kept on DXTemplates Document records, not the PDFs saved on your records) are deleted after 30 days on installs and upgrades; the administrator can change the number or clear it to keep them.'),
  bullet('Two cleanup jobs are scheduled: the monthly “Attachments Clearence” and a scheduled flow “DxTemplates Old Record Delete”. Both existed before.'),
];

function app(file, xml) { T.appendToDocx(path.join(dir, file), xml.join('')); }
app('04-Administrator-Guide.docx', admin);
app('05-User-Guide.docx', user);
app('08-Builder-Migration-Analysis.docx', migration);
app('00-Index-and-open-questions.docx', index);
T.newDocx(path.join(dir, '10-Release-Notes-and-Test-Results.docx'), notes.join(''));
console.log('documents written to', dir);
