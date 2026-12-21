This repo is the single source of the website.

The HTML, assets, routing, consent code and sitemap are the source. There is no generation step. Use Node 24 and run the checks below from the repository root. None of these commands deploys, merges, pushes or regenerates pages.

- `node tools/verify-workspace.cjs` checks static pages, structured data, links, project entries and analytics consent. Keep draft pages and their private-to-the-site assets in drafts/ only. This is a public repository, so keep confidential material outside Git.
- `node tools/verify-workspace.cjs --production` ignores drafts/ and rejects noindex pages or confirmation markers in public pages. After approval, move the page out of drafts/ and add its canonical route, links and sitemap entry together.
- `node tools/check-live.cjs ID EVIDENCE --preview-manifest` compares a protected preview’s complete source manifest including vercel.json. Separately test anonymous sign-in enforcement and authenticated pages.
- `node tools/check-live.cjs ID EVIDENCE` validates the production manifest and downloads public paths for byte and header checks.
- `node tools/sync-published.cjs ID COMMIT --dry-run` compares the clean checkout with the full local Git commit. No live comparison is performed in dry-run mode.
- `node tools/sync-published.cjs ID COMMIT --sync EVIDENCE` verifies a previously approved release against the current main commit, checks remote main before and after and reports the matching commit. The evidence path may also be supplied by AOS_VERCEL_EVIDENCE. Any divergence stops the check. Reconcile changes through a reviewed PR. This command cannot overwrite GitHub.

For EVIDENCE use a fresh JSON file outside the repo from the authenticated Vercel integration. Resolve the apex domain again for production. Include id, projectId, state, target, resolvedHost and the complete files array with path (including src/) and uid (SHA-1). Preview evidence requires a null target and protected set to true after testing SSO. Evidence is a supplied snapshot, not an independent check of domain ownership.

For a clean local export run `node tools/build-production.cjs` with a new output directory outside this repository. It copies only verified files. Do not deploy directly from the checkout or promote an older preview. Only the files in the verifier's returned manifest belong in a deployment. Never upload the entire checkout. The ignore file is an additional precaution for CLI use. Leave [archived code](legacy-generator/) disabled.

For protected review only, run `node tools/build-protected-review.cjs OUTPUT` with a fresh directory outside the repository. This includes the noindex design page and its links together. Never promote this preview. The production export omits the page and uses the portfolio card instead.

[Proposed blog review workflow](docs/blog-workflow.md)
