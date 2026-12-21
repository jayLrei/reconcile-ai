# Engineering notes

## Start with a discrepancy

The first version opened a metrics dashboard. The project owner found the purpose unclear and the information scattered. The redesign starts with one invoice, a bank transfer and a sticky note showing the difference. Both receipts come from the actual sample dataset. Clicking them opens that same transaction.

The review screen keeps the name, date, reference, amount and decision together. A short queue shows unresolved rows first. The phone layout switches between the queue and the selected pair. Totals remain available at export, where the reviewer needs to understand the whole file. This is one person's feedback. The [usability tasks](USABILITY.md) describe how to check the change with other reviewers.

## The $1 bug

An invoice for $4,850 has two possible payments, $4,700 and $1. Both share its reference and payer. A v1 training run assigned a negative coefficient to amount proximity, approximately −0.0723. The feature also collapsed all ratios below 0.8 to zero. With every other feature fixed and both amounts unequal, the tiny deposit could outrank the close payment. The previous assignment logic also broke equal scores by order.

Four of five new [regression tests](../tests/ranking.test.ts) failed against v1. The fix involved three separate decisions.

- Keep the full amount ratio. During training, constrain the ratio and equality coefficients to be nonnegative. Multiply the raw classifier output by the ratio at ranking time.
- Withhold implausible candidates, including amounts below half of the larger amount. Surface those records for manual inspection.
- Track the best two candidates on each side. Require mutual preference and a clear lead. Reversing identical payments now leaves them unresolved.

Approving the $4,700 suggestion keeps the $150 shortfall visible. The $1 remains a separate unlinked payment. The [evaluation](MODEL.md) distinguishes the raw classifier from the complete policy.

## Processing a pair of files

```text
CSV or TSV ──► worker parses and retains tables ──► mapping preview
XLSX or PDF ─► bounded document reader ──────────► same worker
                                                     │
                 confirmed columns and currency ─────┘
                                  │
                    validate rows and minor units
                                  │
              reserve exact → check splits → index → rank → assign
                                  │
                review scoring → queue and history
                          │               │
                 worker CSV export   optional IndexedDB copy
```

[FileSession](../src/worker/client.ts) correlates requests from the two file slots. Only the headers, first row, filename and record count are needed to map fields. The [worker](../src/worker/engine.worker.ts) holds the tables until the import closes. Normalized data and assignments return to React by structured cloning. A separate worker prepares CSV output. The inline worker, fonts and model ship in the HTML file.

Spreadsheet and PDF extraction still run on the main thread with tighter limits. CSV parsing, matching and export move off the main thread, but copying results, filtering, sorting, snapshot storage and rendering still cost time and memory. Seven visible queue entries per page bound DOM size. The application holds complete inputs in memory.

## Scoring a review queue

The worker computes compact frequency maps and a median settlement lag for unique references before it scores pending proposals. It returns ranks as numeric margins and a few source facts alongside the rows. The interface sorts a filtered copy and preserves the original row order for export and undo. This adds memory and sorting work. See the [review study](REVIEW.md) for the task and its limits.

## Candidate retrieval at scale

Comparing every pair from two 100,000-row tables would require 10 billion comparisons. The first pass reserves unique exact links. The split pass inspects remaining payments by normalized name, with at most 64 payments per bucket. A reverse scan tracks later amounts to find all eligible two- and three-part sums in quadratic time per bounded bucket. Multiple sums, competing claims or a competing single full payment can suppress a suggestion. A split remains provisional until confirmed. The review UI checks availability after manual edits.

Remaining payments enter up to five buckets keyed by reference, normalized name, amount, first four characters or last four characters. An invoice queries those keys and deduplicates the results. A bucket exceeding 48 entries is discarded in full, avoiding a preference for earlier rows.

At most 240 retrieved payments enter scoring per remaining invoice. With bounded field lengths, index storage and best-candidate tracking grow linearly with input size. Which keys are selective matters much more than row count alone. Dense collisions below the cap can be slow. Large repetitive groups can cause valid pairs to be missed.

## Measurements

For v6, three consecutive offline Chromium runs took 1,836, 1,804 and 1,853 ms (median 1,836 ms) in this development environment. The timer covers importing 100,000 rows per side through the initial review paint. It excludes the optional order comparison and manual review. A separate full-suite run took 2,288 ms. Compare only runs under similar load.

In v5 the same opt-in browser test took 1,805, 1,888 and 1,804 ms (median 1,805 ms). This tests 80,000 automatically linked and 20,000 AI-ranked proposals. A second [benchmark](../scripts/benchmark-review.mjs) uses the default import configuration. All 100,000 suggestions remain pending. With AI ordering enabled the three runs took 2,240, 2,223 and 2,222 ms (median 2,223 ms). The script checks that turning AI ordering off restores source order. Run `npm run benchmark:review` after packaging and installing Chromium. These are local observations, with no speedup claim.

v4 synthetic local measurements on macOS arm64, Node.js 26.5.0. These timings are observations from one machine. They are sensitive to data shape, CPU, memory and browser.

| Check | Rows on each side | Median of 3 |
| --- | ---: | ---: |
| Matching engine | 1,000 | 3.5 ms |
| Matching engine | 10,000 | 38.8 ms |
| Matching engine | 100,000 | 1,063.5 ms |
| Offline Chromium, file selection through review display | 100,000 | 1,820 ms |

The [engine benchmark](../scripts/benchmark.ts) warms up with 1,000 rows. It generates unique names and amounts, reverses the payments and removes every fifth payment reference. Each 100,000-row run checks 80,000 automatic links and 20,000 proposed links against the original positions. The three matching times were 1,063.5, 1,104.0 and 981.4 ms. In a separate single run with identical names and amounts and no references, all 100,000 links were withheld in 468.2 ms.

The [browser test](../tests/browser/workspace.spec.ts) uses separate generated CSVs with no dates and the same missing-reference pattern. It starts timing after the buffers are generated and before the first file selection. Timing ends when the progress label appears and two animation frames have elapsed. It includes Playwright interaction, CSV import, validation, matching, worker messaging and the first view. Runs with automatic linking enabled took 1,854, 1,820 and 1,772 ms. Both v4 medians for 100,000 rows were slower than v3 on this machine (802.8 ms for matching and 1,238 ms through display). The v4 test also includes the extra opt-in click. This comparison does not isolate individual causes. Export and human review are excluded. The two benchmarks use different inputs, so subtracting the medians would give an unreliable estimate of rendering time.

```sh
npm ci
npm run benchmark
npm run package
npx playwright install chromium --only-shell
npx playwright test -g '100k per side' --repeat-each=3
```

## Preserving a review

The [session reducer](../src/core/session.ts) replaces the selected rows with one approved allocation. Each side contains the original source indexes. One side must contain a single record. Each group has to satisfy invoice total = receipts + confirmed fee, using integer minor units. The CSV expands a group across rows and writes its fee and net difference once.

An edit retains removed and inserted rows and their positions. Undo exchanges those patches, and redo applies them in the forward direction. Starting a new edit discards the redo branch. The original dataset is shared. The current row array and temporary sets still cost linear work per edit. Loading a historical snapshot preserves its decisions. Reimport the original files to apply current matching rules to an old session.

A user may save one [IndexedDB snapshot](../src/core/snapshot.ts), including mapped records, filenames and history. The timestamp can be checked without loading transaction data. A later save replaces the snapshot. The app only persists a language preference automatically. Browser policy, storage limits or clearing site data can make a snapshot unavailable. Use the CSV export to keep a portable record.

## Next evidence to collect

Measure how often reviewers reject high scores on genuinely independent, permissioned data. Check whether users can explain the residual $150 after approving a link. Test dense, messy files on low-memory devices before raising the import limits.
