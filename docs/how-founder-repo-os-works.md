# What changes in your first pull request?

Imagine your team already has a test command in `AGENTS.md` and a pull request template in `docs/`. A generic setup guide suggests a different command and another template. Which parts should you keep?

## One review you can do for free

Open the [free PR template](../.github/pull_request_template.md) beside the one in your project. Borrow one question that helps your reviewer make a decision. For example, change a vague checkbox into a request for evidence.

```diff
- [ ] Tests passed
+ Which command did you run?
+ What happened, and what did you leave untested?
```

If your project already uses `pnpm test:smoke`, keep it. A useful answer might read “I ran `pnpm test:smoke` and all six tests passed. I haven’t tested the mobile layout yet.” This is a fictional example. Your reviewer now knows exactly where to look.

## When a guided setup helps

If you want help applying rules to your actual repository, Founder Repo OS offers a paid workflow.

1. Verify your access and connect the GitHub repository covered by your plan.
2. Scan the repository and configure the project. Check where the proposed foundation overlaps existing files.
3. Review the full diff. Compare proposed commands against your own scripts and look for duplicate instructions. Stop if anything is unclear.
4. Once you approve the proposed changes, create a draft pull request on a dedicated branch. Your team decides whether to merge it.

The files guide coding tools. GitHub rulesets or branch protection enforce repository restrictions. While your subscription is active, you can review available updates and decide whether to create an update pull request.

## Which option fits?

Keep the **free kit** if you prefer to adapt and maintain the files yourself. **Starter** is for a new repository. **Pro** adds guidance for existing workflows, release decisions and team handoffs. **Unlimited** covers multiple internal repositories within one business.

[Compare current plans and pricing](https://www.founderrepoos.com/?utm_source=github&utm_medium=guide&utm_campaign=kit#pricing)
