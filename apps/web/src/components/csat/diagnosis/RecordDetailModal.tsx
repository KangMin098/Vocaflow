// apps/web/src/components/csat/diagnosis/RecordDetailModal.tsx
//
// 기록 한 회 팝업 — 탭 [요약] [답안] [틀린 문항]. 맨 위 「진단에서 보기」 카드가 진단 개요로 바로 잇는다
// (그 시험이 점수 흐름에서 강조되고 바닥에 선택 표시가 뜬다). 맨 아래 「기록 삭제」(두 번 눌러 확인).
//   요약 = 설정 카드형 · 답안 = 파일 편집기형(45줄) · 틀린 문항 = 검색 + 표(유형 아바타 · 칩)

'use client'

import { Crosshair, FileText, LayoutGrid, Search, SlidersHorizontal, X } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import type { ExamReport, WrongItem } from '@/lib/csat/diagnosis/engine/exam-report'
import { TYPE_GROUP_LABEL, type RecordSummary } from '@/lib/csat/diagnosis/engine/exam-summary'
import { itemDxHref } from '@/lib/csat/diagnosis/item-link'
import type { EntryRow } from '@/lib/csat/patterns/entry-order'

import s from './board.module.css'
import { useCloseOnBack } from '@/lib/ui/use-close-on-back'
import { useDiagnosisDialogChrome } from './useDiagnosisDialogChrome'
import { useModalFocus } from './useModalFocus'
import { AreaBars, ResultGridSection } from './ResultParts'
import { areaTint, familyTint, gradeTint } from './tints'
import { trapLabel } from '@/lib/csat/method/lure-names'

type Trend = ExamReport['trend'][number]
const CIRCLED = ['', '①', '②', '③', '④', '⑤']

/** 연결 카드 바탕 — 접근 지도처럼 옅은 선과 상자 */
function LinkArt() {
  return (
    <svg className={s.linkCardArt} viewBox="0 0 600 90" preserveAspectRatio="none" aria-hidden="true">
      <path d="M250 10 C 300 40, 330 70, 380 85" stroke="var(--bd)" fill="none" />
      <path d="M380 20 C 430 25, 470 60, 520 70" stroke="var(--bd)" fill="none" strokeDasharray="3 4" />
      <rect x="300" y="2" width="90" height="22" rx="6" fill="var(--bg3)" />
      <rect x="470" y="62" width="110" height="24" rx="6" fill="var(--bg3)" />
      <rect x="520" y="4" width="70" height="16" rx="6" fill="var(--bg3)" />
    </svg>
  )
}

export function RecordDetailModal({
  record,
  wrongs,
  summary,
  typeNames,
  closeHref,
  diagnosisHref,
  deleteEndpoint,
  entry,
}: {
  record: Trend
  wrongs: WrongItem[]
  /** 잃은 점수 · 먼저 볼 순서 · 듣기 표(서버 계산). null = 읽지 못함(그 구역이 그렇다고 말한다) · 생략 = 이 화면은 요약을 싣지 않음 */
  summary?: RecordSummary | null
  typeNames: Record<string, string>
  closeHref: string
  /** 진단 개요에서 이 시험을 강조해 여는 주소 */
  diagnosisHref: string
  deleteEndpoint: string
  /** B5 「무엇부터」 순서 · 까닭(CSAT_ANALYSIS_V2 일 때만 서버가 계산해 넘긴다). 있으면 이 순서가 앞선다 */
  entry?: EntryRow[] | null
}) {
  const router = useRouter()
  const dialogRef = useModalFocus<HTMLDivElement>()
  const [tab, setTab] = useState<'summary' | 'sheet' | 'wrong'>('summary')
  const { bodyRef, onTabKey } = useDiagnosisDialogChrome(tab)
  const [q, setQ] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useCloseOnBack(true, () => router.push(closeHref), { returnHref: closeHref, canClose: !busy })
  const name = (id: string) => typeNames[id] ?? id

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) router.push(closeHref)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [router, closeHref, busy])

  const remove = async () => {
    if (!confirm) {
      setConfirm(true)
      return
    }
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(deleteEndpoint, { method: 'DELETE' })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.error ?? '삭제하지 못했어요')
      router.push(closeHref)
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : '삭제하지 못했어요')
      setBusy(false)
    }
  }

  // 먼저 볼 순서(서버 계산) — 목표 기준 「맞혀야 했던 문항」, 그 안에서 다른 응시자가 많이 맞힌 문항부터. 요약이 없으면 번호 순 그대로
  const rankOf = new Map((summary?.wrong.order ?? []).map((no, i) => [no, i]))
  const mustSet = summary?.wrong.must ? new Set(summary.wrong.must) : null
  // 다시 볼 수 있는 문항(문항 화면 링크가 있는 것)을 앞에 — 듣기처럼 열 화면이 없는 문항이 맨 위를 차지하지 않게(2026-11-14 화면 확인)
  const entryOf = new Map((entry ?? []).map((e) => [e.no, e]))
  const ordered = entry && entry.length ? [...wrongs].sort((a, b) => (entryOf.get(a.no)?.rank ?? 99) - (entryOf.get(b.no)?.rank ?? 99) || a.no - b.no) : summary ? [...wrongs].sort((a, b) => (a.itemId ? 0 : 1) - (b.itemId ? 0 : 1) || (rankOf.get(a.no) ?? 99) - (rankOf.get(b.no) ?? 99) || a.no - b.no) : wrongs
  const shown = ordered.filter((w) => !q.trim() || String(w.no) === q.trim() || name(w.typeId).includes(q.trim()) || (w.trap ?? '').includes(q.trim()))
  const sheetText = record.answers
    .map((a) => `${String(a.no).padStart(2, ' ')}  ${a.chosen ? CIRCLED[a.chosen] : '·'}  ${a.correct ? '' : '✕'}`)
    .join('\n')

  return (
    <div className={s.overlay} onMouseDown={e => { if (!busy && e.target === e.currentTarget) router.push(closeHref) }} role="dialog" aria-modal="true" aria-labelledby="dx-detail-title">
      <div className={s.modal} ref={dialogRef}>
        <div className={s.modalHead}>
          <span className={s.modalTitle}>
            <span className={`${s.tint} ${s.tintRound}`} style={{ '--tint': gradeTint(record.grade) } as React.CSSProperties} aria-hidden="true">{record.grade ?? '–'}</span>
            <span className="min-w-0">
              <span id="dx-detail-title" className="block truncate">{record.label}</span>
              <span className={s.modalSub}>{record.takenAt} · {record.raw}점 · {record.grade ?? '—'}등급</span>
            </span>
          </span>
          <nav className={s.modalTabs} role="tablist" aria-label="기록 보기" onKeyDown={onTabKey}>
            <button type="button" role="tab" id="dx-detail-tab-summary" aria-selected={tab === 'summary'} aria-controls="dx-detail-panel" tabIndex={tab === 'summary' ? 0 : -1} className={s.tab} aria-current={tab === 'summary' ? 'page' : undefined} onClick={() => setTab('summary')}>
              <SlidersHorizontal size={14} aria-hidden="true" />요약
            </button>
            <button type="button" role="tab" id="dx-detail-tab-sheet" aria-selected={tab === 'sheet'} aria-controls="dx-detail-panel" tabIndex={tab === 'sheet' ? 0 : -1} className={s.tab} aria-current={tab === 'sheet' ? 'page' : undefined} onClick={() => setTab('sheet')}>
              <FileText size={14} aria-hidden="true" />답안
            </button>
            <button type="button" role="tab" id="dx-detail-tab-wrong" aria-selected={tab === 'wrong'} aria-controls="dx-detail-panel" tabIndex={tab === 'wrong' ? 0 : -1} className={s.tab} aria-current={tab === 'wrong' ? 'page' : undefined} onClick={() => setTab('wrong')}>
              <Crosshair size={14} aria-hidden="true" />틀린 문항<span className={s.tabCount}>{wrongs.length}</span>
            </button>
          </nav>
          <Link href={closeHref} onClick={e => { if (busy) e.preventDefault() }} aria-disabled={busy} className={s.modalClose} aria-label="닫기"><X size={18} aria-hidden="true" /></Link>
        </div>

        <div ref={bodyRef} className={s.modalBody} data-testid="dx-detail-body" id="dx-detail-panel" role="tabpanel" aria-labelledby={`dx-detail-tab-${tab}`}>
          {tab === 'summary' && (
            <>
              <section className={s.linkCard}>
                <LinkArt />
                <div>
                  <div className={s.sectionTitle}>진단</div>
                  <div className={s.sectionDesc}>이 시험이 점수 흐름 · 약한 유형에 어떻게 반영됐는지 한 화면에서 봐요.</div>
                </div>
                <Link href={diagnosisHref} className={s.linkBtn}><LayoutGrid size={14} aria-hidden="true" />진단에서 보기</Link>
              </section>
              <section className={s.section}>
                <div>
                  <div className={s.sectionTitle}>기록</div>
                  <div className={s.sectionDesc}>채점 결과와 응시 정보예요.</div>
                </div>
                <div className={s.kv}>
                  <div className={s.kvRow}>
                    <span>등급</span>
                    <span className={`${s.tint} ${s.tintRound}`} style={{ '--tint': gradeTint(record.grade) } as React.CSSProperties}>{record.grade ?? '–'}</span>
                  </div>
                  <div className={s.kvRow}>
                    <span>점수</span>
                    <span className={`${s.kvValue} ${s.num}`}>{record.raw}점 · 오답 {record.wrong}</span>
                  </div>
                  <div className={s.kvRow}>
                    <span>응시일</span>
                    <span className={`${s.kvValue} ${s.num}`}>{record.takenAt}</span>
                  </div>
                  <div className={s.kvRow}>
                    <span>방식</span>
                    <span className={s.kvValue}>{record.mode === 'retake' ? '다시 푼 기출 — 유형 진단에서 빠져요' : '실제 응시'}</span>
                  </div>
                </div>
              </section>
              {summary !== undefined && <section className={s.section}>
                <div>
                  <div className={s.sectionTitle}>잃은 점수</div>
                  <div className={s.sectionDesc}>
                    {summary
                      ? `듣기 ${summary.lost.listeningLost}점 · 독해 ${summary.lost.readingLost}점${summary.lost.wrongWithoutPoints > 0 ? ` · 배점을 모르는 틀린 문항 ${summary.lost.wrongWithoutPoints}개는 빠졌어요` : ''}`
                      : '잃은 점수를 지금 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.'}
                  </div>
                </div>
                {summary && (
                  <div className={s.tableWrap}>
                    <table className={s.table}>
                      <thead>
                        <tr><th scope="col">유형</th><th scope="col">틀린 문항</th><th scope="col">잃은 점수</th></tr>
                      </thead>
                      <tbody>
                        {summary.lost.groups.map((g) => (
                          <tr key={g.group}>
                            <th scope="row" style={{ fontWeight: 400 }} className="break-keep">{TYPE_GROUP_LABEL[g.group]}{g.group === 'listening' ? ' — 학습 연결 준비 중' : ''}</th>
                            <td className={s.num}>{g.wrong} / {g.items}</td>
                            <td className={s.num}>{g.lost}점 / {g.points}점</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>}
              {summary?.compare && (
                <section className={s.section} data-testid="record-compare">
                  <div>
                    <div className={s.sectionTitle}>이전 기록과 나란히</div>
                    <div className={`${s.sectionDesc} break-keep`}>
                      {summary.compare.prev.label}({summary.compare.prev.takenAt}{summary.compare.prev.raw !== null ? ` · ${summary.compare.prev.raw}점` : ''}) → 이번 {record.label}({record.raw}점).{' '}
                      {summary.compare.samePaper
                        ? '같은 시험지를 다시 푼 기록이라 이미 본 문항이에요 — 달라진 실력으로 읽지 않아요.'
                        : '다른 시험지라 난도가 달라요 — 유형별 맞힌 수만 나란히 보고, 점수 차이를 실력 변화로 단정하지 않아요.'}
                    </div>
                  </div>
                  <div className={s.tableWrap}>
                    <table className={s.table}>
                      <thead>
                        <tr><th scope="col">유형</th><th scope="col">이전</th><th scope="col">이번</th><th scope="col">읽는 법</th></tr>
                      </thead>
                      <tbody>
                        {summary.compare.groups.map((g) => (
                          <tr key={g.group}>
                            <th scope="row" style={{ fontWeight: 400 }} className="break-keep">{TYPE_GROUP_LABEL[g.group]}</th>
                            <td className={s.num}>{g.before.items > 0 ? `${g.before.items}문항 중 ${g.before.correct} 맞음` : '—'}</td>
                            <td className={s.num}>{g.after.items > 0 ? `${g.after.items}문항 중 ${g.after.correct} 맞음` : '—'}</td>
                            <td className="break-keep">{g.early ? '아직 판단하기 이릅니다(문항 수가 적어요)' : g.after.correct > g.before.correct ? '맞힌 문항이 늘었어요' : g.after.correct < g.before.correct ? '맞힌 문항이 줄었어요' : '같아요'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
              {summary && summary.listening.length > 0 && (
                <section className={s.section}>
                  <details>
                    <summary className={s.sectionTitle} style={{ cursor: 'pointer', minHeight: 44, display: 'flex', alignItems: 'center' }}>듣기 번호별로 보기</summary>
                    <div className={s.tableWrap}>
                      <table className={s.table}>
                        <thead>
                          <tr><th scope="col">번호</th><th scope="col">배점</th><th scope="col">고른 답</th><th scope="col">결과</th></tr>
                        </thead>
                        <tbody>
                          {summary.listening.map((r) => (
                            <tr key={r.no}>
                              <td className={s.num}>{r.no}</td>
                              <td className={s.num}>{r.points === null ? '—' : `${r.points}점`}</td>
                              <td>{r.chosen ? CIRCLED[r.chosen] : '비움'}</td>
                              <td>{r.correct ? '맞음' : '틀림'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                </section>
              )}
              <section className={s.section}>
                <div>
                  <div className={s.sectionTitle}>영역별 정답률</div>
                  <div className={s.sectionDesc}>듣기 · 독해 · 장문으로 나눠 봐요.</div>
                </div>
                <AreaBars wrong={record.answers.filter((x) => !x.correct).map((x) => x.no)} />
              </section>
              <ResultGridSection wrong={record.answers.filter((x) => !x.correct).map((x) => x.no)} />
              <section className={s.section}>
                <div className={s.sectionRow}>
                  <div>
                    <div className={s.sectionTitle}>기록 삭제</div>
                    <div className={s.sectionDesc}>
                      {confirm ? '한 번 더 누르면 지워져요. 되돌릴 수 없어요.' : '이 시험의 답안을 지우고 진단을 다시 계산해요.'}
                    </div>
                    {error && <div role="alert" className={s.sectionDesc} style={{ color: 'var(--csat-ref-red-800, #dc2626)' }}>{error}</div>}
                  </div>
                  <button type="button" className={s.danger} disabled={busy} onClick={remove}>
                    {busy ? '지우는 중…' : confirm ? '정말 삭제' : '기록 삭제'}
                  </button>
                </div>
              </section>
            </>
          )}

          {tab === 'sheet' && (
            <div className={s.editor}>
              <div className={s.editorBar}>
                <span className={s.filePill}>
                  <span className={s.filePillNum}>45</span>
                  <FileText size={13} aria-hidden="true" />답안지
                </span>
                <span className={s.muted}>✕ = 틀림 · · = 비움</span>
              </div>
              <pre className={s.code} aria-label="번호별 고른 답">{sheetText}</pre>
            </div>
          )}

          {tab === 'wrong' && (
            <section className={s.section}>
              <div>
                <div className={s.sectionTitle}>틀린 문항</div>
                <div className={`${s.sectionDesc} break-keep`}>{entry && entry.length ? '무엇부터 볼지 정했어요 — 놓친 곳을 따라가 볼 수 있는 문항이 먼저, 그다음 많은 응시자가 맞혔는데 틀린 문항이에요. 줄마다 까닭을 적었어요.' : summary ? (summary.wrong.must ? `목표 ${summary.goal}점 기준으로 맞혀야 했던 문항이 먼저, 그 안에서는 다른 응시자가 많이 맞힌 문항이 위예요. 다시 볼 화면이 없는 문항(듣기)은 아래에 있어요.` : '다른 응시자가 많이 맞힌 문항이 위예요. 목표를 정하면 목표 기준으로 먼저 볼 문항을 가려요.') : '문항을 누르면 그 문항으로, 유형을 누르면 진단의 유형 탭으로 가요.'}</div>
              </div>
              <label className={s.search} style={{ width: '100%', minHeight: 48 }}>
                <Search size={15} aria-hidden="true" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="번호 · 유형 · 함정으로 찾기" aria-label="틀린 문항 찾기" />
              </label>
              <div className={s.tableWrap}>
                <table className={s.table}>
                  <thead>
                    <tr><th>문항</th><th>유형 · 함정</th></tr>
                  </thead>
                  <tbody>
                    {shown.map((w) => (
                      <tr key={w.no}>
                        <td>
                          <span className={s.who}>
                            <span className={s.tint} style={{ '--tint': areaTint(w.no) } as React.CSSProperties}>{w.no}</span>
                            <span>
                              {w.itemId ? <Link className={s.rowLink} style={{ minHeight: 0 }} href={itemDxHref(w.itemId, w.sessionId)}>{w.no}번 다시 보기</Link> : `${w.no}번`}
                              <span className={s.whoSub}>고른 답 {w.chosen ? CIRCLED[w.chosen] : '비움'}{mustSet?.has(w.no) ? ' · 목표 기준 먼저' : ''}</span>
                              {entryOf.get(w.no) && <span className={`${s.whoSub} break-keep`} data-testid="entry-reason">{entryOf.get(w.no)!.rank}번째 · {entryOf.get(w.no)!.reason}</span>}
                            </span>
                          </span>
                        </td>
                        <td>
                          <span style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 6 }}>
                            <Link className={`${s.tagChip} ${s.tintChip}`} style={{ '--tint': areaTint(w.no) } as React.CSSProperties} href={`${diagnosisHref.split('?')[0]}?tab=records&view=types`}>{name(w.typeId)}</Link>
                            {w.trap && (
                              <span className={`${s.tagChip} ${s.tintChip}`} style={{ '--tint': familyTint(w.family) } as React.CSSProperties}>
                                <Crosshair size={11} aria-hidden="true" />{trapLabel(w.trap)}
                              </span>
                            )}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {shown.length === 0 && (
                      <tr><td colSpan={2} className={s.muted}>{wrongs.length ? '찾는 문항이 없어요.' : '다 맞았어요.'}</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>

        <div className={s.modalFoot}>
          <span className={s.muted}>틀린 문항 {wrongs.length}</span>
          <Link href={closeHref} className={s.done}>완료</Link>
        </div>
      </div>
    </div>
  )
}
