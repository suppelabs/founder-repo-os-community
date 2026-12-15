# Founder Repo Kit

**Give an AI coding agent a project brief, a test command and a pull request your team can review.**

Use these nine templates and the local command-line check for free. No account or email signup. Adapt the parts you need and keep your own rules.

[Try the local check](#check-first) · [See a review example](#keep-the-test-that-actually-runs) · [Choose a setup](#choose-a-setup)

**Try a review before touching your repo.** [Download the kit ZIP](https://github.com/suppelabs/founder-repo-os-community/archive/refs/heads/main.zip), extract it and open `examples/review.html` in your browser. Review three fictional changes and copy a sample summary for a teammate. Everything works offline. GitHub’s file view shows the source.

## Keep the test that actually runs

Imagine your project already has an `AGENTS.md`. A generic setup guide suggests `npm test`, but your team uses `pnpm test:smoke`. Keep the working command. Give the next reviewer a way to see what happened.

```diff
 ## Before opening a pull request
 Run pnpm test:smoke.
+Report the exact command and its result.
+If the test cannot run, describe what blocked it.
```

Add one question to your existing pull request template.

> Which check did you run, and what did it show?

That is a useful first change even if you never install the rest of the kit.

## Pick one change

[Download the free templates](https://github.com/suppelabs/founder-repo-os-community/archive/refs/heads/main.zip) or open the file that solves your problem. You can use the examples without installing the CLI.

| What keeps happening? | Start here | What to change |
| --- | --- | --- |
| Your assistant runs the wrong tests. | [AGENTS.md](AGENTS.md) | Replace the example commands with the ones your team actually runs. |
| Reviewers cannot tell what was tested. | [PR template](.github/pull_request_template.md) | Ask for the command, result and anything left untested. |
| A rejected design keeps coming back. | [Decision log](docs/DECISIONS.md) | Record one decision, its reason and when to revisit it. |

The kit also includes a shared rule file, a review checklist and instructions for Claude Code, Cursor and GitHub Copilot. Keep the references between files consistent. Only add the integrations you use. Check your tool’s documentation for which instructions it reads.

## Check first

For the optional command-line check, use Node.js 16 or newer and Git. From the project root, inspect the [CLI source](bin/check.js) and run the check.

```sh
npx github:suppelabs/founder-repo-os-community
```

This downloads the kit and runs its check locally. The check looks at project files and suggests missing pieces. Its score measures setup coverage. A repository with all the right filenames can still have empty instructions, tracked secrets or unprotected branches.

**Before you copy any template**, check your existing files. Look for an equivalent under a different filename or folder. Merge useful lines into your current file. For example, if you have a pull request template in `docs/`, use it instead of creating a second one.

### A quick check worth doing by hand

A Git ignore rule for `.env.example` does not cover `.env`. From your project root, run these two commands. They show paths and rules without printing file contents.

```sh
git ls-files -- .env
git check-ignore -v -- .env
```

If the first command lists a file, Git already tracks it. An ignore rule will not remove it from history. If the second shows a matching rule, check whether it excludes the file or re-includes it with a leading `!`. If you are unsure, pause before committing and ask a maintainer to review the setup.

## Make it yours

Start on a clean branch. Review the [CLI source](bin/check.js) before running it. By default the check includes every adapter. To focus on Codex, for example, run the first line. The second line writes missing templates. Run it only when ready.

```sh
npx github:suppelabs/founder-repo-os-community --tools=codex
npx github:suppelabs/founder-repo-os-community init --tools=codex
```

Already have the ZIP? Use `node /path/to/kit/bin/check.js` in place of the npx command. Choose any combination such as `--tools=claude,cursor,copilot`. Common files, including AGENTS.md, remain in scope. Existing files are skipped. Inspect all new files with `git status --short` and open each one before staging. Check cross-references, replace the example stack and commands, then run your actual tests and scan again.

### Read the result

- **Setup coverage** measures the weighted fraction of selected checks that passed, rounded to 100. Project context carries 25 points before normalization. The check looks for length, test-related language and common placeholders. It cannot verify the accuracy of your commands.
- **Review required** flags missing context, unknown Git state or a tracked or exposed root .env. Review warnings even when the numeric score is high. A local Git exclusion may come from global rules that teammates do not have.
- **Automation** supports `--json`, `--no-color`, a target directory and `--min 80`. The threshold applies only to the number. For a strict gate inspect warnings separately. JSON contains your local path. Keep it private.
- **Scope** excludes Git history, branch protection, secret contents and actual agent behavior. This version changes scoring. Recheck old thresholds before use.

[Walk through an example review](docs/how-founder-repo-os-works.md) · [Try the free scorecard](https://www.founderrepoos.com/scorecard?utm_source=github&utm_medium=readme&utm_campaign=kit)

## Choose a setup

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
