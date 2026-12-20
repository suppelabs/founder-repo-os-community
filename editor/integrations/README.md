# Optional editor recipes

Use a trusted installation of the local package. Prefer an absolute path
to its executable. Never replace an existing settings file with these samples.

* Neovim 0.11+ can load frc.lua after the LSP executable is on PATH.
  Open the related Markdown and package.json buffers in the same folder.
* Zed users can add the task object to their tasks.json and run it manually.
* JetBrains users can copy the values in jetbrains.xml into Settings → Tools →
  External Tools. Select the installed executable as Program. This is a
  settings example, not a plugin or an automatic import.

The last two recipes invoke the CLI on demand. Only the Neovim sample uses LSP.
Check the resolved executable before use. No settings are changed at install.

### Local acceptance fixtures

Run the host checks only from a new test directory containing the recipes,
a disposable Git folder called testproj and the installed executables on PATH.
Use a package.json with a qa script and an AGENTS.md containing a single line
of text reading `Run npm run missing`. Run Neovim with
`nvim -u NONE -i NONE --headless -l nvtest.lua` to test the LSP change.
ToolTest.java uses IntelliJ's own ToolsProcessor and process runner with
a mock application and a test working directory. Supply the matching JetBrains
runtime and IntelliJ lib jars on its classpath. This is a component test only.
For Zed, invoke the task in the disposable project and check its terminal output.
