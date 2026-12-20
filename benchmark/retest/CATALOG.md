# Reproduce the local catalog check

Use an isolated macOS benchmark directory with a tmp subdirectory, the
benchmark/isolated wrapper, an executable named agnix (0.66.2), the native
scanner named frc and the two catalog scripts. Use the original rules.json
from https://github.com/agent-sh/agnix/blob/v0.66.2/knowledge-base/rules.json
with SHA-256 13bd83c195a192e2d53b119089d55bbee42663f8406f6f5cb7902dc3c4a212c3.
Keep the harness outside any customer repository. Run python3 catalog.py
then python3 catalog-review.py. No commands from examples are executed.

The harness maps each category to one representative path. Individual
examples may be partial, involve other paths, need multiple files or depend
on client versions. A missing trigger is inconclusive. The comparison
requires an ID on the bad example and no such ID on the control. This misses
changes in the text, count or location of an identical ID. Related findings
were reviewed for this dataset only. They are not equivalent implementations.
A rule catalog is not a representative sample of repository health tasks.
No private repository inputs are required.

For local OS acceptance run node benchmark/retest/platform-run.js from
the source root with Node and Git available. Redirect stdout to a new file
outside the source directory. Report the OS actually recorded in the JSON.

## Supplemental configuration controls

Run `node benchmark/retest/client-controls.js` in the kit. The nine pairs
are hand-written regression tests, not an independent benchmark. The forty
malformed inputs check robustness, not detection accuracy. The client
reviewer handles strict JSON only. The rule document reader recognizes a
limited subset of flat frontmatter and simple lists. Review skipped or
complex YAML and JSONC manually. Advisory findings such as very short tool
descriptions should not be interpreted as schema errors.

Check the good-only column separately. A control for one rule may trigger
another rule. In particular Cursor skills and Kiro V3 hooks use different
paths from the category defaults. Do not treat these as matched controls
for measuring a general false-positive rate.

## Additional advisory controls

Run `node benchmark/retest/advice-controls.js` from the kit. These regression
cases were written by the implementer. To inspect new signals on *all*
control inputs, including warnings shared by each pair, create all.json
in the isolated catalog working directory after running catalog.py.

```sh
python3 - <<'PY'
import csv,json
with open('catalog.csv') as f:
    rows=[[r['id'],r['test_path']] for r in csv.DictReader(f) if r['agnix_target']!='no_pair']
with open('all.json','w') as f:
    json.dump(rows,f)
PY
node "$KIT/benchmark/retest/advice-delta.js" "$TRUSTED_PREVIOUS_KIT"
```

Set KIT to the current source root and TRUSTED_PREVIOUS_KIT to a trusted
local checkout of 748abf0. Both implementations run on synthetic, single-file
in-memory inputs. An added warning on a control requires review. It does
not measure real-world precision, especially for missing companion files.
The control audit does not use customer data.

## Supplemental command comparison

Use the trusted isolated benchmark directory and the tools described in
benchmark/README.md. Copy benchmark/bench.py, benchmark/paired.py and
benchmark/retest/command-delta.py alongside coverage.csv. Verify that
tools/agnix and agnix are byte-identical. Use python3 paired.py --apple-native
on macOS, then python3 command-delta.py. The added tool runs on the existing
command and body fixtures without changing the cases. The reducer is pinned
to this catalog and peer output. It stops for manual review on other outputs.

Report the catalog and supplemental results separately. The catalog pairs
were available to the implementer. The command set was developed internally
and 16 cases concern variants of a missing script. These cases measure static
signals for individual examples, not distinct rules or accuracy on unknown
repositories. Keep the four counting variants together when sharing results.
The previous CLN-001 mapping missed an existing diagnostic. It is counted as
an adjudication correction. The two intentionally omitted plugin advisories
are still omitted. A single policy fragment in OC-PM-005 produces a new
top-level setting warning when treated as a full OpenCode config.

## Disputed cases, agnix 0.66.2

In a disposable copy using the isolated wrapper above, place the 788-row
ledger.csv produced by ledger.py next to catalog.py, clients-pairs.py,
upstream.py, rem.py, focused.py, adjudicate.py and expected-signals.txt.
Use the agnix tag's tests/fixtures under agnix-0.66.2/tests/fixtures and
crates/agnix-core/src/schemas/vendor/pi-theme.json as pi-theme.json.
Use a native build from fe12c9b as prior, and the candidate as frc.

Run python3 upstream.py, python3 focused.py --prior, python3 focused.py,
then python3 adjudicate.py. Keep assertions enabled. Use a fresh tmp directory.
The 335 roots overlap and are not independent samples. Only the exact
agnix rule ID establishes a witness. In the 72 follow-up pairs, only a
named diagnostic added relative to the control counts as a related signal.
The map was reviewed after development. This is a regression set, not
held-out accuracy or certification of semantic equivalence.

## Complete replay of 206 disputed signals

Use a fresh disposable lab, the same pinned fixture tree and the cases.csv
from adjudicate.py above. Copy witness.py, probe.py, controls.py, verdict.py
and paired-map.txt beside the earlier scripts. Run with assertions enabled:

    python3 witness.py
    python3 probe.py
    python3 controls.py
    python3 focused.py
    python3 verdict.py

The final command requires a unique vote for every ID. It fails unless
the exact agnix ID and its explicitly mapped local diagnostic appear on
the original and disappear on the control. The original 72 pairs include
five Windsurf cases that also have upstream witnesses. The remaining 134
use a reduced root from upstream. controls.py modifies disposable copies
only. A presence control removes a file. A replacement substitutes a minimal
document. Neither establishes that the entire configuration is valid.
All examples are development regressions, not an independent accuracy sample.
There is no agnix binary or rule database in the shipped scanner.
