# PDF engine spikes: fonts, CSS, post-processing (2026-11-10)

Three proofs of concept on what `Blob.toPdf` can and cannot do **inside Salesforce**, after the owner ruled out any external renderer (see
`docs/roadmap/product-vision-and-architecture.md`, section 11). Dev org only; nothing here is part of the package.

## Spike 1: custom fonts with `@font-face` (`spike1_fontface.apex`, `spike1b_fontface.apex`, `zzFontSpike.page`)
**Result of spike 1 was WRONG as a general conclusion, see spike 4: custom fonts DO work.** Spike 1 failed because of the URL ending and the family name.
Spike 1 itself: The font (Liberation Sans Regular, SIL OFL, 139 KB) was offered as a Salesforce File (relative
`/sfc/servlet.shepherd/version/download/<id>`), as a static resource (`/resource/ZZSpikeFont`, also with the timestamp path and quoted), as an
Attachment (`/servlet/servlet.FileDownload?file=<id>`), with and without `-fs-pdf-font-embed: embed; -fs-pdf-font-encoding: Identity-H`, with `format("truetype")`,
and through the **Visualforce PDF engine** (`$Resource` URL) for comparison. 10 variants: no crash, but **no font is embedded** (PDF stays 1,021 bytes
like the control; no `/FontFile`; the text falls back to the default font). Earlier result for `data:` and https URLs: the engine crashes
("Error accessing PDF resource"). The conclusion "brand fonts cannot be used" drawn here on 2026-11-10 was wrong.
Side findings: the engine does not know the CSS name "Helvetica" (it fell back to Times; "Courier", "Arial" and the generic families are known);
a `<style>` placed inside `<body>` is printed as text, put styles in `<head>`.

## Spike 4: custom TrueType fonts work (2026-12-01, `spike4_font_suffix.apex` to `spike4d_font_headless.apex`, `zzFontSpikeVf.page`)
Lead: the open-source package [Portwood](https://github.com/Portwood-Global-Solutions/Portwood) (Apache-2.0) serves font **Files** to `Blob.toPdf` with `?font.ttf` added to the address. No code was copied.
Tested with Liberation Sans (SIL OFL) in a scratch org with the package installed. **All of these are needed:**
1. the font address **ends in a font file name**: add `?font.ttf` (without it nothing is embedded);
2. the CSS `font-family` is the **font's own internal family name** ("Liberation Sans"); an invented alias ("ZZFont") embeds nothing;
3. `-fs-pdf-font-embed: embed; -fs-pdf-font-encoding: Identity-H;` in `@font-face` (without them the PDF only **names** the font, the program is not embedded);
4. one `@font-face` per face (regular and bold tested; italic not).

**Verified:** a Salesforce File (`/sfc/servlet.shepherd/version/download/<id>?font.ttf`) and a static resource (`/resource/<name>?font.ttf`, with or without the timestamp); `Blob.toPdf` directly, in a
**Queueable** (headless) and the **Visualforce** engine; subset embedded (`ABCDEF+LiberationSans`); Greek, Cyrillic and accented text survive.
**Not tested:** italic faces, large (for example CJK) fonts and their limits, rendering by the **managed package** code with a font stored in the subscriber org, OpenType/CFF fonts (Portwood rejects them).
A product feature also needs: reading the family name from the uploaded file, and the customer's right to embed the font (the font file's licence).

## Spike 5: table headings on following pages (`spike5_table_heading.apex`)
A long table does **not** repeat its heading row today (3 pages: heading on page 1 only). With `table { -fs-table-paginate: paginate; }` every page has it.

## Spike 2: which CSS is honoured (`spike2_css.apex`, `analyze_css.mjs`)
One A4 page per feature, drawing operations read with pdf.js and compared with a control page.

| Works | Ignored (no effect) | Harmful |
|---|---|---|
| float, clear; inline-block; `position: absolute / relative`; `overflow: hidden` (clips); `display: table / table-cell` on divs; dashed, dotted, double borders; underline, line-through; `text-transform`; `list-style-type` (roman etc.); `text-align: justify`, `text-indent`, `line-height`; `white-space: nowrap`; `border-spacing`; `:before` / `:after` with `content`; `page-break-inside`; background image from a File | `border-radius`; `opacity`; `box-shadow`; `text-shadow`; `transform`; `letter-spacing`; `:nth-child`; `box-sizing: border-box`; `calc()`; flexbox; CSS columns; `text-overflow: ellipsis` | **`rgba()` colours and `linear-gradient` backgrounds drop the whole background** (nothing is painted). Never emit them. |

Not decided by this method: `background-size`, `object-fit`, `vertical-align: middle` (the analyser could not tell). The designer must therefore express every layout with tables,
floats, inline-blocks and absolute positioning, and every colour as `#rrggbb`.

## Spike 3: post-processing the PDF in Apex (`spike3_postprocess.apex`, `verify_postprocess.mjs`)
**Result: works.** `Blob.toPdf` writes simple PDFs (iText 2.0.8, classic xref table, page resources inline). The script appends an **incremental update**
(new objects + a new xref; the original bytes are untouched) in 56 ms of CPU for a 2-page, 82 KB PDF:
* **Stamp every page:** rotated text ("CONFIDENTIAL"), a footer line, a circle (4 Bezier curves) and a polyline, in page coordinates, using a new base-14 font object.
* **Image to vector:** the `<img>` (a PNG File) that the engine drew was replaced by a **Form XObject** drawn in the unit square (bars + line): pdf.js reports
  the image gone, one vector form with 9 paths in its place; the engine's own placement and size of the image decide where the chart appears.
* pdf.js opens the result; the original text is unchanged; stamp text is on both pages. (A visual check in Chrome was not possible: the browser tool froze.)

What this opens: stamps and watermarks with any text, vector charts and QR codes that stay sharp, page numbering outside the engine, merging, later PDF/A-style
metadata. What it does not give: custom fonts (that would need a TrueType parser and glyph widths in Apex), or layout (positions of text are not known to the caller).

## Files
`spike1_fontface.apex`, `spike1b_fontface.apex`, `zzFontSpike.page(-meta.xml)` (Visualforce comparison page, deploy to a dev org only), `spike2_css.apex`, `analyze_css.mjs`,
`spike3_postprocess.apex`, `verify_postprocess.mjs`. Record and file ids (Account, ContentVersion) are those of the dev org. The font file is not committed
(`LiberationSans-Regular.ttf` is in `pdfjs-dist/standard_fonts`).

## Spike 5: font product readiness (2026-12-16)
Scratch org `dxtemplates-canvas-30d` (namespace DxCPQ). Throwaway class `ZZFontSpike5` (`spike5_ZZFontSpike5.cls`, `spike5_ZZFontSpike5Test.cls`) rendered everything from inside a class, as the packaged code would.
Fonts were Files uploaded with `sf data create file`: Liberation Sans (SIL OFL) for the functional tests; Arial, Times, Segoe UI, Malgun Gothic (13.5 MB), SimSun-B (21.9 MB) and a TTC as throwaway **measurement inputs only** (not committed, deleted afterwards).
Scripts: `spike5_1_faces.apex` (tests 1, 3, 4), `spike5_2_size.apex`, `spike5_3_big.apex`, `spike5_3b_async.apex` (test 2), `spike5_4_formats.apex` (tests 6, 7; one case per run), `spike5_0_probe.apex`, `inspect_pdf.mjs` (counts `/FontFile2`, `/BaseFont`, italic angle, skewed text matrices), `readFontName.mjs` (test 7).

| # | Test | Result and numbers | Verdict |
|---|---|---|---|
| 1 | Four faces (regular, bold, italic, bold italic), one `@font-face` each | PDF holds 4 embedded font programs: `LiberationSans`, `-Bold`, `-Italic`, `-BoldItalic` (italic angle -12 in the descriptors). No skewed text matrix, so the italic is the real face, not a faux slant. With italic and bold-italic not declared, only 2 programs are embedded and the italic text prints upright (regular/bold). | works |
| 2a | Size and time, same one-page document | 0 fonts: 1.5 KB, 6-9 ms CPU. 1 face: 16.6 KB, 14 ms. 3 faces: 30.9 KB, 16 ms. 4 faces: 36.9 KB, 16 ms. 6 declared (5 used): 55.5 KB, 24 ms CPU (wall time 0.2 s for 1 face, 0.6 s for 3-4, 1.4 s for 6; the wall time is the engine fetching the files). | works |
| 2b | Large fonts | Malgun Gothic 13.5 MB: PDF 27.6 KB (only used glyphs are embedded), 35-49 ms CPU, 0.5-0.7 s wall. Malgun regular + bold (26 MB together): 58 KB, 63 ms, 0.75 s. SimSun-B 21.9 MB: 34.6 KB, 46 ms, 0.5 s. Apex heap grows by about 30 bytes in every case (the engine reads the font outside the Apex heap), so the 6 MB / 12 MB heap limits do not apply to the font. Same result in a Queueable (async): 58 KB, 55 ms, 0.9 s. No failure up to 22 MB per file, 26 MB per render. | works (no limit hit) |
| 3 | Only used faces are embedded | Four faces declared, text uses regular only: **1** program embedded (9.6 KB), same as declaring regular only. Same face declared twice: 1 program (no duplicate). Face used in many paragraphs: 1 program. | works: embedding is automatic per used face, so the product can declare all faces |
| 4 | Packaged-code case | All runs above ran inside the class `ZZFontSpike5` in a namespaced org, synchronously and in a Queueable, with the File route (`/sfc/servlet.shepherd/version/download/<id>?font.ttf`). | works (closest simulation) |
| 5a | Other user, font as a File | Standard User `ZZRestricted` (existing) cannot see a File the admin uploaded privately (SOQL count 0); `Blob.toPdf` then **fails hard**: "Error accessing PDF resource" (not catchable by try/catch). | fails unless the File is visible to the user |
| 5b | Other user, static resource | `/resource/<name>?font.ttf` as `ZZRestricted`: font embedded, no per-user sharing needed. | works |
| 6 | OTF/CFF, TTC, WOFF | **WOFF** (real, built from Liberation) and **TTC** (MS Gothic): silent fallback, no error, no font embedded (default Times). **OTF**: only a fake (TTF with an `OTTO` header, no real CFF font was available offline): the whole `Blob.toPdf` fails, "PDF generation failed. Check the page markup is valid." (not catchable). A real CFF font was not tested. | fails (rejected at upload) |
| 7 | Family name | The font is found by its **own internal family name, name ID 1** (legacy family): case matters (`liberation sans` embeds nothing); an alias in both `@font-face` and use embeds nothing; **declaring an alias but using the real name works**; declaring the real name but using the alias does not. Arial Narrow (ID 1 = "Arial Narrow", ID 16 = "Arial"): CSS `Arial Narrow` embeds, CSS `Arial` does not. So read **ID 1** for the CSS name (`cssFamily` in `readFontName.mjs`), ID 2 / OS/2 weight and `head.macStyle` for style. | works with limits |
| extra | Missing or no-access font address (unknown resource, bogus File id) | Same hard, uncatchable failure "Error accessing PDF resource". A File that is not a font (a PDF) gives silent fallback. | the product must check before use |

### Recommendation for the product
* **Faces:** allow regular, bold, italic, bold italic per family (one File per face); declare every uploaded face of the chosen family and let the engine embed only the used ones. Other weights (light, semibold) are separate families by name ID 1 and are used by that name.
* **Format:** TrueType `.ttf` with a `glyf` table only. Reject `.otf`, `.ttc`, `.woff`, `.woff2` at upload with a clear message (the engine falls back silently or fails the whole PDF). Also reject files whose `OS/2 fsType` forbids embedding (`readFontName.mjs` returns `embeddingAllowed`) and show the licence reminder.
* **Name reader:** use `readFontName.mjs` logic at upload (JS, no dependency) and store `cssFamily` (name ID 1), subfamily, weight, bold/italic flags; build the `@font-face` from those, never from a user-typed name.
* **Size:** no limit was reached at 22 MB per file and 26 MB per render; Apex heap is not affected. Recommended caps: **10 MB per file** (keeps CJK fonts like Malgun at 13 MB out, or raise to 25 MB if CJK is wanted), **6 faces per template**, and a warning above 5 MB because wall time per render grows with the files fetched (about 0.3 s per face, plus 0.2 s per MB measured loosely).
* **Storage:** prefer **static resource** if the package can ship or create it (works for every user with no sharing); Files only if the product makes the File visible to every user who generates documents (library shared with all users, or the guest/community profile), and **always check before rendering**: query the ContentVersion id with the running user's sharing (and the static resource by name) and drop the `@font-face` if it is not readable, because an unreadable font kills the whole PDF without a catchable error.
* **Fallback:** keep the normal fonts in the `font-family` list after the custom one so text still prints when a face is dropped.

### Not verified (needs the owner)
* A real install of the managed package in a subscriber org (only the namespaced scratch org was available).
* Files shared through a library or `ContentDocumentLink` to the user, Customer Community and Guest users (no such user exists; sharing was not changed). The owner must provide a community user and decide how fonts are shared.
* A genuine OpenType/CFF `.otf` file (the OTF test used a TTF with an `OTTO` header).
* Visual check in a PDF viewer (checks were on the PDF bytes: embedded programs, names, italic angle, no skew).
* Font licences: which uploaded fonts the customer may embed (the `fsType` flag is a hint, not legal advice).
* Fonts above 22 MB per file and PDF/A or tagged-PDF interaction with the new engine (see the open tagged-PDF item).
