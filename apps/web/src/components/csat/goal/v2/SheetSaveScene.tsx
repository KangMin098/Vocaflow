// apps/web/src/components/csat/goal/v2/SheetSaveScene.tsx
'use client'
// 응답지 저장 장면 — 답 하나 = 점 하나(layoutId `sheet-dot-<번호>`). 입력 띠의 속 빈 점이 그대로 이 장면으로 온다.
// 차례: 답 N개(서버 응답 전에는 점이 가볍게 머문다) → 채점(● 맞음 / ○ 틀림, 서버 응답의 wrong 그대로) → 자리별로 모임 → 안정된 자리가 눕는다 → 「먼저」 자리가 일어선다.
// 채점 · 자리 · 안정 · 「먼저」는 모두 서버가 준 값(저장 응답 · 다시 읽은 지도)을 옮겨 그린다 — 화면에서 정답이나 판정을 계산하지 않는다.
// 건너뛰기 = 마지막 단계로 바로(끝 화면은 같다). 움직임 줄이기 = 같은 단계를 「다음」 단추로.
import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { track } from '@/lib/analytics/client'
import { parseCell, taskOf, type CellId } from '@/lib/csat/map/v5/definition'
import type { EvidenceSheet } from '@/lib/csat/map/v5/goal-evidence'
import type { GuideSceneData } from '../scene/types'
import s from './sheet-save.module.css'

export type SaveStep = 0 | 1 | 2 | 3 | 4
export const LAST_STEP: SaveStep = 4
/** 점이 차례로 바뀌는 간격(15~25ms · 45개가 1초 안) · 단계 사이 */
export const DOT_STAGGER = 0.02
const STEP_MS: Record<1 | 2 | 3, number> = { 1: 1300, 2: 1000, 3: 1000 }
export const FIRST_SHEET_SAYS = '한 번 본 자리는 아직 정하지 못해요. 다음 시험을 넣으면 또렷해져요.'

export interface SaveSceneInput {
  /** 넣은 문항 번호(전체 1~45 · 독해만 18~45) */
  nos: number[]
  /** 서버 응답의 틀린 문항 번호 — null 이면 아직 응답 전 */
  wrong: number[] | null
  /** 저장 전 길 · 저장 뒤 다시 읽은 길(읽지 못했으면 null — 채점까지만 그린다) */
  before: GuideSceneData | null
  after: GuideSceneData | null
  /** 저장 뒤 다시 읽은 응답지들(마지막이 이번 응답지) */
  sheets: EvidenceSheet[]
  /** 「전에 풀어 봄」 문항 — 자리 판정에 넣지 않는 문항(서버와 같은 규칙: 응답지 자리 순서에서 빠진다) */
  seen: number[]
}

export interface SaveColumn {
  cell: string
  name: string
  /** 이번 응답지의 이 자리 정오(서버가 낸 자리별 값 그대로) */
  marks: boolean[]
  /** 이번 응답지의 이 자리 문항 번호(점 이어 붙이기용 · 순서 대응) */
  nos: number[]
  /** 이전 응답지들에서 이미 이 자리에 쌓인 표시 수 */
  prior: number
  stable: boolean
  wasStable: boolean
  first: boolean
  /** 문항이 모자라 아직 정하지 못한 자리 — 반투명 */
  short: boolean
}

export interface SaveSceneModel {
  dots: { no: number; good: boolean | null }[]
  right: number
  wrongN: number
  columns: SaveColumn[]
  stableBefore: number
  stableAfter: number
  laid: string[]
  /** 저장 전에는 누워 있었는데 이번에 다시 선 자리 — 숨기지 않는다 */
  restood: string[]
  firstName: string | null
  firstSheet: boolean
  /** 마지막 단계(그림이 있는 마지막 단계) — 길을 다시 읽지 못했으면 1(채점)에서 끝 */
  last: SaveStep
  captions: Record<SaveStep, string>
}

export const cellNameOf = (id: string) => { const pc = parseCell(id as CellId); return pc ? `${taskOf(pc.task).name} · 난도 ${pc.level}` : id }

/** 끝 글자에 받침이 있으면 a(이) · 없으면 b(가). 숫자는 읽는 소리로 */
export function josa(word: string, a: string, b: string): string {
  const ch = word.trim().slice(-1)
  if (/[0-9]/.test(ch)) return '013678'.includes(ch) ? a : b
  const code = ch.charCodeAt(0) - 0xac00
  if (code < 0 || code > 11171) return a
  return code % 28 ? a : b
}

/** 이름 목록 — 셋을 넘으면 둘 + 「외 N자리」 */
function namesOf(names: string[]): string {
  if (names.length > 3) return `${names.slice(0, 2).map((n) => `「${n}」`).join(' · ')} 외 ${names.length - 2}자리`
  return names.map((n) => `「${n}」`).join(' · ')
}
function subjectOf(names: string[]): string {
  const s = namesOf(names)
  const last = names.length > 3 ? `외 ${names.length - 2}자리` : names[names.length - 1]
  return `${s}${josa(last, '이', '가')}`
}

/** 둘째 응답지부터의 눕기 단계 자막 — 실제로 바뀐 자리 이름으로. 바뀐 게 없으면 그 사실을 그대로 · 다시 선 자리도 숨기지 않는다 */
export function changeSays(before: number, after: number, laid: string[], restood: string[]): string {
  const head = before === after ? `채운 자리는 그대로 ${after}.` : `채운 자리 ${before} → ${after}.`
  const lay = laid.length ? ` ${subjectOf(laid)} 누웠어요.` : ' 이번엔 누운 자리가 없어요.'
  const up = restood.length ? ` ${subjectOf(restood)} 다시 섰어요.` : ''
  return `${head}${lay}${up}`
}

export function saveSceneOf(i: SaveSceneInput): SaveSceneModel {
  const wrong = i.wrong ? new Set(i.wrong) : null
  const dots = i.nos.map((no) => ({ no, good: wrong ? !wrong.has(no) : null }))
  const right = wrong ? dots.filter((d) => d.good).length : 0
  const wrongN = wrong ? dots.length - right : 0
  const sheet = i.after ? i.sheets.at(-1) ?? null : null
  const firstSheet = i.sheets.length <= 1
  // 이번 응답지의 자리 순서(seq)를 판정에 들어간 문항 번호에 차례로 잇는다 — 번호 순서 대응(자리 · 정오는 서버 값)
  const counted = i.nos.filter((no) => !i.seen.includes(no))
  const byCell = new Map<string, number[]>()
  sheet?.seq?.forEach((cell, k) => { const no = counted[k]; if (no !== undefined) byCell.set(cell, [...(byCell.get(cell) ?? []), no]) })
  const wasStable = new Set(i.before?.road.filter((r) => r.stable).map((r) => r.id) ?? [])
  const missing = new Map(i.after?.missing.map((c) => [c.id, c]) ?? [])
  const columns: SaveColumn[] = (i.after?.road ?? []).map((r) => {
    const marks = (sheet?.cells[r.id as CellId] ?? []) as boolean[]
    const prior = i.sheets.slice(0, -1).reduce((n, x) => n + (x.cells[r.id as CellId]?.length ?? 0), 0)
    const m = missing.get(r.id)
    return { cell: r.id, name: m?.name ?? cellNameOf(r.id), marks, nos: (byCell.get(r.id) ?? []).slice(0, marks.length), prior, stable: r.stable, wasStable: wasStable.has(r.id), first: r.id === i.after?.firstId, short: !!m && (m.short ?? 0) !== 0 }
  })
  const stableBefore = wasStable.size
  const stableAfter = columns.filter((c) => c.stable).length
  // 저장 전 · 후 길을 견준다(엔진이 준 두 결과만 · 새 계산 없음): 새로 누운 자리 / 다시 선 자리 / 그대로인 자리
  const laid = columns.filter((c) => c.stable && !c.wasStable).map((c) => c.name)
  const restood = columns.filter((c) => !c.stable && c.wasStable).map((c) => c.name)
  const firstName = i.after?.firstId ? (missing.get(i.after.firstId)?.name ?? cellNameOf(i.after.firstId)) : null
  const lieSays = firstSheet || !i.before ? `채운 자리 ${stableAfter}` : changeSays(stableBefore, stableAfter, laid, restood)
  const endSays = firstSheet ? FIRST_SHEET_SAYS : firstName ? `오늘은 여기 — 「${firstName}」` : '오늘은 여기'
  return {
    dots, right, wrongN, columns, stableBefore, stableAfter, laid, restood, firstName, firstSheet,
    last: i.after ? LAST_STEP : wrong ? 1 : 0,
    captions: { 0: `답 ${dots.length}개`, 1: `맞은 것 ${right}, 틀린 것 ${wrongN}`, 2: '자리별로 모았어요', 3: lieSays, 4: endSays },
  }
}

export function SheetSaveScene({ input, onOpen, onDone }: { input: SaveSceneInput; onOpen: () => void; onDone?: () => void }) {
  const reduce = useReducedMotion() ?? false
  const model = saveSceneOf(input)
  const ready = input.wrong !== null
  const [step, setStep] = useState<SaveStep>(0)
  const [skip, setSkip] = useState(false)
  const end = useRef<HTMLButtonElement>(null)
  const shown: SaveStep = !ready ? 0 : skip ? model.last : (Math.min(step, model.last) as SaveStep)
  const atEnd = ready && shown === model.last
  // 저절로 넘김(움직임 줄이기면 단추로만) — 응답 전에는 0에 머문다
  useEffect(() => {
    if (!ready || reduce || skip || step >= model.last) return
    const next = (step + 1) as SaveStep
    const t = window.setTimeout(() => setStep(next), step === 0 ? 120 : STEP_MS[step as 1 | 2 | 3])
    return () => window.clearTimeout(t)
  }, [ready, reduce, skip, step, model.last])
  useEffect(() => { if (atEnd) { end.current?.focus(); onDone?.() } }, [atEnd, onDone])
  // 장면이 끝까지 갔는지 · 건너뛰었는지 — 한 번만(응답 내용은 보내지 않는다)
  const sent = useRef(false)
  useEffect(() => {
    if (!atEnd || sent.current) return
    sent.current = true
    track({ name: 'csat_guide_sheet_scene', props: { how: skip ? 'skipped' : 'completed', first_sheet: model.firstSheet } })
  }, [atEnd, skip, model.firstSheet])

  const grouped = shown >= 2
  const placed = new Set(model.columns.flatMap((c) => c.nos))
  const dur = reduce ? 0 : 0.36
  return (
    <section className={s.scene} aria-labelledby="save-scene-h" data-testid="sheet-save-scene" data-step={shown} data-ready={ready ? 'true' : 'false'}>
      <h3 id="save-scene-h" className={s.caption} aria-live="polite" data-testid="sheet-save-caption">{model.captions[shown]}</h3>
      {!grouped && (
        <div className={s.strip} role="img" aria-label={ready && shown >= 1 ? model.captions[1] : `답 ${model.dots.length}개`}>
          {model.dots.map((d, k) => (
            <motion.span key={d.no} layoutId={`sheet-dot-${d.no}`} className={s.dot} data-dot={d.no}
              data-good={shown >= 1 && d.good !== null ? String(d.good) : undefined}
              style={{ transitionDelay: reduce ? '0ms' : `${Math.round(k * DOT_STAGGER * 1000)}ms` }}
              animate={!ready && !reduce ? { opacity: [0.45, 1, 0.45] } : { opacity: 1 }}
              transition={!ready && !reduce ? { layout: { duration: dur }, opacity: { duration: 1.4, repeat: Infinity, ease: 'easeInOut' } } : { layout: { duration: dur }, opacity: { duration: 0.2 } }} />
          ))}
        </div>
      )}
      {grouped && (
        <ol className={s.columns} aria-label="자리별 이번 응답지" data-testid="sheet-save-columns">
          {model.columns.map((c) => {
            // 이전 길에서 시작해 바뀐 자리만 움직인다 — 눕기 단계 전에는 저장 전 상태, 그 뒤에는 저장 뒤 상태
            const lying = shown >= 3 ? c.stable : c.wasStable
            const change = c.stable && !c.wasStable ? 'laid' : !c.stable && c.wasStable ? 'restood' : undefined
            const dim = shown >= 4 && !c.first
            return (
              <motion.li key={c.cell} className={s.col} data-cell={c.cell} data-lying={lying ? 'true' : undefined} data-change={change} data-first={shown >= 4 && c.first ? 'true' : undefined}
                data-faded={c.short ? 'true' : undefined} animate={{ opacity: dim ? 0.3 : c.short ? 0.55 : 1 }} transition={{ duration: reduce ? 0 : 0.24 }}>
                {shown >= 4 && c.first && <span className={s.firstTag} data-testid="sheet-save-first">먼저</span>}
                <span className={s.stack}>
                  {c.marks.map((good, k) => {
                    const no = c.nos[k]
                    return <motion.span key={no ?? `m${k}`} layoutId={no !== undefined ? `sheet-dot-${no}` : undefined} className={s.dot} data-good={String(good)} transition={{ layout: { duration: dur } }} />
                  })}
                  {c.prior > 0 && <span className={s.prior} aria-hidden="true" style={{ height: Math.min(40, c.prior * 4) }} />}
                </span>
                <motion.span className={s.base} aria-hidden="true" animate={lying ? { width: 40, height: 14 } : { width: 20, height: 4 }} transition={{ duration: reduce ? 0 : 0.24 }} />
                <span className={s.sr}>{c.name} · 이번 {c.marks.filter(Boolean).length}/{c.marks.length}{lying ? ' · 채운 자리' : c.short ? ' · 아직 정하지 못함' : ''}{shown >= 3 && change === 'laid' ? ' · 이번에 누움' : shown >= 3 && change === 'restood' ? ' · 다시 섬' : ''}{shown >= 4 && c.first ? ' · 먼저' : ''}</span>
              </motion.li>
            )
          })}
        </ol>
      )}
      {/* 자리에 들지 않는 문항(전에 풀어 봄 · 자리 정보 없음)은 모일 때 빠진다 — 수는 낭독으로 */}
      {grouped && model.dots.some((d) => !placed.has(d.no)) && (
        <p className={s.sr}>자리에 넣지 않은 문항 {model.dots.filter((d) => !placed.has(d.no)).length}개</p>
      )}
      <div className={s.controls}>
        {atEnd
          ? <button ref={end} type="button" className={s.primary} onClick={onOpen} data-testid="sheet-save-open">이 자리 보기</button>
          : reduce
            ? <button type="button" className={s.secondary} disabled={!ready} onClick={() => setStep((v) => Math.min(model.last, v + 1) as SaveStep)} data-testid="sheet-save-next">다음</button>
            : null}
        {!atEnd && <button type="button" className={s.skip} onClick={() => setSkip(true)} data-testid="sheet-save-skip">건너뛰기</button>}
      </div>
    </section>
  )
}
