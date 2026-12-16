import { validateBuilderLocal, wireToBuilder } from '../mapDefinition'
import type { BuilderModel, BuilderSymbol, ScatterTier, SymbolRole, WireRat } from '../types'
import { type BuilderDiagnostic, errorDiag, sortDiagnostics, warningDiag } from './diagnostics'
import { semanticDefinitionHash } from './graph-canonicalization'
import {
  type BuilderGraphDocument,
  type BuilderNode,
  isRecord,
  parseGraphDocument,
} from './graph-schema'
import { topologicalNodeIds, validateGraphStructure } from './graph-validator'

export type CompileGraphRequest = {
  graph: BuilderGraphDocument
  expectedModelSchemaVersion: string
}

export type CompileGraphResult = {
  ok: boolean
  modelDefinition?: Record<string, unknown>
  diagnostics: BuilderDiagnostic[]
  semanticHash?: string
}

function asString(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

function asInt(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) ? value : null
}

function asRat(value: unknown): WireRat | null {
  if (
    !isRecord(value) ||
    typeof value.num !== 'number' ||
    typeof value.den !== 'number' ||
    value.den === 0
  )
    return null
  return { num: value.num, den: value.den }
}

function parseRole(value: unknown): SymbolRole | null {
  if (value === 'REGULAR' || value === 'WILD' || value === 'SCATTER') return value
  return null
}

function nodeOf(doc: BuilderGraphDocument, type: BuilderNode['type']): BuilderNode | undefined {
  return doc.nodes.find((n) => n.type === type)
}

function parseSymbols(
  config: Record<string, unknown>,
  nodeId: string,
  diagnostics: BuilderDiagnostic[],
): BuilderSymbol[] {
  if (!Array.isArray(config.symbols) || config.symbols.length === 0) {
    diagnostics.push(
      errorDiag('MODEL_SEMANTIC_SYMBOLS', 'Каталог символов пуст.', {
        nodeId,
        fieldPath: 'symbols',
      }),
    )
    return []
  }
  const out: BuilderSymbol[] = []
  const seen = new Set<string>()
  for (const item of config.symbols) {
    if (
      !isRecord(item) ||
      typeof item.id !== 'string' ||
      item.id.length === 0 ||
      item.id.length > 32
    ) {
      diagnostics.push(
        errorDiag('GRAPH_NODE_CONFIG', 'Некорректный символ в каталоге.', {
          nodeId,
          fieldPath: 'symbols',
        }),
      )
      continue
    }
    const role = parseRole(item.role)
    if (!role) {
      diagnostics.push(
        errorDiag('MODEL_SEMANTIC_SYMBOL_ROLE', `Символ ${item.id}: неизвестная роль.`, { nodeId }),
      )
      continue
    }
    if (seen.has(item.id)) {
      diagnostics.push(
        errorDiag('MODEL_SEMANTIC_SYMBOL_DUP', `Повторяющийся символ ${item.id}.`, { nodeId }),
      )
      continue
    }
    seen.add(item.id)
    out.push({
      id: item.id,
      label: typeof item.label === 'string' && item.label.length > 0 ? item.label : item.id,
      role,
    })
  }
  return out
}

function parseStrips(
  config: Record<string, unknown>,
  nodeId: string,
  diagnostics: BuilderDiagnostic[],
): [string[], string[], string[]] | null {
  if (!Array.isArray(config.strips) || config.strips.length !== 3) {
    diagnostics.push(
      errorDiag('MODEL_PROBABILITY_STRIPS', 'Нужны три упорядоченные ленты.', {
        nodeId,
        fieldPath: 'strips',
      }),
    )
    return null
  }
  const strips: string[][] = []
  for (let i = 0; i < 3; i++) {
    const strip = config.strips[i]
    if (!Array.isArray(strip) || strip.length !== 100 || strip.some((s) => typeof s !== 'string')) {
      diagnostics.push(
        errorDiag(
          'MODEL_PROBABILITY_STRIP_LENGTH',
          `Лента ${i + 1} должна содержать 100 символов.`,
          {
            nodeId,
            fieldPath: `strips.${i}`,
          },
        ),
      )
      return null
    }
    strips.push(strip.filter((s): s is string => typeof s === 'string'))
  }
  if (config.stopSelection !== undefined && config.stopSelection !== 'UNIFORM') {
    diagnostics.push(
      errorDiag('MODEL_CAPABILITY_STOP', 'Поддерживается только равномерный выбор стопа.', {
        nodeId,
      }),
    )
  }
  return [strips[0], strips[1], strips[2]]
}

function parseLines(
  config: Record<string, unknown>,
  visibleRows: number,
  nodeId: string,
  diagnostics: BuilderDiagnostic[],
): Array<[number, number, number]> {
  if (!Array.isArray(config.lines)) {
    diagnostics.push(
      errorDiag('MODEL_SEMANTIC_LINES', 'Линии должны быть массивом.', {
        nodeId,
        fieldPath: 'lines',
      }),
    )
    return []
  }
  const lines: Array<[number, number, number]> = []
  const seen = new Set<string>()
  for (const line of config.lines) {
    if (
      !Array.isArray(line) ||
      line.length !== 3 ||
      line.some((n) => typeof n !== 'number' || !Number.isInteger(n))
    ) {
      diagnostics.push(
        errorDiag('MODEL_SEMANTIC_LINE_SHAPE', 'Линия должна содержать три целых индекса ряда.', {
          nodeId,
        }),
      )
      continue
    }
    const triple: [number, number, number] = [line[0], line[1], line[2]]
    if (triple.some((row) => row < 0 || row >= visibleRows)) {
      diagnostics.push(
        errorDiag('MODEL_SEMANTIC_LINE_RANGE', 'Индекс ряда линии вне геометрии.', { nodeId }),
      )
      continue
    }
    const key = triple.join(',')
    if (seen.has(key)) {
      diagnostics.push(errorDiag('MODEL_SEMANTIC_LINE_DUP', 'Дублирующаяся линия.', { nodeId }))
      continue
    }
    seen.add(key)
    lines.push(triple)
  }
  return lines
}

function parsePaytable(
  config: Record<string, unknown>,
  nodeId: string,
  diagnostics: BuilderDiagnostic[],
): Record<string, WireRat> {
  if (!isRecord(config.awards)) {
    diagnostics.push(
      errorDiag('MODEL_PAYOUT_TABLE', 'Таблица выплат должна быть объектом.', {
        nodeId,
        fieldPath: 'awards',
      }),
    )
    return {}
  }
  const out: Record<string, WireRat> = {}
  for (const [id, rat] of Object.entries(config.awards)) {
    const parsed = asRat(rat)
    if (!parsed || parsed.num <= 0 || parsed.den <= 0) {
      diagnostics.push(
        errorDiag('MODEL_PAYOUT_VALUE', `Некорректная выплата для ${id}.`, {
          nodeId,
          fieldPath: `awards.${id}`,
        }),
      )
      continue
    }
    out[id] = parsed
  }
  return out
}

function parseTiers(
  value: unknown,
  nodeId: string,
  diagnostics: BuilderDiagnostic[],
): ScatterTier[] {
  if (!Array.isArray(value) || value.length === 0) {
    diagnostics.push(
      errorDiag('MODEL_SEMANTIC_SCATTER', 'Нужен хотя бы один порог Scatter.', {
        nodeId,
        fieldPath: 'tiers',
      }),
    )
    return []
  }
  const tiers: ScatterTier[] = []
  for (const item of value) {
    if (!isRecord(item)) continue
    const minCount = asInt(item.minCount ?? item.min_count)
    const awardMult = asInt(item.awardMult ?? item.award_mult)
    const freeSpins = asInt(item.freeSpins ?? item.free_spins)
    if (
      minCount === null ||
      awardMult === null ||
      freeSpins === null ||
      minCount < 1 ||
      awardMult < 0 ||
      freeSpins < 0
    ) {
      diagnostics.push(
        errorDiag('MODEL_SEMANTIC_SCATTER_TIER', 'Некорректный порог Scatter.', { nodeId }),
      )
      continue
    }
    tiers.push({ minCount, awardMult, freeSpins })
  }
  return tiers
}

export async function compileModelGraph(request: CompileGraphRequest): Promise<CompileGraphResult> {
  const parsed = parseGraphDocument(request.graph)
  if (!parsed.ok) return { ok: false, diagnostics: parsed.diagnostics }

  const doc = parsed.document
  const diagnostics = validateGraphStructure(doc, true)
  topologicalNodeIds(doc)

  const geometry = nodeOf(doc, 'model.geometry')
  const symbolsNode = nodeOf(doc, 'model.symbolCatalog')
  const reels = nodeOf(doc, 'model.reelStrips')
  const evaluation = nodeOf(doc, 'model.evaluation')
  const paytableNode = nodeOf(doc, 'model.paytable')
  const scatter = nodeOf(doc, 'feature.scatter')
  const freeSpins = nodeOf(doc, 'feature.freeSpins')
  const payout = nodeOf(doc, 'model.payoutPolicy')
  const output = nodeOf(doc, 'model.output')

  if (!geometry || !symbolsNode || !reels || !evaluation || !paytableNode || !payout || !output) {
    diagnostics.push(
      errorDiag('GRAPH_OUTPUT_INCOMPLETE', 'Для компиляции нужны все обязательные узлы модели.'),
    )
    return { ok: false, diagnostics: sortDiagnostics(diagnostics) }
  }

  const reelCount = asInt(geometry.config.reelCount)
  const visibleRowCount = asInt(geometry.config.visibleRowCount)
  if (reelCount !== 3 || (visibleRowCount !== 3 && visibleRowCount !== 5)) {
    diagnostics.push(
      errorDiag(
        'MODEL_CAPABILITY_GEOMETRY',
        'Поддерживается только 3 reels × 3 rows или 3 reels × 5 rows.',
        {
          nodeId: geometry.id,
        },
      ),
    )
  }

  const symbols = parseSymbols(symbolsNode.config, symbolsNode.id, diagnostics)
  const strips = parseStrips(reels.config, reels.id, diagnostics)
  const mode =
    evaluation.config.mode === 'ALL_WAYS'
      ? 'ALL_WAYS'
      : evaluation.config.mode === 'PAYLINES'
        ? 'PAYLINES'
        : null
  if (!mode) {
    diagnostics.push(
      errorDiag('MODEL_CAPABILITY_MODE', 'Поддерживаются только PAYLINES и ALL_WAYS.', {
        nodeId: evaluation.id,
      }),
    )
  }
  const lines =
    mode === 'PAYLINES'
      ? parseLines(evaluation.config, visibleRowCount ?? 0, evaluation.id, diagnostics)
      : []
  if (mode === 'PAYLINES' && lines.length === 0) {
    diagnostics.push(
      errorDiag('MODEL_SEMANTIC_LINES', 'Для PAYLINES нужна хотя бы одна линия.', {
        nodeId: evaluation.id,
      }),
    )
  }
  const paytable = parsePaytable(paytableNode.config, paytableNode.id, diagnostics)
  const scatterTiers = scatter ? parseTiers(scatter.config.tiers, scatter.id, diagnostics) : []
  if (!scatter) {
    diagnostics.push(
      warningDiag(
        'MODEL_SEMANTIC_SCATTER',
        'Узел Scatter отсутствует: бонусные правила будут неполными.',
      ),
    )
  }
  const freeSpinStandardMult = freeSpins ? asInt(freeSpins.config.freeSpinStandardMult) : 2
  const allowScatterRetrigger = Boolean(freeSpins?.config.allowScatterRetrigger)
  if (allowScatterRetrigger) {
    diagnostics.push(
      errorDiag(
        'MODEL_CAPABILITY_RETRIGGER',
        'Повторный запуск бесплатных вращений текущим движком не поддерживается.',
        {
          nodeId: freeSpins?.id,
        },
      ),
    )
  }
  const payoutScale = asRat(payout.config.payoutScale)
  if (!payoutScale || payoutScale.num <= 0 || payoutScale.den <= 0) {
    diagnostics.push(
      errorDiag('MODEL_PAYOUT_SCALE', 'Масштаб выплат должен быть положительной дробью.', {
        nodeId: payout.id,
      }),
    )
  }
  const capabilities = Array.isArray(payout.config.capabilities)
    ? payout.config.capabilities.filter((c): c is string => typeof c === 'string')
    : []
  const profileId = asString(geometry.config.profileId) ?? ''
  const schemaVersion = request.expectedModelSchemaVersion || '1'

  if (
    diagnostics.some((d) => d.severity === 'ERROR') ||
    !strips ||
    !mode ||
    !payoutScale ||
    visibleRowCount === null
  ) {
    return { ok: false, diagnostics: sortDiagnostics(diagnostics) }
  }

  const definition: Record<string, unknown> = {
    schema_version: schemaVersion,
    profile_id: profileId,
    geometry: { reel_count: 3, visible_rows: visibleRowCount },
    mode,
    strips,
    lines: mode === 'PAYLINES' ? lines : [],
    payout_scale: payoutScale,
    capabilities,
    symbols: symbols.map((s) => ({ id: s.id, label: s.label, role: s.role })),
    paytable,
    features: {
      scatter_tiers: scatterTiers.map((t) => ({
        min_count: t.minCount,
        award_mult: t.awardMult,
        free_spins: t.freeSpins,
      })),
      free_spin_standard_mult: freeSpinStandardMult ?? 2,
      allow_scatter_retrigger: false,
    },
  }

  const builderModel: BuilderModel = wireToBuilder(definition)
  for (const issue of validateBuilderLocal(builderModel)) {
    diagnostics.push(errorDiag('MODEL_SCHEMA_LOCAL', issue))
  }
  if (diagnostics.some((d) => d.severity === 'ERROR')) {
    return { ok: false, diagnostics: sortDiagnostics(diagnostics) }
  }

  const semanticHash = await semanticDefinitionHash(definition)
  return {
    ok: true,
    modelDefinition: definition,
    diagnostics: sortDiagnostics(diagnostics),
    semanticHash,
  }
}

export function compileGraphSyncShape(graph: unknown): CompileGraphResult {
  const parsed = parseGraphDocument(graph)
  if (!parsed.ok) return { ok: false, diagnostics: parsed.diagnostics }
  return { ok: true, diagnostics: validateGraphStructure(parsed.document, false) }
}
