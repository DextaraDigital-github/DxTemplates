# U3 Report: In-page section editor view

## Summary of changes
- **New component [`dxcSectionEditorView`](../../../canvas/main/default/lwc/dxcSectionEditorView/dxcSectionEditorView.js)**:
  - Replaces the `LightningModal` popup (`dxcSectionEditor`) with an in-page flex-column view inside `.middle`.
  - Top bar (`.editor-bar`) with a **Back** icon button (`utility:back`, `title="Back to the page"`, `alternative-text="Back to the page"`) and breadcrumb (`"<Template name> > <Section name> (<Type>)"` or `"<Template name> > New <Type> section"`).
  - Reuses `c-template-content-details`, `c-template-table-details`, `c-template-related-objects`, `c-template-header`, and `c-template-footer` unchanged with the same properties, load/init calls in `renderedCallback`, active-template lock (`handleActivateTemplate(true, relatedTo)`), and `DxCPQ__Previously_Active__c: false` workaround.
  - Emits standard custom events (`back`, `sectionsaved`, `sectiondeleted`, `dirtychange`) instead of function-property callbacks.
  - Supports switching sections while mounted via `@api` `section`/`newType` setters that reset editor state and trigger reload.
  - Styled via host flex column (`min-height: 0; flex: 1; height: 100%`) without modifying any existing editor component internals or `templateContentDetails.css`.
- **Canvas integration ([`dxcCanvas`](../../../canvas/main/default/lwc/dxcCanvas/dxcCanvas.js), [`dxcCanvas.html`](../../../canvas/main/default/lwc/dxcCanvas/dxcCanvas.html), [`dxcCanvas.css`](../../../canvas/main/default/lwc/dxcCanvas/dxcCanvas.css))**:
  - `openEditor(options)` switches the `.middle` pane to `<c-dxc-section-editor-view>` and saves `.middle.scrollTop`.
  - Toolbar Edit icon, block double-click, List view Edit / double-click, header/footer bands and strips, and Add section menu all open the in-page editor view.
  - Returning via Back restores the previous page/list view and scroll position (`savedScrollTop`) with the edited section selected.
  - `sectionsaved` reloads the canvas (`selectAdded` when creating a new section) and returns to the page/list view; `sectiondeleted` reloads and returns.
  - Left outline stays visible and clickable while editing: selecting another section prompts `"Leave this section? Unsaved changes will be lost"` via `LightningConfirm.open` only when `editorDirty` is true (from `datasaved` `detail: false`).
  - Zoom controls are hidden while in editor view.
- **Tests (written first)**:
  - Created [`dxcSectionEditorView.test.js`](../../../canvas/main/default/lwc/dxcSectionEditorView/__tests__/dxcSectionEditorView.test.js) porting all tests from `dxcSectionEditor.test.js` plus Back button and breadcrumb checks.
  - Updated [`dxcCanvas.test.js`](../../../canvas/main/default/lwc/dxcCanvas/__tests__/dxcCanvas.test.js) to test the in-page editor view across toolbar Edit, double-click, header/footer bands and strips, Add section, List view Edit/double-click, save-and-return, locked templates, scroll restoration, and the left-outline unsaved-change guard.

## Verification & Notes
- Checked all `@api` properties on `dxcSectionEditorView`: none start with `on` (`templateInfo`, `position`, `section`, `newType`).
- Checked SLDS utility icons: only `utility:back` was added, with both `title` and `alternative-text`.
- Command execution is disabled in this environment, so Jest/ESLint/deploy were not run here.
- `canvas/main/default/lwc/dxcSectionEditor` is no longer imported or referenced; please delete that directory (`git rm -r canvas/main/default/lwc/dxcSectionEditor`) before deploying.
- Follow-up fixes from browser check: auto-enter full screen while editing and restore previous `fullScreen` state on close (`Back`, save-and-return, delete-and-return); call `refreshBaseline()` after `reload()` on `sectionsaved`/`sectiondeleted` when no unsaved items exist; guard `scrollKeyIntoView` headroom adjustment against zero-sized rects so `Back` restores exact `savedScrollTop`; clear `selectedKey`/`highlightKey` when opening Header or Footer in the editor.
