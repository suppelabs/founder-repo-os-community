# Changelog

All notable public documentation updates for this repository are recorded here.

## 0.4.1

The guided check offers an optional feedback link after completion. The scanner stays offline. There is no automatic browser launch or installation ID.

## 0.4.0 (candidate following public 0.3.0)

- Add project-aware command checks, offline reporting, reversible policy sync and editor tooling.
- Review Amazon Q and Continue Markdown rules and flag empty files, unresolved conflicts and possible credentials.
- Preview a rollback question in pull request templates. Stop synchronization on unresolved merge markers.
- Include static next steps in GitHub job summaries without printing repository content.
- Add a Windows acceptance job and a held-out manifest protocol. Native builds are separate from the Node package.

The following unreleased numbers identify internal experiments only.

## 0.11.0 (unreleased)

- Add interactive repeat checks and newline-delimited JSON requests.
- Reuse the scanner process across batch requests while reopening files and checking Git for each scan.
- Avoid exceptions on ordinary missing files and skip unused export work.

## 0.10.0 (unreleased)

- Model nested shell command lists and exit propagation without executing project scripts.
- Separate policy scopes with disjoint literal directory prefixes.
- Check local documentation paths across comment and code fence boundaries.
- Add a local batch runner, reference cases and portable smoke tests.

## 0.9.0 (unreleased)

- Model additional shell exit guards and avoid treating quoted examples as policies.
- Validate MCP transport combinations, support comments in VS Code files and track changes per server without exporting names.
- Resolve URL-encoded local llms.txt links and detect empty EditorConfig sections.
- Reuse bounded file reads during a scan and add local reference checks.

## 0.8.0 (unreleased)

- Explain command failures and conflicting policies with source locations when available.
- Inspect Markdown, EditorConfig, llms.txt and MCP settings offline.
- Preview rule imports, select five additional adapters and compare private check results.
- Run Git reads concurrently. Add a separate source-only comparison suite.

## 0.7.0 (unreleased)

- Recognize RST and AsciiDoc documentation plus five additional language families.
- Preview PR template repairs and extra checklist questions.
- Prioritize local HTML findings with separate score and evidence views.

## 0.6.0 (unreleased)

- Add Cargo evidence and literal workspace selection. Separate guide examples from root commands.
- Show weighted deductions and exclude unsupported checks from the denominator. Recalibrate CI thresholds.

## 0.5.0 (unreleased)

- Score six groups of static evidence, with separate setup coverage. Recheck CI thresholds.
- Preview and confirm checklist repairs and centrally managed instructions.
- Exercise 1,000 synthetic cases from the source checkout.

## 0.4.0 (unreleased)

- Inspect root test and referenced package scripts for placeholders, failing exits, missing Node entry files and circular aliases. Skip ambiguous shell forms.
- Flag invalid Cursor alwaysApply booleans. The additional diagnostic brings the maximum to 67 checks.
- Blocking findings cap readiness at 49 without changing weighted setup coverage. Review CI thresholds before upgrading.

## 0.3.0

- Check simple Python and Go test targets alongside JavaScript scripts without executing repository code.
- Export an anonymous SVG score card and refresh a managed badge locally.
- Compare three reproducible examples offline and review the public roadmap.

## 0.2.0

- Separate setup coverage from readiness. Review CI thresholds before upgrading.
- Add static diagnostics, previewed template additions, local reports, anonymous totals and a pull request check.
- Require Node.js 18 or newer.

## 2026-11-14

- Published the free Founder Repo Kit in this repository: agent rule files, pull request template, review checklist, decision log, MIT license, and the zero-dependency `founder-repo-check` CLI.
- Replaced the previous README with the kit README and kept its product summary: what Founder Repo OS does, the review-first workflow, links to the public docs, and the boundary between this repository and the commercial product.
- Kept the existing public docs, examples, and changelog. Kept the existing `.gitignore` (it already covers the kit patterns and also ignores secrets, credentials, and customer data).

## v1.0 - 2026-08-12

- Established the public Founder Repo OS documentation and example layer.
- Added the review-first workflow explanation.
- Added public security and governance principles.
- Added a synthetic, non-product workflow example.

This changelog covers this public companion repository only. Commercial product releases and terms remain available on the official Founder Repo OS website.
