# Verify suites

Three Selenium suites that exercise the prototype the way a reviewer would.
They need a running preview on port 3111 and a fresh browser profile per run
(localStorage empty = seed state):

```sh
npm run build && npm run start -- -p 3111
python3 scripts/verify/verify_phase1.py    # Phase 1: plan, trainers, host, wearables
python3 scripts/verify/verify_redesign.py  # overflow, filters, search, de-dup, nav
python3 scripts/verify/verify_t1.py        # photo distinctness, overrides, PR tracking
```

Each prints `PASS`/`FAIL` per check and exits non-zero on any failure.
They were moved here from `/tmp/opencode` (which gets wiped) so the suites
survive between sessions.
