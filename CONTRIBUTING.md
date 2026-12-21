# Contributing to Reconcile AI

Small, reproducible examples make the best contributions. Please use invented company names, references and amounts in issues, screenshots, tests and sample files. Never attach customer invoices or bank statements.

## Local checks

Use Node 22.13 or later with npm.

```sh
npm ci
npm test
npm run build
npx playwright install chromium --only-shell
npm run test:browser
```

The browser suite opens the built HTML file with networking disabled. Rebuild before rerunning it. To update the README previews from the same sample data, run `npm run screenshots`.

## Making changes

- Keep the matching logic independent of the interface. One payment must never be allocated twice.
- Use integer minor units for money. Add a regression test when you fix a parsing or accounting edge case.
- Preserve local processing. Avoid analytics, remote font requests and server dependencies.
- Explain any changes to the model in [the model notes](docs/MODEL.md). Rerun training and evaluation whenever features or training examples change.
- Include steps to reproduce a UI change and test both a desktop viewport and a small phone.

Run `npm run format` before opening a pull request. Describe the change and which checks passed. For a release, `npm run package` generates the static files and offline ZIP in `dist/`. The published site serves the contents of that folder from the `gh-pages` branch.
