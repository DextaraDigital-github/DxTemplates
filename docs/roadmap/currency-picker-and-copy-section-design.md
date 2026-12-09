# Design Proposal: Currency Symbol Picker & Copy Section to Another Template

**Status:** Draft for Owner Approval  
**Target:** DxTemplates (`DxCPQ`) — Classic Builder (`force-app/`) & Canvas Designer (`canvas/`)  
**Scope:** Design specification only (no implementation code in this change)

---

## Executive Summary

This document proposes two authoring enhancements for DxTemplates:

1. **Part A — Currency Symbol Picker in Text Editors:** A searchable toolbar popover allowing authors to insert verified PDF-printable currency symbols without memorising Unicode code points or copy-pasting from external tools. Every symbol offered is backed by either built-in PDF fonts (`$`, `¢`, `£`, `¥`, `€`) or the `DxCurrencyFonts` static resource added in Task 1.
2. **Part B — Copy Section to Another Template:** A workflow and modal allowing authors to copy one or more sections (content, canvas layout, visibility/filter rules, clause links, and matching translations) into another template, with explicit collision naming, read-only guardrails for active/previously active templates, cross-object merge-field warnings, and rollback/undo semantics.

---

## Part A: Currency Symbol Picker in the Text Editor

### 1. Toolbar Placement

The picker sits as an icon button in the rich-text toolbar immediately adjacent to existing custom insertion tools (`Add Merge Field`, `Add Image`, `Add Link`), keeping all insertion actions grouped together.

**Rich-Text Toolbar Layout (`templateContentDetails`, `templateHeaderType`, `templateFooterType`):**

```text
+-----------------------------------------------------------------------------------+
| [Font v] [Size v] | [B] [I] [U] [S] | [List] [Align] | [Link] [Image] [{!} Field] |
|                                                                      [ ₹ Currency ] |
+-----------------------------------------------------------------------------------+
```

For `lightning-input-rich-text`-based editors, this uses a `<lightning-rich-text-toolbar-button>` (using a currency symbol label/icon such as `₹`/`utility:currency` with `alternative-text="Insert currency symbol"` and `title="Insert currency symbol (Ctrl+Shift+C)"`).

**Table Editor (`dxcTableEditor`) Toolbar Layout:**

```text
+-------------------------------------------------------------------------+
| [B] [I] [U] | [Align] | [Merge Field] [Currency ₹] [Image] [Section ##] |
+-------------------------------------------------------------------------+
```

In `dxcTableEditor`, it sits alongside `c-dxc-icon-button[data-action="merge-field"]` as `c-dxc-icon-button[data-action="currency"]`, reusing the existing caret/selection save-and-restore helper already used for merge fields and section links.

---

### 2. Popup Layout & Behaviour

Clicking the Currency toolbar button opens an anchored SLDS popover (or compact dropdown panel) positioned directly beneath the button, closing automatically on selection, outside click, or `Escape`. Focus moves straight to the search input on open.

```text
+-------------------------------------------------------+
| Insert Currency Symbol                            [X] |
+-------------------------------------------------------+
| [ Search by name or code (e.g. INR, rupee, 20B9)    ] |
+-------------------------------------------------------+
| ORG ACTIVE CURRENCIES (Multicurrency Org)             |
| +----------+ +----------+ +----------+ +----------+   |
| | INR  ₹   | | USD  $   | | EUR  €   | | GBP  £   |   |
| +----------+ +----------+ +----------+ +----------+   |
+-------------------------------------------------------+
| COMMON CURRENCIES                                     |
| +----------+ +----------+ +----------+ +----------+   |
| | USD  $   | | EUR  €   | | GBP  £   | | JPY  ¥   |   |
| +----------+ +----------+ +----------+ +----------+   |
| +----------+ +----------+ +----------+ +----------+   |
| | INR  ₹   | | CHF  Fr  | | TRY  ₺   | | RUB  ₽   |   |
| +----------+ +----------+ +----------+ +----------+   |
+-------------------------------------------------------+
| ALL SUPPORTED SYMBOLS (40+)                           |
| [฿ THB] [₩ KRW] [₫ VND] [₦ NGN] [₴ UAH] [₪ ILS] ...  |
| [₱ PHP] [₡ CRC] [₲ PYG] [₵ GHS] [₸ KZT] [₿ BTC] ...  |
| [֏ AMD] [؋ AFN] [৳ BDT] [៛ KHR] [﷼ SAR/IRR]     ...  |
+-------------------------------------------------------+
| Hovering button shows full tooltip:                   |
| "Indian Rupee (INR) — U+20B9 · Supported in PDF"      |
+-------------------------------------------------------+
```

**Filtered Search State (e.g. typing `"INR"` or `"rupee"`):**

```text
+-------------------------------------------------------+
| Insert Currency Symbol                            [X] |
+-------------------------------------------------------+
| [ rupee                                         [x] ] |
+-------------------------------------------------------+
| MATCHING SYMBOLS (4)                                  |
| +-----------------------+ +-------------------------+ |
| | ₹  INR · Indian Rupee | | ₨  PKR/LKR/NPR · Rupee  | |
| +-----------------------+ +-------------------------+ |
| +-----------------------+ +-------------------------+ |
| | ৳  BDT · Taka / Rupee | | ৲  Bengali Rupee Mark   | |
| +-----------------------+ +-------------------------+ |
| Press Enter to insert first match, Arrows to move     |
+-------------------------------------------------------+
```

#### Catalog & PDF Guarantee
All symbols in the picker come from a static metadata module (no external API call) curated to match code points proven printable by the PDF engine:
- **Built-in PDF fonts:** `$` (`U+0024`), `¢` (`U+00A2`), `£` (`U+00A3`), `¥` (`U+00A5`), `€` (`U+20AC`).
- **`DxCurrencyFonts` static resource:** `U+20A0..U+20C0` (`Noto Sans`), `฿` (`U+0E3F`, `Noto Sans Thai`), `៛` (`U+17DB`, `Noto Sans Khmer`), `؋`/`﷼` (`U+060B`, `U+FDFC`, `Noto Sans Arabic`), `৲`/`৳` (`U+09F2`, `U+09F3`, `Noto Sans Bengali`), and `֏` (`U+058F`, `Noto Sans Armenian`).

*(Note: symbols outside those ranges—such as Korean Won `₩` `U+20A9`? `U+20A9` IS in `U+20A0..U+20C0`, whereas e.g. `CHF` or Latin digraphs like `kr`/`Rp` use plain ASCII Latin already supported natively. Only code points verified in the built-in fonts or `DxCurrencyFonts` should be listed.)*

#### Search Indexing
Each entry carries:
- `symbol` (e.g. `'₹'`)
- `isoCodes` (e.g. `['INR']`)
- `names` (e.g. `['Indian Rupee', 'Rupee']`)
- `keywords` (e.g. `['india', 'inr', 'rs']`)
- `codePoint` (e.g. `'U+20B9'`)

Case-insensitive substring matching matches against `symbol`, `isoCodes`, `names`, `keywords`, and hex `codePoint` (`20B9`). When a search query is active, the categorized sections collapse into a single flat **Matching Symbols** list (capped visually cleanly with scroll) so the user reaches results immediately.

---

### 3. Org Active Currencies (Multicurrency Orgs)

When Salesforce Multi-Currency is enabled, a lightweight `@AuraEnabled(cacheable=true)` Apex method queries active currencies:

1. Check `UserInfo.isMultiCurrencyOrganization()`. If `false`, return `{ isMultiCurrency: false, activeIsoCodes: [] }` immediately (no query).
2. If `true`, run dynamic SOQL (`Database.query`):
   ```apex
   'SELECT IsoCode, IsCorporate FROM CurrencyType WHERE IsActive = true ORDER BY IsCorporate DESC, IsoCode ASC'
   ```
   *(Dynamic SOQL is required so 2GP packaging and single-currency scratch orgs never take a compile-time metadata dependency on `CurrencyType`.)*
3. In the LWC picker:
   - Map returned `IsoCode` values (corporate currency first) to their symbol metadata entries and render them in the top **Org Active Currencies** group (and subtly badge the corporate currency with a dot or `(Corp)` in its tooltip).
   - Hide the **Org Active Currencies** section entirely on single-currency orgs so users see **Common Currencies** first.
   - Cache the Apex wire result per session (`dxApexCache` / LDS wire cache) so opening the picker is instant.

---

### 4. Hover Texts (Tooltips)

- **Toolbar button:** `Insert currency symbol`
- **Search clear button:** `Clear search`
- **Close button:** `Close currency picker`
- **Each symbol tile `title` attribute:**
  - Single-currency / general entry: `"{Name} ({ISO Code}) — {U+XXXX}"` (e.g. `"Indian Rupee (INR) — U+20B9"`, `"Euro (EUR) — U+20AC"`)
  - Corporate org currency: `"{Name} ({ISO Code}) — Org corporate currency — {U+XXXX}"`
  - Shared glyphs (e.g. `₨`): `"Rupee Sign (PKR, LKR, NPR, MUR, SCR) — U+20A8"`
- **Truncation:** Tile labels show compact `ISO + Symbol` (`INR ₹`); hover shows the full English name so localized currency names never clip.

---

### 5. Keyboard Use

1. **Opening:** Pressing `Enter`/`Space` on the focused toolbar button—or pressing `Alt+Shift+C` / `Ctrl+Shift+C` while focused inside the editor (configurable / guarded against browser/OS shortcuts; `Enter`/`Space` on toolbar button is always guaranteed)—opens the popover and focuses the search `<input>`.
2. **Typing:** Typing immediately filters symbols in place.
3. **Navigation:**
   - `ArrowDown` / `ArrowRight` / `ArrowLeft` / `ArrowUp` (and `Tab`) move the active highlight (`aria-activedescendant` or roving `tabindex`) across symbol tiles in a grid.
   - `Enter` on an active tile (or `Enter` while in the search box when results exist and a first match is highlighted) inserts that symbol at the saved caret/selection range, closes the popover, and restores focus back to the editor right after the inserted character.
   - `Escape` closes the popover without inserting and returns focus + selection to the editor.
4. **Screen Readers:** Container has `role="dialog"` / `aria-label="Insert currency symbol"`, search has `aria-label`, and symbol buttons expose `aria-label="{Name} ({ISO Code})"`.

---

### 6. Editor Coverage Matrix

| Editor / Context | Component | Gets Currency Picker? | Rationale & Integration Notes |
| --- | --- | --- | --- |
| **Canvas Text / Clause** | `dxcSectionEditor` -> `c-template-content-details` | **Yes** | Shares `c-template-content-details` rich-text toolbar; inserts via saved `Selection` range or `setRangeText`/paste fallback. |
| **Classic Text / Clause** | `force-app/.../templateContentDetails` | **Yes** | Same component (`templateContentDetails`); both Classic and Canvas get parity automatically. |
| **Header Editor** | `force-app/.../templateHeaderType` | **Yes** | Used by both Classic (`templateHeader`) and Canvas (`dxcSectionEditor` for Header band); add the same shared child popover component `c-dx-currency-picker`. |
| **Footer Editor** | `force-app/.../templateFooterType` | **Yes** | Used by both Classic (`templateFooter`) and Canvas (`dxcSectionEditor` for Footer band); shares `c-dx-currency-picker`. |
| **Canvas Table Editor** | `canvas/.../dxcTableEditor` | **Yes (recommended)** | Custom `contenteditable` cells already have a merge-field button in `.table-toolbar`; adding `c-dx-currency-picker` avoids forcing users into Text sections for price tables. |
| **Classic Table Editor** | `force-app/.../templateTableDetails` | **Optional / Phase 2** | Defer unless parity requested; classic table editing uses separate row/cell inputs. |
| **Canvas Inline Click-to-Type Text** | `canvas/.../dxcCanvas` (`textarea` / inline block) | **Phase 2 / Via Properties or OS** | Inline canvas mode has no rich-text toolbar (`dxcSectionEditor` provides the full toolbar). Could optionally add a small currency icon beside inline edit toolbar if adopted. |

> **Architecture note:** Extract a single reusable `<c-dx-currency-picker>` LWC (`force-app/main/default/lwc/dxCurrencyPicker`) containing the catalog, search UI, keyboard handler, and `@wire` to `getActiveCurrencies()`. All rich-text toolbars (`templateContentDetails`, `templateHeaderType`, `templateFooterType`, and `dxcTableEditor`) simply host `<c-dx-currency-picker>` and handle `onselect={handleInsertCurrencySymbol}`.

---

## Part B: Copy Section to Another Template

### 1. Relation to Reusable Clauses (`Document_Clause__c`)

DxTemplates already supports **Reusable Clauses** (`DxCPQ__Document_Clause__c`):
- A **Clause** holds centrally managed rich-text content that can be attached to multiple templates via `Document_Template_Section__c.Document_Clause__c` (`Type__c = 'Clause'`).
- Reusable Clauses are ideal for standardized legal boilerplate (e.g., Terms & Conditions) meant to live in one place as a text clause.
- **Copy Section to Another Template** complements Clauses rather than replacing them:
  1. **Works for all section types:** Users frequently want to reuse complex **Tables** (e.g. Quote Line Item pricing grids with custom column widths, repeated child-object bindings `dxTableV1`, cell styling, and filters), **Related Objects**, **Headers**, **Footers**, **Spaces**, or **Context (Text)** sections—none of which can be stored as a `Document_Clause__c`.
  2. **Copies metadata beyond body HTML:** Section layout coordinates (`Layout_Details__c`), page-break settings (`New_Page__c`), visibility/filtering rules (`Section_Visibility_Rule__c`, `ruleId__c`), `Section_Details__c`, and `Translator__c` entries are template-section-level data not carried by a Clause.
  3. **Creates an independent copy (snapshot/fork):** Editing the copied section in Template B never alters Template A (unless it is a `Clause` section whose `Document_Clause__c` link is preserved; see §4 below).

---

### 2. Where the Action Lives

In the Canvas Designer (`dxcCanvas`), two natural entry points minimize discovery friction and share the same modal (`c-dxc-copy-section-modal`):

1. **Per-Section Action (Canvas & List View):**
   - Block floating corner toolbar (`.block-toolbar`) & List View row actions (`.list-actions`): add a `"Copy to template"` icon button (`utility:copy`, tooltip `"Copy section to another template"`).
   - Opens the modal with that section pre-checked.
2. **Template-Level Bulk Action (Outline / Actions Menu / List Header):**
   - A `"Copy sections..."` action in the Outline panel toolbar (or List View header / Template Details actions) opens the same modal with all flow/band sections listed and none pre-checked, enabling multi-section copying in one operation.

*(Classic builder in `force-app/` can reuse the same backend Apex service later if desired, without changing Classic UI in the first phase.)*

---

### 3. Modal Window UI (Target Template Picker & Section Checkboxes)

```text
+-------------------------------------------------------------------------+
| Copy sections to another template                                   [X] |
+-------------------------------------------------------------------------+
| Source: Quote Proposal (v2) · Opportunity                               |
|                                                                         |
| Target template *                                                       |
| +---------------------------------------------------------------------+ |
| | [ Search or choose target template...                           v ] | |
| +---------------------------------------------------------------------+ |
| (Warning banner if chosen target is Active / Previously Active:         |
|  "![!] Quote Proposal v1 is active/locked and read-only. Create a new   |
|        draft version first or pick an editable draft template.")        |
|                                                                         |
| (Info/Warning banner if target has different object, e.g. Account:      |
|  "![!] Source uses Opportunity, target uses Account. 2 selected         |
|        sections contain record merge fields or child relationships      |
|        that may need updating after copying.")                          |
|                                                                         |
| Sections to copy:  [Select all] [Clear]                 (2 selected)    |
| +---------------------------------------------------------------------+ |
| | [x] Pricing Summary       [Table]   [!] Has Opportunity merge/list  | |
| | [x] Validity Terms        [Clause]  Links clause: Standard Terms    | |
| | [ ] Header                [Header]  (!) Will overwrite/coexist note | |
| | [ ] Intro Greeting        [Text]                                    | |
| | [ ] Spacer                [Space]                                   | |
| +---------------------------------------------------------------------+ |
|                                                                         |
| Position in target:  (o) Append to end   ( ) Insert after existing ...  |
|                                                                         |
+-------------------------------------------------------------------------+
|                                           [ Cancel ]  [ Copy (2) ]      |
+-------------------------------------------------------------------------+
```

**Target Template Picker Details:**
- Displays `"(v{version}) {Name} · {RelatedTo} · {Status}"` (with full-name `title` tooltip).
- Filters/excludes or visually tags locked templates (see §6).
- Allows selecting the **current template** too if duplicating a section in place? Prefer excluding the current template from *"Copy to another template"* (or keeping existing in-template duplicate separate) so intent stays unambiguous—noted as Open Question #1.

---

### 4. What Is Copied (Field & Related Record Mapping)

When copying each checked `Document_Template_Section__c` (`src`) to target `Document_Template__c` (`targetId`), Apex executes cleanly inside a `Database.setSavepoint()` transaction:

| Aspect | Behaviour During Copy |
| --- | --- |
| **Core Fields** | `Name` (after collision resolution, see §5), `Type__c`, `Section_Content__c`, `Header_Content__c`, `Section_Details__c`, `New_Page__c`, `IsActive__c`. |
| **Sequence (`Sequence__c`)** | Assigned sequentially after target's existing flow sections (max flow `Sequence__c + 1`), keeping `Header` (`-1`) and `Footer` (`99`) semantics intact. |
| **Canvas Layout (`Layout_Details__c`)** | Copied so inline/text-block styles or pin geometry remain intact. **Exception:** if a copied block was a pinned item attached to a specific *source* `blockKey` (`attach: 'section'`), rebase `attach` to `'page'` or drop stale `blockKey` reference if the anchor block wasn't copied in the same batch! |
| **Visibility & Filter Rules** | Deep-cloned using existing `RelatedObjectsClass.cloneRulesFromParentTemplate(...)`: clones both `ruleId__c` (Related Object filter) and `Section_Visibility_Rule__c` (`'Section Visibility Rule'`), creating independent `Rule__c` + `Rule_Condition__c` children on the target copy rather than sharing rule IDs with source. |
| **Reusable Clause Link (`Document_Clause__c`)** | Preserved (`dst.Document_Clause__c = src.Document_Clause__c`) alongside `Section_Content__c` snapshot. Template B now points to the same reusable Clause record (same as `SaveDocumentTemplate.cloneDocumentTemplate` line 106). Users are shown `"Links clause: <Clause Name>"` in the checklist so this link is transparent. |
| **Translations (`Translator__c`)** | Target template's existing `Translator__c` records are queried by `(Language__c, Field_Value__c)`. For every exact label/text token extracted from the copied sections' translatable phrases that exists in source `Translator__c` records and is **missing** in target for that `(Language__c, Field_Value__c)`, insert a matching `Translator__c` row on `targetId`. Existing target translations are **never overwritten**. |
| **Images / ContentVersions** | `<img src="/sfc/servlet.shepherd/version/download/...">` references inside `Section_Content__c` and `Resized_Images_Data__c` point to org `ContentVersion` records accessible by URL; references are copied intact (no duplicate `ContentVersion` files needed, consistent with `cloneDocumentTemplate`). |

---

### 5. Name Collision Handling in Target Template

Canvas table section embedding (`##SectionName##`) and outline navigation rely on recognizable section names. Before inserting, Apex fetches existing section `Name`s in `targetId` (case-insensitive set, preserving exact lookup).

**Rule:**
- If `"Pricing Summary"` does **not** exist in target -> keep `"Pricing Summary"`.
- If `"Pricing Summary"` already exists -> append `" (Copy)"` -> `"Pricing Summary (Copy)"`.
- If `"Pricing Summary (Copy)"` also exists -> append numbered suffix `" (Copy 2)"`, `" (Copy 3)"`, etc.
- Enforce Salesforce's **80-character `Name` limit**: if `base + suffix` exceeds 80 chars, truncate `base` to `80 - suffix.length` cleanly so insert never fails with `STRING_TOO_LONG`.
- **Table `##SectionName##` embeds:** If a batch copies both `"Prices"` (renamed to `"Prices (Copy)"`) and an outer section referencing `##Prices##`, show a post-copy toast/summary note if any copied section had to be renamed (or automatically rewrite `##OldName##` -> `##NewName##` within the same copy batch and inform the user).
- **Headers & Footers:** Templates expect at most one `Header` and one `Footer` section. If the user selects `Header` or `Footer` and target already has one, either disable with explanation `"Target already has a Header"`, OR prompt `"Replace existing Header / Skip"`—recommended: show an explicit **Skip vs Replace** choice when copying Header/Footer.

---

### 6. Active / Previously Active (Locked, Read-Only) Target Templates

In DxTemplates (`DxcCanvasController.getCanvas`), any template where `IsActive__c == true || Previously_Active__c == true` is **locked and read-only** (editing requires creating a new Draft version via **Save as**).

- **Picker presentation:** Locked templates are clearly tagged in the picker (e.g. `"(v1) Quote Proposal · Opportunity (Locked — Active)"`).
- **Behaviour when selected (or disabled in picker):**
  - **Recommended:** Allow inspecting or visibly disable/grey out locked templates in the picker, **AND** if selected/submitted via API, hard-block in Apex (`AuraHandledException`: `"Target template is active or was previously active and cannot be modified. Create a new draft version first."`) AND disable the `[ Copy ]` button in the LWC while showing the warning banner + quick `"Switch to latest draft"` helper if a draft version of the same template family exists!
- **Why never silently create a new version?** Silently creating a new `v(N+1)` template behind the user's back would violate explicit versioning expectations and alter template families unexpectedly. Prompting/offering a link to create a draft via Save As (or picking an existing Draft) keeps versioning explicit.

---

### 7. Cross-Object Record Merge Fields (`Related_To_Type__c` Mismatch)

Templates are bound to a Salesforce object (`Document_Template__c.Related_To_Type__c`, e.g., `Opportunity` vs `Account`).

1. **Before Copy (Live Preview Warning in Modal):**
   - Compare `sourceTemplate.relatedTo` vs `targetTemplate.relatedTo`.
   - When they differ, client/server helper scans selected sections for:
     - Top-level merge fields: regex `\{!([A-Za-z0-9_]+)\.` where token != source/target or does not start with `targetTemplate.relatedTo + '.'` (also flagging `{!SourceObject.*}` tokens).
     - `Related Objects` child relationships (`Section_Details__c` `dxTableV1.repeat.relationship` or `Selected_Object__c`) whose child relationship is validated against `targetTemplate.relatedTo`'s `ChildRelationships`.
     - Visibility rules (`Section_Visibility_Rule__r`) referencing `sourceTemplate.relatedTo` fields.
   - Modal badges each affected row (`[!] Uses Opportunity fields/rules`) and displays a non-blocking warning banner explaining that the section will still copy, **no fields will be silently deleted**, and mismatched merge fields will render blank/fail validation until re-mapped in the target template.
2. **During Copy (Preserve Raw Content, Optional Rule Flag):**
   - **Content (`Section_Content__c`)** is copied **verbatim**—never strip `{!Opportunity.Amount}` automatically because the author may intentionally adapt `{!Opportunity.Amount}` -> `{!Account.AnnualRevenue}` or use cross-object relationship syntax (`{!Contract.Account.Name}`).
   - **Rule mismatch safety:** If `RelatedObjectsClass` rule fields reference invalid fields on the target object, either copy the rule with a warning or skip cloning incompatible rule (Open Question #2 below—recommended: clone `Section_Visibility_Rule__c` / `ruleId__c` only if `relatedTo` matches, or skip rules when `source.relatedTo != target.relatedTo` and clearly report `"Visibility/filter rules skipped because target object differs"` so broken SOQL queries at PDF generation time are impossible!).
3. **Post-Copy Toast & Summary:**
   - Toast message on completion: `"Copied 2 sections to 'Account Brief' (2 sections contain Opportunity merge fields — open target template to review)."` with an optional `"Open target"` action.

---

### 8. Undo Semantics

Copying sections mutates a **saved target template** on the server (typically a *different* template than the one currently loaded in Canvas), so it differs from local in-memory canvas drag/reordering:

1. **Confirmation / Toast Undo (Primary Mechanism):**
   - After `copySectionsToTemplate` succeeds, the server returns the list of newly created `Document_Template_Section__c` IDs (plus created `Rule__c` IDs and `Translator__c` IDs if added solely by this copy).
   - Canvas displays an action toast / status banner for 8–10 seconds:
     `"Copied 'Pricing Summary', 'Validity Terms' to 'Quote Proposal (Draft)'. [Undo]"`
   - Clicking **Undo** invokes a companion Apex rollback method (`undoCopiedSections(templateId, createdSectionIds, createdRuleIds, createdTranslationIds)`), which verifies the target template is still editable (not activated in the interim) and deletes the created records atomically.
2. **If Target == Current Open Template (if allowed):**
   - Reloads canvas state cleanly and records the inserted section IDs so undo/delete removes the newly inserted section cleanly without disturbing prior sections.
3. **If Target Was Modified or Activated After Copy:**
   - Undo fails gracefully with `"Cannot undo: target template has already been activated or sections were modified."`

---

### 9. Open Questions for Owner Sign-Off

1. **Same-template copy:** Should *"Copy to another template"* exclude the currently open template (keeping section cloning within the same template as a separate *"Duplicate section"* action), or allow targeting the same template's sections too?
2. **Rules on cross-object copy:** When `source.Related_To_Type__c != target.Related_To_Type__c`, is the owner happy with **skipping** `Section_Visibility_Rule__c` / `ruleId__c` cloning (with an explicit warning badge + post-copy message) so target PDF generation cannot hit invalid SOQL field errors?
3. **Header / Footer copy collision:** When target already has a `Header` or `Footer`, should Header/Footer rows in the copy modal be disabled, auto-skipped, or offer an explicit `"Replace existing Header/Footer"` checkbox?
4. **Table `dxcTableEditor` in Part A:** Should Task 3 Part A ship currency picker into Canvas `dxcTableEditor` in the initial PR alongside Rich Text editors (`templateContentDetails`, `templateHeaderType`, `templateFooterType`), or defer `dxcTableEditor` to a follow-up?
5. **Cross-template Translator scope:** Should copying translations copy *all* `Translator__c` rows whose `Field_Value__c` appears in the copied sections' text, or offer a `"Copy matching translations"` toggle checkbox (checked by default) inside the modal?

---

### 10. Effort Estimate per Step

| Feature | Step | Scope / Deliverables | Effort |
| --- | --- | --- | --- |
| **Part A** | A1. Symbol catalog & PDF coverage audit | Shared JS module listing symbol metadata, keywords, ISO codes, verified against built-in + `DxCurrencyFonts` | 0.5 day |
| **Part A** | A2. Multicurrency Apex service + test | Dynamic SOQL `CurrencyType` helper in controller + tests (single & multi-currency safe) | 0.5 day |
| **Part A** | A3. `<c-dx-currency-picker>` LWC + keyboard & a11y | Popover UI, search, active-org-first grouping, tooltips, arrow/Enter/Esc keyboard nav + Jest tests | 1.5 days |
| **Part A** | A4. Toolbar integration across editors | Wire into `templateContentDetails`, `templateHeaderType`, `templateFooterType`, `dxcTableEditor` + Jest tests | 1.0 day |
| **Part B** | B1. Apex `CopySectionService` + tests | Copy sections, `Layout_Details__c`, `RelatedObjectsClass` rule cloning, collision naming (`80` char safe), `Translator__c` diff copy, read-only guard, undo endpoint + Apex tests | 1.5–2.0 days |
| **Part B** | B2. Cross-object merge-field & Header/Footer scanner | Server/client inspection of `{!Object.*}` tokens and `dxTableV1.repeat.relationship` against target object metadata + tests | 0.5–1.0 day |
| **Part B** | B3. `<c-dxc-copy-section-modal>` LWC | Target template picker, locked/cross-object banners, section checkboxes, name-collision preview, undo toast + Jest tests | 1.5 days |
| **Part B** | B4. `dxcCanvas` entry points & QA | Toolbar/list/outline hooks, end-to-end scratch org verification across Draft, Active, Multi-Currency, and Cross-Object templates | 0.5–1.0 day |
| **Total** | | **Part A: ~3.5 days · Part B: ~4.0–5.5 days** | **~7.5–9.0 days** |
