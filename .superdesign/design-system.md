# SLOT LAB design system (current)

## Product

SLOT LAB is a private research and teaching lab for virtual slot math. No real money. Currency is VC.

Surfaces in this refactor:
- `/builder` — graph authoring: template → nodes/inspector → check → chances → publish → play
- `/play` — emulator: pick model → start VC session → spin → read outcome

Out of scope: static Math Lab `/lab/`.

## Jobs to be done

Builder user: assemble a declarative model, verify it, then play or publish. Primary action after a draft exists: Проверить, then Играть.
Play user: start a session, spin, read balance and last win. Primary action: Начать, then Крутить.

## Current visual language (reproduction only)

Dark lab: navy background, blue accent, green wins, red errors. Play adds gold cabinet chrome. No component library. Russian copy. IBM Plex Sans is declared but not loaded; fallback Segoe UI.

Tokens:
- bg #12141a, panel #1c212b, text #e8ecf4, muted #9aa3b5
- accent #3d9cf0, win #3ecf8e, err #ff6b6b, cell #0e1117, line #2a3140
- Play gold #f2c45a / #b9790f
- Body radials #1a2a44 and #1b2830
- Radius 8–14px builder, 12–20px play
- Builder flow 220 / canvas / 320, min-height 620px
- Play 1fr / 340px, stage min(62vh, 640px)

Do not invent purple SaaS, cream paper, serif magazine type, or terracotta for reproductions. Match the live pages.

## Constraints

- Keep target / theoretical / empirical RTP labeled distinctly
- Offline must stay labeled as local/demo
- VC only
- Desktop builder is primary; Play must remain usable on phone
