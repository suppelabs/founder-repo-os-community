# Reproduce the additional checks locally

Keep the original agnix comparison separate. The examples were known during
development. This is an internal regression test, not a held-out ranking.

## Local prerequisites

Use the trusted standalone macOS toolchain from CATALOG.md, the source
root in KIT, the agnix 0.66.2 knowledge base, the separate trusted TypeScript
6.0.3 compiler module in TS and a new scratch directory outside any project.
No npm install, server, credentials or uploads are needed by these scripts.
Check the sandbox wrapper before running any tools. The scanner under test
and its reference compiler must be trusted local builds. Do not execute
package scripts or load plugins from the projects under test.

Run the original catalog first. Copy its coverage.csv to before.csv.
Leave catalog.py, rules.json, agnix, isolated, frc and the empty tmp directory
in the scratch directory. From that directory run the following.

```sh
set -eu
cp "$KIT"/benchmark/retest/{recheck.py,extended.py,extra-map.json} .
node "$KIT/benchmark/retest/typescript-options.js" "$TS" > regenerated.js
cmp regenerated.js "$KIT/bin/ts-options.js"
node "$KIT/benchmark/retest/compiler-cases.js" "$TS" > compiler.json
python3 recheck.py
python3 extended.py
```

The Python scripts use assertions. Do not disable them. The 375 previously
unconfirmed pairs are tried as direct file arguments, including alternate
file locations. Only pairs with the expected agnix ID on the bad example
and without it on the control qualify. FRC still scans the folder. The
first matching path is recorded. Failed attempts must be reported separately.
Check the peer_delta column for the exact ID before counting a match.
The expected diagnostic on each side must be absent on its own control.
Other warnings are not suppressed and require separate review.

## TypeScript

compiler-cases.js obtains an independent type verdict from the compiler
on each option in isolation, using convertCompilerOptionsFromJson. The
option table was derived from that compiler as well. This is a compatibility
check, not an external evaluation. Each row represents a field, not a
different algorithm. These cases are outside the main remit of agnix.
No checking of resolved imports, inherited configs, compilation or runtime
behavior is implied. Do not add these counts to the AI comparison.

Optionally run a smoke test with real config files in trusted public package
copies under tools and extra. The original copies are not distributed.

```sh
find tools extra -type f -name tsconfig.json -print0 |
  node "$KIT/benchmark/retest/real-ts.js" "$TS" > real-ts.json
```

The smoke test deduplicates by file hash. It mutates one selected option
per file in memory. Different inputs change the sample size. It cannot
replace review by a neutral evaluator.

## Additional contexts and distribution advice

After the 66-context pass keep the same files, wrapper and binaries. Run in the
same scratch directory with Python assertions enabled.

```sh
cp "$KIT"/benchmark/retest/{info,context-delta,verify-context}.py .
python3 info.py
python3 context-delta.py
python3 verify-context.py
```

The second search enables Info and varies paths together. It cannot attribute
results to either factor alone. The fixed, alternate and additional groups are
disjoint. The four revisited fixed examples are never added to the denominator
twice. Publication hints appear in publicationAdvice, outside the score and
diagnostic list. The mappings are regression expectations selected with knowledge
of these examples. They do not measure performance on unseen projects.

For a separate review, freeze both binaries, their configuration and a set of
new labeled pairs before opening the reports. Use two reviewers, reconcile
disagreement before revealing tool names and report per-category recall,
control false positives and skipped cases. Keep diagnostic and advice scores
separate. Never include a real credential or execute repository hooks.

## Third context pass

From the same isolated scratch directory, after verifying the previous groups:

```sh
cp "$KIT"/benchmark/retest/{contexts-next,verify-next}.py .
python3 contexts-next.py
python3 contexts-next.py --ours
python3 verify-next.py
```

This targets 139 of the remaining 284 IDs with 259 context variants. Each
successful ID is counted only once. The ID maps are reviewed regression
expectations, not an independent reference. The 42 new matches comprise
30 literal examples on alternate paths, 11 snippets embedded in identical
Markdown frontmatter and one explicit expansion of a length placeholder.
The matched.csv output records each path and mode. remaining.csv records
unresolved IDs and whether the third pass tried a new context for each.
A diagnostic delta on a pair does not establish full rule equivalence, and
some manifest checks advise on metadata rather than runtime behavior.

## Fourth context pass

After verify-next.py produces remaining.csv, keep the same scanner,
agnix build and scratch directory. Run:

```sh
cp "$KIT"/benchmark/retest/{policy-context,verify-policy}.py .
python3 policy-context.py
python3 policy-context.py --ours
python3 verify-policy.py
```

This tests 160 path variants for 100 of the previous 242 IDs. All fixtures
are literal. Only one match per ID counts. See policy-matched.csv and
policy-remaining.csv. Neither the paths nor the expected mappings are blind.

The Kiro checks inspect simple policy examples in the selected tree only.
They never read settings from the user's home or infer the active permissions
of an editor. The YAML subset covers simple block mappings and inline lists
and mappings. It is not a YAML validator. Comments, aliases, multiline
scalars and other unsupported layouts may require manual review. A wildcard
order hint concerns first-match network filters only. General deny precedence
still applies. See https://kiro.dev/docs/permissions/ for scope and effects.

## Fifth pass, reconstructed project trees

After verify-policy.py, keep the same pinned binaries, rules.json and scratch
directory. Use a separate temporary directory per side of each pair. The runner
writes only predetermined relative paths. No project command should be run.

```sh
cp "$KIT"/benchmark/retest/{trees,verify-trees}.py .
python3 trees.py
python3 trees.py --ours
python3 verify-trees.py
```

These 32 authored pairs reconstruct contexts from previously unresolved IDs.
Many examples in the source catalog are prose. These are new fixtures, not
literal replays. A match requires the peer ID on the bad side only and a
reviewed related scanner ID on the bad side only. Count each ID once. Keep
the eight unconfirmed targets in tree-remaining.csv. Other diagnostic
differences remain in the raw CSVs. This is a regression test with known
labels, not an independent ranking or an exact implementation of every rule.

Relationship checks use the scanner's existing local file reader. They look at
selected workspace roots and immediate children, not arbitrary descendants.
Import checks handle simple standalone Markdown imports. Size warnings use a
default budget rather than a user's effective configuration. Long skill
warnings count characters, not model tokens. Cross-file command and permission
differences are review prompts. Files may intentionally target different tools.

## Client candidates and tool-specific retest

Run after the tree pass, with the same isolated wrapper, binaries, rules.json,
catalog.py, catalog.csv, tree-remaining.csv and writable tmp directory.

```sh
cp "$KIT"/benchmark/retest/{clients-pairs,target-pass,verify-clients}.py .
python3 clients-pairs.py
python3 clients-pairs.py --ours
python3 target-pass.py
python3 target-pass.py --ours
python3 verify-clients.py
```

These are two disjoint internal regression sets. The first uses our own
candidate pairs for 55 entries without published examples. Some inputs are
deliberately minimal. The control side only establishes the absence of the
target diagnostic. It may have other issues. The second runs the remaining
201 literal pairs on a project tree, selecting a specific agnix tool where
applicable and the generic profile otherwise. Never run repository commands.

A related ID in new-evidence.csv shows that the two tools distinguished
that example on the reviewed dimension. It does not certify complete
schema support, equivalent behavior on changes to the examples, or that
the examples are independent. Keep both raw outputs. Unconfirmed rows
are excluded from the count. New control data must be evaluated separately.

Finally, after every group's verification has passed, copy ledger.py into
the scratch directory and run python3 ledger.py. The consolidated ledger.csv
uses one row per catalog ID. Revisited distribution cases are counted once.
The three labels are example-related findings, distribution-only advice and
unconfirmed target behavior. The ledger contains no project code.
