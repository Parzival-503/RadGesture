# Threat model (for whoever changes the code)

The root `SECURITY.md` is the plain account for IT reviewers of what the app
does on a PC. This page is the working list of what we protect and what we
don't over-engineer. Keep both true.

## What we protect

| What | Why it matters | How |
|---|---|---|
| Patient information | It is the most sensitive thing on the workstation | Never stored by the app beyond what the user saves; never in this repo, tests, commits or chats (see CLAUDE.md, hard rule) |
| Report text sent to AI tools | It can contain patient information | Sent only when the user runs an AI tool, only to `api.anthropic.com`, with the user's own key. No key = nothing sent |
| The user's API key | Lets someone spend on their account | Stored locally only; never logged, never in screenshots, never committed |
| The local helper connection | Another program could send it commands | Listens on `127.0.0.1` only, with a random token per start |
| The installer | People install it on work PCs | Built only by CI from this public source; published only after the Windows end-to-end job passes |

## Public repo rules

This repository is public. Nothing that ships and nothing in the repo names a
person, a hospital or a work link. Commits are made as Avecina Studio.

## What we don't over-engineer

- Code signing (not available; the root SECURITY.md says so honestly).
- Defending against someone already in control of the user's Windows account.

## Checklist for a change

- Does it send anything new off the PC? Then update the root SECURITY.md
  "Network" and "AI tools" sections in the same change.
- Does it store anything new? Update "What it stores".
- Does any test, sample or screenshot contain real patient data? It must not.
