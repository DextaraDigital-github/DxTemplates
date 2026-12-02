# G7: RL-9, the section editors must lock an active template once, not on every render

## Facts (checked in the browser 2026-12-02)
- `templateContentDetails.renderedCallback` and `templateTableDetails.renderedCallback` (`force-app/main/default/lwc/...`, lines about 147 and 150) call `this.handleActivateTemplate(true, this.selectedObjectName)` on **every render** while `this.documenttemplaterecord.DxCPQ__Previously_Active__c == true`. That call runs `handleRuleWrapperMaking()`, which assigns a new `fieldWrapper` array, which can render again, which calls it again.
- In the current designer (`templateDesignerCMP`) this does **not** freeze today (checked in Edge on a previously active template: text and table editor open, no long tasks, no DOM changes over 3 s). In the canvas popup it froze the browser when the host passed the record in a way that re-rendered the editor. So it is a latent loop, fragile for any host. The canvas works around it (`dxcSectionEditor` passes the flag as false and locks by one explicit call).
- Only these two components use `Previously_Active__c` in a render hook (grep'd).

## Fix wanted (small, tested first)
In both components: lock **once per section**, not once per render.
- Add a private field (for example `lockedFor`) holding a key made of the template record Id, the `sectionrecordid` and `selectedObjectName`.
- In `renderedCallback`: if the record is previously active, compute the key; call `handleActivateTemplate(true, this.selectedObjectName)` only when the key differs from `lockedFor`, and set `lockedFor` first (before the call). If the record is not previously active, reset `lockedFor` to null (so a section reused for another template locks again when needed).
- Do not change `handleActivateTemplate`, the public `@api` surface, events, or anything else in these files. The rest of `renderedCallback` (rich text reload) stays as is.

## Tests first (Jest, the existing `__tests__` folders of both components)
- previously active: after the first render the lock ran (fields disabled); forcing 5 more re-renders (change an unrelated tracked field) does **not** call `handleRuleWrapperMaking` again (spy or count assignments);
- changing `sectionrecordid` (another section in the same editor instance) locks again once;
- `Previously_Active__c` false: no lock call; becoming true later locks once;
- the existing tests of both components still pass.
Also run through `npx jest force-app/main/default/lwc/templateContentDetails force-app/main/default/lwc/templateTableDetails` mentally and keep ESLint rules (the two files already have pre-existing lint errors; do not add new ones).

## How we work
You cannot run commands: write code and tests (tests first), do not deploy. I (Claude) deploy, run Jest and lint, and test in the browser (designer and canvas) and report failures to you. Do not commit; leave changes in the working tree and write `docs/handover/tasks/G7-report.md`, then stop.
