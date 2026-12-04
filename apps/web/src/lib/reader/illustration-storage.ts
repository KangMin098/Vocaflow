// apps/web/src/lib/reader/illustration-storage.ts
import 'server-only'

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined
}

export function illustrationAssetBase(imageBase: string | null, metadata: unknown): string | null {
  if (!imageBase || !/^\/reading-illustrations\/[\w-]+\/[\w-]+$/.test(imageBase)) return imageBase

  const assets = record(record(metadata)?.reader_illustration_assets)
  const digest = assets?.[imageBase]
  if (typeof digest !== 'string' || !/^[a-f0-9]{64}$/.test(digest)) return imageBase

  const configuredOrigin = process.env.READER_ILLUSTRATION_CDN_ORIGIN?.trim().replace(/\/$/, '')
  if (!configuredOrigin) return imageBase

  try {
    const url = new URL(configuredOrigin)
    if (url.protocol !== 'https:' || url.origin !== configuredOrigin) return imageBase
    return `${url.origin}/reader-illustrations/${digest}`
  } catch {
    return imageBase
  }
}
