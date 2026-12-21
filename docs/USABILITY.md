# Usability study

**Status** · The project owner reported an unclear first screen and scattered information in v1. This prompted the receipt view and the single-transaction workspace. The following study is ready for participants. No independent participant results have been collected for v6. Automation is excluded from participant counts.

## Blind review pilot

Open [English](https://jaylrei.github.io/reconcile-ai/?case=trial&lang=en) or [Korean](https://jaylrei.github.io/reconcile-ai/?case=trial&lang=ko). Each round uses the first five suggestions on a different fictional file. Compare the proposed invoice ID to the simulated remittance note. Accept correct links, flag incorrect ones and skip anything unclear. Each timer covers the interval from starting a round to submitting its fifth decision, including interruptions. Both method names stay hidden until both rounds end. Stop at any time by closing the page.

The app randomizes the two files and the two methods independently. One round uses AI and the other the context rule. Files 25 and 69 are drawn from the older simulation and excluded from the featured walkthroughs. Five checks per file is a fixed workload, separate from the percentage-based benchmark. The note is generated from the source label. This task measures recognition given explicit evidence. Normal review may involve ambiguous records.

**Optional export** · Save results as JSON downloads two summaries with file numbers, order names, elapsed milliseconds, errors present, correct flags, missed errors, false alarms and skips. A skipped error is also missed. The app sends nothing. Only share the report voluntarily. Keep participant records outside the repository.

For a pilot, record the number invited, completed, interrupted and assisted. Use one first attempt per person. Inspect all four file/order assignments and separate first-round effects. Compare correct flags per five checks, false alarms, misses, skips and elapsed times together. Report paired observations and assignment counts. Randomization cannot guarantee balanced groups in a small pilot. A single run cannot establish a productivity gain.

## Three-task usability study

## For participants

Open the [English study](https://jaylrei.github.io/reconcile-ai/?study=1&lang=en) or [Korean study](https://jaylrei.github.io/reconcile-ai/?study=1&lang=ko). Use the fictional data provided. Start before making changes. You can stop at any point.

1. Connect the $4,700 payment from Orbit Studio. Explain what will happen to the missing amount.
2. Settle Focalpoint using the two payments in this batch.
3. A receipt confirms a transfer from Capsule Digitl on November 28. Choose the payment that matches the receipt.

Choose **Review results** even if you cannot finish. The app calculates elapsed time and checks the current decisions locally. Select a rating and experience category to see a short summary. No results are transmitted automatically. If comfortable, paste the summary and a description of one confusing step into the [public issue form](https://github.com/jayLrei/reconcile-ai/issues/new?template=usability.yml). Your GitHub identity and report will be visible. Omit names, real transactions, customer information and screenshots of actual records.

## For the facilitator

Recruit 3–5 consenting participants with bookkeeping or accounting experience. Use a fresh sample for each person. Before starting, ask what they expect to happen. Observe the first attempt, including wrong clicks, requests for guidance and incorrect links. Record whether the participant understands the $150 residual separately from the automatic completion check. Ask which evidence they trusted and where they hesitated. Do not coach them through a failed step.

Use anonymous codes in private notes. Record the attempted task count, independently completed tasks, time, assistance, rating and most important obstacle. Report the denominator, unsuccessful attempts and observed errors. Separate incomplete runs and assisted runs. For a small cohort, report counts and individual observations. Re-test the hardest step after each change. Automated browser tests exercise the study flow and do not count as participants.
