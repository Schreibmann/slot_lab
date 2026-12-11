const SHADOW = `<filter id="sh" x="-20%" y="-20%" width="140%" height="140%">
  <feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#000" flood-opacity="0.55"/>
</filter>`

function wrap(body: string, defs = ''): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200"><defs>${SHADOW}${defs}</defs><g filter="url(#sh)">${body}</g></svg>`
}

const cherry = wrap(
  `<path d="M100 40 C 92 70, 70 95, 66 120" stroke="#3f7d2c" stroke-width="7" fill="none" stroke-linecap="round"/>
   <path d="M100 40 C 110 72, 128 96, 136 118" stroke="#3f7d2c" stroke-width="7" fill="none" stroke-linecap="round"/>
   <path d="M100 42 C 120 22, 152 26, 160 40 C 140 52, 116 54, 100 42 Z" fill="url(#leaf)"/>
   <circle cx="64" cy="138" r="34" fill="url(#red)"/>
   <circle cx="138" cy="136" r="34" fill="url(#red)"/>
   <ellipse cx="52" cy="124" rx="10" ry="7" fill="#fff" opacity="0.55"/>
   <ellipse cx="126" cy="122" rx="10" ry="7" fill="#fff" opacity="0.55"/>`,
  `<radialGradient id="red" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#ff7a7a"/><stop offset="0.55" stop-color="#e01b2f"/><stop offset="1" stop-color="#7a0612"/></radialGradient>
   <linearGradient id="leaf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8fe36a"/><stop offset="1" stop-color="#2f7a22"/></linearGradient>`,
)

const lemon = wrap(
  `<path d="M28 104 C 30 60, 80 40, 112 44 C 150 48, 176 78, 172 108 C 168 146, 120 168, 84 160 C 48 152, 26 132, 28 104 Z" fill="url(#lem)"/>
   <path d="M24 106 L 12 102 L 26 96 Z" fill="#e0b400"/>
   <path d="M174 104 L 188 100 L 174 94 Z" fill="#e0b400"/>
   <path d="M112 46 C 120 26, 146 18, 160 26 C 150 44, 128 50, 112 46 Z" fill="#4c9a32"/>
   <ellipse cx="78" cy="78" rx="22" ry="10" fill="#fff" opacity="0.5" transform="rotate(-20 78 78)"/>`,
  `<radialGradient id="lem" cx="38%" cy="32%" r="78%"><stop offset="0" stop-color="#fff59a"/><stop offset="0.5" stop-color="#ffd21a"/><stop offset="1" stop-color="#c58b00"/></radialGradient>`,
)

function grapeBerry(cx: number, cy: number): string {
  return `<circle cx="${cx}" cy="${cy}" r="19" fill="url(#gr)"/><circle cx="${cx - 6}" cy="${cy - 7}" r="5" fill="#fff" opacity="0.45"/>`
}

const grape = wrap(
  `<path d="M100 30 L 104 56" stroke="#6b4a24" stroke-width="7" stroke-linecap="round"/>
   <path d="M104 40 C 124 22, 156 24, 166 38 C 146 54, 120 56, 104 40 Z" fill="#4c9a32"/>
   ${[
     [72, 72],
     [108, 70],
     [144, 74],
     [88, 104],
     [124, 104],
     [70, 134],
     [106, 136],
     [142, 132],
     [90, 164],
     [124, 164],
   ]
     .map(([x, y]) => grapeBerry(x, y))
     .join('')}`,
  `<radialGradient id="gr" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#c79bff"/><stop offset="0.55" stop-color="#7a33d6"/><stop offset="1" stop-color="#3a0f78"/></radialGradient>`,
)

const bell = wrap(
  `<circle cx="100" cy="30" r="12" fill="url(#gold)"/>
   <path d="M100 38 C 62 40, 52 80, 50 118 C 48 140, 34 150, 30 160 L 170 160 C 166 150, 152 140, 150 118 C 148 80, 138 40, 100 38 Z" fill="url(#gold)" stroke="#8a5a00" stroke-width="3"/>
   <rect x="26" y="156" width="148" height="16" rx="8" fill="url(#goldDark)"/>
   <circle cx="100" cy="182" r="13" fill="url(#goldDark)"/>
   <path d="M74 66 C 66 86, 64 112, 66 132" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity="0.45" fill="none"/>`,
  `<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff2a8"/><stop offset="0.45" stop-color="#f5b81c"/><stop offset="1" stop-color="#a86a00"/></linearGradient>
   <linearGradient id="goldDark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6a514"/><stop offset="1" stop-color="#7a4b00"/></linearGradient>`,
)

function heart(rotation: number): string {
  return `<path transform="rotate(${rotation} 100 96)" d="M100 96 C 74 74, 60 48, 78 32 C 92 20, 100 34, 100 40 C 100 34, 108 20, 122 32 C 140 48, 126 74, 100 96 Z" fill="url(#clv)" stroke="#1e5c16" stroke-width="3"/>`
}

const clover = wrap(
  `<path d="M100 100 C 104 130, 116 156, 136 176" stroke="#2f7a22" stroke-width="9" stroke-linecap="round" fill="none"/>
   ${heart(0)}${heart(90)}${heart(180)}${heart(270)}
   <circle cx="100" cy="96" r="7" fill="#c8f7a8"/>`,
  `<radialGradient id="clv" cx="50%" cy="40%" r="70%"><stop offset="0" stop-color="#9ef07a"/><stop offset="0.6" stop-color="#3cb62e"/><stop offset="1" stop-color="#1c6a14"/></radialGradient>`,
)

const seven = wrap(
  `<path d="M38 34 L 168 34 L 168 62 C 132 96, 112 136, 104 176 L 64 176 C 72 132, 96 92, 124 66 L 38 66 Z" fill="url(#sev)" stroke="url(#gold7)" stroke-width="8" stroke-linejoin="round"/>
   <path d="M50 42 L 156 42" stroke="#fff" stroke-width="5" opacity="0.5" stroke-linecap="round"/>`,
  `<linearGradient id="sev" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6b6b"/><stop offset="0.5" stop-color="#e3122a"/><stop offset="1" stop-color="#8a0010"/></linearGradient>
   <linearGradient id="gold7" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset="0.5" stop-color="#f2b31b"/><stop offset="1" stop-color="#9a6100"/></linearGradient>`,
)

const wild = wrap(
  `<rect x="14" y="44" width="172" height="112" rx="24" fill="url(#wbg)" stroke="url(#wrim)" stroke-width="8"/>
   <rect x="26" y="54" width="148" height="34" rx="14" fill="#fff" opacity="0.18"/>
   <text x="100" y="122" text-anchor="middle" font-family="Arial Black, Impact, Segoe UI, sans-serif" font-weight="900" font-size="50" fill="url(#wtxt)" stroke="#5a2a00" stroke-width="3" letter-spacing="2">WILD</text>`,
  `<linearGradient id="wbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a3550"/><stop offset="1" stop-color="#0c1220"/></linearGradient>
   <linearGradient id="wrim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset="0.5" stop-color="#f2b31b"/><stop offset="1" stop-color="#9a6100"/></linearGradient>
   <linearGradient id="wtxt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe0"/><stop offset="0.5" stop-color="#ffd23a"/><stop offset="1" stop-color="#d98a00"/></linearGradient>`,
)

function starPoints(cx: number, cy: number, outer: number, inner: number, n: number): string {
  const pts: string[] = []
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? outer : inner
    const a = (Math.PI / n) * i - Math.PI / 2
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`)
  }
  return pts.join(' ')
}

const scatter = wrap(
  `<circle cx="100" cy="100" r="84" fill="url(#halo)"/>
   <polygon points="${starPoints(100, 100, 78, 34, 5)}" fill="url(#star)" stroke="#e8fbff" stroke-width="4" stroke-linejoin="round"/>
   <polygon points="${starPoints(100, 100, 40, 18, 5)}" fill="#ffffff" opacity="0.35"/>`,
  `<radialGradient id="halo" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#5fd7ff" stop-opacity="0.55"/><stop offset="1" stop-color="#5fd7ff" stop-opacity="0"/></radialGradient>
   <radialGradient id="star" cx="45%" cy="35%" r="70%"><stop offset="0" stop-color="#d9fbff"/><stop offset="0.5" stop-color="#29b6f6"/><stop offset="1" stop-color="#0b5f9c"/></radialGradient>`,
)

export const SYMBOL_SVG: Record<string, string> = {
  CHERRY: cherry,
  LEMON: lemon,
  GRAPE: grape,
  BELL: bell,
  CLOVER: clover,
  SEVEN: seven,
  WILD: wild,
  SCATTER: scatter,
}

function escapeXml(text: string): string {
  return text.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`)
}

function hashHue(id: string): number {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 360
  return h
}

/** Generated tile for symbol ids without dedicated art. */
export function fallbackSymbolSvg(id: string, label: string): string {
  const hue = hashHue(id)
  const letter = escapeXml((label || id).slice(0, 2).toUpperCase())
  return wrap(
    `<rect x="24" y="24" width="152" height="152" rx="30" fill="url(#fb)" stroke="hsl(${hue} 70% 75%)" stroke-width="6"/>
     <text x="100" y="124" text-anchor="middle" font-family="Arial Black, Segoe UI, sans-serif" font-weight="900" font-size="64" fill="#fff">${letter}</text>`,
    `<linearGradient id="fb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${hue} 70% 55%)"/><stop offset="1" stop-color="hsl(${hue} 70% 25%)"/></linearGradient>`,
  )
}

export const COIN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><defs>
<radialGradient id="c" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fff6c2"/><stop offset="0.5" stop-color="#f5b81c"/><stop offset="1" stop-color="#9a6100"/></radialGradient></defs>
<circle cx="32" cy="32" r="28" fill="url(#c)" stroke="#8a5a00" stroke-width="3"/>
<circle cx="32" cy="32" r="19" fill="none" stroke="#fff3b0" stroke-width="3" opacity="0.7"/>
<text x="32" y="41" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="24" font-weight="900" fill="#8a5a00">$</text></svg>`

export type Rect = { x: number; y: number; w: number; h: number }

/** Metallic cabinet frame with dark reel windows. */
export function cabinetSvg(width: number, height: number, windows: Rect[], radius: number, frameOnly = false): string {
  const holes = windows
    .map((r) => `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="${radius}" fill="${frameOnly ? '#070a10' : 'url(#well)'}"/>`)
    .join('')
  // Compact/offline: only the outer gold frame — per-reel rims ate the gutters.
  const rims = frameOnly
    ? ''
    : windows
        .map(
          (r) =>
            `<rect x="${r.x - 3}" y="${r.y - 3}" width="${r.w + 6}" height="${r.h + 6}" rx="${radius + 3}" fill="none" stroke="#05070b" stroke-width="4"/>
         <rect x="${r.x - 6}" y="${r.y - 6}" width="${r.w + 12}" height="${r.h + 12}" rx="${radius + 6}" fill="none" stroke="url(#rim)" stroke-width="3"/>`,
        )
        .join('')
  const body = frameOnly
    ? `<rect x="3" y="3" width="${width - 6}" height="${height - 6}" rx="${Math.max(radius * 1.4, 12)}" fill="none" stroke="url(#edge)" stroke-width="5"/>`
    : `<rect x="4" y="4" width="${width - 8}" height="${height - 8}" rx="${radius * 2}" fill="url(#body)" stroke="url(#edge)" stroke-width="6"/>
<rect x="14" y="14" width="${width - 28}" height="${height - 28}" rx="${radius * 1.6}" fill="none" stroke="#000" stroke-opacity="0.45" stroke-width="2"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><defs>
<linearGradient id="body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a4256"/><stop offset="0.08" stop-color="#232a38"/><stop offset="0.92" stop-color="#161b25"/><stop offset="1" stop-color="#2c3344"/></linearGradient>
<linearGradient id="edge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset="0.35" stop-color="#d79a1e"/><stop offset="0.6" stop-color="#7a4b00"/><stop offset="1" stop-color="#f2c45a"/></linearGradient>
<linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b7a99"/><stop offset="1" stop-color="#2a3142"/></linearGradient>
<linearGradient id="well" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070a10"/><stop offset="0.5" stop-color="#121826"/><stop offset="1" stop-color="#070a10"/></linearGradient>
</defs>
${body}
${holes}${rims}</svg>`
}

/** Cylinder shading drawn above reels (transparent middle). */
export function reelShadeSvg(width: number, height: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><defs>
<linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#000" stop-opacity="0.75"/><stop offset="0.16" stop-color="#000" stop-opacity="0"/>
<stop offset="0.84" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.75"/></linearGradient>
<linearGradient id="gl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.05"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
</defs><rect width="${width}" height="${height}" fill="url(#g)"/><rect width="${width}" height="${height}" fill="url(#gl)"/></svg>`
}
