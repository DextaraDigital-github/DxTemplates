const { Guide } = require('../lib');

const g = new Guide(13, 'Guide-Flow-Picker-and-Apex', 'Flow Picker and Apex Class', 'Fill your template with values that a record alone cannot give: calculated values, lists and data from other systems, supplied by an Apex class or an autolaunched Flow.');

g.h1('1. Purpose');
g.p('Merge fields (`{!Account.Name}`) read fields of the record. Sometimes you need more: a computed price, a list of products, a date worked out by rules, a value from another object. For that a template can name **one Apex class or one autolaunched Flow** that returns names and values. In the template you place a token such as `%%productName%%` and the PDF prints the value that the class or Flow returned.');
g.p('This guide is for administrators and designers who set the class or Flow in the template Properties. Writing the class or the Flow needs a developer or an admin who builds Flows.');

g.h1('2. Where to find it');
g.steps([
    'Open the template on the canvas.',
    'Choose **Properties** in the top bar (or the template gear icon). The **Template details** window opens.',
    'Find the line **Values for the document come from**. Choose **None**, **Apex class** or **Flow**.',
    'With **Apex class** a list **Apex class (implements DXHandlerInterface)** appears. With **Flow** a list **Autolaunched Flow** appears.',
    'Choose the class or Flow and press **Save**.'
]);
g.shot('Template details window', 'Window with Template Name, Related To Type, Description, the Currency block, and "Values for the document come from" set to Flow with the Autolaunched Flow list open.');
g.note('Locked templates', 'On an active template the choice is disabled. Use Save as to make an editable version.');

g.h1('3. Option A: an Apex class');
g.h2('3.1 What the class must do');
g.p('The class must implement the global interface `DXHandlerInterface` of the DxTemplates package (written `DxCPQ.DXHandlerInterface` in your org). It has one method:');
g.p('`Map<String,Object> execute(Map<String,Object> input)`');
g.p('When a PDF is made the method is called once. The input map contains **templateId** and **recordId**. It returns a map: each key becomes a token name and each value its content. A null result means no values.');
g.p('Example class:');
g.p('`public with sharing class MyPdfValues implements DxCPQ.DXHandlerInterface {`');
g.p('`    public Map<String,Object> execute(Map<String,Object> input) {`');
g.p('`        Id recordId = (Id) input.get(\'recordId\');`');
g.p('`        return new Map<String,Object>{ \'productName\' => \'Pro plan\' };`');
g.p('`    }`');
g.p('`}`');
g.h2('3.2 Set it up');
g.steps([
    'Deploy the class to the org. It must be public or global and implement the interface.',
    'In Template details choose **Apex class** and pick the class from **Apex class (implements DXHandlerInterface)**. The list shows only classes that implement the interface.',
    '**Save**, then write the tokens in the template (section 5).'
]);
g.note('Not the same as the follow-up class', 'The same interface is also used for a follow-up class that receives the finished PDF (for example to e-mail it). That class is set by your administrator in the custom metadata type DXTemplates_HandlerClass and is not chosen in Template details.');

g.h1('4. Option B: an autolaunched Flow');
g.h2('4.1 What the Flow must contain');
g.table(['Variable', 'Type', 'Direction', 'Purpose'], [
    ['`recordIdVal`', 'Text', 'Input', 'The Id of the record the PDF is made for.'],
    ['`genericData`', 'Text', 'Output', 'A JSON object as text, for example {"productName":"Pro plan","items":[{"name":"A","qty":2}]}.']
], [1900, 1200, 1500, 4760]);
g.p('The Flow must be an **Autolaunched Flow (No Trigger)** and **Active**. It runs once per PDF and the DxTemplates reads the value of `genericData`.');
g.h2('4.2 What the Flow picker lists');
g.bullets([
    'The picker lists **only active autolaunched Flows that have no namespace prefix**, that is the Flows built in your own org.',
    'Flows that come from an installed managed package (they have a prefix) are **not offered**.',
    'If a template was saved with a Flow that has a prefix, the picker shows **blank** for it. Saving the template does not clear the saved Flow. [VERIFY ON SCREEN] this was checked in the code only.',
    'If the saved Flow is later deactivated or deleted, the PDF is still made and the Flow values are left out (an entry appears in Transaction Logs: "The flow of the template is not active; its values are left out.").'
]);
g.h2('4.3 Set it up');
g.steps([
    'Build the Flow and activate it.',
    'Open Template details, choose **Flow**, pick it from **Autolaunched Flow** and **Save**.',
    'Write the tokens in the template and preview.'
]);
g.shot('Template details, Flow list', 'Autolaunched Flow drop-down open showing two flows by label.');

g.h1('5. Use the values in the template');
g.table(['Token', 'Result'], [
    ['`%%productName%%`', 'The value with that key, anywhere in Text, Clause, Table cells, header and footer. Nothing prints when there is no value.'],
    ['`%%Customer.Address.City%%`', 'A path into nested values: the key "Customer", then "Address", then "City".'],
    ['`%%items.name%%` in a table row', 'A list. The table row that holds list tokens is repeated once for every item of the list "items". The first row holding the token is the pattern.']
], [3400, 5960]);
g.bullets([
    'Text values are made safe for the PDF (the signs & and < are escaped). A value that is HTML is kept as HTML.',
    'Use the exact key names the class or Flow returns; they are case sensitive.',
    'The order of replacement in the PDF is: translation `<<word>>`, repeating table rows, `##Section##` embedding, `%%value%%`, then `{!Object.Field}`. This is why a value from the class can itself contain a merge field.'
]);
g.shot('Table editor with a %% list row', 'A table whose body row holds %%items.name%% and %%items.qty%%; the PDF preview beside it shows one row per item.');
g.p('If both an Apex class and a Flow are set, the class runs first and then the Flow. A key returned by both takes the value of the Flow. [VERIFY ON SCREEN] the dialog allows choosing both at the same time.');

g.h1('6. Combined PDFs');
g.note('Important', 'When one PDF is made for **several records at once** (a combined PDF), the values that come from an Apex class or a Flow are **left blank**. They belong to a single record. Decision of 2026-12-22: this behaviour stays and users are warned. A later release may run the class or Flow for every record.');
g.p('Single-record PDFs, and one-PDF-per-record runs, work normally.');

g.h1('7. Test it');
g.steps([
    'Save the template and use **Preview PDF** with a record. The tokens should show your values.',
    'If a value is missing check Transaction Logs (tab in Salesforce) for a line from `DisplayPDFController.runTemplateProcess()`.',
    'The class or Flow runs under the user who makes the PDF. Make sure that user can read the data it uses.'
]);

g.h1('8. Limits and good to know');
g.bullets([
    'One class or one Flow per template (plus nothing else).',
    'The class and the Flow are run once per PDF, so they count toward the limits of that transaction; keep queries few.',
    'The class and Flow are not exported with a template. Select them again in the target org after an import.',
    'When you copy sections to a template with a different class or Flow, the check warns that `%%name%%` values may print blank.'
]);
g.h1('9. Troubleshooting');
g.table(['Problem', 'What to check'], [
    ['The Flow is not in the picker', 'It is not active, is not autolaunched, or comes from a managed package (has a prefix). Create a Flow in your own org that calls it.'],
    ['The Flow shows blank after saving', 'The saved Flow has a namespace prefix. Choose one of your own Flows.'],
    ['The class is not in the list', 'It does not implement DXHandlerInterface, or is not deployed.'],
    ['%%token%% prints nothing', 'The key is not returned, a typo, or the PDF is a combined PDF.'],
    ['The list row prints once', 'The key must be a JSON list; use `%%list.field%%` in a table row.'],
    ['Flow values are empty', 'Check that `genericData` is an output variable of type Text holding valid JSON, and `recordIdVal` is an input variable.']
], [3400, 5960]);

module.exports = g;
