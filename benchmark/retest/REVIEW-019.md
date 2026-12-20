# Reproduce the 0.19 permission review

Use an isolated offline environment with Python 3.9+, a trusted build of
Founder Repo Check and agnix 0.66.2. Run from this directory. Enter absolute
paths to executables. No tested project commands or MCP servers are needed.

```sh
python3 compare-local.py --frc /path/to/frc --agnix /path/to/agnix > results.json
```

The runner creates disposable configurations from config-pairs.py. It records
the input digest and rule IDs. It does not install software or isolate the
tools from the network itself. Use trusted versions and OS isolation.

For each (rule, path), compare ID sets between the edited and control
configurations. Record a signal only for an additional diagnostic ID.
A changed message with the same ID is missed by this metric. A signal
is not automatically a correct diagnosis. Review the underlying cases.
Report uncovered files separately. The 31 pairs are developer-selected
and deliberately cover our new rules. Some represent valid discretionary
policy decisions. Do not rank whole products by this sample. For an
independent test, freeze a new balanced corpus before selecting tools,
include other tools' specialties, label cases blind and publish disagreements.
