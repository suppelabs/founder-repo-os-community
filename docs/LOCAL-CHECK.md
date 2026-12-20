# Review a project locally

Use Node 18 or newer and Git. From the extracted kit, replace ../app with your project root.

```sh
node bin/check.js ../app
node bin/check.js ../app --json
node bin/check.js ../app --fix
```

The last command previews a starter policy in AI_AGENT_RULES.md, missing review prompts, and a pull request template if none exists. The repair adds missing questions to a single recognized Markdown template. Custom template directories and multiple candidates are left alone. Review suggested privacy, dependency and rollback questions with your team. Read the actual additions. If your policy differs, edit it yourself. A manual policy review is essential before sharing. The tool does not invent a test command, alter a workflow or change your Git settings.

Repeat the preview command with the printed `--confirm=HASH` argument to apply. Keep your worktree backed up and idle. The digest ties approval to the directory, command, tools, relevant input files and output. It does not authenticate the author. Symlinks below the root, hard-linked files, invalid UTF-8, binary files containing NUL and inputs over 500,000 bytes stop the repair. Writes are staged and installed per file. Concurrent writers and disk errors can leave a partial update. Inspect your diff before committing.

## One policy for four tools

Only the explicit section below is copied. Keep confidential information out of that section and out of shared terminal logs. Review the instructions as code.

```md
<!-- frc:share -->
- Never push directly to main. Use a feature branch and request human review.
- Run relevant tests and report failures. Never expose secrets.
<!-- /frc:share -->
```

Edit the section in AI_AGENT_RULES.md. Preview all tools with `node bin/check.js ../app --sync` or restrict the selection with `--tools=codex,claude`. Confirm the same way as for repairs. Inspect the result with Git and rerun the check. Only the managed block in AGENTS.md, CLAUDE.md, .cursor/rules/guardrails.mdc and .github/copilot-instructions.md is updated. Existing text remains outside that block. New Cursor files use alwaysApply. Resolve conflicting old instructions manually. If someone changed a managed block, reconcile those edits with the central policy before restoring the block from a known good revision.

## Read the score

Each group earns its weight times the fraction of verified static signals. Only verified and failed signals enter the fraction. Groups without any scored signals are excluded and the remaining weights are normalized to 100. Missing optional adapters are neutral in readiness, although legacy setup coverage still lists them. Explicitly empty instructions are a finding. Review uncertain signals separately. Use `--explain` for the normalized deductions and ceiling reasons. The CLI rounds individual deductions separately from the total. JSON exposes all signals under readiness.groups, plus raw points, ceiling and score. Weights are tests and commands 20, AI instructions 20, safety 20, documentation 15, review 15 and maintenance 10. Legacy coverage remains separate.

Blocking findings cap readiness at 49. Incomplete context, unresolved command evidence, uncertain test discovery or runner evidence and unconfirmed .env protection limit it to 79. No grade certifies that tests pass. Discovery is bounded to 1,200 entries, four directory levels below the root, 100 candidate files and 64 KiB of text per candidate. Patterns cover common JavaScript, Python and Go conventions. Custom runners, indirect aliases, generated tests and workspaces need manual review. Comments, strings, skipped tests or unrelated assertions can mislead a static check.

## Project boundaries

Simple npm, pnpm and Yarn selectors use literal member names or paths. The scanner reads package.json workspace arrays and common pnpm-workspace.yaml lists with single-segment wildcards. Budgets are 64 patterns and 256 expansion steps. Unsupported patterns and ambiguous commands require manual verification. It cannot resolve full shell or YAML semantics. Changed working directories and example sections can hide real commands. Keep root verification instructions in their own section.

Rust discovery starts from a root Cargo.toml and looks for package and workspace sections, nested manifests, test attributes and assertion macros in the same file. It does not resolve Cargo's dependency graph, conditional builds, generated tests or doctests. A file-level match does not prove a specific assertion runs. Search is bounded by 6,000 entries, eight levels, 1,000 queued directories, 8 MiB of text and the normal file size limit. Examples, benchmarks, fixtures, vendor and target directories are excluded. A Cargo manifest count is not an authoritative list of workspace members.

## Reproduce the benchmark

From the source checkout run `npm test` and `npm run benchmark`. For individual records run `node test/benchmark.js --json`. Five categories each combine ten variations with ten project profiles and one control per defect. Each of the 1,000 distinct file trees is checked against one named signal. A control may have unrelated findings. The benchmark fixes Git state and tool selection and does not execute fixture commands. It is a regression suite tuned during development. Real-world precision and competitor rankings require separate evaluation.

## Additional evidence in 0.7.0

README discovery prefers Markdown, followed by RST, AsciiDoc and plain text. The scanner recognizes common heading, shell block and link syntax. It never loads includes. Other directives and complex markup may need manual review.

Additional language profiles recognize common JUnit, NUnit, xUnit, MSTest, PHPUnit, Pest, Minitest, RSpec, XCTest and Swift Testing patterns. Discovery considers up to 4,000 entries and 200 source files, favoring test paths after the first 100 reads. Each source sample is limited to 128 KiB of text after the normal file size filter. Generated code, uncommon test layouts, nested modules and mixed-language repositories may need review. A declaration and assertion in the same file need not belong to the same test. No detected declaration proves a passing test.

The local HTML report prioritizes blocking findings before ceiling reasons, then remaining suggestions by deduction. Setup coverage and weighted readiness are separate. The Scoring and Evidence views use native browser controls. Treat the report as private, since it can include project-specific command names.

## Local changes in 0.8.0

~~~sh
node bin/check.js ../app --snapshot=before.json
node bin/check.js ../app --baseline=before.json --html=changes.html --fail-on-new
~~~

Use a new simple JSON filename inside the scanned root. Keep reports and baselines private and outside version control. The baseline contains rule IDs, a tool selection hash, score and SHA-256 fingerprints of findings. Use the same CLI and selection. A line shift alone is neutral. Matching counts equal findings per rule, file and explanation. A renamed file can count as a resolution and a new issue. Exit 1 signals new findings with this flag, exit 2 signals invalid input.

JSON includes inventory, diagnostics, optional related locations and a delta when comparing. Lines start at 1. Missing evidence and unlocatable issues have no invented line number. Conflicts report a first opposing pair per policy family with proposed wording. Edit the appropriate source yourself after reviewing both instructions. Detection uses English phrases outside fences and cannot infer every condition or scope. Shell analysis recognises a limited set of literal success overrides and failure guards. It never runs project commands.

### Additional tools

~~~sh
node bin/check.js ../app --import=gemini
node bin/check.js ../app --sync --tools=cursor,copilot,gemini,aider,roo,cline,windsurf
~~~

Review each preview locally, then repeat that one command with the printed confirmation hash. Only import trusted instructions that should apply everywhere. The preview may contain private information. A few literal credential patterns are blocked, but this is no guarantee of safe content. Imports read one designated file, strip initial front matter, and refuse existing managed markers or a different central share block. Sync is separate. Its default remains Codex, Claude, Cursor and Copilot. Do not sync back into a manually maintained source without reviewing duplicate wording.

Additional paths are GEMINI.md, CONVENTIONS.md, .roo/rules/guardrails.md, .clinerules/guardrails.md and .windsurf/rules/guardrails.md. The default scan considers up to 40 Markdown files per added tool directory and legacy .windsurfrules. An adapter means a file mapping. Whether an editor actually loads these files depends on its settings.

### Local advisory checks

Checks cover headings, fences, possible incomplete links, root EditorConfig sections and common values, and llms.txt titles and list links. Suggestions about optional structure are advisory. EditorConfig inheritance, every glob, full Markdown parsing and remote link availability are outside scope. MCP inspection checks strict JSON in .mcp.json, mcp.json, .cursor/mcp.json, .vscode/mcp.json and .windsurf/mcp.json. It checks up to 512 server entries per file for transport, argument type, URL hygiene and suspicious environment or header values. No server starts, credentials are never included in these findings and no URL is fetched. From 0.9.0, VS Code files may contain line and block comments. Trailing commas and vendor extensions may require manual review. Server locations refer to the entry. Input files are limited to 512 KiB. Additional advisory diagnostics cap at 500 plus a limit notice. They affect the review status separately from the numerical score.

## 0.9.0 interpretation limits

The shell check models a single final literal fallback or sequence and simple success chains under common POSIX shell semantics. A nonzero exit can preserve a failure while a multiple of 256 can appear as success. The scanner never executes these commands. Unknown shell constructs need human review. Existence of an arbitrary executable is not inferred from its name.

Quoted blocks, questions and HTML comments are excluded from policy conflict matching. If your policy lives inside these constructs, review it separately. The scan does not infer context-dependent exceptions. Keep a fresh snapshot after upgrading. A change to the affected MCP server now changes the finding fingerprint, even at an identical file and line. Names are included only as hash input. Keep the hashes private too.

One read-only scan may reuse up to 4 MiB of file contents and 8,000 directory entries. Run on a stable working tree. Import and write confirmations still re-read their inputs.

## 0.10.0 · Compound scripts, scoped instructions and local batches

The static parser now models short-circuit AND and OR lists, sequences, grouped commands, exit codes and common logging commands. It considers one failing command at a time. Nested groups are limited to ten levels and 32 potential commands. Alternate executables, pipelines, dynamic expansion and complex shell programs may require manual verification. The checker does not run your project scripts.

The CLI looks for up to 40 top-level .github/instructions/*.instructions.md files in addition to the existing tool paths. For English policy conflicts, initial globs, applyTo and paths fields with literal directory prefixes can separate frontend/** from backend/**. An alwaysApply rule stays global. Unsupported patterns are treated conservatively. This is a prefix comparison, not a YAML or glob engine. Command checks are still rooted at the selected repository. This does not model every editor's precedence rules.

The CLI checks relative links in its selected README. The benchmark also exercises that same resolver on nested Markdown documents. Generated site paths may not exist in the source checkout. Links inside code fences and comments are skipped.

~~~sh
node bin/batch.js ../app ../library > private-results.jsonl
node bin/batch.js --apple-git ../app ../library > private-apple.jsonl
~~~

One JSON report per project in input order. Choose new output files outside your repositories. Output can include private paths. On error the batch stops with exit 2 and earlier rows may already have been written. The optional Apple mode resolves the default Xcode or Command Line Tools Git once for the batch. It can select a different Git than your shell. This affects only the child processes. Normal scans respect the existing PATH.

Run npm run test:portable on each target system from the source checkout. It requires Node 18 or newer and exercises path handling, CRLF, spaces and Unicode, the CLI, rule overlap, nested scripts and the read-only batch. Path emulation on one OS cannot replace running on another.

## 0.11.0 · Recheck while editing

~~~sh
node bin/check.js --repeat ../app
node bin/check.js --repeat --apple-git ../app
node bin/check.js --stream
~~~

Repeat prints a report immediately and runs another full check on each blank line. Enter q or close input to stop. Stream accepts a JSON string containing a directory path on each line. Send one request, wait for its single-line JSON report, then send another. The first request includes startup. Only pipe trusted local paths into this interface. A malformed request stops the process with status 2. Reports contain private paths. Both modes are read-only and refuse other scan or write options.

The optional Apple mode selects Git from the system developer tools at startup. This may differ from your normal Git selection. Standard mode keeps your PATH. No background service, shared result cache, socket or persistent configuration is created. Batch, stream and repeat reuse the JavaScript runtime. Each request creates a fresh file reader and rechecks worktree, index and ignore state. A scan is not an atomic filesystem snapshot.

## Local recovery

Before confirmed fixes, imports, sync and template creation, the Node CLI saves
the original contents of edited files (or records that they were absent) in
~/.founder-repo-check/backups outside the working tree. These files can contain
private text. They are local plaintext. Protect your home directory, keep it
out of shared sync folders and remove old records when no longer needed.
If a private backup cannot be verified the write stops. On Windows the
directory inherits the user profile ACL. Use a private user profile.

Use the printed --restore=... option in the same project to preview recovery.
Review the affected files and repeat with the displayed --confirm=... option.
This also saves an undo record. Recovery removes newly created files only when
their content still matches. It rejects changed files and links. Review any
partial failures manually. Use a stable working tree without concurrent edits.
Reports, badge exports and directories are outside the edit recovery scope.
