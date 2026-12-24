# STATE — cheapflightstracker
<!-- layer: state · status: living · budget: 80 lines -->
verified: 2026-12-24 at 296fc436f by python3 -m unittest discover -s tests OK (129 tests, 11 skipped) and the Mandate 0.2.0 lint at 0 FAIL, when the scheduled scans were paused

## Now
- Paused since 2026-12-24 (disabled in GitHub Actions, no code changed): the daily digest ("Daily flight deals (KL -> Indonesia)"), the horizon scan and the liveness watchdog. Why: from 2026-12-09 fewer than 75% of the searched routes returned a price, on 2026-12-21 to 2026-12-23 only 6 to 10%, so the digest was built on almost no fares and the watchdog failed every day (issue #2, left open). No fare history is collected while paused.
- To turn each back on, in this order (the watchdog last, after a daily run has landed fresh data):
  - `gh workflow enable "Daily flight deals (KL -> Indonesia)" --repo faeezmnoor/cheapflightstracker`
  - `gh workflow enable "Horizon scan (two 30-day blocks, 3 and 5 months out)" --repo faeezmnoor/cheapflightstracker`
  - `gh workflow enable "Digest liveness watchdog" --repo faeezmnoor/cheapflightstracker`
- Mandate 0.2.0 adopted 2026-12-15 (pull request 10, ed30263): `.mandate/` in place of `.standard/`.
- Standard 1.6.0 re-applied 2026-11-11 (pull request 5): lint bundle, declared version, harness-audit line, runbook sections, specialists trimmed into docs/references/; local audit in docs/records/audit-2026-11.md.
- Data commits work again. The service saved no fare history from 2026-10-06 to 2026-11-12 because the October branch protection rejected the workflows' data commits (lesson L-22). Since pull request 6 (2026-11-12) the daily and horizon workflows push with a deploy key (secret `DATA_DEPLOY_KEY`) and a branch ruleset keeps the four required checks for pull requests while letting that key through. Confirmed on 2026-11-13: the scheduled daily run committed fare history (efe46d6) and the liveness watchdog passed. The five weeks of history are not recoverable.
- When enabled, the daily digest runs on GitHub Actions; scheduled runs fire 115 to 196 minutes after the 01:00 UTC cron (docs/lessons.md L-08).

## Next
- Nothing scheduled. Candidates: the stale path references below; the horizon workflow's first data commit under the deploy key is not yet observed (it uses the same checkout step).
- The lint's verified-line rules (ST2, ST3) fail once the scheduled data commits leave this file's verified line 20 commits or 14 days behind; a pull request that refreshes the line clears them.

## Blocked
- Price coverage: the Google Flights searches return a price for under 75% of routes since 2026-12-09 (issue #2); the cause is not yet investigated, and the scans stay paused until it is.
- Stale path references left in place by the path-only scope: `.github/workflows/liveness.yml` line 13 still names docs/POSTMORTEMS.md or docs/RUNBOOK.md (workflow code, out of scope for a documentation pass).

- `python3 scripts/replay_audit.py --all` exits 2 on recorded data, identically before and after this change: 2026-09-26 is a BLOCK (C2, 8 alerts on 26 routes) in the recorded history. AGENTS.md makes it required only when the detector, statistics, baselines or emailer change; the owner decides whether to keep that day as a known case.

## Direction in force
- Public portfolio repository under the MIT licence. The default branch is `claude/cheapflightstracker`, not main; scheduled workflows register against it.

## Owner items
- Add Mandate's permission rules to .claude/settings.json (Mandate's docs/permissions.md lists them).

## Measurements
| Slice | Builder tokens | Reviewer tokens | Fix rounds |
| --- | --- | --- | --- |
| 001-adopt-standard | ~90k + ~71k (build, rebase-and-carry) | ~78k | 0 (path fixes only) |
Owner minutes this week: 0. Last cold-start test: 2026-10-06, pass (independent reviewer); not re-run in the 1.6.0 re-apply.
