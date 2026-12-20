# Run inside an isolated Windows checkout with Node, Git and Rust MSVC installed.
$ErrorActionPreference = 'Stop'
if ([Environment]::OSVersion.Platform -ne 'Win32NT') { throw 'Windows required' }
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
  foreach ($tool in @('git','node','rustc')) {
    & $tool --version
    if ($LASTEXITCODE -ne 0) { throw "$tool unavailable" }
  }
  foreach ($suite in @('native/platform-test.js','test/agent-config.test.js','benchmark/retest/platform-run.js')) {
    & node $suite
    if ($LASTEXITCODE -ne 0) { throw "$suite failed" }
  }
} finally { Pop-Location }
