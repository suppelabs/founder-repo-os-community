# Reproduce the local comparison

This is an offline macOS benchmark. The harness does not install packages,
contact repositories or upload results. Use Python 3, Node, Rust, Apple Git and
sandbox-exec. Use a trusted kit checkout and trusted local tool installations.
Do not place any secrets in the test directory. Do not disable Python assertions.

Supply the previous macOS executable and a directory with the following tools.
The two node_modules trees must contain working local .bin links and dependencies.

- tools/agnix 0.66.2
- tools/node_modules/check-ai 0.1.6
- tools/node_modules/@intellectronica/ruler 0.3.46
- extra/node_modules/@agentlinthq/cli 2.3.0
- extra/node_modules/rulesync 52.0.0

Provide an absolute CORPUS directory containing data/owner--project/repo.
The timing sample uses the revisions and SHA-256 file-tree hashes in
benchmark/projects.json. Prepare plain snapshot trees without .git, symlinks,
secrets or build artifacts. The wider parity test uses all available trees.
The harness checks the timing sample hashes. Dependency binaries and the
external source corpus are not redistributed.

    node benchmark/retest/pipeline-oracle.js > /private/tmp/frc-oracle-$$.json
    work=$(python3 benchmark/retest/prepare.py "$TOOLS" "$PRIOR") || exit 1
    cd "$work" || exit 1
    set -e
    python3 parity.py "$CORPUS"
    python3 paired.py
    python3 challenge.py
    python3 fresh.py
    python3 additional.py
    python3 sync.py
    python3 results.py
    python3 cold.py "$CORPUS" --inherited
    python3 compare.py "$CORPUS"
    python3 compare.py "$CORPUS" --direct
    python3 summary.py
    python3 assess.py

Run timing trials serially. Each tool starts a new process. Capture output
through exit and parse the report outside the timer. File caches are not purged.
The prior version is a control. Compare SDK variants separately. Generic XP-006
warnings are coordination signals, not necessarily identified contradictions.
File tests compare presence and absence in pairs. A missing supported signal
is not necessarily an erroneous warning. The sync suite compares active files in
chosen configurations. Only Founder Repo Check is tested for actual restoration.
Ruler uses AGENTS.md, the other two use Cursor and Copilot. Do not infer a total
ranking from selected tasks. Cases are synthetic and developer-authored.
The pipeline oracle uses fixed local shell functions, never repository commands.
Review outputs before sharing. Only publish aggregated data and redacted fixtures.

## Additional name holdout

From the prepared directory, run the following before the scan. Use the
original dependency snapshots for reproducibility. Only a package hash and one
eligible script name per manifest enter the frozen sample.

    python3 holdout.py freeze extra/node_modules tools/node_modules > frozen.json
    shasum -a 256 frozen.json
    python3 holdout.py

This uses 100 distinct manifest hashes when available. It pairs a present
alias with a removed alias in synthetic fixtures. Script names may repeat.
The original scripts are never executed. This is a deterministic check of
alias resolution and does not replace independent expert labels.

## Sealed package cases and offline review

After creating frozen.json, run these steps in the prepared test directory.
Use a fresh directory per experiment. The seal is created exclusively.

    python3 sealed.py freeze
    python3 sealed.py run

An independent Python JSON parser labels unmodified manifests and copies with
trailing commas. The sample excludes hashes in the previous name holdout.
It covers package parsing, not general repository quality. The frozen digest
is not an independent time stamp or a human audit.

After the two latency series and sync.py have completed, run

    python3 export.py review-output
    cd review-output
    shasum -a 256 -c SHA256SUMS
    python3 review.py

The small review directory is for recalculation. Full replication also
requires the source harness and pinned tools. No uploads are performed.
