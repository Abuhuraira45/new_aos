This repo is the single source of the website.

The HTML, assets, routing, consent code and sitemap are the source. There is no generation step. Use Node 24 and run the checks below from the repository root. None of these commands deploys, merges, pushes or regenerates pages.

- `node tools/verify-workspace.cjs` checks static pages, structured data, links, project entries and analytics consent. Only declared drafts may have noindex and they must stay out of the sitemap.
- `node tools/verify-workspace.cjs --production` also rejects drafts and outstanding confirmation markers. It should fail while the diving boat page is a draft. Remove its entry from draftRoutes only when approved and update indexing and sitemap together.
- `node tools/check-live.cjs ID EVIDENCE --preview-manifest` compares a protected preview’s complete source manifest including vercel.json. Separately test anonymous sign-in enforcement and authenticated pages.
- `node tools/check-live.cjs ID EVIDENCE` validates the production manifest and downloads public paths for byte and header checks.
- `node tools/sync-published.cjs ID COMMIT --dry-run` compares the clean checkout with the full local Git commit. No live comparison is performed in dry-run mode.
- `node tools/sync-published.cjs ID COMMIT --sync EVIDENCE` verifies a previously approved release against the current main commit, checks remote main before and after and reports the matching commit. The evidence path may also be supplied by AOS_VERCEL_EVIDENCE. Any divergence stops the check. Reconcile changes through a reviewed PR. This command cannot overwrite GitHub.

For EVIDENCE use a fresh JSON file outside the repo from the authenticated Vercel integration. Resolve the apex domain again for production. Include id, projectId, state, target, resolvedHost and the complete files array with path (including src/) and uid (SHA-1). Preview evidence requires a null target and protected set to true after testing SSO. Evidence is a supplied snapshot, not an independent check of domain ownership.

Only the files in the verifier's returned manifest belong in a deployment. Never upload the entire checkout. The ignore file is an additional precaution for CLI use. Leave [archived code](legacy-generator/) disabled.

[Proposed blog review workflow](docs/blog-workflow.md)
