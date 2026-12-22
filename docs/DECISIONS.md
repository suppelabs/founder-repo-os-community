# Decisions

A short log of decisions that should not be re-argued every week, by you or by your AI agent.
Agents: read this before non-trivial work. Do not reverse an **Accepted** decision; propose a new entry instead.

**Status values:** Proposed · Accepted · Superseded by #NNN · Rejected

---

## Template

```
## NNN: <short title>

- **Date:** YYYY-MM-DD
- **Status:** Proposed | Accepted | Superseded by #NNN | Rejected
- **Decided by:** <name>

**Context:** What problem or question forced a decision? (2–4 sentences)

**Decision:** What we do. (1–3 sentences, concrete)

**Alternatives considered:** What else, and why not.

**Consequences:** What this makes easier / harder. What agents must keep in mind.
```

---

## 001: Use AI agent rules and review every change via pull request

- **Date:** YYYY-MM-DD
- **Status:** Accepted
- **Decided by:** <owner>

**Context:** AI coding tools write a growing share of this codebase. Without written rules they push to `main`, touch unrelated files and lose context between sessions.

**Decision:** All agents follow `AI_AGENT_RULES.md`. Nothing is written to `main` directly; every change goes through a pull request reviewed by a human using `docs/REVIEW_CHECKLIST.md`.

**Alternatives considered:** Prompting each tool individually (inconsistent, not versioned); no rules (fast until something breaks).

**Consequences:** Slightly slower merges, much easier rollbacks and reviews. Branch protection on `main` should enforce this.

<!-- Kit maintainers only -->
## 002 — Separate setup coverage from readiness

- **Status:** Proposed

**Context:** Matching filenames alone gave a high score even when a test script was absent.

**Decision:** Preserve weighted coverage in JSON. Use a separate readiness score for CI, capped at 49 on blocking findings. Check declarations without running project scripts.

**Consequences:** Existing thresholds may need adjustment. Static checks can flag valid workspace instructions and cannot prove that a command succeeds.

## 003 — Keep evidence and local edits reviewable

- **Status:** Proposed

Use six weighted groups and explicit uncertainty limits. Keep the existing coverage field for compatibility. Separate reviewable policy changes from scans. Each update requires a content-bound confirmation and preserves surrounding text. The tradeoff is that custom commands and concurrent edits may require manual intervention.

## 004 — Explain applicable evidence before applying a threshold

- **Status:** Proposed

Preserve legacy coverage and report missing optional tools separately from failed readiness checks. Resolve simple package selectors statically. Mark unresolved scopes for manual review. Excluding unverified signals can inflate a raw score, so keep explicit ceilings for uncertain checks. Review the reasons alongside the number before enforcing CI.

## 005 — Keep interactive reports offline

- **Status:** Proposed

Use HTML controls, CSS and escaped local text. No external resources or scripts are needed to prioritize findings. A saved report is a snapshot. Regenerate it after changes. Extend repair previews only for bounded, inspectable edits.

## Proposed · Keep comparisons separate from the readiness score

Version 0.8.0 shows additional format findings and baseline changes without changing historical score weights. Tool imports require a reviewed preview. Competing instructions get suggested wording only. This avoids silently choosing one tool's policy over another. The tradeoff is that a high score can still require manual review.

## Proposed · Separate external reference behavior from authored examples

Keep shell exit comparisons and the JSONC reference outside the shipped CLI. Use literal synthetic shell programs only in the dedicated local benchmark. Real project scripts must never be executed by the scanner. This increases the work needed for a reference run while preserving an offline CLI with zero runtime dependencies.

## Proposed · Keep fast Git selection opt-in

Use normal Git discovery for general scans. On macOS, explicit batch mode may amortize Apple tool resolution. Always keep the existing index, ignore and worktree checks. Preserve uncertainty when the input language is outside the static parser.

## Proposed · Reuse the process only

Read-only repeat requests reuse module code and optional Apple Git selection. Files, Git results and findings are never shared across requests. This reduces repeated startup costs while retaining the complete review. Report first-use and subsequent timings separately.

## Proposed — local macOS native scanner preview

Keep the portable CLI as the reference. Run the default read-only scan with
Rust and embedded JavaScriptCore to avoid Node startup while sharing the rules.
Compare complete JSON, including Git status, before comparing times. Track
wrapper-inclusive and scanner-only cold launches separately. See native/README.md.

## Proposed — bounded parallel discovery and portable rule host

Run the ecosystem walk and Cargo evidence checks alongside Git. Preserve limits
and compare complete reports with the prior scanner. For systems without Apple's
framework, keep Rust responsible for reads and start a local Node child for the
remaining rules. Require on-platform validation before claiming portability.

## Proposed — reversible local edits and candidate discovery

Save verified preimages privately outside the project before applying a change.
Refuse recovery if current contents drift. Store no absolute repository paths in the
backup payload. Keep explicit confirmation and allowlist destination files.
Port the ordered, bounded test-file walk to Rust while requiring report parity
with the same version of the JavaScript scanner. Preserve policy identifiers
and order when adding diagnostics. Evaluate new cases separately from known ones.

## Proposed — native scoring and local reference tests

Calculate numeric groups, deductions, ceilings and the final score in Rust for
both native backends. Preserve JS decimal rounding and require matching full
reports with the Node reference. Keep directory metadata bounded and scoped
to one CLI invocation. Treat package-derived script names, controlled shell
exit statuses and human-labelled repositories as distinct types of evidence.

## Proposed — sealed manifest cases and standalone results review

Use a separate parser to fix expected manifest outcomes before running the
scanner. Keep the seal and outcomes. Export only approved timing, hash and
boolean fields. Do not equate independent recalculation with independent
execution. Preserve JS UTF-16 offsets in Rust comment masking.

## Proposed — local editor diagnostics

Keep the offline language server and VS Code adapter on the same in-memory
diagnostic module. Compare open buffers in a single directory only. Never run
scripts to inspect an instruction. Treat only known npm display flags as
transparent. Keep Junie and Kiro write targets opt-in, with the existing
preview, confirmation and recovery policy. Keep the demo self-contained.

## Proposed — local review prompts and editor recipes

Keep configuration advice separate from scoring. Never change permissions
during checklist generation. Use explicit chronological snapshot order.
Prefer opt-in editor recipes over automatic configuration changes.

## Proposed — voluntary completion feedback

Keep the CLI offline. Offer a constant, user-opened URL after a completed
guided review. Measure only consenting browser interactions. First and repeat
checks are self-reported, never inferred from an installation ID.
