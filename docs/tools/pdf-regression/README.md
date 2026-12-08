# PDF regression run

Generates real PDFs through each route that runs without a browser and checks what they print.

```
node docs/tools/pdf-regression/run.mjs <org alias>
```

Run it from the repository root, in an org that has `force-app` deployed. It takes one to four minutes and ends with a non-zero exit code if a route fails.

## What it does

`setup.apex` creates throwaway data once and reuses it: the template **ZZ Regression v2** and two accounts with two opportunities each. If you change the sections, change the template name. Nothing is deleted, and each run leaves its PDFs on the records.

| Route | Page |
|---|---|
| Flow action, one record | A4 portrait |
| Flow action, one PDF per record | Letter portrait |
| Flow action, one combined PDF | A4 landscape |
| Apex `generateDocument(methodName, inputMap)` with `MultiRecordPDF` | A4 portrait |

Each PDF is checked for: merge fields, number format, a translation, a section visibility rule, repeating table rows, a chart and a picture, the footer, page size, and no leftover `{! }`, `<< >>`, `%% %%` or `## ##` codes.

## Not covered

- The Generate PDF screen and the designer's preview (they need a browser).
- The `Blob.toPdf` engine (`inspect.mjs` reads the PDFs of the default engine).
- Email sending and the handler class chain.
- Colours and positions: look at the saved PDFs (the folder is printed at the end).

## Older Apex methods that save nothing

`generateDocument(templateId, recordIds, name)` and the version with an email address queue a job through constructors that are now empty, so no PDF is made.
