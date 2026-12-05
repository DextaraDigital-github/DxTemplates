# Dynamic table rows: real-PDF verification

These scripts create only the throwaway `ZZ Dyn Test` Account, its two `ZZ Dyn Test` Opportunities, a template/section with the dynamic-row extension, and the preview PDF. The cleanup script deletes only those records created by the current user and named by this fixture.

Run from the repository root:

1. `sf apex run --target-org dxtemplates-canvas-30d --file docs/tools/dynamic-rows/01_create_fixture.apex`
2. `sf apex run --target-org dxtemplates-canvas-30d --file docs/tools/dynamic-rows/02_create_preview.apex`
3. `sf apex run --target-org dxtemplates-canvas-30d --file docs/tools/dynamic-rows/03_render_preview.apex`
4. Read the `ZZ_DYN_ATTACHMENT` id from the Apex output and inspect it with `docs/tools/nesting/read_pdf.mjs`, setting `PDFJS_MODULE_DIR` as described in `docs/tools/nesting/README.md`.
5. Confirm the PDF has `ZZ Dyn Test A & Sons` and `$12.50`, and not `ZZ Dyn Test B` or `$99.00`; run `04_cleanup.apex`.

The fixture sorts `Opportunities` by `Name` ascending, limits output to one row, and prints a total calculated from that sorted/limited set. The stored second body row is a fixed total row. No org security settings are changed.
