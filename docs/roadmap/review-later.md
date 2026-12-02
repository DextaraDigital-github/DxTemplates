# To review later

Items the owner asked to keep on a list and look at later. Add new ones at the top; move an item to "Closed" with the date and the reason when it is settled.

## Open

### RL-12: First page body starts under the normal header when the first page header height differs (raised 2026-12-02)

- `DisplayPDFController` (constructor, about line 450) always sets the first page top margin to the **first page header height** (`marginFirstHeightValue = firstPageHeight`), also when "Unique First Page Header" is not ticked and page 1 prints the normal header in the **normal** height box. With normal 60 px and first 20 px (the same template) the page 1 text starts at 48 px, inside the 60 px header band, 40 px higher than the text on later pages would start. Measured with a pin: section top 12.7 mm in the PDF against 23 mm on the canvas; with both heights set to 60 px the PDF and the canvas agree (37.3 mm).
- Proposed fix (one line plus tests): without a unique first page header use the normal margin for page 1. It changes where page 1 text starts for templates whose two heights differ (today it can overlap the header). **Owner decision needed.**

### RL-9: Section editors loop forever for a template that was active (raised 2026-12-02, kept open by the owner)

- **Found in the canvas popup** (Edge and Chrome froze when the text editor opened on an activated template). Cause in the existing code: `templateContentDetails.renderedCallback` (and `templateTableDetails`) call `handleActivateTemplate(true, ...)` on every render while `documenttemplaterecord.DxCPQ__Previously_Active__c` is true; that call runs `handleRuleWrapperMaking()`, which assigns a new `fieldWrapper` array, which renders again.
- **Canvas:** fixed in `dxcSectionEditor` (it passes the flag as false and locks the editor once by the call). Jest test added; **browser re-test passed 2026-12-02 (Edge)**.
- **Current designer:** the same editors are used with the real flag, so it may have the same loop. Not tried. **Owner decision 2026-12-02: fix it.** Checked in the browser: it does NOT freeze in the current designer (no long tasks, no DOM changes over 3 s). G7 (Gemini) hardened both editors anyway: they lock once per record+section+object instead of on every render (Jest 351 passed, designer re-checked). The canvas keeps its own workaround; it can be removed later.
- **Open items agreed 2026-12-02 (owner: track, do later):**
  - Footer "Border Weight" in the page settings cannot be changed (handler lower-cases the field name). Future discussion.
  - Flow pick can only be tested in a non-namespaced org (installed package). Test later.
  - Translations (3 dialogs), template list / new / import-export, runtime PDF through the real generation paths (Flow, API, chained). Do later.
  - See `docs/testing/canvas-ui-test-log.md`.

### RL-6: Features left out of the first canvas version (raised 2026-12-01, low priority)

- e-signature; placing fields on an uploaded PDF; AI that builds a template from a PDF; Word or Excel output.
- Decision (owner): out for now, kept as an open item. See `canvas-requirements.md`.

### RL-5: Browser test of the PDF engine switch (raised 2026-11-25, parked by the owner 2026-12-01)

- **What is missing:** the owner asked for a test from the browser in an org with the installed package: change the switch in Setup, run the Flow, open the PDF.
- **Why it is not done:** the Claude in Chrome extension was refused on `*.salesforce-setup.com` (Setup) and `*.vf.force.com` (where the screen Flow runs); page text and screenshots could not be read. The Flow launch left no PDF and the reason could not be seen, so **the test Flow itself is unproven**.
- **What was verified instead:** in package 0.23.0-5, switch off and on (changed through the Metadata API) with the real Flow action called from Apex: same sizes and page boxes, no fallback logged (`docs/architecture/pdf-engine-switch.md`).
- **To resume:** allow the two domains in `chrome://extensions` (site access of Claude in Chrome), keep the Chrome window in front, then run `/flow/ZZ_Generate_PDF?recordId=<Account Id>&docName=<name>` in `dxtemplates-2gp-e-30d` (Flow source: `docs/tools/org-seed/zzpack`; its template Id is that org's). The switch was left **on** in that org. Scratch orgs expire 30 days after creation (this one on 2026-12-24).

### RL-4: Which translations apply when the record has no language? (raised 2026-10-31, discuss at the end)

- **Code:** `MergeFieldsClass.mergefieldsMethod` / `resolveLocale`. When the record has no language value the code ALWAYS uses the `en_US` translations (a leftover `if (locale != null) locale = 'en_US'` overrides the user's own language). The translation dialog opens in the user's own language, so a French user's translations are entered but never applied to the PDF unless the record has a language.
- **Question for the owner:** should the language of the user generating the PDF apply instead of `en_US`? (Behaviour change for customers who rely on `en_US` today.)
- Details: `docs/testing/translations-ui-test-log.md`, U-T1.

### RL-3: The language field named by the translation setting does not exist (raised 2026-10-31, discuss at the end)

- **Code:** custom metadata `Document_Translation.Account_Language_Field` names `DxCPQ__Document_Language__c` on Account. That field is not in the package source or in this org, so `LanguageTranslatorClass.getLanguageSelected` fails its query (caught) on every merge and returns null.
- **Question for the owner:** ship the field with the package, or document that customers create it, or remove the default metadata record?
- Details: `docs/testing/translations-ui-test-log.md`, U-T2.

### RL-2: Do customers see stale component code after a package upgrade? (raised 2026-10-31)

- **Why it matters:** RL-1 showed that this org's browsers keep component code for a year under an address (`_uid=LATEST&_cl=<ccv>`) that did NOT change through eight deploys. In a customer org the `ccv` presumably changes when the package is upgraded, but that is not verified. If it did not, users would keep running the old component until their browser cache is cleared.
- **How to check:** install version N of the package in a second org, open a page that uses a component (note the `ccv` value in the page source and a visible marker), upgrade to version N+1 with a visible change, reload plainly, and see whether the change shows and whether `ccv` changed.
- **Not done:** it needs a package version and a target org.

### Smaller unexplained points from the RL-1 investigation

- Why `ccv` never changed in this org after a deploy (the platform's rule is not documented; a web search found nothing).
- Why a plain reload showed new code in two early cases (the browser probably had no cached entry then, for example after eviction or a refresh from another tab).
- One hard reload out of four did not fetch the new code (the explanation in the playbook is a hypothesis).

## Other lists that wait for the UI discussion

The "Observations for the UI discussion" tables in `docs/testing/table-ui-test-log.md`, `context-ui-test-log.md`, `related-objects-ui-test-log.md` and `clause-ui-test-log.md` hold design questions (not defects) that are waiting for the owner.

## Closed

### RL-10: Unique first page header with all pages does not print the first-page cell (raised and closed 2026-12-02)

- **Root cause:** Blob.toPdf caches an image by its URL and reuses the size of the first use, so the same file at two sizes in one document (normal header cell and first page cell; also header and body, header and footer) printed at the first size. Proven by changing only the first-page cell URL (`?v=2`).
- **Fix (G6b):** `DisplayPDFController.makeRepeatedImageUrlsUnique` gives later uses of the same Salesforce-hosted image URL a unique `?dxi=N` (header, first page header, footer and body); external and data URLs are untouched. Apex tests 67 of 67; six header combinations checked in the real PDF (`docs/tools/header-modes-pdf-check.ps1`).
- Not applied (noted by Gemini, unverified): the missing space in `@page:first` in one watermark branch of `renderAsPdfLWC.page`; the left and right landscape header styles look swapped in the constructor. Both look harmless today.

### RL-1: Browser serves the old component after a deploy (raised and closed 2026-10-31)

- **Root cause:** the browser's HTTP cache. Component code is requested at an address that does not change with the code and is answered with `Cache-Control: private, max-age=31536000, immutable`; the browser never rechecks it. The server serves new code about 5 seconds after a deploy. The Session Setting for persistent browser caching is not involved (it was already off).
- **Fix:** a deterministic recipe and tool. `docs/tools/refresh-cached-component-code.js` refreshes the cached code, then one plain reload runs the new code (tested with a control under the same conditions that showed the old code). `docs/tools/deploy-and-verify.ps1` first proves that the org holds the code. Steps and measurements: `docs/testing/browser-testing-playbook.md`.
- **Not a product defect:** it concerns how fresh code shows up in a browser, not what is deployed. RL-2 holds the one product-side question.
