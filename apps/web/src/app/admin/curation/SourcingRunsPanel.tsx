// apps/web/src/app/admin/curation/SourcingRunsPanel.tsx
// 「소싱 요청」 라인 — 말로 주문한 도서 소싱(/book-source) 실행 기록을 읽기 전용으로 보여 준다.
// 데이터: GET /api/admin/library/sourcing-runs (파일 기반 · 서버에서만 읽음). 쓰기 동작은 없다.

'use client'

import { useCallback, useEffect, useState } from 'react'
import { sortByRungNeed, type CandidateSortMode } from '@/lib/library/sourcing/score'
import type { SourcingBookStatus, SourcingCandidate, SourcingRunView } from '@/lib/admin/sourcing-runs'

type Load =
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | { state: 'ok'; runs: SourcingRunView[]; liveError: string | null; rungHeld: Record<number, number> | null }

const SORT_LABEL: Record<CandidateSortMode, string> = {
  'rung-need': '보유가 적은 칸 우선(기본)',
  original: '기존 순서(점수순)',
}
const RUNGS = Array.from({ length: 12 }, (_, i) => i)

const BUCKET_LABEL: Record<SourcingCandidate['bucket'], string> = {
  ranked: '통과',
  held: '보류',
  rejected: '탈락',
  owned: '이미 보유',
}
const RIGHTS_LABEL: Record<string, string> = { free: '자유', unknown: '모름', restricted: '제한', blocked: '불가' }
const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--bdf)]'

export function SourcingRunsPanel() {
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const [sortMode, setSortMode] = useState<CandidateSortMode>('rung-need')
  const refresh = useCallback(async () => {
    setLoad({ state: 'loading' })
    try {
      const res = await fetch('/api/admin/library/sourcing-runs', { cache: 'no-store' })
      if (res.status === 401 || res.status === 403) {
        setLoad({ state: 'error', message: '로그인이 만료되었거나 관리자 권한이 없습니다.' })
        return
      }
      if (!res.ok) throw new Error(String(res.status))
      const body = (await res.json()) as { runs: SourcingRunView[]; liveError: string | null; rungHeld?: Record<number, number> | null }
      setLoad({ state: 'ok', runs: body.runs ?? [], liveError: body.liveError ?? null, rungHeld: body.rungHeld ?? null })
    } catch {
      setLoad({ state: 'error', message: '실행 기록을 읽지 못했습니다.' })
    }
  }, [])
  useEffect(() => {
    void refresh()
  }, [refresh])

  return (
    <section aria-labelledby="sourcing-runs-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="sourcing-runs-title" className="text-base font-semibold text-[var(--t1)] break-keep">
          소싱 요청 실행 기록
        </h2>
        <button
          type="button"
          onClick={() => void refresh()}
          className={`min-h-11 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 text-sm text-[var(--t1)] break-keep ${focusRing}`}
        >
          새로고침
        </button>
      </div>
      {load.state === 'loading' && <p className="text-sm text-[var(--t2)] break-keep" role="status">불러오는 중…</p>}
      {load.state === 'error' && <p className="text-sm text-[var(--t1)] break-keep" role="alert">오류: {load.message}</p>}
      {load.state === 'ok' && (
        <>
          {load.liveError && (
            <p className="text-sm text-[var(--t2)] break-keep" role="status">
              주의: {load.liveError} — 파일 스냅숏(status.json)만 표시합니다.
            </p>
          )}
          <RungHeldStrip held={load.rungHeld} />
          <label className="flex flex-wrap items-center gap-2 text-sm text-[var(--t2)] break-keep">
            후보 정렬
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as CandidateSortMode)}
              className={`min-h-11 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-3 text-sm text-[var(--t1)] ${focusRing}`}
            >
              {(Object.keys(SORT_LABEL) as CandidateSortMode[]).map((m) => (
                <option key={m} value={m}>{SORT_LABEL[m]}</option>
              ))}
            </select>
          </label>
          {load.runs.length === 0 ? (
            <p className="text-sm text-[var(--t2)] break-keep">
              실행 기록이 없습니다. /book-source 로 요청하면 scripts/lcp/sourcing/runs 에 기록이 생깁니다.
            </p>
          ) : (
            load.runs.map((run, i) => <RunCard key={run.id} run={run} defaultOpen={i === 0} held={load.rungHeld} sortMode={sortMode} />)
          )}
        </>
      )}
    </section>
  )
}

function RungHeldStrip({ held }: { held: Record<number, number> | null }) {
  if (!held) {
    return <p className="text-sm text-[var(--t2)] break-keep">칸별 보유 권수를 읽지 못했습니다 — 정렬은 기존 순서로 보입니다.</p>
  }
  return (
    <div className="overflow-x-auto">
      <table className="text-left text-sm">
        <caption className="pb-1 text-left text-[var(--t2)] break-keep">읽히는 칸별 발행 도서 수</caption>
        <thead>
          <tr className="text-[var(--t2)]">
            {RUNGS.map((r) => (
              <th key={r} scope="col" className="px-2 py-1 font-normal">V{r}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {RUNGS.map((r) => (
              <td key={r} className="px-2 py-1 font-mono">{(held[r] ?? 0).toLocaleString('ko-KR')}</td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  )
}

function RunCard({
  run,
  defaultOpen,
  held,
  sortMode,
}: {
  run: SourcingRunView
  defaultOpen: boolean
  held: Record<number, number> | null
  sortMode: CandidateSortMode
}) {
  const rows = sortByRungNeed(run.candidates, (c) => c.readableV, held ?? {}, held ? sortMode : 'original')
  const passed = run.candidates.filter((c) => c.bucket !== 'owned')
  const owned = run.candidates.filter((c) => c.bucket === 'owned')
  return (
    <details open={defaultOpen} className="rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)]">
      <summary className={`flex min-h-11 cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-sm ${focusRing}`}>
        <span className="font-mono text-[var(--t1)]">{run.id}</span>
        {run.utterance && <span className="text-[var(--t2)] break-keep">「{run.utterance}」</span>}
        <span className="text-[var(--t2)] break-keep">
          선정 {run.selection?.picks.length ?? 0} · 커밋 {run.books.length}
        </span>
      </summary>
      <div className="flex flex-col gap-5 border-t border-[var(--bd)] px-4 py-4 text-sm">
        {(run.missing.length > 0 || run.errors.length > 0) && (
          <p className="text-[var(--t2)] break-keep">
            {run.missing.length > 0 && <>없는 파일: {run.missing.join(', ')}. </>}
            {run.errors.join(' · ')}
          </p>
        )}

        <Block title="요청 해석">
          {run.interpreted.length ? (
            <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
              {run.interpreted.map((row) => (
                <div key={row.label} className="contents">
                  <dt className="text-[var(--t2)] break-keep">{row.label}</dt>
                  <dd className="text-[var(--t1)] break-keep">{row.value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <Empty>request.json 없음</Empty>
          )}
        </Block>

        {run.sources.length > 0 && (
          <Block title="소스 조회">
            <ul className="flex flex-col gap-1">
              {run.sources.map((s) => (
                <li key={s.source} className="break-keep">
                  <span className="font-mono">{s.source}</span> — <strong>{s.status}</strong>
                  {s.fetched != null && ` · ${s.fetched}건`}
                  {s.reason && <span className="text-[var(--t2)]"> · {s.reason}</span>}
                </li>
              ))}
            </ul>
          </Block>
        )}

        {run.selection && (
          <Block title="선정">
            {run.selection.overrodeRank && (
              <p className="mb-2 break-keep">
                <strong>점수 순위를 뒤집음</strong>
                {run.selection.overrideReason && <> — {run.selection.overrideReason}</>}
              </p>
            )}
            <ol className="flex flex-col gap-3">
              {run.selection.picks.map((p) => (
                <li key={p.key} className="rounded-[var(--r-sm)] border border-[var(--bd)] p-3">
                  <p className="font-semibold text-[var(--t1)] break-keep">{p.title}</p>
                  {p.why && <p className="text-[var(--t1)] break-keep">근거: {p.why}</p>}
                  <p className="text-[var(--t2)] break-keep">
                    권리: {p.author ?? '저자 미상'}
                    {p.authorDeathYear != null && ` (${p.authorDeathYear} 사망)`}
                    {p.license && ` · ${p.license}`}
                    {p.translator && ` · 번역 ${p.translator}`}
                    {p.evidenceUrl && <> · <ExtLink href={p.evidenceUrl}>사망연도 근거</ExtLink></>}
                    {p.sourceUrl && <> · <ExtLink href={p.sourceUrl}>원문</ExtLink></>}
                  </p>
                  {p.cautions.length > 0 && <p className="text-[var(--t2)] break-keep">주의: {p.cautions.join(' / ')}</p>}
                </li>
              ))}
            </ol>
            {run.selection.runnersUp.length > 0 && (
              <>
                <h4 className="mt-3 font-semibold text-[var(--t1)] break-keep">차점작</h4>
                <ul className="flex list-disc flex-col gap-1 pl-5">
                  {run.selection.runnersUp.map((r) => (
                    <li key={r.key} className="break-keep">
                      {r.title} — {r.reason}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Block>
        )}

        <Block title={`커밋된 도서 LCP 상태${run.checkedAt ? ` (스냅숏 ${run.checkedAt.slice(0, 16).replace('T', ' ')})` : ''}`}>
          {run.books.length === 0 ? (
            <Empty>commit.json 없음 — 아직 LCP 에 적재하지 않았습니다.</Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-[var(--t2)]">
                    <th className="py-1 pr-3 font-normal">도서</th>
                    <th className="py-1 pr-3 font-normal">적재</th>
                    <th className="py-1 pr-3 font-normal">스냅숏</th>
                    <th className="py-1 font-normal">현재</th>
                  </tr>
                </thead>
                <tbody>
                  {run.books.map((b) => (
                    <tr key={b.key} className="border-t border-[var(--bd)] align-top">
                      <td className="py-2 pr-3 break-keep">
                        {b.title}
                        {b.bookId && <div className="font-mono text-xs text-[var(--t2)]">{b.bookId}</div>}
                      </td>
                      <td className="py-2 pr-3 break-keep">{b.state ?? '—'}</td>
                      <td className="py-2 pr-3"><StatusText s={b.snapshot} /></td>
                      <td className="py-2"><StatusText s={b.live} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Block>

        <details>
          <summary className={`inline-flex min-h-11 cursor-pointer items-center font-semibold text-[var(--t1)] break-keep ${focusRing}`}>
            후보 {passed.length}건 · 이미 보유 {owned.length}건
          </summary>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-[var(--t2)]">
                  <th className="py-1 pr-3 font-normal">후보</th>
                  <th className="py-1 pr-3 font-normal">읽히는 칸</th>
                  <th className="py-1 pr-3 font-normal">칸 보유</th>
                  <th className="py-1 pr-3 font-normal">점수</th>
                  <th className="py-1 pr-3 font-normal">판정 · 사유</th>
                  <th className="py-1 font-normal">권리</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={`${c.bucket}:${c.key}`} className="border-t border-[var(--bd)] align-top">
                    <td className="py-2 pr-3 break-keep">
                      {c.title}
                      {c.author && <span className="text-[var(--t2)]"> · {c.author}</span>}
                    </td>
                    <td className="py-2 pr-3 font-mono">{c.readableV != null ? `V${c.readableV}` : '—'}</td>
                    <td className="py-2 pr-3 font-mono">
                      {c.readableV != null && held ? `${(held[c.readableV] ?? 0).toLocaleString('ko-KR')}권` : '—'}
                    </td>
                    <td className="py-2 pr-3 font-mono">{c.score != null ? c.score.toFixed(3) : '—'}</td>
                    <td className="py-2 pr-3 break-keep">
                      <strong>{BUCKET_LABEL[c.bucket]}</strong>
                      {c.ownedAs && <span className="text-[var(--t2)]"> ({c.ownedAs})</span>}
                      {c.reasons.length > 0 && <span className="text-[var(--t2)]"> — {c.reasons.join(' / ')}</span>}
                    </td>
                    <td className="py-2">{c.rights ? <RightsBadges c={c} /> : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>

        {run.report && (
          <details>
            <summary className={`inline-flex min-h-11 cursor-pointer items-center font-semibold text-[var(--t1)] break-keep ${focusRing}`}>
              보고서(report.md) 원문
            </summary>
            <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap rounded-[var(--r-sm)] bg-[var(--bg2)] p-3 text-xs text-[var(--t1)] break-keep">
              {run.report}
            </pre>
          </details>
        )}
      </div>
    </details>
  )
}

function RightsBadges({ c }: { c: SourcingCandidate }) {
  const r = c.rights!
  const badge = 'inline-flex items-center rounded-[var(--r-sm)] border border-[var(--bd)] px-2 py-0.5 text-xs break-keep'
  return (
    <span className="flex flex-wrap gap-1">
      <span className={badge}>미국 {RIGHTS_LABEL[r.us ?? ''] ?? r.us ?? '—'}</span>
      <span className={badge}>한국 {RIGHTS_LABEL[r.kr ?? ''] ?? r.kr ?? '—'}</span>
      {r.license && <span className={badge}>{r.license}</span>}
      {r.evidenceUrl && <ExtLink href={r.evidenceUrl} className="text-xs">근거</ExtLink>}
    </span>
  )
}

function StatusText({ s }: { s: SourcingBookStatus | null }) {
  if (!s) return <span className="text-[var(--t2)]">—</span>
  const parts = [
    s.chapterCount != null ? `${s.chapterCount}장` : null,
    s.wordCount != null ? `${s.wordCount.toLocaleString('ko-KR')}낱말` : null,
    s.vLevel != null ? `V${s.vLevel}` : null,
    s.publishedAt ? `발행 ${s.publishedAt.slice(0, 10)}` : null,
  ].filter(Boolean)
  return (
    <span className="break-keep">
      <strong>{s.status ?? '상태 없음'}</strong>
      {parts.length > 0 && ` · ${parts.join(' · ')}`}
      {s.statusMessage && <span className="block text-xs text-[var(--t2)]">{s.statusMessage}</span>}
    </span>
  )
}

function ExtLink({ href, children, className = '' }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex min-h-11 items-center underline underline-offset-2 text-[var(--t1)] ${focusRing} ${className}`}
    >
      {children}
      <span className="sr-only"> (새 창)</span>
    </a>
  )
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-semibold text-[var(--t1)] break-keep">{title}</h3>
      {children}
    </section>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-[var(--t2)] break-keep">{children}</p>
}
