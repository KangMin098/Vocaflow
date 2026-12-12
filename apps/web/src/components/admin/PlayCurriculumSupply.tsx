// apps/web/src/components/admin/PlayCurriculumSupply.tsx
import Link from 'next/link'
import type { AdminPlayPipeline } from '@/lib/admin/play-pipeline'

export function PlayCurriculumSupply({ data, vLevels }: { data: AdminPlayPipeline; vLevels?: number[] }) {
  const units = data.units.filter(unit => !vLevels || vLevels.includes(unit.vLevel))
  const drafts = data.drafts.filter(draft => !vLevels || vLevels.includes(draft.vLevel))
  const levels = [...new Set([...units.map(unit => unit.levelId), ...drafts.map(draft => draft.levelId)])]
  return <section aria-labelledby="play-supply-heading" className="my-6 rounded-[var(--r-md)] border border-[var(--bd)] p-4">
    <h2 id="play-supply-heading" className="text-base font-semibold">Play 섬·과정 공급</h2>
    <p className="mt-1 break-keep text-sm text-[var(--t2)]">섬 안의 위치는 콘텐츠 주소입니다. 진행 축은 V-Level 하나입니다. 발행은 현재 활성 꾸러미, 후보는 최근 수정 초안 최대 50건입니다.</p>
    {!data.releaseAvailable && <p role="status" className="mt-3 text-sm">Play 발행 재고 조회 불가 — 0건으로 집계하지 않습니다.</p>}
    {!data.draftsAvailable && <p role="status" className="mt-3 text-sm">Play 초안 조회 불가 — 승인된 공장 DB 준비 상태를 확인하세요.</p>}
    {data.releaseAvailable && data.draftsAvailable && !levels.length && <p className="mt-3 text-sm">이 V-Level에 연결된 Play 유닛이 없습니다. 공급이 필요합니다.</p>}
    <ul className="mt-3 divide-y divide-[var(--bd)]">{levels.map(id => {
      const published = units.filter(unit => unit.levelId === id), pending = drafts.filter(draft => draft.levelId === id && draft.state !== 'published')
      const sample = published[0] ?? pending[0]
      return <li key={id} className="py-3 text-sm"><h3 className="font-semibold">V{sample.vLevel} · {sample.islandId} / {id}</h3>
        <p>발행 {data.releaseAvailable ? `${published.length} 유닛` : '조회 불가'} · 최근 미발행 후보 {data.draftsAvailable ? `${pending.length}건` : '조회 불가'}{published.length === 0 && data.releaseAvailable ? ' · 공급 부족: 발행 유닛 없음' : ''}</p>
        <ul className="ml-4 list-disc">{published.map(unit => <li key={unit.id}>{unit.title} ({unit.id}) · {unit.courses}일 · 활동 {unit.activities}개</li>)}{pending.map(draft => <li key={draft.id}><Link href={`/admin/play?draft=${encodeURIComponent(draft.id)}`} className="inline-flex min-h-11 items-center underline focus-visible:outline focus-visible:outline-2">{draft.title} ({draft.unitId}) · r{draft.revision} · {draft.state}</Link></li>)}</ul>
      </li>
    })}</ul>
  </section>
}
