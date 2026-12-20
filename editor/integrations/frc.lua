-- Neovim 0.11+. Requires the reviewed local executable on PATH.
vim.lsp.config('founder_repo_check', {
  cmd = { 'founder-repo-check-lsp' },
  filetypes = { 'markdown', 'json', 'jsonc' },
  root_markers = { '.git' },
  flags = { allow_incremental_sync = false },
})
vim.lsp.enable('founder_repo_check')
