# What RadGesture does on a PC

A plain account for IT and security reviewers. Every statement below can be
checked against the source in this repository; the file that does it is named.

## What is installed

| Part | What it is |
|---|---|
| `RadGesture.exe` | The app (Electron): the ring menu, Settings, the reference viewer. Source: `src/` |
| `resources\helper\RadGestureHelper.exe` | A helper compiled from `helper/RadGestureHelper.ahk` (AutoHotkey v1.1). It does every key press, copy and paste, and the AI requests. Only the compiled helper ships, never a loose script |
| `resources\helper\AutoHotkeyU64.exe` | The standard AutoHotkey v1.1 program, used **only** to run functions the user writes themselves in Settings > Functions > My functions. Without any, it is never started |

- **Setup** installs for the current Windows user only, in
  `%LOCALAPPDATA%\Programs\RadGesture`. No administrator rights, no services,
  no drivers. **Portable** is a zip that runs where it is unzipped.
- Both are built from this source by `.github/workflows/build-windows.yml`.
  Publisher in the file details: Avecina Studio. The files are not
  code-signed.

## What it does with the keyboard, the screen and the clipboard

- **Listens for its own shortcuts**: Ctrl+CapsLock opens the ring, plus the
  shortcuts listed in Settings > Functions (all can be changed or turned
  off). Other keys are not recorded or stored.
- **Presses keys in Sectra and PowerScribe** when the user picks a function,
  e.g. a window/level preset. Only on the user's action.
- **Copies and pastes** when the user runs a tool: Proofread copies the open
  report (Ctrl+A, Ctrl+C), the one-liner and Search selection copy the
  selected text (Ctrl+C), results are
  pasted where the cursor is. The clipboard is restored afterwards where the
  tool says so.
- **Check before signing**: while PowerScribe is the active window, its
  sign key (F12) is caught first. The helper copies the report (Ctrl+A,
  Ctrl+C, clipboard restored), sends it to the Claude API (below), then
  presses F12 itself so PowerScribe signs; when the check finds an error
  that changes the meaning, it does not press F12 and shows the findings
  instead; the findings window's Sign now button presses F12 the same
  way. A failed or slow check (12 s) signs anyway. On by default once an
  API key is set; Settings > AI tools > Check before signing turns it off
  (`[SignCheck] On=0`), and then F12 goes straight to PowerScribe.
- **Login functions** type the user's username and password into their own
  work programs. The password is asked once and **never saved**: it is
  typed into RadGesture's own password box, handed straight to the helper
  over the local connection (read once, never logged), and forgotten when
  RadGesture closes (`LibPassword()` / `HubAskPassword()` in the helper,
  `src/main/panels.js`). No username,
  password or work link is in this repository (`test/library.test.js`).
- **Calculators** (Apps > Calculators) compute from the numbers the user
  types; nothing typed is stored. Insert puts the sentence on the clipboard
  and pastes it into the window that had the cursor. A calculator is data
  (inputs, formulas, rules, a sentence); its formulas can only do arithmetic
  (`src/common/calc.js`), so a calculator file shared by a colleague
  (`.rgcalc`) cannot run anything.
- **Settings > Status** lists running programs (a PowerShell
  `Get-CimInstance Win32_Process` query, `src/main/conflicts.js`) to find
  older tools that claim the same keys, and closes them only when the user
  clicks to.

## AI tools: what leaves the PC

The AI tools (Proofread, Impression, One-liner, Prior checklist) send the text
they work on **to Anthropic's Claude API, `https://api.anthropic.com`**, using
the user's own API key. That text is radiology report text and can contain
patient information. Nothing is sent until the user runs one of these tools,
or, with Check before signing on, presses F12 to sign in PowerScribe (then
every report signed is sent, to a quick model, before it signs).
Whether this is allowed is the user's organisation's decision; the tools can
simply be left unused (no key = nothing is ever sent).

## What it stores

All in `%APPDATA%\RadGesture`:

| File | Holds |
|---|---|
| `RadGesture.ini` | Settings, **including the user's Claude API key in plain text** (readable by that Windows user) |
| `menu.json` | The rings |
| `RadProofread_history.jsonl` | Each proofread of the **last 7 days**: the report text and the findings, so recent results can be reviewed. Older sessions are deleted (at start-up, every hour, and whenever the history is written or opened; `PruneHistory()` in the helper) |
| `RadProofread_lastrequest.txt`, `..._lastresponse.txt` | The most recent AI request and answer, for troubleshooting. Deleted once 7 days old |
| `references\`, `icons\`, `functions\` | The user's own notes, pictures, icons and My functions |
| `calculators.json` | The user's calculators (changed or added ones); no values typed into them |
| `bridge.ini` | Port and random token of the local connection below |

The two result pages the helper draws in `%TEMP%` (`rad_proofread.html`,
`rad_proofread_history.html`) are also deleted once 7 days old. The number of
days is `HistoryDays` under `[Behavior]` in `RadGesture.ini` (1 to 365).

## Network

| Connection | When |
|---|---|
| `127.0.0.1` (this PC only) between the app and its helper, with a random token (`src/main/bridge.js`) | Always, while running |
| `https://api.anthropic.com` | Only when the user runs an AI tool, tests the key, or signs a report in PowerScribe with Check before signing on |
| Web pages (reference links, Radiopaedia, PubMed, Google, OpenEvidence), opened in the user's browser | Only when the user picks one |

Nothing else: no analytics, no telemetry, no update checks. The local
connection listens on `127.0.0.1` only, so other computers cannot reach it.

## Other things a scan will notice

- **Start with Windows** is optional and per user (the standard
  `HKCU\...\Run` entry Electron writes).
- **The installer** runs `build/rg-close.ps1` with PowerShell (execution
  policy bypassed for that one script) to close a running copy before it
  updates or uninstalls: it asks the app to quit, then ends any process
  still running from the install folder.
- `ahk/` holds an older prototype script, kept for reference; it is not part
  of the installed app.

## Reporting a problem

Open an issue on this repository, or contact Avecina Studio.
