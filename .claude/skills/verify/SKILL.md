---
name: verify
description: Check a RadGesture change end to end before calling it done - unit tests, helper checks, the ring preview and the real app under a virtual screen, then the Windows job. Use after any change and before saying it works.
---

# Verify a RadGesture change

Run these in order from the repo root. Stop at the first failure, fix it, and
re-run only what failed.

```
npm test                                          # unit tests
python3 tools/ahk_check.py                        # helper static checks, must print PASS
python3 tools/hotkey_audit.py                     # shortcut clashes; rewrites docs/shortcuts.md
node scripts/build-preview.js && node scripts/preview.js   # ring flows, screenshots in scripts/shots/
xvfb-run -a node tests-e2e/run.js                 # the real app: tray, every Settings page, ring (e2e-shots/)
```

Then **look at the screenshots** in `scripts/shots/` and `e2e-shots/` for any
screen you touched. A passing run with a broken-looking screen is not done.

Last, push and read the **Windows** job of `.github/workflows/build-windows.yml`.
It runs the same end-to-end test against the packaged app with real key
presses, and only then publishes the installer. Report it as checked only if
that job passed.

When you report back, say plainly which of these ran and passed, and which
could not run (for example the Windows job not finished yet).
