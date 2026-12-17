import { createHash } from 'node:crypto'

import { canonicalJson } from '@/lib/csat/map/v62/canonical-json'
import { contentCheck } from './content-check'
import { renderLocalSample, type LocalSampleVolume } from './local-sample'
import { worksheet, type QualityPack } from './market-quality'
import { qualityBrief } from './quality-brief'
import { qualityPreflight } from './quality-preflight'

export function buildQuality(volume: LocalSampleVolume): QualityPack {
  const digest = createHash('sha256').update(canonicalJson({
    volume, student: renderLocalSample(volume,'student'), teacher: renderLocalSample(volume,'teacher'),
  })).digest('hex')
  return { digest, contentHolds:contentCheck(volume), brief: qualityBrief(volume.series,volume.goal), findings: qualityPreflight(volume), worksheet: worksheet(digest) }
}
