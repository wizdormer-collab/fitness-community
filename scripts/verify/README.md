# Verify suites

Three local Selenium suites plus one production suite, all exercising the
prototype the way a reviewer would. The local three need a running preview on
port 3111 and a fresh browser profile per run (localStorage empty = seed state):

```sh
npm run build && npm run start -- -p 3111
python3 scripts/verify/verify_phase1.py    # Phase 1: plan, trainers, host, wearables
python3 scripts/verify/verify_redesign.py  # overflow, filters, search, de-dup, nav
python3 scripts/verify/verify_t1.py        # photo distinctness, overrides, PR tracking
```

The fourth targets the deployed URL instead, so it needs no preview — it checks
the seed invariants, the onboarding and accessibility fixes, and overflow at
three widths against production:

```sh
python3 scripts/verify/verify_prod.py      # https://fitness-community-drab.vercel.app
```

Each prints `PASS`/`FAIL` per check and exits non-zero on any failure.
They were moved here from `/tmp/opencode` (which gets wiped) so the suites
survive between sessions.
