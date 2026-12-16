# Theme tokens

## Compact token summary

Framework: React 19 + Vite. CSS: vanilla CSS, no Tailwind.
Font: `"IBM Plex Sans", "Segoe UI", sans-serif` — IBM Plex Sans is declared but not loaded (no @font-face / CDN).
Language: `html lang="ru"`. Product UI is Russian.

### Shared colors (`frontend/src/App.css` `:root`)
- `--bg`: `#12141a`
- `--panel`: `#1c212b`
- `--text`: `#e8ecf4`
- `--muted`: `#9aa3b5`
- `--accent`: `#3d9cf0`
- `--win`: `#3ecf8e`
- `--err`: `#ff6b6b`
- `--cell`: `#0e1117`
- `--line`: `#2a3140`
- Button text on accent: `#041018`
- Body background: `radial-gradient(1200px 600px at 10% -10%, #1a2a44 0%, transparent 55%), radial-gradient(900px 500px at 90% 0%, #1b2830 0%, transparent 50%), var(--bg)`

### Play-only colors (`frontend/src/play/play.css`)
- `--gold`: `#f2c45a`
- `--gold-deep`: `#b9790f`
- Stage bg: `#0b0e14` with blue/gold radials
- HUD cell: `#1f2533` → `#151a24`
- Spin idle: `#5bb4ff` → `#1f6fbf` → `#123f6e`
- Spin busy: `#ff8a7a` → `#c0392b` → `#6e1a12`
- Switch track: `#0e131c`, knob `#d7dee8` → `#8b95a8`, on `#ffe08a` → `#d79a1e`
- Plaque: `#1a2030` → `#121722`
- Preview badge bg: `#3a2f12`
- Start button text: `#06111f`

### Type scale
- Brand: 0.8rem, letter-spacing 0.18em, uppercase, accent
- H1: 1.85rem
- H2: 1.15rem / weight 650
- Lead/hint: muted, 0.92rem
- HUD value: 1.35rem / 700
- Small labels: 0.72–0.8rem, often uppercase tracked

### Spacing / shape
- Shell padding: 1.25–1.5rem, bottom 3rem
- Builder max-width: 1600px flow / 1280px default
- Play max-width: 1360px
- Control radius: 8–12px; builder panels 12–14px; play stage 20px
- Control padding: 0.55rem 0.75rem
- Builder flow grid: 220px | 1fr | 320px, min-height 620px
- Play grid: 1fr | 340px
- Breakpoints: builder 980px; play 960 / 560 / 400px
- Disabled opacity: 0.45 (builder), 0.5 (play start)

### Motion
- Play spin/switch transitions 0.08–0.18s
- HUD count-up 700–900ms
- `prefers-reduced-motion` on Play only
- Builder has no reduced-motion rules

### Shadows
- Play stage inset `0 0 60px rgba(0,0,0,.6)`
- Spin button layered shadows
- Selected node `0 0 0 1px var(--accent)`

No `.dark` variant — the app is dark-only.

## Raw source dumps
### `frontend/src/index.css`

```css
html, body, #root {
  min-height: 100%;
}

```
### `frontend/src/App.css`

```css
:root {
  --bg: #12141a;
  --panel: #1c212b;
  --text: #e8ecf4;
  --muted: #9aa3b5;
  --accent: #3d9cf0;
  --win: #3ecf8e;
  --err: #ff6b6b;
  --cell: #0e1117;
  --line: #2a3140;
  font-family: "IBM Plex Sans", "Segoe UI", sans-serif;
  color: var(--text);
  background:
    radial-gradient(1200px 600px at 10% -10%, #1a2a44 0%, transparent 55%),
    radial-gradient(900px 500px at 90% 0%, #1b2830 0%, transparent 50%),
    var(--bg);
}

* { box-sizing: border-box; }

body {
  margin: 0;
  min-height: 100vh;
}

.builder-shell {
  max-width: 1280px;
  margin: 0 auto;
  padding: 1.5rem 1.25rem 3rem;
}

.builder-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.25rem;
}

.brand {
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--accent);
  font-size: 0.8rem;
  margin: 0 0 0.5rem;
}

h1 { margin: 0 0 0.35rem; font-size: 1.85rem; }
h2 { margin: 0 0 0.55rem; font-size: 1.15rem; font-weight: 650; }
.lead { color: var(--muted); margin: 0; }

.nav-links {
  display: flex;
  gap: 0.6rem;
  color: var(--muted);
  font-size: 0.9rem;
  margin: 0.4rem 0 0;
}

.nav-links a { color: var(--accent); }

.token-field {
  min-width: 220px;
}

.builder-layout {
  display: grid;
  grid-template-columns: 180px minmax(0, 1fr) 220px;
  gap: 1rem;
  align-items: start;
}

.section-nav {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  position: sticky;
  top: 0.75rem;
}

.nav-item {
  text-align: left;
  background: transparent;
  color: var(--muted);
  border: 1px solid transparent;
  padding: 0.55rem 0.7rem;
  border-radius: 8px;
  font-weight: 500;
}

.nav-item.on {
  color: var(--text);
  border-color: var(--line);
  background: color-mix(in srgb, var(--panel) 88%, black);
}

.nav-item:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.flow-actions__lock {
  flex-basis: 100%;
  margin: 0 0 0.25rem;
}

.builder-main,
.status-rail {
  background: color-mix(in srgb, var(--panel) 92%, black);
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 1rem 1.1rem;
}

.status-rail {
  position: sticky;
  top: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.status-rail__brand {
  margin: 0;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  font-size: 0.72rem;
  color: var(--accent);
}

.status-rail__block span {
  display: block;
  color: var(--muted);
  font-size: 0.78rem;
}

.status-rail__block strong {
  font-size: 0.95rem;
  overflow-wrap: anywhere;
}

.status-rail__note {
  margin: 0;
  color: var(--muted);
  font-size: 0.85rem;
  line-height: 1.4;
}

.section-body {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.hint {
  margin: 0;
  color: var(--muted);
  font-size: 0.92rem;
  line-height: 1.45;
}

.template-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0.75rem;
}

.template-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.35rem;
  min-height: 96px;
  text-align: left;
  background: var(--cell);
  border: 1px solid var(--line);
  color: var(--text);
}

.template-card span {
  color: var(--muted);
  font-size: 0.85rem;
  font-weight: 500;
}

.choice-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.choice,
button.secondary {
  background: var(--cell);
  color: var(--text);
  border: 1px solid var(--line);
}

.choice.on {
  border-color: var(--accent);
  color: var(--accent);
}

.symbol-table,
.pay-table,
.tiers {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.symbol-row,
.tier-row,
.line-row,
.count-row {
  display: grid;
  gap: 0.5rem;
  align-items: center;
}

.symbol-row {
  grid-template-columns: 90px 1fr 140px;
}

.tier-row {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.strips-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 0.75rem;
}

.strip-panel {
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 0.75rem;
  background: var(--cell);
}

.strip-panel header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 0.5rem;
}

.count-row {
  grid-template-columns: 1fr 72px;
  margin-bottom: 0.35rem;
}

.strip-preview {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  margin-top: 0.6rem;
}

.strip-preview span {
  width: 1.6rem;
  height: 1.6rem;
  display: grid;
  place-items: center;
  border-radius: 4px;
  background: #161b24;
  border: 1px solid var(--line);
  font-size: 0.65rem;
  color: var(--muted);
}

.strip-preview .more { width: auto; padding: 0 0.35rem; }

.lines-list {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.line-row {
  grid-template-columns: 40px repeat(3, 90px) 84px auto;
}

.line-preview {
  display: grid;
  gap: 2px;
}

.line-preview__row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 2px;
}

.line-preview span {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  background: #222833;
}

.line-preview span.on {
  background: var(--accent);
}

.line-actions {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.flow-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 1.25rem;
  padding-top: 1rem;
  border-top: 1px solid var(--line);
}

.lab-details {
  margin-top: 1rem;
  color: var(--muted);
  font-size: 0.85rem;
}

.lab-details pre {
  margin-top: 0.5rem;
  background: var(--cell);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 0.75rem;
}

label {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  color: var(--muted);
  font-size: 0.85rem;
}

input, select, button, textarea {
  font: inherit;
  border-radius: 10px;
  border: 1px solid var(--line);
  padding: 0.55rem 0.75rem;
  background: var(--cell);
  color: var(--text);
}

button {
  cursor: pointer;
  background: var(--accent);
  border-color: transparent;
  color: #041018;
  font-weight: 600;
}

button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

pre {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  width: 100%;
  font-size: 0.85rem;
  line-height: 1.45;
}

.metrics {
  margin-top: 0.5rem;
  color: var(--win);
}

.chance-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0.75rem;
}

.chance-card {
  background: var(--cell);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 0.85rem 0.9rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.chance-card span {
  color: var(--muted);
  font-size: 0.8rem;
}

.chance-card strong {
  font-size: 1.45rem;
  color: var(--win);
  font-weight: 650;
}

.chance-card p {
  margin: 0;
  color: var(--muted);
  font-size: 0.82rem;
  line-height: 1.4;
}

.issue-list {
  margin: 0;
  padding-left: 1.1rem;
  color: var(--err);
}

.ok, .ok-text { color: var(--win); }
.bad { color: var(--err); }

.error {
  color: var(--err);
  background: color-mix(in srgb, var(--err) 12%, transparent);
  border: 1px solid color-mix(in srgb, var(--err) 40%, transparent);
  padding: 0.75rem 1rem;
  border-radius: 10px;
  margin-top: 1rem;
}

.builder-shell--flow {
  max-width: 1600px;
}

.flow-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
  margin-bottom: 0.85rem;
}

.flow-layout {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr) 320px;
  gap: 0.85rem;
  min-height: 620px;
}

.flow-palette,
.flow-inspector,
.flow-diagnostics,
.flow-analysis {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 0.85rem;
}

.flow-palette {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.flow-palette__item {
  text-align: left;
  background: var(--cell);
  color: var(--text);
  border-color: var(--line);
  font-weight: 500;
}

.flow-palette__item span,
.flow-node__category,
.flow-node__type,
.flow-node__status {
  display: block;
  color: var(--muted);
  font-size: 0.75rem;
  font-weight: 500;
}

.flow-canvas {
  min-height: 620px;
  background: var(--cell);
  border: 1px solid var(--line);
  border-radius: 12px;
  overflow: hidden;
}

.flow-canvas .react-flow {
  background: var(--cell);
}

.flow-node {
  min-width: 170px;
  max-width: 220px;
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 0.65rem 0.75rem 0.75rem;
  color: var(--text);
}

.flow-node.is-selected {
  border-color: var(--accent);
  box-shadow: 0 0 0 1px var(--accent);
}

.flow-node__title {
  display: block;
  margin-top: 0.2rem;
}

.flow-node__summary {
  margin: 0.25rem 0 0;
  color: var(--muted);
  font-size: 0.78rem;
}

.flow-diagnostics,
.flow-analysis {
  margin-top: 0.85rem;
}

.flow-diagnostics .issue-list {
  list-style: none;
  padding: 0;
}

.flow-diagnostics .issue-list button {
  width: 100%;
  text-align: left;
  margin-bottom: 0.35rem;
}

.flow-inspector .hint,
.flow-palette .hint {
  margin-top: 0;
}

@media (max-width: 980px) {
  .builder-layout {
    grid-template-columns: 1fr;
  }
  .flow-layout {
    grid-template-columns: 1fr;
    min-height: 0;
  }
  .flow-canvas {
    min-height: 420px;
  }
  .flow-palette,
  .flow-inspector {
    max-height: 280px;
    overflow: auto;
  }
  .section-nav {
    flex-direction: row;
    flex-wrap: wrap;
    position: static;
  }
  .status-rail {
    position: static;
  }
  .line-row {
    grid-template-columns: 40px repeat(3, minmax(70px, 1fr));
  }
}

```
### `frontend/src/play/play.css`

```css
.play-shell {
  --gold: #f2c45a;
  --gold-deep: #b9790f;
  max-width: 1360px;
  margin: 0 auto;
  padding: 1.25rem 1.25rem 3rem;
  padding-left: max(1.25rem, env(safe-area-inset-left));
  padding-right: max(1.25rem, env(safe-area-inset-right));
  padding-bottom: max(3rem, env(safe-area-inset-bottom));
}

.play-offline-badge {
  display: inline-block;
  margin-top: 0.9rem;
  padding: 0.2rem 0.55rem;
  border-radius: 6px;
  border: 1px solid var(--gold);
  color: var(--gold);
  font-size: 0.75rem;
  font-weight: 650;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.play-stats-toggle {
  display: none;
  width: 100%;
  min-height: 44px;
  padding: 0.55rem 0.8rem;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: var(--cell);
  color: var(--text);
  font: inherit;
  font-weight: 650;
  cursor: pointer;
}

.play-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-end;
  gap: 1rem;
  margin-bottom: 1rem;
}

.play-header__tools {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 0.75rem;
}

.play-header__tools .nav-links {
  flex-basis: 100%;
  justify-content: flex-end;
}

.play-model {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  font-size: 0.85rem;
  color: var(--muted);
  min-width: 0;
  max-width: 100%;
}

.play-model select {
  box-sizing: border-box;
  min-width: 240px;
  max-width: 100%;
  width: 100%;
  padding: 0.5rem 2.25rem 0.5rem 0.6rem;
  border-radius: 8px;
  border: 1px solid var(--line);
  background-color: var(--cell);
  background-image: linear-gradient(45deg, transparent 50%, var(--muted) 50%),
    linear-gradient(135deg, var(--muted) 50%, transparent 50%);
  background-position:
    calc(100% - 1.05rem) 55%,
    calc(100% - 0.7rem) 55%;
  background-size:
    6px 6px,
    6px 6px;
  background-repeat: no-repeat;
  color: var(--text);
  font: inherit;
  appearance: none;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.play-start {
  padding: 0.55rem 1.1rem;
  border-radius: 8px;
  border: 1px solid var(--accent);
  background: var(--accent);
  color: #06111f;
  font-weight: 650;
  cursor: pointer;
}

.play-start:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.play-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 1.25rem;
  align-items: start;
}

.play-layout--solo {
  grid-template-columns: minmax(0, 1fr);
}

.play-main {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  min-width: 0;
}

.play-stage-wrap {
  position: relative;
  border-radius: 20px;
  background:
    radial-gradient(ellipse at 50% 20%, rgba(61, 156, 240, 0.16), transparent 60%),
    radial-gradient(ellipse at 50% 110%, rgba(242, 196, 90, 0.12), transparent 55%),
    #0b0e14;
  border: 1px solid var(--line);
  box-shadow: inset 0 0 60px rgba(0, 0, 0, 0.6);
  overflow: hidden;
}

/* Offline: drop the outer cabinet chrome — only the gold Pixi frame remains. */
.play-stage-wrap--compact {
  border-radius: 0;
  background: transparent;
  border: 0;
  box-shadow: none;
  overflow: hidden;
}

.play-stage-wrap--compact .play-stage {
  height: auto;
  min-height: 0;
}

.play-stage {
  width: 100%;
  height: min(62vh, 640px);
  min-height: 320px;
  cursor: pointer;
}

.play-stage canvas {
  display: block;
}

.play-stage__placeholder {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 1rem;
  text-align: center;
  color: var(--muted);
  font-size: 1.05rem;
  pointer-events: none;
}

.play-hud {
  position: relative;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.6rem;
}

.play-hud__cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
  padding: 0.6rem 0.5rem;
  border-radius: 12px;
  background: linear-gradient(180deg, #1f2533, #151a24);
  border: 1px solid var(--line);
}

.play-hud__cell--win {
  border-color: var(--win);
  box-shadow: 0 0 18px rgba(62, 207, 142, 0.25);
}

.play-hud__label {
  font-size: 0.75rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--muted);
}

.play-hud__value {
  font-size: 1.35rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.play-hud__cell--win .play-hud__value {
  color: var(--win);
}

.play-hud__badge {
  position: absolute;
  top: -0.55rem;
  right: 0.6rem;
  padding: 0.05rem 0.5rem;
  border-radius: 999px;
  background: #3a2f12;
  border: 1px solid var(--gold-deep);
  color: var(--gold);
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

.play-controls {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 1.5rem;
  background: var(--bg);
}

.play-spin {
  width: 108px;
  height: 108px;
  border-radius: 50%;
  border: 4px solid var(--gold);
  background: radial-gradient(circle at 35% 30%, #5bb4ff, #1f6fbf 60%, #123f6e);
  color: #fff;
  font-weight: 800;
  font-size: 0.85rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.15rem;
  cursor: pointer;
  box-shadow:
    0 10px 22px rgba(0, 0, 0, 0.5),
    0 3px 6px rgba(0, 0, 0, 0.35),
    inset 0 2px 6px rgba(255, 255, 255, 0.3);
  transition: transform 0.08s ease, box-shadow 0.08s ease, filter 0.2s ease;
}

.play-spin:hover:not(:disabled) {
  filter: brightness(1.08);
}

.play-spin:active:not(:disabled) {
  transform: translateY(2px);
  box-shadow:
    0 4px 12px rgba(0, 0, 0, 0.45),
    0 1px 3px rgba(0, 0, 0, 0.35),
    inset 0 2px 6px rgba(255, 255, 255, 0.25);
}

.play-spin:disabled {
  filter: grayscale(0.7) brightness(0.7);
  cursor: not-allowed;
}

.play-spin--busy {
  background: radial-gradient(circle at 35% 30%, #ff8a7a, #c0392b 60%, #6e1a12);
}

.play-spin__icon {
  width: 38px;
  height: 38px;
}

.play-controls--compact {
  gap: 1rem;
  width: 100%;
}

.play-spin--wide {
  width: auto;
  min-width: 0;
  height: 52px;
  flex: 1 1 auto;
  border-radius: 12px;
  flex-direction: row;
  letter-spacing: 0.1em;
  font-size: 0.95rem;
}

.play-switch {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
  min-width: 72px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-weight: 650;
  font-size: 0.8rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  cursor: pointer;
}

.play-switch__label {
  line-height: 1;
}

.play-switch__track {
  position: relative;
  width: 52px;
  height: 28px;
  border-radius: 999px;
  background: #0e131c;
  border: 1px solid #2a3140;
  box-shadow: inset 0 2px 5px rgba(0, 0, 0, 0.55);
  transition: background 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
}

.play-switch__knob {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: linear-gradient(180deg, #d7dee8, #8b95a8);
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.45);
  transition: transform 0.18s ease, background 0.18s ease;
}

.play-switch--on {
  color: var(--gold);
}

.play-switch--on .play-switch__track {
  background: linear-gradient(180deg, #3a2a0c, #1f1608);
  border-color: var(--gold);
  box-shadow:
    inset 0 2px 5px rgba(0, 0, 0, 0.45),
    0 0 12px rgba(242, 196, 90, 0.28);
}

.play-switch--on .play-switch__knob {
  transform: translateX(24px);
  background: linear-gradient(180deg, #ffe08a, #d79a1e);
}

.play-switch:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.play-error {
  margin: 0;
  padding: 0.6rem 0.8rem;
  border-radius: 8px;
  border: 1px solid var(--err);
  background: rgba(255, 107, 107, 0.08);
  color: var(--err);
  text-align: center;
}

.play-round-plaque {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  margin: 0;
  min-height: 2.4rem;
  padding: 0.45rem 0.9rem;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: linear-gradient(180deg, #1a2030, #121722);
  color: var(--text);
  font-size: 0.95rem;
  text-align: center;
}

.play-round-plaque__label {
  letter-spacing: 0.12em;
  text-transform: uppercase;
  font-size: 0.72rem;
  color: var(--muted);
}

.play-round-plaque__text {
  font-variant-numeric: tabular-nums;
}

.play-round-plaque__text:empty::before {
  content: '—';
  color: var(--muted);
}

.play-stats {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.play-panel {
  padding: 0.85rem 0.95rem;
  border-radius: 12px;
  background: var(--panel);
  border: 1px solid var(--line);
}

.play-panel > summary {
  cursor: pointer;
  font-weight: 650;
  margin-bottom: 0.4rem;
}

.play-panel h2 {
  font-size: 1rem;
}

.play-kv {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.45rem 0.75rem;
  margin: 0;
}

.play-kv dt {
  font-size: 0.75rem;
  color: var(--muted);
}

.play-kv dd {
  margin: 0;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}

.play-muted {
  margin: 0.5rem 0 0;
  color: var(--muted);
  font-size: 0.85rem;
}

.is-win {
  color: var(--win);
}

.is-loss {
  color: var(--err);
}

.play-history,
.play-ledger,
.play-wins {
  list-style: none;
  margin: 0;
  padding: 0;
}

.play-history {
  max-height: 280px;
  overflow-y: auto;
}

.play-history__row {
  width: 100%;
  display: grid;
  grid-template-columns: 3.2rem 1fr 1fr auto;
  gap: 0.5rem;
  align-items: center;
  padding: 0.3rem 0.4rem;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--text);
  font: inherit;
  font-size: 0.85rem;
  font-variant-numeric: tabular-nums;
  text-align: left;
  cursor: pointer;
}

.play-history__row:hover {
  background: rgba(255, 255, 255, 0.04);
}

.play-history__row.is-selected {
  background: rgba(61, 156, 240, 0.14);
}

.play-tag {
  margin-left: 0.35rem;
  padding: 0 0.4rem;
  border-radius: 999px;
  background: #3a2f12;
  color: var(--gold);
  font-size: 0.7rem;
  font-weight: 650;
}

.play-ledger {
  max-height: 240px;
  overflow-y: auto;
  font-size: 0.85rem;
}

.play-ledger li {
  display: flex;
  justify-content: space-between;
  padding: 0.2rem 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
  font-variant-numeric: tabular-nums;
}

.play-round {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  max-height: 380px;
  overflow-y: auto;
}

.play-spin-summary__title {
  margin: 0 0 0.3rem;
  font-size: 0.85rem;
}

.play-grid {
  border-collapse: collapse;
  font-size: 0.72rem;
}

.play-grid td {
  padding: 0.15rem 0.4rem;
  border: 1px solid var(--line);
  background: var(--cell);
  text-align: center;
}

.play-wins {
  margin-top: 0.3rem;
  font-size: 0.78rem;
  color: var(--muted);
}

.play-replay {
  margin-top: 0.6rem;
  width: 100%;
  padding: 0.45rem;
  border-radius: 8px;
  border: 1px solid var(--accent);
  background: transparent;
  color: var(--accent);
  font-weight: 650;
  cursor: pointer;
}

.play-replay:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.play-loading {
  display: grid;
  place-items: center;
  min-height: 60vh;
  color: var(--muted);
}

@media (max-width: 960px) {
  .play-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .play-stage {
    height: min(52dvh, 520px);
    min-height: 280px;
  }

  .play-header__tools .nav-links {
    justify-content: flex-start;
  }

  .play-stats-toggle {
    display: block;
  }

  .play-stats-slot {
    display: none;
  }

  .play-stats-slot--open {
    display: block;
  }

  .play-start {
    min-height: 44px;
  }
}

@media (max-width: 560px) {
  .play-shell {
    padding-top: 0.85rem;
  }

  .play-header h1 {
    font-size: 1.45rem;
  }

  .play-model select {
    min-width: 0;
    width: 100%;
  }

  .play-header__tools {
    width: 100%;
  }

  .play-stage {
    height: min(48dvh, 440px);
  }

  .play-hud__value {
    font-size: 1.05rem;
  }

  .play-spin:not(.play-spin--wide) {
    width: 92px;
    height: 92px;
    min-width: 44px;
    min-height: 44px;
  }

  .play-controls {
    gap: 0.8rem;
    position: sticky;
    bottom: 0;
    z-index: 2;
    padding: 0;
    margin: 0;
    background: var(--bg);
  }

  .play-switch {
    min-width: 64px;
    min-height: 44px;
  }

  /* Offline phone: model select + start button span the row. */
  .play-shell--offline .play-header__tools {
    flex-direction: column;
    align-items: stretch;
  }

  .play-shell--offline .play-model,
  .play-shell--offline .play-start {
    width: 100%;
  }

  .play-shell--offline .play-start {
    justify-self: stretch;
  }

  .play-shell--offline {
    padding-left: max(0.75rem, env(safe-area-inset-left));
    padding-right: max(0.75rem, env(safe-area-inset-right));
  }

  .play-shell--offline .play-stage-wrap--compact {
    margin-bottom: 0.15rem;
  }

  .play-shell--offline .play-stage {
    height: auto;
    min-height: 0;
    max-height: none;
  }

  .play-shell--offline .play-controls--compact {
    gap: 0.75rem;
  }

  .play-shell--offline .play-spin--wide {
    width: 100%;
    flex: 1 1 100%;
    min-height: 48px;
    height: 48px;
  }

  .play-shell--offline .play-switch {
    align-self: stretch;
  }
}

@media (max-width: 400px) {
  .play-stage {
    height: min(44dvh, 380px);
    min-height: 240px;
  }

  .play-spin:not(.play-spin--wide) {
    width: 84px;
    height: 84px;
  }

  .play-shell--offline .play-stage {
    height: auto;
    min-height: 0;
    max-height: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .play-spin {
    transition: none;
  }

  .play-switch__track,
  .play-switch__knob {
    transition: none;
  }
}

```

