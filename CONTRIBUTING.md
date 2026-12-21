# Contributing to Reconcile AI

Small, reproducible examples make the best contributions. Please use invented company names, references and amounts in issues, screenshots, tests and sample files. Never attach customer invoices or bank statements.

## Local checks

Use Node 22.13 or later with npm.

```sh
npm ci
npm test
npm run compare
npm run review:check
npm run orders:check
npm run orders:breakdown
npm run cases:check
npm run build
npx playwright install chromium --only-shell
npm run test:browser
```

The browser suite opens the built HTML file with networking disabled. Rebuild before rerunning it. To update the README previews from the same sample data, run `npm run screenshots`.

The [quarterly protocol](evaluation/register-protocol.md) separates development and reserved time periods. The results are now public. Use fresh records for any future tuning claims. To reproduce these numbers, use the [register instructions](docs/QUARTERLY.md). Keep raw records and any other identifying details out of version control.

## Making changes

- Keep the matching logic independent of the interface. A source row must appear once in exports. Group fees must count once and undo must restore the prior row order.
- Use integer minor units for money. Add a regression test when you fix a parsing or accounting edge case.
- Preserve local processing. Avoid analytics, remote font requests and server dependencies.
- Explain any changes to the model in [the model notes](docs/MODEL.md). Rerun training and evaluation whenever features or training examples change.
- Include steps to reproduce a UI change and test both a desktop viewport and a small phone.

Run `npm run format` before opening a pull request. Describe the change and which checks passed. For a release, `npm run package` generates the static files and offline ZIP in `dist/`. The [verification workflow](.github/workflows/verify.yml) checks pull requests and main. The deployment job can publish only a verified artifact from main to GitHub Pages. The repository's Pages source must be GitHub Actions. No personal access token is needed in the workflow. Run `npm run holdout` before shipping model changes. Preserve the original evaluation labels and document errors. The v4 matching, v5 review and v6 settlement test sets are public. Freeze a fresh independent test before making new performance claims. Keep private data outside the repository.
