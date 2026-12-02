# Canvas UI round (owner request 2026-12-02, evening)

Goal: use the screen better, make everything icon-driven with hover texts, remove the right panel, make editing a section comfortable, and make page size and orientation a real part of the template.

| Task | What | Decision / notes |
|---|---|---|
| U1 | **Icons and hover texts**: left panel (Text block, Pinned item, Add section as icons in one row, Outline moves up), top bar (Content/List, zoom, Fit width, Full screen, Preview PDF as icons), remove the "Proof of concept" note; a hover text (`title`) on **every** icon-only control in the canvas and in the existing builder | owner decision |
| U2 | **Remove the right panel**: block actions move onto the on-canvas toolbar (Edit and Hide from preview added to up, down, filter, delete); a selected pinned item gets its own floating toolbar with property popovers (image, text, pinned to, size); the Template tab becomes a **Template details dialog** opened from an icon in the top bar (like the previous builder) | owner decision; the page area then uses the full width |
| U3 | **Section editor as an in-page view instead of a popup**: "Edit section" replaces the page area by the editor (breadcrumb "Template > Section", Back icon, the editor fills the height, no scrolling inside a small popup); header and footer editors the same | my proposal (the owner asked for a better way, did not name one): the popup is limited in height; an in-page view gives the editor the whole builder area, the old editors are reused unchanged |
| U4 | **Page size and orientation on the template**: presets A3, A4, A5, B4, B5, Letter, Legal, Ledger plus Portrait / Landscape, saved in the template page properties, used by the canvas sheet, the preview and the PDF; an explicit Flow or API value still wins, otherwise the template value, otherwise A4 portrait | market practice: a template property, one size for all pages; custom sizes are not offered (the engine takes the preset names) |

## Page size and orientation: how others handle it (public documentation I could verify)
- ONLYOFFICE: preset sizes (A4, A5, A3, US Letter) or custom, orientation as a separate setting, default portrait.
- Pyramid Analytics Publish Pro: A4, A3, A5 and Letter presets, orientation as a separate control, applies to every page of the publication.
- Mendix document templates: the page format is a property of the template (for example A4 portrait, A5 landscape) with custom width and height as an option.
- Apple Pages: one orientation per document (no mixed portrait and landscape pages).
- Not verified: PandaDoc, Conga, Nintex, DocuSign (no public page found); Word-based tools take it from the Word file.

Conclusion: size and orientation belong to the **template** with presets and a separate orientation, one value for all pages. Mixed orientation inside one document is out of scope (the PDF engine prints one page size).

## Order
U1, U2, U3, U4, each built by Gemini from its task file, deployed and verified by me in the browser (and the real PDF for U4). Existing Jest, Apex and PDF checks must stay green.
