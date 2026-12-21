# Founder Repo OS · Can your agent actually run the test?

Both directories contain the same tiny application startup test. Only line 3 in AGENTS.md changes. Use Node.js 20 or newer with npm in a trusted environment. The test briefly listens on loopback. The first npx run may download the package.

From this directory, review the files and run

```sh
(cd before && npx founder-repo-check@0.4.0 . --no-color)
(cd after && npx founder-repo-check@0.4.0 . --no-color)
```

Look for the missing smoke script on line 3 in the first report. The second report should no longer flag it. Other findings are expected because this is a minimal fixture.

Now follow the old instruction with `cd before && npm run smoke`. Expect a missing script error. From the lab directory, run `cd after && npm test`. Expect one passing test named “local app starts”.

Only replace a missing script when you have checked what it used to cover. In this example, the existing test actually starts a server and checks its response.

## What to do next

Use [the free check](https://www.founderrepoos.com/#free-check) if you want to make the changes yourself. For guided setup, [compare Starter and Pro](https://www.founderrepoos.com/#pricing). Review the proposed changes before approving a draft pull request.
