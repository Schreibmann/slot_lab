import { Texture } from 'pixi.js'
import type { SymbolInfo } from '../presentation'
import { COIN_SVG, fallbackSymbolSvg, SYMBOL_SVG } from './symbols'

export async function rasterizeSvg(
  svg: string,
  width: number,
  height: number,
): Promise<HTMLCanvasElement> {
  const img = new Image()
  img.decoding = 'async'
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2d context unavailable')
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas
}

export async function svgTexture(svg: string, width: number, height: number): Promise<Texture> {
  return Texture.from(await rasterizeSvg(svg, width, height))
}

/** Symbol id → texture, rasterized once per presentation at device resolution. */
export class SymbolAtlas {
  private textures = new Map<string, Texture>()
  coin: Texture = Texture.EMPTY

  static async build(
    symbols: SymbolInfo[],
    stripIds: string[],
    pixelSize: number,
  ): Promise<SymbolAtlas> {
    const atlas = new SymbolAtlas()
    const labels = new Map(symbols.map((s) => [s.id, s.label]))
    const ids = new Set<string>([...symbols.map((s) => s.id), ...stripIds])
    const size = Math.min(512, Math.max(96, Math.round(pixelSize)))
    await Promise.all(
      [...ids].map(async (id) => {
        const svg = SYMBOL_SVG[id] ?? fallbackSymbolSvg(id, labels.get(id) ?? id)
        atlas.textures.set(id, await svgTexture(svg, size, size))
      }),
    )
    atlas.coin = await svgTexture(COIN_SVG, 64, 64)
    return atlas
  }

  get(id: string): Texture {
    return this.textures.get(id) ?? Texture.WHITE
  }

  destroy(): void {
    for (const t of this.textures.values()) t.destroy(true)
    this.textures.clear()
    if (this.coin !== Texture.EMPTY) this.coin.destroy(true)
  }
}
