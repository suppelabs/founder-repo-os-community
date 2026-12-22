# Founder Repo Check

**Catch broken instructions before your AI coding assistant follows them.** Founder Repo Check finds missing test scripts, conflicting rules and gaps in pull request checklists. It's free, [MIT licensed](LICENSE) and runs locally without an account.

[![Check main](https://github.com/suppelabs/founder-repo-os-community/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/suppelabs/founder-repo-os-community/actions/workflows/check.yml)

## Check your repository

Open a terminal at the root of your project with Node.js 18+, npm and Git installed. Run this for up to three priorities.

```sh
npx founder-repo-check@latest --start
```

The first run may download [the package from npm](https://www.npmjs.com/package/founder-repo-check). The scan leaves your files unchanged and never runs your project's scripts. Once installed, the scanner works offline.

**Optional feedback (v0.4.1 preview).** The commands above use the latest published npm version. Feedback requires both v0.4.1 or later and the website update. After a successful interactive `--start` review you can open a fixed link yourself. Use `--start --feedback` to print the same link when redirecting output. The scanner never opens a browser, sends events or stores an identifier. The link includes no scan data. The website receives a normal browser request. Once the website update is available, allowing analytics enables counts of visits from this link and plan clicks. You can also report a first or repeat completion. Decline or change analytics in the footer at any time.

[![Founder Repo Check — Try the free demo](./badge.svg)](https://www.founderrepoos.com/#free-check)

[Try two misleading green checks](examples/test-results/README.md)

**Want to try it without a project?** Run the built-in demo.

```sh
npx founder-repo-check@latest --demo
```

![AGENTS.md asks for a missing smoke script. The package defines a test script. Check its purpose before editing the guide.](assets/check.svg)

In the demo, `AGENTS.md` refers to a missing `smoke` script, but `package.json` only lists `test`. In your own project, check which suite the team intended. If `npm test` covers it, update the instruction, run the suite yourself and scan again. If the smoke suite is a separate check, restore its missing script.

### Does the command in AGENTS.md actually exist?

An agent can follow your instructions perfectly and still run zero tests. In [this two-folder example](examples/missing-smoke/README.md), compare two reports and run the actual startup test. Only one line changes. If you found it useful, a star helps others find the project.

## Read the results

Run the full check with an explanation of each score deduction.

```sh
npx founder-repo-check@latest --explain
```

- **Setup coverage** shows how many of the selected setup checks pass, weighted by importance.
- **Readiness** accounts for problems in the files themselves. A missing test script can cap the score at 49/100. When the scanner can't verify test evidence, the ceiling is 79/100.
- **Review required** means a finding needs your judgment. Even a declared test command can run zero tests. Check the actual output before merging.

## What you can do for free

| Goal | Command |
| --- | --- |
| See the full report | `npx founder-repo-check@latest` |
| Preview missing templates for Codex | `npx founder-repo-check@latest --tools=codex --plan` |
| Preview changes to shared rules and review checklists | `npx founder-repo-check@latest --fix` |
| Preview Amazon Q and Continue rules after setting up the shared block with `--fix` | `npx founder-repo-check@latest --sync --tools=amazonq,continue` |
| Save an offline HTML report to a new file | `npx founder-repo-check@latest --html=review.html` |

Review each preview on a clean branch. To write changes, repeat the command with the confirmation flag shown in the preview. Keep existing project conventions and replace template examples with your own commands. Review reports before sharing them. They can contain project details.

**Prefer to edit by hand?** Copy the parts you need from [AGENTS.md](AGENTS.md), the [shared rules](AI_AGENT_RULES.md) or the [pull request template](.github/pull_request_template.md). For example, ask reviewers one question.

> Which check did you run, what did it show, and what remains untested?

[Local checks, comparisons and limits](docs/LOCAL-CHECK.md) · [Editor integrations](editor/integrations/README.md) · [GitHub Action](action.yml) · [Example workflow](.github/workflows/check.yml)

## Check pull requests

Add this job to a GitHub Actions workflow triggered by `pull_request`. It uses read-only access and pins the checker to the reviewed v0.4.0 release. Start with a minimum of zero to see reports before you decide which score should block a pull request.

```yaml
name: Review AI instructions
on: pull_request
permissions:
  contents: read
jobs:
  review:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1
        with:
          persist-credentials: false
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce
        with:
          node-version: '24'
          package-manager-cache: false
      - uses: suppelabs/founder-repo-os-community@de570122c308bab313e41e0a2d49a32775a4620a
        with:
          minimum: '0'
```

## Configuration and limitations

Run `npx founder-repo-check@latest --help` for tool selection and output options. The score is a review aid. It cannot verify branch protection, certify security or prove that a test passed. See the [benchmark protocol](benchmark/README.md) for the scope of the comparison.

## Contributing and support

For development, clone this repository and run `npm test` with Node.js 24 and Git. The JavaScript CLI needs no build step. For support, [open an issue](https://github.com/suppelabs/founder-repo-os-community/issues) with a minimal fictional example and the version you used. Remove private data. Report security issues through [the private process](SECURITY.md).

## Free or guided setup?

| Option | Best for | Annual price before tax |
| --- | --- | ---: |
| **Founder Repo Check** | You want to run all diagnostics, adapt the templates, generate reports and check pull requests yourself. | Free |
| **Founder Repo OS Starter** | You're starting a **new repository** and want project-specific instructions and review rules. | $99 |
| **Founder Repo OS Pro** | You have an **existing repository** and want to review conflicts with current rules, release procedures and handoff requirements. | $149 |

With Starter and Pro, you review the proposed changes first. Founder Repo OS opens a **GitHub draft pull request only after your approval**. You decide what to merge.

[Compare Founder Repo OS plans](https://www.founderrepoos.com/?utm_source=github&utm_medium=readme&utm_campaign=kit#pricing)

If the check helped you catch a problem, you can [star this repository on GitHub](https://github.com/suppelabs/founder-repo-os-community). All free features work without a star.

Made by [SUPPE LABS](https://suppelabs.at) · [MIT license](LICENSE)
