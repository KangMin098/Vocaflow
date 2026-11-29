// apps/web/src/lib/reader/illustration-preference.ts
import type { Json } from '@vocaflow/types'

export type IllustrationStyle = 'base' | 'film'

export function isIllustrationStyle(value: unknown): value is IllustrationStyle {
  return value === 'base' || value === 'film'
}

export function illustrationStyle(metadata: Json | undefined): IllustrationStyle {
  const value = metadata && typeof metadata === 'object' && !Array.isArray(metadata)
    ? metadata.reader_illustration_style
    : undefined
  return isIllustrationStyle(value) ? value : 'base'
}

export function withIllustrationStyle(metadata: Json, style: IllustrationStyle): Json | undefined {
  if (metadata !== null && (typeof metadata !== 'object' || Array.isArray(metadata))) return undefined
  return { ...metadata, reader_illustration_style: style }
}
