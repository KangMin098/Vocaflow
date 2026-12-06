// apps/web/src/components/csat/goal/v2/judgment-routes.ts
// Reading guidance only. These descriptions never supply an answer or a score.
// 판단 걸음 문장은 손으로 적지 않고 원장(getCriteria(typeId).method)에서 읽는다.
import { getCriteria } from '@/lib/csat/method/ledger'
import { FACTORY_TYPE, FACTORY_TYPE_LABEL } from '@/lib/csat/map/v5/bank'

export interface JudgmentRoute {
  name: string
  steps: readonly string[]
  nodes: readonly string[]
  detail: readonly string[]
  family: 'people' | 'seam' | 'meaning'
}

const FAMILY: Readonly<Record<string, JudgmentRoute['family']>> = {
  refer: 'people', long_reference: 'people', mood: 'people',
  insert: 'seam', order: 'seam', order_choice: 'seam', irrelevant: 'seam',
}

export const judgmentRoute = (type: string): JudgmentRoute | null => {
  const typeId = FACTORY_TYPE[type]
  const name = FACTORY_TYPE_LABEL[type]
  const c = typeId ? getCriteria(typeId) : null
  if (!c || !name || !c.method.length) return null
  const steps = c.method.slice(0, 3)
  return {
    name,
    steps: steps.map((m, i) => m.say ?? `판단 ${i + 1}`),
    nodes: steps.map((m, i) => m.group ?? m.say ?? `판단 ${i + 1}`),
    detail: steps.map((m) => m.step),
    family: FAMILY[type] ?? 'meaning',
  }
}
