# Command validation on 39 held-out manifests

On Apple Silicon macOS, from the source root, use a fresh directory. Fetch requires network access. No external project scripts are installed or executed.

~~~sh
set -eu
work=$(mktemp -d /private/tmp/frc-review.XXXXXXXX)
sh native/build.sh "$work/frc"
cp benchmark/isolated benchmark/holdout/{freeze.json,blind.py,frozen.sha256,fetch.py} "$work/"
cd "$work"
mkdir hold tmp
shasum -a 256 -c frozen.sha256
python3 fetch.py
python3 blind.py frc
~~~

The expected failure counts are 39, 39, 39, 0 with zero skips. Each manifest is tested with a missing script, missing local entry point, unconditional failure, then a valid script. Each project contributes four correlated cases. Only the agent-commands signal is counted. This is a developer-run synthetic check. Original repository health, unexpected real-world faults and overall false alarm rates cannot be inferred. Changed upstream manifests require an archived copy with the recorded SHA-256. Do not silently substitute new versions.

For separate competitor fixtures follow [the comparative protocol](../README.md). Run python3 subset.py immediately after paired.py. Use python3 paired.py --apple-native with the compiled executable named frc in the comparison directory to evaluate native signals.
