# Founder Repo OS · Two misleading green checks

Use Node.js 24 and npm. No install or account is required. Review the files before running them. Run each command from this directory.

| Command | Expected result |
|---|---|
| `npm --prefix skipped/before test` | Exit 0. Zero passed. One skipped. |
| `npm --prefix skipped/after test` | Exit 0. One passed. |
| `npm --prefix weak-assertion/before test` | Exit 0. The number check accepts 7. |
| `npm --prefix weak-assertion/after test` | Intentional failure. The check expects 3 and gets 7. |

In the last folder change `total + used` to `total - used`. Rerun the test. Expect one pass. Try adding a second example for a full team.

All four folders have a real test script. [Founder Repo Check](https://github.com/suppelabs/founder-repo-os-community) can inspect the instructions locally. Run the tests separately to check behavior. A static scan cannot prove the assertions are adequate.

If you already maintain these rules yourself, stay on Free. [Compare guided setup](https://www.founderrepoos.com/#pricing) for new or existing repositories.
