// apps/web/src/lib/reader/__tests__/reader-delivery-evidence.ts
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

interface VariantEvidence {
  bytes: number
  sha256: string
}

const evidence = JSON.parse(readFileSync(resolve('src/lib/reader/__fixtures__/supabase-reader-delivery.json'), 'utf8')) as {
  images: Readonly<Record<string, Readonly<Partial<Record<number, VariantEvidence>>>>>
}
const stored = evidence.images

export function readerWebpEvidence(imageBase: string, size: number): VariantEvidence {
  const local = resolve('public', '.' + imageBase + '-' + size + '.webp')
  if (existsSync(local)) {
    const contents = readFileSync(local)
    if (contents.toString('ascii', 0, 4) !== 'RIFF' || contents.toString('ascii', 8, 12) !== 'WEBP') {
      throw new Error('Expected a valid Reader WebP at ' + local)
    }
    return { bytes: contents.length, sha256: createHash('sha256').update(contents).digest('hex') }
  }

  const copy = stored[imageBase]?.[size]
  if (!copy || copy.bytes < 12 || !/^[a-f0-9]{64}$/.test(copy.sha256)) {
    throw new Error('No local or verified Supabase WebP for ' + imageBase + ' at ' + size)
  }
  return copy
}
