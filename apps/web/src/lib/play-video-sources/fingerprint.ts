// apps/web/src/lib/play-video-sources/fingerprint.ts
import 'server-only'
import { createHash } from 'node:crypto'

import type { NormalizedInput } from './model'

/**
 * 권리 지문 — 권리 판단에 쓰인 사실만 묶는다. 이 값이 승인 때와 다르면 승인은 무효다.
 * 키 순서를 고정해 직렬화한다(jsonb 키 순서에 기대지 않는다).
 */
export function rightsFingerprint(c: Pick<NormalizedInput, 'sourceId' | 'externalId' | 'url' | 'mediaKind' | 'useMode' | 'license' | 'licenseEvidenceUrl' | 'attribution' | 'rightsChecks' | 'ageBand' | 'kidFit' | 'vLevel' | 'words'>): string {
  const checks = Object.keys(c.rightsChecks).filter(k => c.rightsChecks[k]).sort()
  const canonical = JSON.stringify([c.sourceId, c.externalId, c.url, c.mediaKind, c.useMode, c.license, c.licenseEvidenceUrl, c.attribution, checks, c.ageBand, c.kidFit, c.vLevel, [...c.words].sort()])
  return createHash('sha256').update(canonical).digest('hex')
}
