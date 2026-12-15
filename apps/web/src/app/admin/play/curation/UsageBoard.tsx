// apps/web/src/app/admin/play/curation/UsageBoard.tsx
//
// 「쓰임 판정·덮음 판」 탭(PLAY_STORYWEAVER_STEM_DESIGN §3.7·§7.2). 책 하나의 자동 초안 → 확정을 보이고,
// 카탈로그 전체의 판정·쓰임·발행·낱말 덮음을 센다. 저장은 하지 않는다(드라이런) — 확정하면 승인용 SQL 을 보여 준다.

import Link from 'next/link'

import { USAGE_KINDS, USAGE_KIND_KO, ISLAND_BANDS, readPlayUsage, type PlayUsage } from '@/lib/play-content/storyweaver-usage'
import { buildUsageCoverage, confirmPlayUsage, draftPlayUsage, usageUpdateSql } from '@/lib/play-factory/usage-draft'
import { coverageRows, loadUsageBoard } from '@/lib/play-factory/usage-board-server'

const btn = 'inline-flex min-h-11 items-center rounded-lg border border-[var(--bd)] px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]'
const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 1000) / 10}%` : '—')

export interface UsageSearch { usageBook?: string; newWords?: string; pictureOnly?: string; confirm?: string }

function UsageView({ u }: { u: PlayUsage }) {
  return <ul className="space-y-1 text-sm">
    {USAGE_KINDS.map(k => u[k] ? <li key={k}><b>{USAGE_KIND_KO[k]}</b> · 섬 {u[k]!.bands.join(', ') || '없음'} · {u[k]!.status}{u[k]!.mode ? ` · ${u[k]!.mode}` : ''}{u[k]!.reason ? ` — ${u[k]!.reason}` : ''}</li> : null)}
    {u.flags?.length ? <li>표시: {u.flags.join(' · ')}</li> : null}
  </ul>
}

export async function UsageBoard({ sp, actor }: { sp: UsageSearch; actor: string }) {
  let data: Awaited<ReturnType<typeof loadUsageBoard>>
  try {
    data = await loadUsageBoard()
  } catch (e) {
    return <p role="alert">쓰임 판정을 읽지 못했습니다 — {e instanceof Error ? e.message : '알 수 없는 오류'}.</p>
  }
  const cov = buildUsageCoverage(coverageRows(data.books), data.publishedWords, data.gatedWords)
  const book = sp.usageBook ? data.books.find(b => b.id === sp.usageBook) : undefined
  const rung = book ? data.ladder.get(book.id) : undefined
  // 새 낱말 수 — 책 사다리 값이 있으면 그것(입력은 덮어쓰기용), 없으면 입력.
  const typed = sp.newWords !== undefined && sp.newWords !== '' && Number.isInteger(Number(sp.newWords)) ? Number(sp.newWords) : null
  const newWords = typed ?? rung?.newWords ?? null
  const pictureOnly = sp.pictureOnly === '1'
  const now = new Date().toISOString()
  const draft = book ? draftPlayUsage({ stage: book.stage, wordCount: book.wordCount, newWords, pictureOnly, tokens: rung?.tokens ?? null }, now) : null
  const confirmed = draft && sp.confirm === '1' ? confirmPlayUsage(draft, actor, now) : null
  const pending = data.books.filter(b => !readPlayUsage(b.meta)).sort((a, b) => Number(data.ladder.has(b.id)) - Number(data.ladder.has(a.id))).slice(0, 12)
  const stages = Object.keys(cov.byStage).sort()

  return <section className="space-y-6" aria-labelledby="usage-h">
    <h2 id="usage-h" className="text-lg font-semibold">쓰임 판정·덮음 판</h2>
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="text-left text-[var(--t2)]">StoryWeaver 영어 책 {cov.total.total.toLocaleString()}권 — 판정 목표 100%</caption>
        <thead><tr><th className="text-left">단계</th><th>책</th><th>판정</th><th>쓰임 있음</th><th>발행</th></tr></thead>
        <tbody>
          {stages.map(s => { const c = cov.byStage[s]!; return <tr key={s}><td>{s === 'none' ? '단계 모름' : `${s}단계`}</td><td className="text-right">{c.total}</td><td className="text-right">{c.judged} ({pct(c.judged, c.total)})</td><td className="text-right">{c.withUse}</td><td className="text-right">{c.published}</td></tr> })}
          <tr className="font-semibold"><td>합계</td><td className="text-right">{cov.total.total}</td><td className="text-right">{cov.total.judged} ({pct(cov.total.judged, cov.total.total)})</td><td className="text-right">{cov.total.withUse}</td><td className="text-right">{cov.total.published}</td></tr>
        </tbody>
      </table>
    </div>
    <p className="text-sm">섬별 확정 쓰임: {ISLAND_BANDS.map(b => `섬 ${b} ${cov.byBand[b]}권`).join(' · ')}</p>
    <p className="text-sm">낱말 덮음: 발행 책 낱말 {cov.words.used}개 중 관문 통과 {cov.words.gated}개({cov.words.ratio === null ? '발행 책 없음' : pct(cov.words.gated, cov.words.used)}) · 관문 대기 {cov.words.pending}개</p>

    <div className="space-y-3 rounded-lg border border-[var(--bd)] p-4">
      <h3 className="font-semibold">자동 초안 → 확정 (드라이런)</h3>
      <form className="flex flex-wrap items-end gap-3" method="get">
        <input type="hidden" name="tab" value="usage" />
        <label className="text-sm">책<select name="usageBook" defaultValue={book?.id ?? ''} className="ml-2 min-h-11 rounded border border-[var(--bd)]">
          <option value="">— 판정 전 책 —</option>
          {[...(book ? [book] : []), ...pending.filter(p => p.id !== book?.id)].map(p => <option key={p.id} value={p.id}>{p.title} ({p.stage ?? '?'}단계{data.ladder.has(p.id) ? ` · 새 낱말 ${data.ladder.get(p.id)!.newWords}` : ''})</option>)}
        </select></label>
        <label className="text-sm">새 낱말 수<input name="newWords" inputMode="numeric" defaultValue={sp.newWords ?? ''} placeholder={rung ? String(rung.newWords) : '책 사다리 없음'} className="ml-2 min-h-11 w-20 rounded border border-[var(--bd)] px-2" /></label>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="pictureOnly" value="1" defaultChecked={pictureOnly} />그림만으로 이해됨</label>
        <button className={btn} type="submit">초안 만들기</button>
      </form>
      {book ? <p className="text-sm">{rung ? <>책 사다리: {book.stage}단계 {rung.groupSize}권 중 {rung.order}번째 · 새 낱말(원형) <b>{rung.newWords}</b> · 본문 {rung.tokens}낱말{typed !== null ? ` — 입력값 ${typed}로 덮어씀` : ' — 자동 채움'}</> : '책 사다리 없음(입고된 쪽 글 없음) — 새 낱말 수를 직접 넣으세요.'}</p> : null}
      {draft ? <div className="space-y-2">
        <UsageView u={draft} />
        {sp.confirm !== '1' ? <Link className={btn} href={`?tab=usage&usageBook=${book!.id}&newWords=${sp.newWords ?? ''}&pictureOnly=${pictureOnly ? 1 : 0}&confirm=1`}>이 초안으로 확정</Link> : null}
        {confirmed && !confirmed.ok ? <p role="alert">{confirmed.error}</p> : null}
        {confirmed?.ok ? <div><p className="text-sm">확정 결과(저장 안 됨 — DB 쓰기 승인 뒤 아래 SQL 로 적용):</p><UsageView u={confirmed.usage} /><pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-xs">{usageUpdateSql([{ id: book!.id, usage: confirmed.usage }])}</pre></div> : null}
      </div> : null}
    </div>
  </section>
}
