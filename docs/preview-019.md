# Local preview 0.19

Install from a reviewed local archive outside the target project.

```sh
npm install --ignore-scripts --offline --prefix ./frc-tools ./founder-repo-check-0.19.0.tgz
./frc-tools/node_modules/.bin/frc-start ../my-project
```

Use the full CLI from the same directory for the commands below. Replace
the executable name with its full path if the directory is outside PATH.

## Compare several reviews

From the same repository root, save one new file after each review.
Supply the files in chronological order. Choose the same tool set every time.

```sh
founder-repo-check --snapshot=before.json
founder-repo-check --snapshot=after.json
founder-repo-check --trend=before.json,after.json
```

Snapshots contain scores, tool selection hashes and finding fingerprints.
Keep them private and outside commits. The graph accepts 2–32 snapshots.
It does not prove that the files belong to the same project or scanner version.

## Review a change safely

Use `founder-repo-check --fix` for a preview. Review every proposed file
and repeat with the printed confirmation only if the preview matches your
intent. Use a trusted, stationary working tree. Keep the restoration ID.

MCP and Claude findings are review prompts. Review them even at a high
score. The checklist can prompt for permission review, but no settings
are changed. Elixir, Dart, Zig, Kotlin DSL, CMake and Deno have introductory
manifest hints. Verify the suggested test command locally. It is not proof
that the tests run. Flutter projects are excluded from the Dart hint.
