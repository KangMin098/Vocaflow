// apps/web/src/app/dev/csat-gate/flow/page.tsx
// 개발 전용 — 묶음 흐름에서 관문이 서는 자리를 본다(`/dev/csat-gate/flow?id=purpose-01`). 문항 자료는 가짜(문장 길이만)라
// 과제 → 「첫 문항 열기」 → 관문 → 첫 문항의 판단 전 화면까지만 볼 수 있다. production 에서는 404.
import { notFound } from 'next/navigation'

import { BundleFlow } from '@/components/csat/bundle/BundleFlow'
import { getBundle, publicBundleOf, type ItemServerInfo } from '@/lib/csat/bundles/load'
import { teachingModelOf } from '@/lib/csat/teaching-contract'
import { getGateLecture } from '@/lib/csat/method/gate-lectures'

export const dynamic = 'force-dynamic'

export default function Page({ searchParams }: { searchParams: { id?: string } }) {
  if (process.env.NODE_ENV === 'production') notFound()
  const def = getBundle(searchParams.id ?? 'purpose-01')
  if (!def) notFound()
  const info: Record<string, ItemServerInfo> = Object.fromEntries(def.items.map((it) => [it.id, { label: it.id, analysisVersion: it.analysisVersion, sentences: null, judgeable: true }]))
  const bundle = publicBundleOf(def, info, teachingModelOf(def.typeId)?.label ?? def.typeId)
  return (
    <main style={{ boxSizing: 'border-box', width: '100%', maxWidth: 860, margin: '24px auto', padding: '0 16px' }}>
      <BundleFlow bundle={bundle} signedIn gateLecture={getGateLecture(bundle.typeId)} />
    </main>
  )
}
