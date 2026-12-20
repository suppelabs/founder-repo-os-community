# Founder Repo Check · Editor preview

Install the local VSIX using Extensions → Install from VSIX. Open AGENTS.md,
CLAUDE.md or GEMINI.md beside package.json in the same folder. Try adding
`npm run --silent missing` to an instruction file. Correct the script name
and watch the warning disappear. The Problems view also identifies conflicting
instructions between open files. Run Founder Repo Check: Refresh open files
to refresh immediately.

By default only open buffers are compared, up to 64 files and 262,144 characters each.
There are no file writes, repository commands, telemetry or network requests.
Workspace selectors and multi-package manifests are outside the npm check.
This extension and the stdio language server use the same local diagnostic
module. The extension runs it directly. Other editors can start the server
with `founder-repo-check-lsp` and full document synchronization. Run the
separate CLI for a repository-wide review.

## Optional workspace review

Run **Founder Repo Check: Review workspace** in a trusted local folder to
include closed files in this session. Unsaved buffers take precedence.
The extension checks instructions, README and npm manifests by directory,
including nested packages. It refreshes after changes to supported paths.
Limits are 512 disk files, 20,000 entries, 256 KiB per file and 8 MiB total.
Hidden folders, dependencies, build output and symlinks are skipped.
Use the CLI for the full rule set. Remote folders only support open buffers.
