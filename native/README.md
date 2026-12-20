# Founder Repo Check — native preview 0.16.0

This local macOS CLI runs the default read-only scan. It emits the full JSON
report on stdout. No daemon, package download, previous scan or Node runtime is
required. It is a hybrid. Rust owns file I/O, Git probes, parallel ecosystem discovery,
Cargo test and assertion detection, Rust source masking, numeric scoring and
process lifetime. The existing JS rules run inside the macOS JavaScriptCore
framework. No code from the scanned project is evaluated as JavaScript.

## Build and test from the kit root on macOS

Use a trusted checkout, rustc, Node for bundling and tests, and Apple developer tools.

    d=$(mktemp -d /private/tmp/frc-test.XXXXXXXX)
    sh native/build.sh "$d/frc"
    "$d/frc" --apple-git . --json
    node native/test.js "$d/frc"
    node native/bundle.js > "$d/rules.js"
    FRC_GIT="$(xcrun --find git)" FRC_BUNDLE="$d/rules.js" rustc --edition 2021 --test native/main.rs -o "$d/unit" && "$d/unit"
    npm test
    npm run benchmark
    npm run test:reference

The optional --apple-git flag selects the Apple Git path located by xcrun at build
time. Rebuild if Xcode moves. Without that flag the executable uses git from PATH.
Unknown Git status earns no credit. Use trusted Git tools and a stable checkout.
The executable is not a sandbox. Keep untrusted projects in isolation.

The portable Node CLI remains the tool for writes, reports in other formats,
tool selection, history and interactive mode. Unsupported options are rejected.
Unusual URL authorities including international domains and most IPv6 literals
can receive extra review warnings in this preview. Path handling assumes UTF-8.
Recheck custom URL cases with the Node CLI. The build extracts delimited sections
of bin/check.js and must be retested after any CLI refactor.

## Reproduce the cold-start measurements

Use the directory from the build steps. CORPUS is a local collection of unpacked
source snapshots in data/owner--repository/repo directories. The timing suite
verifies the file hashes from benchmark/projects.json before testing.

    mkdir "$d/tmp"
    cp -R bin benchmark/isolated benchmark/projects.json native/cold.py native/driver.js native/parity.py "$d/"
    cd "$d"
    python3 cold.py "$CORPUS"
    python3 cold.py "$CORPUS" --direct
    python3 cold.py "$CORPUS" --inherited
    python3 parity.py "$CORPUS"

cold.json includes the original shell wrapper. direct.json launches sandbox-exec
with the same policy and environment directly. inherited.json launches each new
process from an isolated parent. Each mode alternates the order on 12 projects
for three rounds. Each measurement includes the scanner process, Git, the full
report and process exit. JSON comparison happens after timing. The OS disk cache
is not purged. The Node reference uses the original Git lookup path while
the Rust binary uses --apple-git. These figures measure the whole configuration.

## Portable host (experimental)

Run the following from the kit root on Windows or Linux with rustc and Node
on PATH. On macOS these commands exercise the same portable rule transport.

    node native/build.js ./frc-portable.exe
    node native/test.js ./frc-portable.exe

The Rust executable contains the rule bundle. It starts the Node executable
identified at build time as a private child. Use the same machine and a trusted
Node installation. Rebuild when Node moves. The Rust side performs bounded
reads, Git checks, Cargo analysis and ecosystem discovery. The child evaluates
the bundled rules with synchronous framed messages. It does not import JS from
the target project. The vm context is not a security sandbox.

The portable variant requires a stable filesystem during inspection. Linux and
Windows use component checks and final-file protections. They do not provide
the macOS atomic no-symlink guarantee for parent directories. The test suite
creates symlinks, which requires the corresponding Windows privilege.
Only macOS was available for local execution. No Linux or Windows binary is
distributed with this preview.

## Local comparison

Reuse the private workspace above. Place the 0.12 binary at prior and the
current one at frc. Copy benchmark/bench.py, benchmark/paired.py,
benchmark/challenge.py, benchmark/sync.py, native/compare.py and native/results.py
there, along with the pinned tools and extra folders. The sync suite uses a copy
of bin in package/bin. For paired.py and challenge.py set the following after
the bench import to run the read-only CLI.

    commands['frc']=[root/'frc','--apple-git','--json']

Run paired.py and challenge.py before results.py. Run sync.py separately on
its synthetic data. Run compare.py with the corpus argument as above, with
and without --direct. The old shell wrapper is the historical comparison.
Only scanner tools enter the latency comparison. Sync tests use the Node CLI.
A generic coordination warning is not evidence of conflict localization.

## 0.14 preview

A parallel Rust walk now finds test candidates in JavaScript, TypeScript, Python
and Go. The JavaScript rules still evaluate assertion evidence, shell semantics,
documentation and the final score. Rust does not replace the rule host yet.
The historical 0.13 and 0.14 reports intentionally have different diagnostic
sets. Use [the retest harness](../benchmark/retest/README.md) to compare them.
Restore support belongs to the Node CLI. The native executable stays read-only.

## Platform acceptance

From a trusted checkout on each OS, run `node native/platform-test.js` with
Rust, Git and Node installed. It builds a temporary portable executable, tests
path handling, checks full reports against Node, and emits the actual OS,
architecture and tool versions only after success. No package install is needed.
A macOS run cannot certify Windows or Linux. Run native/test.js separately
where file and directory symlink creation is permitted.

The 0.15 preview uses Rust for numeric group scoring and caps. The evidence
classification and rule evaluation still require JavaScript. The CLI shares up
to 1,024 small directory listings per process for a single scan. It never uses
a cached listing as permission to open a file. Scan a stable working tree.

The 0.16 preview starts Git inspection before the directory walks. In both
native hosts Rust masks JSONC comments while preserving UTF-16 offsets and
normalizes decoded repository-relative links. URI decoding, JSON parsing and
several rule families still run in JavaScript. The portable macOS run exercises
the Node bridge only and is not evidence for a different operating system.
