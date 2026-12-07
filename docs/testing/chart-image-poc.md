# Two-step chart images in PDF: PoC

## Status

**Complete.** This is an isolated PoC under `canvas/main/default/classes`; it does not change packaged classes or LWCs. Target org: `dxtemplates-canvas-30d` (scratch org). No public links or org security setting changes.

The existing spike establishes that a committed PNG `ContentVersion` can render from `Blob.toPdf` (both relative and same-org absolute URLs), while a PNG inserted in the PDF transaction renders as a 48×48 broken-image placeholder. The indexed-PNG encoder in that earlier experiment produced an 80,303-byte 400×200 image at about 2,700 ms CPU. The Queueable route gate and full two-step pipeline below were also verified without a UI session.

## Queueable route gate

**Passed in the scratch org.** A Queueable inserted an 80×40, 3,308-byte PNG and chained PDF generation; the PDF hex contained `/Width 80` and `/Height 40`, and did not contain the 48×48 placeholder. A third chained job also passed using the same-org absolute URL. Both routes were fetched by `Blob.toPdf` without a UI session.

| Queueable stage | CPU (ms) | Heap delta (bytes) | SOQL | DML | Queueables enqueued | Output / elapsed from start |
|---|---:|---:|---:|---:|---:|---|
| PNG insert + relative-route enqueue | 123 | 3,749 | 0 | 2 | 1 | PNG 3,308 bytes |
| Relative URL PDF | 21 | 9,928 | 1 | 1 | 1 | PDF 4,521 bytes; 1,141 ms |
| Absolute URL PDF | 20 | 10,051 | 1 | 2 | 0 | PDF 4,521 bytes; 1,768 ms |

These are observed `Limits.*` values from the three queueable executions; heap is the change between `Limits.getHeapSize()` at entry and before diagnostic-file cleanup. DML includes the diagnostic evidence insert and, for the last stage, PNG deletion. Elapsed values are wall-clock time recorded from the first Queueable's start. The relative and absolute tests used the same committed PNG in sequential transactions. The PNG was deleted by its own `ContentDocumentId` after both routes were tested.

## Pipeline and measurements

**Implemented and passed in the scratch org.** Job 1 queries up to 200 visible Account Opportunities with `WITH USER_MODE`, draws indexed PNGs for line, pie, donut, and gauge, and commits them as Account Files. Job 2 embeds the committed URLs with HTML titles/legends/values, saves a PDF File to the Account, and deletes only the PNG ContentDocuments it created. Direct anonymous Apex and the Flow invocable (called from Apex) both started successful runs. The isolated test class passed both focused tests; no full-org tests were run.

| Charts / records | Job 1: CPU, heap, SOQL, DML, queueables, PNG count/bytes | Job 2: CPU, heap, SOQL, DML, queueables, PDF bytes | Enqueue-to-PDF |
|---|---|---|---|
| 1 chart / 1 Account | 556 ms, 3,566 B, 2, 2, 1, 1 / 12,233 B | 130 ms, 14,063 B, 1, 3, 0, 13,705 B | 3,261 ms |
| 4 charts / 1 Account | 1,680 ms, 40,888 B, 2, 2, 1, 4 / 48,932 B | 145 ms, 52,946 B, 1, 3, 0, 51,590 B | 21,692 ms |
| 10 charts / 1 Account | 4,272 ms, 115,421 B, 2, 2, 1, 10 / 122,330 B | 202 ms, 130,003 B, 1, 3, 0, 127,239 B | 11,348 ms |
| 1 chart / 20 Accounts | 20/20 jobs completed; each 324–360 ms CPU, 1,364–1,371 B heap, 2 SOQL, 2 DML, 1 queued job; 1 PNG / 12,233 B | 20/20 jobs completed; each 109–136 ms CPU, 13,353–13,363 B heap, 1 SOQL, 3 DML, 0 queued jobs; 13,625–13,633 B PDF | 1,960–10,299 ms |

`Limits.*` results are measured per execution and include the code's metric-file insert in DML counts; CPU and heap are sampled after main work, before the metric write. Pipeline heap values are `Limits.getHeapSize()` at that point, not a historical high-water mark. PNG/PDF sizes are measured. In the 20-account test, 20 invocable requests enqueued from one transaction (20 of 50 synchronous queueable enqueues); each stage-1 job chained one stage-2 job. The 10-chart job's 130,003-byte end-of-job heap reading was well below the 25 MB asynchronous limit. The different wall-clock times reflect queue scheduling; Queueable service time is not guaranteed.

## Limits, conclusion

### Governance and practical ceiling

| Limit / behavior | Salesforce value | Measured for this PoC | Practical ceiling / notes |
|---|---|---|---|
| Async Apex CPU | 60,000 ms per transaction; sync is 10,000 ms [1] | Highest job 1 was 4,272 ms (10 charts); job 2 was 202 ms | Keep the supported PoC input at 10 charts/document until larger inputs are measured. |
| Async heap | 25 MB per transaction; sync is 10 MB [1] | Highest was 130,003 bytes (10 charts, job 2) | 10 charts were comfortable in the tested case; more opportunities, long labels and larger PNGs still need limits. |
| Queueable chaining | Developer/Trial default max depth is 5 jobs including the initial job; production has no default depth cap, though a max can be configured [2] | Two jobs per document; the route gate used three sequential jobs | Two-stage pipeline is within the Developer/Trial default. |
| Enqueue jobs per transaction | 50 synchronous; 1 asynchronous [1][2] | Invocable accepted 20 Accounts in one transaction; each job 1 chained one job 2 | PoC Flow method permits at most the currently available slots (50 in sync, 1 in async). Larger trigger batches fail explicitly; use an orchestrator/batch design. |
| Daily async executions | 250,000 or applicable licenses × 200, whichever is greater [1] | Target `/limits`: 250,000 max, 249,942 remaining when queried; roughly 2 jobs/document | Two executions/document; the org-wide pool is shared with all async Apex. Theoretical 125,000 documents/day at the 250,000 floor is only arithmetic, not a practical throughput promise. |
| SOQL / DML | Async: 200 SOQL, 150 DML statements, 50,000 queried rows and 10,000 DML rows [1] | Job 1: 2 SOQL / 2 DML; job 2: 1 SOQL / 3 DML at 1, 4 and 10 charts | Current limit is 200 visible opportunities per Account; keep one document per stage-1/stage-2 chain. |
| Files storage | Target org `sf org limits list`: 50 MB max, 49 MB remaining at query time; production quota depends on org licensing [3] | 4-chart PDF 51,590 bytes; 10-chart PDF 127,239 bytes. Ten temporary PNGs totaled 122,330 bytes and were removed. | Storage, not CPU, is a likely scaling constraint; monitor org FileStorageMB and expire only explicitly owned temporary Files. |
| ContentVersion publication / documents | Target org reports `ContentPublicationLimit` 200,000 (199,877 remaining) and `MaxContentDocumentsLimit` 30,000,000 (29,999,923 remaining) [3] | Files inserted using ContentVersion; no ContentDistribution/public link was created. | The exact semantics and deletion/refund behavior of these org-limit counters for this lifecycle are **UNVERIFIED**. Standard DML limits still apply. |
| PNG commit before PDF | No separate numeric `Blob.toPdf` DML limit verified | Same-transaction PNG is a placeholder (known result); committed PNG renders in Queueable PDF transactions with both tested URLs | Preserve the commit boundary; never generate and reference the PNG in the same transaction. |
| File access | Record/File sharing governs access; exact cross-user behavior for this setup is **UNVERIFIED** | File is published to the source Account; no public link or security-setting change | Users must have access to the Account/File. Validate sharing with least-privileged users before product use. |
| Failure, retry, cleanup | Governor-limit exceptions can’t be handled [1]; no automatic retry built into this PoC | Normal PDF exceptions create a visible failure metric and clean up PoC PNGs; job-2 governor aborts can roll back cleanup | There is no automatic retry or scheduled orphan cleaner. Add idempotency, durable status, retry policy and ownership-scoped cleanup before production. |
| Trigger / Flow / bulk | Trigger batches are up to 200 records; async Apex permits one enqueue per transaction [1] | A 20-Account Flow invocation produced 20 PDFs, 20/20 success | A 200-record trigger Flow call is beyond this PoC's 50 synchronous enqueue cap. API/bulk production support needs a dispatcher rather than one enqueue per record. |
| Ready notification | Queueable job IDs can be monitored via `AsyncApexJob` [2] | Final PDF appears under the Account's Files; no notification was sent | User must refresh/check Files in this PoC. Product requires a status/notification pattern and error visibility. |

The org values above came from Salesforce's REST `/limits` resource and `sf org limits list`; storage/file allocation is org-specific. Salesforce documents the `/limits` response's `Max` and `Remaining` fields [3]. File-storage and publication quota behavior beyond the values returned by this target org is **UNVERIFIED**.

### Final deliverable and cleanup

The Account **ZZ Chart PoC Demo Account 20261207113902** retains one File, **ZZ Chart PoC Result** (51,590 bytes), verified to contain four 200×120 image XObjects. All other PoC PDFs, metric Files, temporary PNG Files, sample Opportunities and bulk-test Accounts were deleted. No test Files or data remain; the demo Account remains solely to own the final File.

### Official Salesforce references

1. [Execution Governors and Limits](https://developer.salesforce.com/docs/platform/apex-dev/references/apex-dev/apex-gov-limits.html) — CPU, heap, SOQL/DML, enqueue and daily async limits.
2. [Queueable Apex](https://developer.salesforce.com/docs/platform/apex-dev/references/apex-dev/apex-queueing-jobs.html) — chaining, Developer/Trial stack depth, monitoring and queueable enqueues.
3. [List Org Limits REST resource](https://developer.salesforce.com/docs/atlas.en-us.api_rest.meta/api_rest/dome_limits.htm) — org-reported `Max` and `Remaining` values, including this target's storage and publication quota keys.

### Results and recommendation

- **Works:** the committed-PNG async route works with a non-UI Queueable; relative and same-org absolute Shepherd URLs both embedded 80×40 image XObjects rather than a 48×48 placeholder. The two-stage pipeline rendered line, pie, donut and gauge PNGs from visible Account Opportunities, saved PDFs as Account Files, and deleted only its own temporary PNGs. The retained four-chart demo PDF contains four 200×120 image XObjects.
- **Does not work / is not included:** a newly inserted image in the same PDF transaction remains unsupported. No designer/editor, preview parity, automatic readiness notification, configurable chart styling, API contract, retry scheduler or 200-record bulk orchestration was built.
- **Risks:** CPU, heap and storage were measured only up to 10 charts and 200 Opportunities/document. Cross-user File access was not tested. A hard governor abort can leave committed stage-1 PNGs; retry can duplicate output. Unverified ContentPublicationLimit semantics and real-org FileStorageMB capacity need admin review.
- **Recommendation:** **GO** for a gated, opt-in asynchronous feature spike; **NO-GO** to enable rich chart types in the packaged designer until access, retry/idempotency, status notification, preview/PDF parity and bulk orchestration are productized.
- **Productisation effort:** rough estimate **3–5 engineering weeks plus QA**, assuming the chart data model is fixed: designer configuration, preview parity, packaging/permissions, Flow/API dispatcher and status UX, idempotency/retry/orphan cleanup, and performance/access testing across real org licenses.
