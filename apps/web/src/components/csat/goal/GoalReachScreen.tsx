// apps/web/src/components/csat/goal/GoalReachScreen.tsx
//
// 목표 도달 관리(v5) 화면 — ① 목표 · 기록 입력 ② 지도(칸 상태 + 개수) ③ 채울 칸 ⑤ 계획 ⑦ 점검 · 전망 ⑧ 조정.
// 말하는 방식(정본 §0 · §2): 1층(칸 상태 · 필요 칸)은 사실로 분명하게, 원인은 말하지 않는다(안내는 다음 단계).
// 「지금 몇 등급」 은 실제 시험 점수로만. 분량은 「예측이 아니라 계획 기준」. 시간이 모자라면 숨기지 않는다.
'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'

import { track } from '@/lib/analytics/client'
import { toItemSlug } from '@/lib/csat/item-slug'
import type { CellState, CellStatus } from '@/lib/csat/map/v5/cells'
import type { GoalReachView } from '@/lib/csat/map/v5/compose'
import { parseCell, scoreTarget, TASKS, taskOf, type CellId, type Grade, type Level } from '@/lib/csat/map/v5/definition'
import type { GoalView, ScoreRecordView, SessionView } from '@/lib/csat/map/v5/load'
import { BASELINE, methodsForCell, methodOf, type MethodId, type PlanChoice } from '@/lib/csat/map/v5/plan'

const STATE_LABEL: Record<CellState, string> = { stable: '안정', shaky: '흔들림', empty: '비어 있음', insufficient: '자료 부족' }
const STATE_MARK: Record<CellState, string> = { stable: '●', shaky: '◐', empty: '○', insufficient: '·' }
const OUTLOOK_LABEL = { on_track: '순조', caution: '주의', risk: '위험' } as const
const cellName = (cell: CellId) => { const p = parseCell(cell)!; return `${taskOf(p.task).name} · 난도 ${p.level}단계` }
const countText = (s: Pick<CellStatus, 'n' | 'correct'>) => (s.n === 0 ? '푼 문항 없음' : `${s.n}문항 중 ${s.correct}`)
const dayText = (iso: string) => new Date(iso).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric' })
const uuid = () => crypto.randomUUID()
const box = 'rounded-md border border-[var(--line)] p-4'
const btn = 'min-h-[44px] rounded-md border border-[var(--line)] px-4 text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-50'
const btnMain = `${btn} bg-[var(--p)] text-[var(--on-p,#fff)]`
const field = 'min-h-[44px] rounded-md border border-[var(--line)] bg-[var(--bg)] px-3 text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]'

async function post(body: Record<string, unknown>, url = '/api/csat/goal-reach', method = 'POST'): Promise<Record<string, unknown>> {
  const res = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>
  if (!res.ok) throw new Error(typeof json.error === 'string' ? json.error : '저장하지 못했어요. 잠시 뒤 다시 시도해 주세요')
  return json
}

interface Props {
  initial: GoalReachView
  goal: GoalView | null
  sessions: SessionView[]
  scoreRecords: ScoreRecordView[]
  exams: { id: string; label: string }[]
  hasPlan: boolean
  appAnswersUnavailable: boolean
}

export function GoalReachScreen(props: Props) {
  const [view, setView] = useState(props.initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const run = useCallback(async (fn: () => Promise<void>) => {
    setBusy(true); setError(null); setNotice(null)
    try { await fn() } catch (e) { setError(e instanceof Error ? e.message : '저장하지 못했어요') } finally { setBusy(false) }
  }, [])
  const reload = useCallback(() => { window.location.reload() }, [])
  // 진입 이벤트(D2) — 기존 학습지도 진입 이벤트를 그대로 쓴다(goal = 목표 점수 · 없으면 0)
  useEffect(() => { track({ name: 'csat_map_viewed', props: { goal: props.goal?.targetScore ?? 0 } }) }, [props.goal?.targetScore])

  return (
    <main className="mx-auto max-w-5xl break-keep px-6 py-8 text-[var(--t1)]" data-testid="goal-reach">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold">목표까지</h1>
        <p className="mt-2 text-[var(--t2)]">시험 기록으로 지금 채워진 칸을 보고, 목표 등급에 필요한 칸을 계획해서 채워요. 무엇을 할지는 내가 정해요.</p>
      </header>
      {error && <p role="alert" className={`${box} mb-4 border-[var(--danger,#9C3A30)]`} data-testid="goal-error">{error}</p>}
      {notice && <p role="status" className={`${box} mb-4`} data-testid="goal-notice">{notice}</p>}
      {props.appAnswersUnavailable && <p role="status" className={`${box} mb-4`}>앱에서 푼 기출 기록을 지금 읽지 못했어요. 아래 지도는 시험 기록만으로 계산했어요.</p>}

      <GoalForm goal={props.goal} busy={busy} onSave={(body) => run(async () => { await post(body, '/api/csat/diagnosis/map/goal', 'PUT'); track({ name: 'csat_map_goal_set', props: { goal: body.target as number } }); reload() })} />
      <Records view={view} sessions={props.sessions} scoreRecords={props.scoreRecords} exams={props.exams} busy={busy} run={run} reload={reload} />

      {view.stage === 'need_goal' && <p className={`${box} mt-6`} data-testid="stage-need-goal">목표 등급 · 목표일 · 주간 시간을 정하면 채울 칸이 나와요.</p>}
      {view.stage === 'need_record' && <p className={`${box} mt-6`} data-testid="stage-need-record">시험 기록을 하나 넣어 주세요. 답 45개를 넣으면 지도가 바로 채워지고, 점수만 넣으면 첫 주에 시작 점검을 배치해요.</p>}
      {(view.stage === 'ready' || view.stage === 'start_check') && (
        <>
          <Current view={view} goal={props.goal} />
          <MapTable view={view} />
          <GapList view={view} />
          <Plan view={view} hasPlan={props.hasPlan} busy={busy} onSave={(choices, dailyBasics) => run(async () => { const out = await post({ action: 'plan', clientKey: uuid(), choices, dailyBasics }); setView(out.view as GoalReachView); setNotice('계획을 저장했어요. 고른 것이 기준이에요.') })} />
          <Checks view={view} busy={busy}
            onPlace={(cell) => run(async () => { const out = await post({ action: 'place_check', cell }); setView(out.view as GoalReachView) })}
            onChoose={(checkId, kind, method) => run(async () => { const out = await post({ action: 'after_check', clientKey: uuid(), checkId, kind, ...(method ? { method } : {}) }); setView(out.view as GoalReachView); setNotice('고른 대로 계획을 바꿨어요.') })} />
        </>
      )}
    </main>
  )
}

function GoalForm({ goal, busy, onSave }: { goal: GoalView | null; busy: boolean; onSave: (body: Record<string, unknown>) => void }) {
  const [grade, setGrade] = useState(String(goal?.targetGrade ?? ''))
  const [date, setDate] = useState(goal?.targetDate ?? '')
  const [hours, setHours] = useState(goal?.weeklyMinutes != null ? String(Math.round((goal.weeklyMinutes / 60) * 10) / 10) : '')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const g = Number(grade) as Grade, minutes = Math.round(Number(hours) * 60)
    const target = scoreTarget(g)
    if (!target || !date || !(minutes > 0)) return
    // 목표 점수는 그 등급의 하한(등급 컷)으로 둔다 — 기존 목표 저장 계약(target 필수)
    onSave({ target: [90, 80, 70, 60, 50, 40, 30, 20, 0][g - 1], grade: g, exam: 'suneung', date, budget: { weeklyMinutes: minutes }, expectedGoalVersion: goal?.versionId ?? null, clientKey: uuid() })
  }
  return (
    <section className={box} aria-labelledby="goal-h" data-testid="goal-form">
      <h2 id="goal-h" className="text-lg font-semibold">목표</h2>
      <form onSubmit={submit} className="mt-3 flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1"><span>목표 등급</span>
          <select className={field} value={grade} onChange={(e) => setGrade(e.target.value)} required data-testid="goal-grade">
            <option value="">고르기</option>{[1, 2, 3, 4, 5, 6].map((g) => <option key={g} value={g}>{g}등급</option>)}
          </select></label>
        <label className="flex flex-col gap-1"><span>목표일</span><input className={field} type="date" value={date} onChange={(e) => setDate(e.target.value)} required data-testid="goal-date" /></label>
        <label className="flex flex-col gap-1"><span>주간 시간(시간)</span><input className={`${field} w-28`} type="number" min="0.5" max="80" step="0.5" value={hours} onChange={(e) => setHours(e.target.value)} required data-testid="goal-hours" /></label>
        <button type="submit" className={btnMain} disabled={busy} data-testid="goal-save">{goal ? '목표 바꾸기' : '목표 정하기'}</button>
      </form>
    </section>
  )
}

type MarkChoice = 'none' | 'guess' | 'timeout'
function Records({ view, sessions, scoreRecords, exams, busy, run, reload }: { view: GoalReachView; sessions: SessionView[]; scoreRecords: ScoreRecordView[]; exams: Props['exams']; busy: boolean; run: (fn: () => Promise<void>) => Promise<void>; reload: () => void }) {
  const [mode, setMode] = useState<'none' | 'sheet' | 'score'>('none')
  const examLabel = useMemo(() => new Map(exams.map((e) => [e.id, e.label])), [exams])
  const rows = [...sessions.map((s) => ({ key: s.id, takenAt: s.takenAt, enteredAt: s.enteredAt, label: examLabel.get(s.examId) ?? s.examId, score: s.rawScore, grade: s.grade, kind: 'sheet' as const, s })), ...scoreRecords.map((r) => ({ key: r.id, takenAt: r.takenAt, enteredAt: r.enteredAt, label: r.examLabel, score: r.total, grade: r.grade, kind: 'score' as const, s: null }))].sort((a, b) => Date.parse(a.takenAt) - Date.parse(b.takenAt))
  return (
    <section className={`${box} mt-6`} aria-labelledby="rec-h" data-testid="records">
      <h2 id="rec-h" className="text-lg font-semibold">시험 기록</h2>
      <p className="mt-1 text-[var(--t2)]">언제든 넣을 수 있어요. 지난 시험을 나중에 넣어도 실제로 본 날짜 순으로 다시 계산해요.</p>
      {rows.length > 0 && (
        <table className="mt-3 w-full text-left" data-testid="record-list">
          <thead><tr className="text-[var(--t2)]"><th className="py-1 pr-3 font-normal">본 날짜</th><th className="pr-3 font-normal">시험</th><th className="pr-3 font-normal">점수</th><th className="pr-3 font-normal">표시</th><th className="font-normal">넣은 날짜</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.key} className="border-t border-[var(--line)]" data-testid="record-row">
              <td className="py-2 pr-3">{dayText(r.takenAt)}</td>
              <td className="pr-3">{r.label}</td>
              <td className="pr-3">{r.score !== null ? `${r.score}점` : '—'}{r.grade ? ` · ${r.grade}등급` : ''}{r.s && r.s.reportRawScore !== null && r.s.reportRawScore !== r.score ? <span role="note" className="ml-2 text-[var(--danger,#9C3A30)]" data-testid="score-mismatch">성적표({r.s.reportRawScore}점)와 채점 결과가 달라요 — 입력한 답을 확인해 주세요</span> : null}</td>
              <td className="pr-3">{r.kind === 'score' ? '점수만' : r.s!.marksAsked ? `찍음 ${r.s!.guessed} · 못 풂 ${r.s!.timedOut}${r.s!.seenBefore ? ` · 풀어 본 문항 ${r.s!.seenBefore}` : ''}` : '찍음 여부 모름'}</td>
              <td className="text-[var(--t2)]">{dayText(r.enteredAt)}</td>
            </tr>))}</tbody>
        </table>
      )}
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" className={btn} onClick={() => setMode(mode === 'sheet' ? 'none' : 'sheet')} aria-expanded={mode === 'sheet'} data-testid="open-sheet">답 45개 넣기</button>
        <button type="button" className={btn} onClick={() => setMode(mode === 'score' ? 'none' : 'score')} aria-expanded={mode === 'score'} data-testid="open-score">점수만 넣기</button>
      </div>
      {mode === 'sheet' && <SheetForm exams={exams} busy={busy} run={run} reload={reload} />}
      {mode === 'score' && <ScoreForm busy={busy} run={run} reload={reload} />}
      {view.changes.since && view.changes.cells.length > 0 && (
        <div className="mt-4" data-testid="changes">
          <h3 className="font-semibold">달라진 것 — {dayText(view.changes.since)} 시험 뒤</h3>
          <ul className="mt-1 list-disc pl-5">{view.changes.cells.map((c) => <li key={c.cell}>{cellName(c.cell)}: {STATE_LABEL[c.before]}({c.beforeCount[1]}문항 중 {c.beforeCount[0]}) → {STATE_LABEL[c.after]}({c.afterCount[1]}문항 중 {c.afterCount[0]})</li>)}</ul>
        </div>
      )}
    </section>
  )
}

function SheetForm({ exams, busy, run, reload }: { exams: Props['exams']; busy: boolean; run: (fn: () => Promise<void>) => Promise<void>; reload: () => void }) {
  const [examId, setExamId] = useState('')
  const [takenAt, setTakenAt] = useState('')
  const [takenTime, setTakenTime] = useState('')
  const [choices, setChoices] = useState<Record<number, number | null>>({})
  const [marks, setMarks] = useState<Record<number, MarkChoice>>({})
  const [seen, setSeen] = useState<Record<number, boolean>>({})
  const [marksAsked, setMarksAsked] = useState(false)
  const [finished, setFinished] = useState<'yes' | 'no' | ''>('')
  const [through, setThrough] = useState('')
  const [reportScore, setReportScore] = useState('')
  const [reportGrade, setReportGrade] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    void run(async () => {
      const flags: Record<number, string> = {}
      if (marksAsked) for (const [no, m] of Object.entries(marks)) if (m !== 'none') flags[Number(no)] = m
      const all: Record<number, number | null> = {}
      for (let no = 1; no <= 45; no++) all[no] = choices[no] ?? null
      const saved = await post({ examId, mode: 'live', takenAt, clientKey: uuid(), choices: all, flags }, '/api/csat/diagnosis/sessions')
      await post({ action: 'record_meta', sessionId: saved.sessionId, takenTime: takenTime || null, reportRawScore: reportScore === '' ? null : Number(reportScore), reportGrade: reportGrade === '' ? null : Number(reportGrade), solvedThrough: finished === 'yes' ? 45 : finished === 'no' && through !== '' ? Number(through) : null, marksAsked, seenBefore: Object.entries(seen).filter(([, v]) => v).map(([no]) => Number(no)) })
      track({ name: 'csat_dx_attempt_saved', props: { ready: Boolean(saved.ready), retake: false, answered: Object.values(all).filter((v) => v !== null).length } })
      reload()
    })
  }
  return (
    <form onSubmit={submit} className="mt-4 border-t border-[var(--line)] pt-4" data-testid="sheet-form">
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1"><span>시험</span>
          <select className={field} value={examId} onChange={(e) => setExamId(e.target.value)} required data-testid="sheet-exam"><option value="">고르기</option>{exams.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
        <label className="flex flex-col gap-1"><span>실제로 본 날짜</span><input className={field} type="date" value={takenAt} onChange={(e) => setTakenAt(e.target.value)} required data-testid="sheet-date" /></label>
        <label className="flex flex-col gap-1"><span>본 시각(선택)</span><input className={field} type="time" value={takenTime} onChange={(e) => setTakenTime(e.target.value)} data-testid="sheet-time" /></label>
        <label className="flex flex-col gap-1"><span>성적표 원점수(선택)</span><input className={`${field} w-24`} type="number" min="0" max="100" value={reportScore} onChange={(e) => setReportScore(e.target.value)} data-testid="sheet-report-score" /></label>
        <label className="flex flex-col gap-1"><span>성적표 등급(선택)</span><input className={`${field} w-20`} type="number" min="1" max="9" value={reportGrade} onChange={(e) => setReportGrade(e.target.value)} /></label>
      </div>
      <fieldset className="mt-4">
        <legend>끝까지 풀었나요?</legend>
        <div className="mt-1 flex flex-wrap items-center gap-4">
          <label className="flex min-h-[44px] items-center gap-2"><input type="radio" name="finished" checked={finished === 'yes'} onChange={() => setFinished('yes')} data-testid="sheet-finished-yes" /> 끝까지 풀었어요</label>
          <label className="flex min-h-[44px] items-center gap-2"><input type="radio" name="finished" checked={finished === 'no'} onChange={() => setFinished('no')} data-testid="sheet-finished-no" /> 다 못 풀었어요</label>
          {finished === 'no' && <label className="flex items-center gap-2">몇 번까지 풀었나요 <input className={`${field} w-20`} type="number" min="0" max="45" value={through} onChange={(e) => setThrough(e.target.value)} data-testid="sheet-through" /></label>}
        </div>
      </fieldset>
      <label className="mt-3 flex min-h-[44px] items-center gap-2"><input type="checkbox" checked={marksAsked} onChange={(e) => setMarksAsked(e.target.checked)} data-testid="sheet-marks" /> 찍은 문항 · 시간이 없어 못 푼 문항을 표시할게요(선택)</label>
      <p className="text-[var(--t2)]">찍어서 맞힌 문항은 맞힌 것으로 세지 않아요. 표시하지 않으면 「찍음 여부 모름」 으로 남아요. 문항별 풀이 시간은 묻지 않아요.</p>
      <div className="mt-3 grid grid-cols-1 gap-x-8 gap-y-1 md:grid-cols-2" role="group" aria-label="고른 답">
        {Array.from({ length: 45 }, (_, i) => i + 1).map((no) => (
          <div key={no} className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] py-1" data-testid={`sheet-row-${no}`}>
            <span className="w-8 text-right tabular-nums">{no}</span>
            <span role="radiogroup" aria-label={`${no}번 고른 답`} className="flex gap-1">
              {[1, 2, 3, 4, 5].map((c) => (
                <button key={c} type="button" role="radio" aria-checked={choices[no] === c} onClick={() => setChoices((p) => ({ ...p, [no]: p[no] === c ? null : c }))}
                  className={`h-11 w-11 rounded-md border border-[var(--line)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] ${choices[no] === c ? 'bg-[var(--p)] font-semibold text-[var(--on-p,#fff)]' : ''}`} data-testid={`sheet-${no}-${c}`}>{c}</button>))}
            </span>
            {marksAsked && (
              <select aria-label={`${no}번 표시`} className={`${field} px-2`} value={marks[no] ?? 'none'} onChange={(e) => setMarks((p) => ({ ...p, [no]: e.target.value as MarkChoice }))} data-testid={`sheet-mark-${no}`}>
                <option value="none">표시 없음</option><option value="guess">찍음</option><option value="timeout">시간이 없어 못 풂</option>
              </select>)}
            <label className="flex min-h-[44px] items-center gap-1 text-[var(--t2)]"><input type="checkbox" checked={seen[no] ?? false} onChange={(e) => setSeen((p) => ({ ...p, [no]: e.target.checked }))} data-testid={`sheet-seen-${no}`} /> 전에 풀어 봄</label>
          </div>))}
      </div>
      <button type="submit" className={`${btnMain} mt-4`} disabled={busy} data-testid="sheet-save">기록 저장</button>
    </form>
  )
}

function ScoreForm({ busy, run, reload }: { busy: boolean; run: (fn: () => Promise<void>) => Promise<void>; reload: () => void }) {
  const [f, setF] = useState({ examLabel: '', takenAt: '', listening: '', reading: '', total: '', grade: '' })
  const n = (v: string) => (v === '' ? null : Number(v))
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }))
  return (
    <form className="mt-4 border-t border-[var(--line)] pt-4" data-testid="score-form" onSubmit={(e) => { e.preventDefault(); void run(async () => { await post({ action: 'score_record', clientKey: uuid(), examLabel: f.examLabel, takenAt: f.takenAt, listening: n(f.listening), reading: n(f.reading), total: n(f.total), grade: n(f.grade) }); reload() }) }}>
      <p className="text-[var(--t2)]">답을 모르면 점수만 넣어도 돼요. 지도는 비워 두고, 첫 주에 시작 점검으로 칸을 채워요. 듣기와 독해를 나눠 넣으면 더 정확해요.</p>
      <div className="mt-3 flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1"><span>시험 이름</span><input className={field} value={f.examLabel} onChange={set('examLabel')} maxLength={60} required placeholder="예: 10월 학력평가" data-testid="score-label" /></label>
        <label className="flex flex-col gap-1"><span>실제로 본 날짜</span><input className={field} type="date" value={f.takenAt} onChange={set('takenAt')} required data-testid="score-date" /></label>
        <label className="flex flex-col gap-1"><span>듣기(37점)</span><input className={`${field} w-24`} type="number" min="0" max="37" value={f.listening} onChange={set('listening')} data-testid="score-listening" /></label>
        <label className="flex flex-col gap-1"><span>독해(63점)</span><input className={`${field} w-24`} type="number" min="0" max="63" value={f.reading} onChange={set('reading')} data-testid="score-reading" /></label>
        <label className="flex flex-col gap-1"><span>총점</span><input className={`${field} w-24`} type="number" min="0" max="100" value={f.total} onChange={set('total')} data-testid="score-total" /></label>
        <label className="flex flex-col gap-1"><span>등급</span><input className={`${field} w-20`} type="number" min="1" max="9" value={f.grade} onChange={set('grade')} data-testid="score-grade" /></label>
        <button type="submit" className={btnMain} disabled={busy} data-testid="score-save">점수 저장</button>
      </div>
    </form>
  )
}

function Current({ view, goal }: { view: GoalReachView; goal: GoalView | null }) {
  const t = view.targetScore
  return (
    <section className={`${box} mt-6`} aria-labelledby="cur-h" data-testid="current">
      <h2 id="cur-h" className="text-lg font-semibold">지금과 목표</h2>
      <dl className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">
        <div><dt className="text-[var(--t2)]">가장 최근 실제 시험</dt><dd data-testid="current-grade">{view.current.takenAt ? `${dayText(view.current.takenAt)} · ${view.current.score !== null ? `${view.current.score}점` : '점수 없음'}${view.current.grade ? ` · ${view.current.grade}등급` : ''}` : '아직 없어요'}</dd></div>
        <div><dt className="text-[var(--t2)]">목표</dt><dd>{goal?.targetGrade}등급 · {goal?.targetDate ? dayText(`${goal.targetDate}T12:00:00+09:00`) : ''}까지 · 주 {goal?.weeklyMinutes != null ? Math.round((goal.weeklyMinutes / 60) * 10) / 10 : '—'}시간{t ? ` · 독해 ${t.readingP25}~${t.readingP75}점 · 듣기 ${t.listeningP25}~${t.listeningP75}점 대` : ''}</dd></div>
      </dl>
      <p className="mt-2 text-[var(--t2)]">등급은 실제 시험 점수로만 말해요. 아래 칸의 상태는 등급이 아니라 그 유형 · 난도에서 맞힌 개수예요.</p>
      {view.outlook && (
        <div className="mt-3 border-t border-[var(--line)] pt-3" data-testid="outlook" data-level={view.outlook.level}>
          <h3 className="font-semibold">도달 전망 — {OUTLOOK_LABEL[view.outlook.level]}</h3>
          <ul className="mt-1 list-disc pl-5">{view.outlook.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
          {view.outlook.levers.length > 0 && <p className="mt-1">바꿀 수 있는 것: {view.outlook.levers.join(' · ')}</p>}
          <p className="mt-1 text-[var(--t2)]">진행과 배분을 규칙으로 본 것이에요. 점수 예측이 아니에요.</p>
        </div>)}
      {view.reached.cellsMet && <p className="mt-3" data-testid="reached">{view.reached.scoreMet ? '목표 등급의 필요 칸이 모두 안정이고 실제 시험 점수도 목표에 닿았어요.' : '목표 등급의 필요 칸은 모두 안정이에요. 실제 시험 점수로 확인해요 — 점수가 안 나오면 시간 배분과 긴 글을 살펴볼 수 있어요.'}</p>}
      {view.anchors.length > 0 && <p className="mt-3 text-[var(--t2)]" data-testid="anchors">점검 기준이 되는 시험: {view.anchors.map((a) => `${a.month.replace('-', '년 ')}월 ${a.label}`).join(' · ')} — 시험을 보면 응답지를 넣어 주세요. 가장 강한 확인이에요.</p>}
    </section>
  )
}

function MapTable({ view }: { view: GoalReachView }) {
  const need = new Set(view.gap?.order.map((g) => g.cell) ?? [])
  const status = (cell: CellId): CellStatus => view.map.cells[cell] ?? { cell, ...parseCell(cell)!, n: 0, correct: 0, rate: null, state: 'insufficient', guessed: 0, guessedCorrect: 0, timedOut: 0, marksUnknown: 0, records: 0 }
  return (
    <section className={`${box} mt-6`} aria-labelledby="map-h" data-testid="cell-map">
      <h2 id="map-h" className="text-lg font-semibold">지도 — 유형 × 난도</h2>
      <p className="mt-1 text-[var(--t2)]">{view.stage === 'start_check' ? '답을 넣은 기록이 없어 지도가 비어 있어요. 시작 점검으로 채워요.' : `실제로 본 날짜 기준 ${view.map.window.rule === 'exams' ? '최근 시험 3회' : '최근 8주'}의 기록 ${view.map.window.records}건으로 계산했어요${view.map.window.history ? `(그 이전 ${view.map.window.history}건은 이력)` : ''}.`} 안정 = 4문항 중 3 이상, 흔들림 = 절반 이상, 자료 부족 = 3문항 미만.</p>
      <div className="mt-3 overflow-x-auto [contain:paint]">
        <table className="w-full min-w-[640px] text-left">
          <thead><tr className="text-[var(--t2)]"><th scope="col" className="py-1 pr-3 font-normal">유형</th>{[1, 2, 3, 4].map((l) => <th key={l} scope="col" className="pr-3 font-normal">난도 {l}단계</th>)}</tr></thead>
          <tbody>{TASKS.map((t) => (
            <tr key={t.id} className="border-t border-[var(--line)] align-top">
              <th scope="row" className="py-2 pr-3 font-normal"><span className="font-semibold">{t.name}</span><span className="block text-[var(--t2)]">{t.section === 'listening' ? '듣기' : '독해'}</span></th>
              {([1, 2, 3, 4] as Level[]).map((l) => { const cell = `${t.id}-D${l}` as CellId; const s = status(cell); return (
                <td key={l} className="py-2 pr-3" data-testid={`cell-${cell}`} data-state={s.state}>
                  <span aria-hidden="true">{STATE_MARK[s.state]} </span><span className={s.state === 'stable' ? 'font-semibold' : ''}>{STATE_LABEL[s.state]}</span>
                  <span className="block tabular-nums">{countText(s)}</span>
                  {s.guessedCorrect > 0 && <span className="block text-[var(--t2)]">찍어서 맞힌 {s.guessedCorrect}개는 빼고 셌어요</span>}
                  {s.n > 0 && s.marksUnknown === s.n && <span className="block text-[var(--t2)]">찍음 여부 모름</span>}
                  {need.has(cell) && <span className="block text-[var(--active-ink,#7E5A1B)]">채울 칸</span>}
                </td>) })}
            </tr>))}</tbody>
        </table>
      </div>
    </section>
  )
}

function GapList({ view }: { view: GoalReachView }) {
  if (!view.gap) return null
  return (
    <section className={`${box} mt-6`} aria-labelledby="gap-h" data-testid="gap">
      <h2 id="gap-h" className="text-lg font-semibold">채울 칸 — 목표 등급의 필요 칸에서 내 안정 칸을 뺀 것</h2>
      {view.gap.order.length === 0 ? <p className="mt-2" data-testid="gap-none">지금 기록으로는 채울 칸이 남아 있지 않아요.</p> : view.gap.steps.map((step) => (
        <div key={step.grade} className="mt-3" data-testid={`gap-step-${step.grade}`}>
          <h3 className="font-semibold">{view.gap!.steps.length > 1 ? `단계 목표 ${step.grade}등급` : `${step.grade}등급`} — 필요 칸 {step.marginTotal}개 중 {step.marginStable}개 안정</h3>
          {step.toFill.length === 0 ? <p className="mt-1 text-[var(--t2)]">이 단계의 칸은 모두 안정이에요.</p> : (
            <ol className="mt-1 list-decimal pl-6">{step.toFill.map((g) => (
              <li key={g.cell} data-testid="gap-cell" data-cell={g.cell}>{cellName(g.cell)} — {STATE_LABEL[g.status.state]} · {countText(g.status)} <span className="text-[var(--t2)]">(회당 약 {g.pointsPerExam}점{g.overHalf ? ' · 절반 넘게 맞히는 중' : ''})</span></li>))}</ol>)}
        </div>))}
      <p className="mt-3 text-[var(--t2)]">순서: 다음 등급에 필요한 칸 먼저 → 배점이 큰 유형 먼저 → 이미 절반 넘게 맞히는 칸 먼저. 필요 칸은 등급별 응시자 통계에 맞춘 모형에서 나온 기준이에요.</p>
    </section>
  )
}

function Plan({ view, hasPlan, busy, onSave }: { view: GoalReachView; hasPlan: boolean; busy: boolean; onSave: (choices: PlanChoice[], dailyBasics: boolean) => void }) {
  const [draft, setDraft] = useState<Record<string, { method: MethodId; itemsPerWeek: number; included: boolean }>>(() => Object.fromEntries(view.lines.map((l) => [l.cell, { method: l.method, itemsPerWeek: l.itemsPerWeek, included: l.included }])))
  const [basics, setBasics] = useState(view.alloc ? view.alloc.basicsMinutes > 0 : false)
  if (!view.alloc || view.lines.length === 0) return null
  const a = view.alloc
  const choices = (): PlanChoice[] => view.lines.map((l, i) => { const d = draft[l.cell] ?? { method: l.method, itemsPerWeek: l.itemsPerWeek, included: l.included }; return { cell: l.cell, method: d.method, itemsPerWeek: d.itemsPerWeek, included: d.included, priority: i } })
  return (
    <section className={`${box} mt-6`} aria-labelledby="plan-h" data-testid="plan">
      <h2 id="plan-h" className="text-lg font-semibold">계획</h2>
      <p className="mt-1 text-[var(--t2)]">분량은 예측이 아니라 계획 기준이에요(한 칸에 주당 {BASELINE.itemsPerWeek}문항 · {BASELINE.weeksPerCell}주 뒤 점검에서 시작). 방법과 분량은 바꿀 수 있고, 고른 것이 기준이 돼요.</p>
      <table className="mt-3 w-full text-left">
        <thead><tr className="text-[var(--t2)]"><th scope="col" className="py-1 pr-3 font-normal">넣기</th><th scope="col" className="pr-3 font-normal">채울 칸</th><th scope="col" className="pr-3 font-normal">방법</th><th scope="col" className="pr-3 font-normal">자료</th><th scope="col" className="pr-3 font-normal">주당 문항</th><th scope="col" className="font-normal">확인</th></tr></thead>
        <tbody>{view.lines.map((l) => { const d = draft[l.cell] ?? { method: l.method, itemsPerWeek: l.itemsPerWeek, included: l.included }; const set = (p: Partial<typeof d>) => setDraft((prev) => ({ ...prev, [l.cell]: { ...d, ...p } })); return (
          <tr key={l.cell} className="border-t border-[var(--line)]" data-testid="plan-line" data-cell={l.cell}>
            <td className="py-2 pr-3"><input type="checkbox" className="h-5 w-5" aria-label={`${cellName(l.cell)} 계획에 넣기`} checked={d.included} onChange={(e) => set({ included: e.target.checked })} data-testid={`plan-include-${l.cell}`} /></td>
            <td className="pr-3">{cellName(l.cell)}{a.unplaced.includes(l.cell) && <span className="block text-[var(--danger,#9C3A30)]">지금 시간으로는 배분하지 못했어요</span>}</td>
            <td className="pr-3"><select aria-label={`${cellName(l.cell)} 방법`} className={field} value={d.method} onChange={(e) => set({ method: e.target.value as MethodId })} data-testid={`plan-method-${l.cell}`}>{methodsForCell(l.cell).map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select><span className="block text-[var(--t2)]">{methodOf(d.method).how}</span></td>
            <td className="pr-3">기출 문항</td>
            <td className="pr-3"><input aria-label={`${cellName(l.cell)} 주당 문항 수`} className={`${field} w-20`} type="number" min="1" max="40" value={d.itemsPerWeek} onChange={(e) => set({ itemsPerWeek: Math.max(1, Math.min(40, Number(e.target.value) || 1)) })} data-testid={`plan-amount-${l.cell}`} /></td>
            <td>2주 점검(안 푼 기출 {BASELINE.checkItems}문항)</td>
          </tr>) })}</tbody>
      </table>
      <label className="mt-3 flex min-h-[44px] items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={basics} onChange={(e) => setBasics(e.target.checked)} data-testid="plan-basics" /> 기초(어휘 · 문장)를 매일 조금씩 — 하루 {BASELINE.dailyBasicsMinutes}분</label>
      <button type="button" className={`${btnMain} mt-2`} disabled={busy} onClick={() => onSave(choices(), basics)} data-testid="plan-save">{hasPlan ? '바꾼 계획 저장' : '이 계획으로 시작'}</button>

      <div className="mt-4 border-t border-[var(--line)] pt-3" data-testid="allocation" data-coverage={a.coverage}>
        <h3 className="font-semibold">주차 배분 — 목표일까지 {a.weeksAvailable}주 · 주 {Math.round((a.weeklyMinutes / 60) * 10) / 10}시간</h3>
        {a.coverage < 1 && (
          <div role="status" className="mt-2 rounded-md border border-[var(--danger,#9C3A30)] p-3" data-testid="shortfall">
            <p>지금 시간으로는 계획한 칸의 {Math.round(a.coverage * 100)}%까지 배분돼요({a.placed.length + a.unplaced.length}칸 중 {a.placed.length}칸).</p>
            <ul className="mt-1 list-disc pl-5">
              {a.options.needWeeklyMinutes !== null && <li>주간 시간을 약 {Math.ceil((a.options.needWeeklyMinutes / 60) * 10) / 10}시간으로 늘리기</li>}
              {a.options.needWeeks !== null && <li>목표일을 약 {a.options.needWeeks}주 뒤로 늦추기</li>}
              {a.options.canLowerTarget && <li>목표 등급을 한 단계 조정하기</li>}
              <li>우선 칸 줄이기 — 위 표에서 칸을 빼거나 주당 문항 수를 줄이기</li>
            </ul>
          </div>)}
        {a.weeks.length > 0 && (
          <ol className="mt-2 grid grid-cols-1 gap-1 md:grid-cols-2">{a.weeks.filter((w) => w.cells.length > 0).map((w) => (
            <li key={w.week} data-testid="week" className="border-b border-[var(--line)] py-1">{w.week}주차({w.startsOn}~): {w.cells.map(cellName).join(', ')} <span className="text-[var(--t2)]">· {w.minutes}분{w.checkDue.length ? ` · 점검 ${w.checkDue.length}칸` : ''}</span></li>))}</ol>)}
        {view.progress && view.progress.planned > 0 && <p className="mt-2" data-testid="progress">이번 주({view.progress.week}주차) 진행: 계획 {view.progress.planned}문항 중 {view.progress.done}문항</p>}
        {hasPlan && view.todo.length > 0 && (
          <div className="mt-3" data-testid="todo">
            <h3 className="font-semibold">이번 주에 풀 기출</h3>
            {view.todo.map((t) => (
              <div key={t.cell} className="mt-2" data-testid="todo-cell" data-cell={t.cell}>
                <p>{cellName(t.cell)} — {t.cell.startsWith('L') ? '듣기는 앱에서 풀 수 있는 문항이 아직 없어요. 실제 시험 기록으로 확인해요.' : t.items.length === 0 ? '안 푼 기출이 남아 있지 않아요(점검용 문항은 남겨 두었어요).' : `${t.items.length}문항`}</p>
                {t.items.length > 0 && <ul className="mt-1 flex flex-wrap gap-2">{t.items.map((i) => <li key={i.itemId}><Link className="inline-flex min-h-[44px] items-center rounded-md border border-[var(--line)] px-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" href={`/csat/item/${toItemSlug(i.itemId)}`}>{i.itemId.replace('#', ' ')}번</Link></li>)}</ul>}
              </div>))}
            <p className="mt-2 text-[var(--t2)]">점검에 쓸 문항은 따로 남겨 두었어요. 여기서 푼 문항은 연습이자 칸의 기록이 돼요.</p>
          </div>)}
        {view.replan.length > 0 && <ul className="mt-2 list-disc pl-5" data-testid="replan">{view.replan.map((p) => <li key={p.label}>{p.label}</li>)}</ul>}
      </div>
    </section>
  )
}

function Checks({ view, busy, onPlace, onChoose }: { view: GoalReachView; busy: boolean; onPlace: (cell: CellId) => void; onChoose: (checkId: number, kind: string, method?: MethodId) => void }) {
  if (view.dueChecks.length === 0 && view.checks.length === 0) return null
  return (
    <section className={`${box} mt-6`} aria-labelledby="chk-h" data-testid="checks">
      <h2 id="chk-h" className="text-lg font-semibold">{view.stage === 'start_check' ? '시작 점검' : '2주 점검'}</h2>
      <p className="mt-1 text-[var(--t2)]">아직 안 푼 수능 · 모의평가 · 학력평가 기출로 확인해요. 전에 풀어 본 문항과 교재 연습은 여기에 넣지 않아요.</p>
      {view.dueChecks.map((d) => (
        <div key={d.cell} className="mt-3 flex flex-wrap items-center gap-3 border-t border-[var(--line)] pt-3" data-testid="due-check" data-cell={d.cell}>
          <span>{cellName(d.cell)} — {d.shortOfItems ? (d.items.length === 0 ? '확인할 새 문항이 부족해요. 다음 실제 시험 기록으로 확인할게요.' : `안 푼 기출이 ${d.items.length}문항뿐이에요(확인할 새 문항 부족).`) : `안 푼 기출 ${d.items.length}문항`}</span>
          {d.items.length > 0 && <button type="button" className={btn} disabled={busy} onClick={() => onPlace(d.cell)} data-testid={`place-${d.cell}`}>점검 문항 받기</button>}
        </div>))}
      {view.checks.map((c) => (
        <div key={c.id} className="mt-3 border-t border-[var(--line)] pt-3" data-testid="check" data-cell={c.cell} data-outcome={c.result.outcome}>
          <h3 className="font-semibold">{cellName(c.cell)}</h3>
          <p className="mt-1">{c.result.message}</p>
          <ul className="mt-1 flex flex-wrap gap-2">{c.items.map((i) => (
            <li key={i.itemId}><Link className="inline-flex min-h-[44px] items-center rounded-md border border-[var(--line)] px-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" href={`/csat/item/${toItemSlug(i.itemId)}`}>{i.itemId.replace('#', ' ')}번 {i.answered ? (i.correct ? '· 맞힘' : '· 틀림') : '· 풀기'}</Link></li>))}</ul>
          {c.result.outcome === 'not_filled' && (
            <div className="mt-2" data-testid="proposals">
              <p>다음에 어떻게 할지 골라 주세요.</p>
              <div className="mt-1 flex flex-wrap gap-2">{c.result.proposals.map((p) => <button key={`${p.kind}-${p.method ?? ''}`} type="button" className={btn} disabled={busy} onClick={() => onChoose(c.id, p.kind, p.method)} data-testid={`propose-${p.kind}-${p.method ?? 'none'}`}>{p.label}</button>)}</div>
            </div>)}
        </div>))}
    </section>
  )
}
