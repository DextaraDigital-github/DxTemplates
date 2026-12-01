# DxTemplates Documentation

Living documentation for DxTemplates, a Salesforce-native PDF template designer and document generator (namespace `DxCPQ`, shipped as a 2GP managed package on AppExchange).

Measured against branch `dev-active-managed`, commit `b99ae1f`, on 2026-10-29. Each document states what was measured and what was not.

| Document | Read it to... |
|---|---|
| [architecture/overview.md](architecture/overview.md) | Learn what the product does, its data model, how a PDF is produced, and how the LWC components fit together. Start here if you are new. |
| [assessment/lwc-code-quality-assessment.md](assessment/lwc-code-quality-assessment.md) | See the evidence-based findings on the LWC/JS/CSS code: metrics, risks, and what to fix first. |
| [assessment/parent-child-review.md](assessment/parent-child-review.md) | See how the components nest, what the parent-child contracts look like, and the ordered list of improvements. |
| [assessment/performance-findings.md](assessment/performance-findings.md) | See why first load is slow (hypotheses from code, measurement pending). |
| [roadmap/cleanup-log.md](roadmap/cleanup-log.md) | Follow each cleanup batch: what changed, how it was verified, what was not covered. |
| [testing/baseline/README.md](testing/baseline/README.md) | Use the PDF regression baselines (9 templates) and their limits. |
| [roadmap/review-later.md](roadmap/review-later.md) | Items the owner asked to review later (open and closed), starting with the stale component after a deploy. |
| [roadmap/refactoring-plan.md](roadmap/refactoring-plan.md) | Follow the phased plan to refactor safely (tests first, then split the large components). |
| [research/parked-multi-framework-notes.md](research/parked-multi-framework-notes.md) | Facts gathered about React/Angular on Salesforce and 2GP. **Parked:** no recommendation, to be discussed after the existing-code work. |
| [testing/browser-testing-playbook.md](testing/browser-testing-playbook.md) | **Start here for any UI test:** fast start, timings, tab handling, recipes, pitfalls, how to run an experiment, Jest commands. |
| [testing/scratch-org-ui-test-runbook.md](testing/scratch-org-ui-test-runbook.md) | Build a scratch org from nothing and seed it. |
| [tools/README.md](tools/README.md) | Saved scripts: `verify-lwc.ps1`, the parent-child analysis, the org seed Apex, and the guarded-edit templates. |
| [roadmap/product-vision-and-architecture.md](roadmap/product-vision-and-architecture.md) | **Product vision (2026-11):** target Document Engine, measured `Blob.toPdf` capabilities, roadmap, canvas designer direction. Read before deciding what to build next. |
| [experiments/](experiments/) | The scripts behind every measured claim of the vision document (Apex + small Node PDF readers). |
| [testing/placeholders-and-chaining-test-log.md](testing/placeholders-and-chaining-test-log.md) | Placeholders, Flow/Apex values, chaining, lifecycle, heavy data, the 2GP package version and what only shows in an installed package. |
| [architecture/pdf-engine-switch.md](architecture/pdf-engine-switch.md) | The PDF engine switch: Visualforce or direct `Blob.toPdf` for generation without a screen, where the admin sets it, how it falls back, how it was verified. |
| [experiments/build-parity/README.md](experiments/build-parity/README.md) | Step 5 (one engine), first slice: the browser build and the server build compared on the 9 sample templates, and the font-check bug it found. |
| [roadmap/canvas-requirements.md](roadmap/canvas-requirements.md) | The new canvas designer: owner decisions, the seven must-have points checked against today's code, open questions. Read before any canvas work. |
| [experiments/pdf-spikes/README.md](experiments/pdf-spikes/README.md) | Spikes on custom fonts (not possible), supported CSS, and post-processing PDFs in Apex. |
| [tools/org-seed/zzpack/README.md](tools/org-seed/zzpack/README.md) | Customer-style test code (handler classes, Flow, preview probes) and the finding that a handler class need not be `global`. |

## Conventions

- Findings are labelled **Verified** (seen in code, org, or an official source) or **Unverified** (inferred or from a secondary source).
- Severity: **High** = security, data-loss, or release risk. **Medium** = stability or maintainability. **Low** = style or polish.
- Newer documents (from 2026-11) tag claims **[Verified]**, **[Documented]** or **[Assumption]**.
- Update these documents in the same pull request as the code change they describe.
