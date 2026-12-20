# Founder Repo Check roadmap

The free checker runs locally. A higher score is a prompt for review, never a security certificate.

## Local candidate · 0.7.0
- Expand language evidence, review prompts, README support and offline reporting.

## Local candidate · 0.6.0
- Explain scoring, identify Cargo evidence and distinguish tutorial and workspace commands.

## Local candidate · 0.5.0
- Review weighted evidence, preview policy repairs and synchronize selected tools.
- Reproduce 500 paired scenarios locally.

## Local candidate · 0.4.0
- Flag ineffective package scripts, missing local entry points, circular aliases and invalid Cursor rule flags.

## Shipped · 0.3.0
- Check simple Python, pytest and Go command paths alongside JavaScript scripts.
- Reproduce three command corrections offline with the [examples](../examples/README.md).
- Export a score card or refresh a managed badge without sending project data.

## Next experiments
- Compare command references in multi-package workspaces, including ambiguous targets.
- Add language-specific examples from reproducible, redacted reports.
- Improve explanations for skipped checks before adding more checks.

## Release practice
Review issues monthly. Cut a tagged release when there are tested changes. Include before/after examples, limitations, and any scoring changes. Verify the packed distribution against the tag before announcing availability. Release dates depend on review.

To suggest a case, open an issue with a minimal invented file tree, expected outcome and actual result. Remove credentials, customer names, and private paths.
