# Founder Repo Check

![Founder Repo Check — the free health check for AI-built repositories](assets/cover.svg)

[![Check main](https://github.com/suppelabs/founder-repo-os-community/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/suppelabs/founder-repo-os-community/actions/workflows/check.yml)

**Would your AI assistant run a test that actually exists?** Check the instructions your team relies on before the next pull request. Free, MIT licensed, no signup. The installed scanner works offline and never runs your project's scripts.

[Try the offline playground](examples/playground.html) · [Editor & language server](editor/README.md)

## Start here · local preview

**No project needed.** Open [the playground](examples/playground.html) and change the sample test command. No sign-in or installation.

With Node.js 18+ installed, open a terminal in the extracted kit and try the same check in memory.

    node bin/check.js --demo

To review your own project, replace the example folder below with its path. On a Mac, you can drag the folder into Terminal after typing the command and a space.

    node bin/check.js --start "../my project"

The short report shows up to three priorities. Open the first file it names, review the suggestion and repeat the check. The scanner never edits files in this mode.

### Other ways to start

Open **examples/playground.html** for the test command and permission demos.
For a real read-only check, run this from the extracted source directory with Node.js 18+ and Git.

```sh
node bin/first.js ../my-project
```

See up to three priorities, then run `node bin/check.js ../my-project` for the full report.
Review advice before changing a project. No command in the project is executed.

[Offline installation and history](docs/preview-019.md) · [Editor recipes](editor/integrations/README.md)

## Public release

The public npm command may install an older version.

**Run from your repository root** with Node.js 18+, npm and Git. The first run may ask to download [Founder Repo Check from npm](https://www.npmjs.com/package/founder-repo-check). The default scan leaves your files unchanged.

```sh
npx founder-repo-check
```

![Example showing a missing smoke script, the package manifest and a manual correction](assets/check.svg)

In the local 0.11.0 Node example, correcting the command lifts readiness from 49 to 79. No test assertions have been found yet. Check that the replacement covers the intended behavior before editing. A declared script can still fail.

[Try the local check](#check-first) · [See a review example](#keep-the-test-that-actually-runs) · [Choose a setup](#choose-a-setup)

**Try a review before touching your repo.** [Download the kit ZIP](https://github.com/suppelabs/founder-repo-os-community/archive/refs/heads/main.zip), extract it and open `examples/review.html` in your browser. Review three fictional changes and copy a sample summary for a teammate. Everything works offline. GitHub’s file view shows the source.

## Source candidate · 0.4.0

Check Amazon Q and Continue Markdown rules for empty instructions, merge markers and potential credentials. Preview a shared policy with `node bin/check.js . --sync --tools=amazonq,continue`. Review the diff before confirming. The default sync targets stay unchanged.

The GitHub Action lists failing checks and next steps without printing repository content. [Reproduce the command benchmark](benchmark/holdout/README.md).


Check a project repeatedly while editing it. From the source checkout run the following command and press Enter after each edit. Type q to quit.

~~~sh
node bin/check.js --repeat ../my-project
~~~

On macOS you can add --apple-git immediately after --repeat to select the system developer tools Git once. The initial startup takes longer than subsequent requests. [See the read-only workflow](docs/LOCAL-CHECK.md).

Check whether a failed test can be hidden by a later command. Compare instructions for overlapping project folders. Check local README links without fetching remote pages. Run the portable smoke suite with npm run test:portable.

Check whether common shell fallbacks hide failed tests. Separate direct instructions from Markdown quotations and comments. Compare changes to individual MCP server settings without listing their names or values in the snapshot.

Find opposing rules with file and line references. Review local MCP settings, Markdown, EditorConfig and llms.txt. Import instructions with a preview and compare two scans without sending your code anywhere.

~~~sh
node bin/check.js ../my-app --snapshot=before.json
# After making changes
node bin/check.js ../my-app --baseline=before.json --html=changes.html --fail-on-new
~~~

See [supported inputs and limits](docs/LOCAL-CHECK.md) before using the comparison in CI.

Run `node bin/check.js ../my-app --html=review.html` and open the new local file. Start with the highest priority issue. Switch to Scoring for deductions and Evidence for manual checks. No external scripts or services are needed.

Read common Markdown, reStructuredText and AsciiDoc README files. Identify test declarations and assertion patterns in Java, C#, PHP, Ruby and Swift. Preview missing pull request questions and checklist prompts with `--fix`. Review the diff before confirming.

Run `node bin/check.js ../my-app --explain` to see which evidence affects the score, how many points each finding costs and what to check next. A project can omit optional tool integrations. A placeholder in an existing instruction file still matters. Rust projects now get a separate Cargo summary. Review scores after upgrading before using a CI threshold.

From this checkout, run `node bin/check.js ../my-app --fix` to preview a review checklist and common rules. Use `--sync` to preview sharing your chosen policy across four coding tools. Both require a separate confirmation to write. [See the workflow, scoring and benchmark](docs/LOCAL-CHECK.md). The npm command above uses the published version.

## Keep the test that actually runs

Imagine your project already has an `AGENTS.md`. A generic setup guide suggests a different test command than your team uses. Keep the working command. Give the next reviewer a way to see what happened.

```diff
 ## Before opening a pull request
 Run pnpm test:smoke.
+Report the exact command and its result.
+If the test cannot run, describe what blocked it.
```

Add one question to your existing pull request template.

> Which check did you run, and what did it show?

That is a useful first change even if you never install the rest of the kit.

## When a test script exists but proves nothing

In 0.4.0, a root test script containing only \`echo ok\`, \`exit 1\` or \`node missing.js\` (when the file is absent) caps readiness at 49. Simple chains and local package-script aliases are checked for missing targets and cycles. A bare \`node --test\` can still discover zero tests. Run the intended suite yourself and read its output.

The checks inspect literal commands only. Complex shell syntax and lifecycle hooks may need manual review. Inspection stops at 16 nested scripts, 32 chained steps, 4,096 characters per body or 256 inspections. A limit can require review. The scanner never executes repository scripts. Cursor rules also get a narrow check for an unquoted boolean in a top-level \`alwaysApply\` field. This is not a full YAML parser.

## Pick one change

[Download the free templates](https://github.com/suppelabs/founder-repo-os-community/archive/refs/heads/main.zip) or open the file that solves your problem. You can use the examples without installing the CLI.

| What keeps happening? | Start here | What to change |
| --- | --- | --- |
| Your assistant runs the wrong tests. | [AGENTS.md](AGENTS.md) | Replace the example commands with the ones your team actually runs. |
| Reviewers cannot tell what was tested. | [PR template](.github/pull_request_template.md) | Ask for the command, result and anything left untested. |
| A rejected design keeps coming back. | [Decision log](docs/DECISIONS.md) | Record one decision, its reason and when to revisit it. |

The kit also includes a shared rule file, a review checklist and instructions for Claude Code, Cursor and GitHub Copilot. Keep the references between files consistent. Only add the integrations you use. Check your tool’s documentation for which instructions it reads.

## Check first

To reproduce the earlier [v0.3.0 release](https://github.com/suppelabs/founder-repo-os-community/releases/tag/v0.3.0), run this from your project root. For the new checks in the 0.11.0 source, use the local CLI from a reviewed checkout until the package is published.

```sh
npx founder-repo-check@0.3.0
```

This downloads the kit and runs its check locally. The check looks at project files and suggests missing pieces. It shows setup coverage and a separate readiness score. A repository with all the right filenames can still have empty instructions, tracked secrets or unprotected branches.

**Before you copy any template**, check your existing files. Look for an equivalent under a different filename or folder. Merge useful lines into your current file. For example, if you have a pull request template in `docs/`, use it instead of creating a second one.

### A quick check worth doing by hand

A Git ignore rule for `.env.example` does not cover `.env`. From your project root, run these two commands. They show paths and rules without printing file contents.

```sh
git ls-files -- .env
git check-ignore -v -- .env
```

If the first command lists a file, Git already tracks it. An ignore rule will not remove it from history. If the second shows a matching rule, check whether it excludes the file or re-includes it with a leading `!`. If you are unsure, pause before committing and ask a maintainer to review the setup.

## Make it yours

Start on a clean branch. Review the [CLI source](bin/check.js) before running it. By default the check includes every adapter. To focus on Codex, preview the missing templates first.

```sh
npx founder-repo-check --tools=codex --plan
```

Run this separate command only if you want to **write** the missing templates.

```sh
npx founder-repo-check init --tools=codex
```

Already have the ZIP? Use `node /path/to/kit/bin/check.js` in place of the npx command. Choose any combination such as `--tools=claude,cursor,copilot`. Common files, including AGENTS.md, remain in scope. Existing files are skipped. Inspect all new files with `git status --short` and open each one before staging. Check cross-references, replace the example stack and commands, then run your actual tests and scan again.

### Read the result

- **Setup coverage** measures the weighted fraction of selected checks that passed, rounded to 100. Project context carries 25 points before normalization. The check looks for length, test-related language and common placeholders. The scanner compares common npm, pnpm, Yarn and Bun script references with the root package manifest. Simple named workspace commands can be checked against a local member manifest. Inspect ambiguous selectors in the target package.
- **Review required** flags missing context, unknown Git state or a tracked or exposed root .env. Review warnings even when the numeric score is high. A local Git exclusion may come from global rules that teammates do not have.
- **Automation** supports `--json`, `--no-color`, a target directory and `--min 80`. The threshold applies only to the number. For a strict gate inspect warnings separately. JSON contains your local path. Keep it private.
- **Scope** excludes Git history, branch protection, secret contents and actual agent behavior. This version changes scoring. Recheck old thresholds before use.

[Walk through an example review](docs/how-founder-repo-os-works.md) · [Try the free scorecard](https://www.founderrepoos.com/scorecard?utm_source=github&utm_medium=readme&utm_campaign=kit)

## Fix one issue, then check again

From a downloaded copy, point the CLI at a separate clean checkout you own. Run this while the target tree is idle.

```sh
node bin/check.js ../my-app --plan
node bin/check.js ../my-app --html=review.html --badge=score.svg
node bin/check.js ../my-app --share
```

- **Preview** shows the text of missing templates. To add them, replace `--plan` with the printed `--apply=…` argument. The hash binds the target, selected tools and proposed files. Existing files are never replaced. Inspect the result before committing. A filesystem error can leave partial additions. The earlier explicit `init` command still installs directly.
- **Report** writes new files only. Use fresh filenames each time. HTML can contain script names. Keep it private. Share only the optional totals line or SVG if you choose. Nothing is posted for you.
- **Coverage** uses 13 weighted checks with all tools selected. 55 additional diagnostics cover scripts, documentation, instructions and review practices. Some do not apply to every repo. They are reported separately. Blocking findings such as contradictory instructions, missing referenced scripts or an exposed root .env cap readiness at 49. Other findings affect six weighted groups. Unverified test evidence caps readiness at 79.
- **Limits** include English pattern matching, up to 40 Cursor rules, and a 512 KiB read limit per document. Command examples may trigger false positives. A high score cannot certify security.

## Share only the result

[Compare three sample projects](examples/README.md) · [Roadmap](docs/ROADMAP.md)

Run these commands from your repo with a local copy of this kit in a sibling folder named `kit`.

```sh
node ../kit/bin/check.js --refresh-badge --card=readiness.svg
```

The optional card shows scores and totals without filenames, paths or repo names. Review it before sharing. The badge refreshes on every scan with that flag. For automatic updates while editing, run `node ../kit/bin/watch-badge.js` in your repo. It checks every 30 seconds until Ctrl+C, with no background installation. To display it, add the following line once, then review and commit the generated badge with your changes.

```md
[![Founder Repo Check](./founder-repo-check.svg)](https://github.com/suppelabs/founder-repo-os-community)
```

Only an intact generated badge at that fixed path can be replaced. Choose a new filename for each card. No upload or README write occurs. Python, pytest and Go checks inspect simple relative file or package paths in the first argument. They cannot verify that a command works.

## Check pull requests

Copy [.github/workflows/check.yml](.github/workflows/check.yml) into your project. Keep the read-only checkout and Node setup. Replace the final two steps with this one, substituting a reviewed full commit SHA from this kit. This prints totals in the job summary. Use a minimum of 0 for observation only.

```yaml
      - uses: suppelabs/founder-repo-os-community@REPLACE_WITH_REVIEWED_COMMIT_SHA
        with:
          minimum: '50'
```

For a live README badge, substitute your owner, repository and default branch in `![Repo check](https://github.com/OWNER/REPO/actions/workflows/check.yml/badge.svg?branch=main)`. The badge tracks workflow status. The exported SVG is a snapshot.

## Choose a setup

**Founder Repo Check** includes all diagnostics, standard templates, reports and the PR check for free. **Founder Repo OS** adds guided GitHub setup, project-specific configuration, approved draft PRs and maintained updates during an active subscription. See [current annual prices](https://www.founderrepoos.com/#pricing) before tax. Pro adds advanced governance and handoff guidance.


| Your situation | Where to start |
| --- | --- |
| You can adapt templates and maintain them yourself. | **Free kit** · Copy only the files you need. |
| You are starting a project and want rules based on the actual repository. | **Starter** · Review a tailored setup diff before a draft PR. |
| You already have team conventions, sensitive workflows or a handoff ahead. | **Pro** · Review conflicts and get release and handoff guidance. |
| You want to cover multiple internal repositories within one business. | **Unlimited** · Check the scope against your team’s needs. |

[Compare current plans and scope](https://www.founderrepoos.com/?utm_source=github&utm_medium=readme&utm_campaign=kit#pricing)

## Help another maintainer

If the checklist improved a review, share [the pull request template](.github/pull_request_template.md) with a teammate. Star this repository if you want to find it again.

Made by [SUPPE LABS](https://suppelabs.at) · [MIT license](LICENSE)

The kit provides instructions for people and coding tools. Enforce required reviews and branch restrictions through your repository settings.
