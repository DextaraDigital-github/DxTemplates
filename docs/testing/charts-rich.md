# Rich chart PDF capability gate

## Result

Line, pie, donut, gauge and area are **not enabled** in `dxChartV1` or the table editor. The existing chart controls and Apex renderer remain limited to `verticalBar`, `horizontalBar` and `stackedBar`. Enabling a richer type before its actual geometry is printable in the real PDF would break designer-to-PDF parity.

## Chart2 spike

On 2026-12-05, the Apex-only indexed-PNG encoder in `docs/experiments/pngChart.apex` produced a 400×200 chart (80,303 bytes) using about 2,700 ms CPU. The output was inserted as a Salesforce `ContentVersion` named `ZZ Chart2 Test`, then tested with `Blob.toPdf`:

| File state when PDF is generated | PDF evidence | Result |
|---|---|---|
| PNG `ContentVersion` inserted in the same transaction | 2,488-byte PDF with a 48×48 image XObject | **Broken-image placeholder.** The uncommitted File cannot be fetched by Flying Saucer. |
| PNG committed in an earlier transaction | 162,074-byte PDF with 400×200 image XObjects for both relative and same-org absolute Salesforce File URLs | **Rendered.** |

This proves the encoder and the committed-File image route separately, but not a usable synchronous chart-rendering pipeline. Current PDF generation builds its HTML and invokes `Blob.toPdf` in one transaction. File-backed charts therefore require at least two committed stages; the current flow cannot render a newly generated chart image in the PDF that is being produced. No public ContentDistribution, external URL, renderer, service or org setting change was used. The throwaway Files, PDF Attachments and Accounts were deleted after inspection.

## Lifecycle and cost if revisited

A viable File-backed implementation needs a first transaction that derives chart points from the same filtered/sorted/limited rows as the table and commits the PNG, followed by a later PDF transaction that references that committed File. That requires an asynchronous or explicitly staged generation/preview flow; it cannot be hidden inside the current synchronous renderer.

The measured 400×200 image costs 80,303 bytes of File storage per uncached chart, plus a `ContentVersion` DML operation and File metadata. A production design must avoid public links, scope File access to the generated document, reuse only an exact chart-spec-and-data match within the same access scope, and expire generated Files with their owning PDF/document. Cleanup must target only explicitly marked generated Files; it must never purge user-uploaded Files. Storage, DML limits and the extra commit boundary need acceptance before enabling such a pipeline.

## Regression coverage

The Jest serialization test verifies that an unimplemented `line` spec is preserved without changing the table HTML. `PdfChartRenderer_Test` asserts that line, pie, donut, gauge and area specs produce no chart markup rather than silently rendering as bars. Existing bar-chart tests continue to cover the supported CSS 2.1 output.

## Remaining limit

The spike did not verify line, pie, donut, gauge or area geometry in a generated PDF, nor did it establish a two-stage production lifecycle. These chart types remain unsupported; do not add them to editor options until that end-to-end path is implemented and inspected in a real PDF.
