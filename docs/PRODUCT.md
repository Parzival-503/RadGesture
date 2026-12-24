# What RadGesture is for

A radiologist's tool hub on the reading-room workstation. Hold Ctrl+CapsLock,
a ring opens at the mouse, flick to a tool. It replaced several separate
scripts (proofread, one-liner, PACS shortcuts) with one app.

## Who uses it

The owner, at work, mid-shift, with a report open. Colleagues may use it too
(the Shortcuts page exists for them). Nobody using it is a programmer.

## What matters most

1. **It must work every time Ctrl+CapsLock is pressed.** A silent failure
   mid-shift is the worst outcome (see "Lesson from the first draft" in
   CLAUDE.md). The helper's state is always visible.
2. **Speed.** One flick, no extra clicks, no waiting for windows.
3. **Never lose or garble report text.** Typing, copying and pasting into
   PowerScribe must put exactly the intended text in the intended place.
4. **No JSON, no folders for the user.** Everything is set in Settings.
5. **Nothing leaves the PC unless the user runs an AI tool** (see SECURITY.md).

## What it is not

Not a reporting system, not a PACS, not a place to store patient data.
