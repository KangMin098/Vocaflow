import { createHash } from 'node:crypto'

import { canonicalJson } from '@/lib/csat/map/v62/canonical-json'
import { contentCheck } from './content-check'
import { renderLocalSample, type LocalSampleVolume } from './local-sample'
import { worksheet, type QualityPack } from './market-quality'
import { qualityBrief } from './quality-brief'
import { editorialPlan } from './quality-preflight'

export function buildQuality(volume: LocalSampleVolume) {
  const digest = createHash('sha256').update(canonicalJson({
    volume, student: renderLocalSample(volume,'student'), teacher: renderLocalSample(volume,'teacher'),
  })).digest('hex')
  const {coverage, advice} = editorialPlan(volume)
  const contentHolds = contentCheck(volume)
  for (const {id, issue, action} of advice) {
    contentHolds.push({id, code:'editorial_revision', detail:issue+' · '+action})
  }
  return { digest, contentHolds, coverage, brief: qualityBrief(volume.series,volume.goal), findings: advice, worksheet: worksheet(digest) } satisfies QualityPack
}
