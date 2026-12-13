// apps/web/src/app/admin/play/PlayPublishReadiness.tsx
//
// 「Play 발행 가능 원천·목록」 — 원천마다 지금 아이 화면까지 갈 수 있는지(제공 중 · 발행 가능 · 원천 차단 · 도구 대기),
// 어느 출구로 가는지, 다음에 할 일을 한 표로 보여 준다. 판정은 play-readiness.ts 순수 함수가 조회 때 계산한다(저장 없음).
// StoryWeaver 는 도서 공정 재고(발행·대기 책, Play 원문 수준 책, 카탈로그 Emergent·Level 1)를 함께 보여 준다.

import { PLAY_OUTLETS, READINESS_LABEL, sourceReadiness, type PlayInventory, type PlayOutletId } from '@/lib/play-video-sources/play-readiness'
import { PLAY_VIDEO_SOURCES, PLAY_VIDEO_SOURCE_IDS } from '@/lib/play-video-sources/registry'

const fmt = (n: number) => n.toLocaleString('ko-KR')

function outletsText(ids: readonly PlayOutletId[]) {
  return ids.map(id => `${PLAY_OUTLETS[id].label}${PLAY_OUTLETS[id].live ? '' : '(도구 없음)'}`).join(' · ')
}

export function PlayPublishReadiness({ inventory, error }: { inventory: PlayInventory | null; error: string | null }) {
  const sw = inventory?.storyweaver
  const tally = (record: Readonly<Record<string, number>> | undefined) => record && Object.keys(record).length > 0 ? Object.entries(record).map(([k, v]) => `${k} ${v}`).join(' · ') : '없음'
  return <section aria-label="Play 발행 가능 원천·목록" className="space-y-3 rounded-lg border border-[var(--bd)] p-3" data-play-readiness>
    <h4 className="font-semibold">Play 발행 가능 원천·목록</h4>
    <p className="text-sm text-[var(--t2)]">원천이 아이 화면까지 가는 출구와 막힌 곳입니다. 원천 차단이 있으면 항목을 큐레이션하지 않고, 도구 대기 원천은 출구가 생길 때까지 후보만 모읍니다.{inventory ? '' : ' 재고 수치는 비어 있습니다.'}</p>
    {error ? <p role="alert" className="text-sm">{error} — 판정은 원천 규칙만으로 보여 줍니다.</p> : null}
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead><tr className="border-b border-[var(--bd)]"><th scope="col" className="py-2 pr-3">원천</th><th scope="col" className="py-2 pr-3">상태</th><th scope="col" className="py-2 pr-3">제공 중</th><th scope="col" className="py-2 pr-3">Play 출구</th><th scope="col" className="py-2">다음 할 일</th></tr></thead>
        <tbody>{PLAY_VIDEO_SOURCE_IDS.map(id => {
          const policy = PLAY_VIDEO_SOURCES[id]
          const r = sourceReadiness(policy, inventory)
          return <tr key={id} className="border-b border-[var(--bd)] align-top" data-readiness={id} data-state={r.state}>
            <th scope="row" className="py-2 pr-3 font-medium">{policy.name}</th>
            <td className="py-2 pr-3"><span className="rounded border border-[var(--bd)] px-2 py-0.5">{READINESS_LABEL[r.state]}</span></td>
            <td className="py-2 pr-3">{inventory ? fmt(r.served) : '—'}</td>
            <td className="py-2 pr-3">{outletsText(policy.playOutlets)}</td>
            <td className="py-2">{r.next}</td>
          </tr>
        })}</tbody>
      </table>
    </div>
    {sw ? <div className="grid gap-2 text-sm sm:grid-cols-2" aria-label="StoryWeaver 재고" data-storyweaver-stock>
      <p>StoryWeaver 도서 공정: 발행 {fmt(sw.booksPublished)}권 · 대기 {fmt(sw.booksReady)}권 · 그 가운데 Play 원문 수준(V0~1) {fmt(sw.booksV01)}권</p>
      <p>카탈로그: {fmt(sw.catalogTotal)}권 · Emergent {fmt(sw.catalogEmergent)} · Level 1 {fmt(sw.catalogLevel1)} · 은행 적재 {fmt(sw.catalogImported)}</p>
      <p>Play 판: {tally(inventory?.editionsByStatus)}</p>
      <p>책 꾸러미: {tally(inventory?.bundlesByStatus)}</p>
    </div> : null}
  </section>
}
