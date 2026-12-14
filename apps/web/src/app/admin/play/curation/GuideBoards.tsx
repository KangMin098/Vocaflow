// apps/web/src/app/admin/play/curation/GuideBoards.tsx
//
// 「이끎 파이프라인」 탭 — L7 파이프라인 판(책별 단계 1~10 · 레벨별 A·B 재고) + L8 되먹임 판(§8 수의 자리).
// 조회 때 계산한다(저장 없음 · DB 읽기만).

import { GUIDE_DEFAULTS } from '@/lib/play-factory/guide-pack'
import { FEEDBACK_METRICS, FEEDBACK_STATUS_KO, GUIDE_STAGES, buildFeedbackBoard, buildGuidePipelineBoard, type FeedbackSlot } from '@/lib/play-factory/guide-pipeline'
import { loadGuidePipelineInput } from '@/lib/play-factory/guide-pipeline-server'
import { LOOP_KIND_KO } from '@/lib/play-factory/loop-classify'

export async function GuideBoards() {
  let items: Awaited<ReturnType<typeof loadGuidePipelineInput>>
  try {
    items = await loadGuidePipelineInput()
  } catch (e) {
    return <p role="alert">이끎 파이프라인을 읽지 못했습니다 — {e instanceof Error ? e.message : '알 수 없는 오류'}.</p>
  }
  const board = buildGuidePipelineBoard(items)
  const feedback = buildFeedbackBoard(board.rows)

  return <div className="space-y-8" data-guide-boards>
    <section aria-labelledby="guide-pipeline" className="space-y-3">
      <h2 id="guide-pipeline" className="text-lg font-semibold">이끎 파이프라인 <span className="tabular-nums">{board.rows.length}</span>권</h2>
      <ol aria-label="이끎 단계" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {GUIDE_STAGES.map(s => <li key={s.n} data-guide-stage={s.n} className="flex min-h-16 flex-col justify-center rounded-lg border border-[var(--bd)] px-3 py-2 text-sm">
          <span className="text-xs text-[var(--t2)]">{s.n}단계</span>
          <span className="font-semibold">{s.label} <span className="tabular-nums">{board.counts[s.n]}</span></span>
        </li>)}
      </ol>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <caption className="py-2 text-left font-semibold">레벨(섬)별 재고 — 제공 중 / 진행 중 / 목표(A {GUIDE_DEFAULTS.levelTargets.A} · B {GUIDE_DEFAULTS.levelTargets.B})</caption>
          <thead><tr className="border-b border-[var(--bd)]"><th scope="col" className="py-2 pr-3">섬</th><th scope="col" className="py-2 pr-3">A 완성</th><th scope="col" className="py-2">B 기본</th></tr></thead>
          <tbody>{board.stock.map(l => <tr key={l.level} className="border-b border-[var(--bd)]">
            <th scope="row" className="py-2 pr-3">섬 {l.level}</th>
            {(['A', 'B'] as const).map(g => <td key={g} className="py-2 pr-3 tabular-nums">
              {l[g].served} / {l[g].inPipe} / {l[g].target}{l[g].served < l[g].target ? <span className="ml-2 text-xs text-[var(--t2)]">부족 {l[g].target - l[g].served}</span> : null}
            </td>)}
          </tr>)}</tbody>
        </table>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm" data-loop-stock>
          <caption className="py-2 text-left font-semibold">고리 유형별 재고 — 섬 1~3 첫 유형(목표는 그 섬의 A+B)</caption>
          <thead><tr className="border-b border-[var(--bd)]"><th scope="col" className="py-2 pr-3">유형</th><th scope="col" className="py-2 pr-3">섬</th><th scope="col" className="py-2 pr-3">제공 중</th><th scope="col" className="py-2 pr-3">진행 중</th><th scope="col" className="py-2 pr-3">판정 후보</th><th scope="col" className="py-2">모자람</th></tr></thead>
          <tbody>{board.loopStock.map(l => <tr key={l.kind} data-loop-shortage={l.shortage} className="border-b border-[var(--bd)]">
            <th scope="row" className="py-2 pr-3">{LOOP_KIND_KO[l.kind]}</th>
            <td className="py-2 pr-3">섬 {l.island}</td>
            <td className="py-2 pr-3 tabular-nums">{l.served}</td>
            <td className="py-2 pr-3 tabular-nums">{l.inPipe}</td>
            <td className="py-2 pr-3 tabular-nums">{l.candidates}</td>
            <td className="py-2 tabular-nums">{l.shortage > 0 ? <strong>부족 {l.shortage}</strong> : '충분'} <span className="text-xs text-[var(--t2)]">/ 목표 {l.target}</span></td>
          </tr>)}</tbody>
        </table>
      </div>

      {board.rows.length === 0 ? <p className="text-sm text-[var(--t2)]">은행 그림책이 없습니다.</p> : <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead><tr className="border-b border-[var(--bd)]"><th scope="col" className="py-2 pr-3">책</th><th scope="col" className="py-2 pr-3">등급</th><th scope="col" className="py-2 pr-3">섬</th><th scope="col" className="py-2 pr-3">단계</th><th scope="col" className="py-2">멈춘 이유</th></tr></thead>
          <tbody>{board.rows.map(r => <tr key={r.id} data-guide-row-stage={r.stage} className="border-b border-[var(--bd)] align-top">
            <th scope="row" className="py-2 pr-3 font-medium" lang="en">{r.title}</th>
            <td className="py-2 pr-3">{r.grade ?? '—'}</td>
            <td className="py-2 pr-3">{r.level ?? '—'}</td>
            <td className="py-2 pr-3">{r.stage}. {GUIDE_STAGES[r.stage - 1].label}</td>
            <td className="py-2 text-[var(--t2)]">{r.why}</td>
          </tr>)}</tbody>
        </table>
      </div>}
    </section>

    <section aria-labelledby="guide-feedback" className="space-y-3">
      <h2 id="guide-feedback" className="text-lg font-semibold">되먹임 판</h2>
      <p className="text-sm text-[var(--t2)]">Play 가 책마다 보낼 집계 수의 자리입니다: {FEEDBACK_METRICS.map(m => m.label).join(' · ')}. 아이 이름과 묶지 않은 집계만 받고, 아이 {GUIDE_DEFAULTS.feedbackMinChildren}명 미만이면 판단하지 않습니다. 「답을 바꾼 비율」은 까닭 이상 유형에만 씁니다. 지금은 보내는 값이 없어 모두 「{FEEDBACK_STATUS_KO.unmeasured}」입니다.</p>
      <SlotList title="레벨별" slots={feedback.byLevel} />
      <SlotList title="고리 유형별" slots={feedback.byLoop.map(sl => ({ ...sl, label: LOOP_KIND_KO[sl.key as keyof typeof LOOP_KIND_KO] ?? sl.label }))} />
      <SlotList title="유형별(잇기)" slots={feedback.byType} />
      <SlotList title="책별" slots={feedback.byBook} />
    </section>
  </div>
}

function SlotList({ title, slots }: { title: string; slots: FeedbackSlot[] }) {
  return <details className="rounded-lg border border-[var(--bd)] p-3 text-sm" open={slots.length > 0 && slots.length <= 12}>
    <summary className="cursor-pointer py-2 font-semibold">{title} <span className="tabular-nums">{slots.length}</span></summary>
    {slots.length === 0 ? <p className="text-[var(--t2)]">이끎 꾸러미가 있는 항목이 아직 없습니다.</p> : <ul className="divide-y divide-[var(--bd)]">
      {slots.map(s => <li key={s.key} data-feedback-status={s.status} className="flex flex-wrap justify-between gap-2 py-2"><span>{s.label}</span><span className="text-[var(--t2)]">{FEEDBACK_STATUS_KO[s.status]}</span></li>)}
    </ul>}
  </details>
}
