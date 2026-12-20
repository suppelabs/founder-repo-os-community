# Founder Repo Check comparative protocol

Run from the source checkout. The benchmark is separate from the npm package. It compares specific CLI tasks, with no universal ranking. These are development fixtures, including known regressions. They do not measure performance on unseen issues or independently labelled repositories.

## Local setup

Reference host is Apple Silicon macOS with sandbox-exec, Python 3, Node 24, Git and npm. Use disposable storage, no credentials and trusted pinned tool distributions. The macOS wrapper expects node on /usr/local/bin or /usr/bin. It denies network access during scans. The optional npm install steps require access to the registry.

~~~sh
work=$(mktemp -d /private/tmp/frc-comparison.XXXXXXXX)
cp benchmark/*.py benchmark/isolated benchmark/projects.json "$work/"
mkdir -p "$work"/{package,tools,extra,tmp}
cp -R bin "$work/package/"
cd "$work"
(cd tools && npm init -y && npm install --ignore-scripts --no-audit --no-fund --save-exact @intellectronica/ruler@0.3.46 check-ai@0.1.6)
(cd extra && npm init -y && npm install --ignore-scripts --no-audit --no-fund --save-exact @agentlinthq/cli@2.3.0 rulesync@52.0.0)
~~~

Place the agnix 0.66.2 native arm64 macOS executable at tools/agnix. Reference SHA-256 bbb02dd4d24aac098fe16d0e772f152b26ebaff8e98a33140908448df7d9f828. The companion evidence archive includes the two reference dependency locks. For exact dependencies use npm ci with their package manifests and scripts disabled instead of resolving again. The older founder-repo-check in the tools lock is unused. The benchmark always invokes package/bin/check.js.

~~~sh
python3 paired.py && python3 challenge.py && python3 results.py
python3 sync.py
~~~

Cases.csv records 112 comparisons and Inventory.csv another 20 presence checks. A bad case should fail and a control should pass. Unknown is not a pass. Compare AgentLint cmd-cross-reference only with command tasks. For agnix count CUR diagnostics on Cursor and XP-006 on conflict tasks only. A matching rule code does not guarantee identical explanations. For check-ai only equivalent inventory keys are scored. Other features are outside this comparison. The script exits with failure on a Founder Repo Check mismatch.

Sync uses six synthetic text variants and fresh directories for each tool. Apply A twice, switch to B, append a user note directly to output, then apply C. Ruler uses one shared AGENTS.md. Rulesync uses root.mdc and Copilot. Founder Repo Check uses guardrails.mdc and Copilot. Preservation tests exact bytes inside the resulting files. Generated files may be intended for replacement. Backup creation is recorded separately. No editor or hosted agent is exercised.

## Optional serial latency test

Use the twelve commits in projects.json. For each, prepare a source-only tree at CORPUS/data/owner--repo/repo without .git. From the corresponding GitHub source archive retain regular files up to 524288 bytes, stripping the archive root and excluding links. Never execute project scripts. latency.py verifies the file paths and contents against the recorded tree hashes and stops on any difference. It creates a fresh Git index context per project, rotates tool order, times each CLI three times with the isolation wrapper and validates parseable JSON. Archive digests refer to the originally downloaded archives, which may have different packaging at a commit URL.

~~~sh
python3 latency.py /path/to/CORPUS
~~~

Compare medians and the 35th sorted observation out of 36 as nearest-rank p95. Startup, machine load, Git and sandbox overhead affect the result. The four scanners inspect different scopes. Sync tools are excluded from latency.

## Reference checks in 0.9.0

From the checkout on macOS, run npm run test:reference. Only these test scripts invoke /bin/sh with fixed synthetic inputs. oracle.js uses 64 outcome checks and 70 human-readable expectations authored during development. independent.js compares 1,024 status combinations against a separate shell process. These are structured variations of two operators, not independent samples of real projects.

The JSONC comparison uses the reference package already installed in the disposable environment. Run node benchmark/jsonc-reference.js "$work" with jsonc-parser 3.3.1 under extra/node_modules. It compares validity, key locations and parsed values for 280 cases. Keep this package out of the CLI.

For the additional local project check copy transfer.py beside bench.py in the comparison directory and run python3 transfer.py /path/to/CORPUS there. It expects ten cached source trees in the same layout as the serial test, with meta.json and src.tgz beside each repo. Check archive hashes against the accompanying transfer report. It checks repeatability and inventory, then adds a valid and invalid fixture to disposable copies. These are controlled mutations. Natural defect recall is unknown.

## Controlling for the Apple Git launcher

Copy paired-speed.py into the disposable macOS comparison directory. Put the matching 0.8.0 CLI in previous/bin and 0.9.0 in package/bin. Run python3 paired-speed.py /path/to/CORPUS after latency.py has validated the corpus. This rotates four modes, comparing both versions via the system launcher and the active Xcode Git directory selected once via xcrun. The latter is a diagnostic configuration for batch scans. The initial resolution is excluded from timed invocations. The program checks Git versions and compares full JSON excluding the temporary root between configurations for each tool version. It stops on unverified Git state. It changes no host settings and grants no additional permissions.

## 0.10.0 · Independent local paths and conditional commands

Run python3 benchmark/blind.py CORPUS labels.json on the cached corpus, then hash the labels before testing. The script checks source archive hashes, filters literal inline link candidates, and keeps labels only where archive membership agrees with the extracted filesystem. Use node benchmark/score-blind.js labels.json CORPUS. It invokes the production resolver on the corresponding document and counts unsupported cases separately. This measures resolution of selected links, not the discovery of every link, published site URLs or human judgements. The original implementation and scorer were frozen before the first score. Record later retests separately.

Run node benchmark/flow-reference.js on a POSIX host. Only test-owned literal programs are sent to the shell. Compare 48 grouped programs against four success and failure combinations each.

After validating the timing corpus with latency.py, run python3 batch.py CORPUS in the isolated comparison directory. Four pairs alternate the order of the normal and optional Apple mode. Timing includes initial Git selection and all twelve child processes. The medians of batch averages are distinct from single CLI measurements.

## 0.11.0 · Request latency

Use an isolated macOS benchmark directory containing isolated, projects.json, response.py, interactive.py, tmp/, previous/bin (0.10.0) and package/bin (0.11.0). Run python3 response.py CORPUS then python3 interactive.py CORPUS. The first script verifies twelve tree hashes, rotates old and new one-shot commands, checks parsed result equality, and measures a persistent session from request write to reception of the full JSON line. Its first request is reported separately. The second runs a fresh interactive session for each project and compares all terminal report bytes to a normal one-shot scan. Timings include Git checks and output delivery but exclude human typing and rendering. Repeat timing is not a one-shot CLI benchmark.
