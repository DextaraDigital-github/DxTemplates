# Section embedding PDF matrix

These are disposable-org experiments for `ZZ Nest Test` on `dxtemplates-canvas-30d`. They only create records with a `ZZ Nest` name/title. They do not deploy source or alter org security settings.

Run from the repository root:

1. `sf apex run --target-org dxtemplates-canvas-30d --file docs/tools/nesting/01_create_matrix.apex`
2. `sf apex run --target-org dxtemplates-canvas-30d --file docs/tools/nesting/02_create_preview.apex`
3. Run `sf apex run --target-org dxtemplates-canvas-30d --file docs/tools/nesting/03_render_preview.apex`.
4. Install the PDF reader dependency outside the repository: `npm install --prefix "$env:TEMP\dx-nest-pdfjs" --no-save --no-package-lock pdfjs-dist@4.10.38`
5. `$env:PDFJS_MODULE_DIR="$env:TEMP\dx-nest-pdfjs\node_modules"; node docs/tools/nesting/read_pdf.mjs <attachment-id>`
6. To isolate New Page behavior, run `06_create_pageflag_preview.apex`, run `03_render_preview.apex` again, and read the newest Attachment id.
7. Test a real editor-style table in Header/Footer with `07_add_quoted_header_case.apex`, `08_create_quoted_header_preview.apex`, and `09_render_quoted_header_preview.apex`. `10_check_quoted_header_json.apex` confirms the stored JSON error after a failed render.
8. Run `sf apex run --target-org dxtemplates-canvas-30d --file docs/tools/nesting/04_cleanup.apex`.

The two Apex preview calls deliberately use separate transactions, matching `docs/experiments/canvas-poc/5_preview_any_template.apex`. The Node reader downloads the Attachment through the authenticated Salesforce CLI, reads its stream with pdf.js, and removes its temporary PDF; it never handles or prints an access token.
