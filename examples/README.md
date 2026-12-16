# Examples

The examples in this directory are synthetic workflow illustrations. They do not contain Founder Repo OS product code, customer repository content, credentials, production infrastructure details, or payment data.

- [Safe example workflow](safe-example-workflow.md)

## Compare three repositories

Open [compare.html](compare.html) from the extracted kit. Toggle the Node, Python and Go instructions. The examples are synthetic. To reproduce them from the kit root with Node 18+ and Git, run `node examples/compare.js`. It creates three temporary Git repos and removes them when finished. No project scripts run.

Use `node examples/compare.js --export` from a fresh output directory with the script's absolute path to keep six sample SVGs. Existing output files are never replaced.
