import { isRecord } from './graph-schema'

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortValue)
  if (!isRecord(value)) return value
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(value).sort()) {
    out[key] = sortValue(value[key])
  }
  return out
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortValue(value))
}

export async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function semanticDefinitionHash(definition: unknown): Promise<string> {
  return sha256Hex(canonicalJson(definition))
}
