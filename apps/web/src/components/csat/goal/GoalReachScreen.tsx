// apps/web/src/components/csat/goal/GoalReachScreen.tsx
//
// 목표 도달 관리(v5) 화면 — ① 목표 · 응답지 입력 ② 지도(칸 상태 + 개수) ③ 채울 칸 ④ 안내 ⑤ 계획 ⑦ 점검 · 전망 ⑧ 조정.
// **학습지도는 시험을 보는 곳이 아니다(설계서 §0-보).** 문항을 내지 않는다 — 밖에서 푼 결과(응답지)만 받고, 풀 회차를 추천한다.
// 말하는 방식(정본 §0 · §2): 칸 상태 · 필요 칸은 사실로 분명하게. 안내는 응답지에서 계산되는 사실만 근거로 들고, 없으면 「판단할 자료 부족」.
// 「지금 몇 등급」 은 실제 시험 점수로만. 분량은 「예측이 아니라 계획 기준」. 시간이 모자라면 숨기지 않는다.
'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useNavV3 } from '@/components/csat/nav/CsatNav'
import { FlowDialog, FlowGate } from '@/components/csat/flows/FlowGate'
import { useCallback, useContext, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'

import { track } from '@/lib/analytics/client'
import { toItemSlug } from '@/lib/csat/item-slug'
import { parseMapReturn, returnQueryOf, withMapReturn } from '@/lib/csat/map-return'
import { MEMORY_LABEL } from '@/lib/framework/memory-labels'
import type { CellMap, CellState, CellStatus, LumpStatus } from '@/lib/csat/map/v5/cells'
import { keepAllOf, type GoalReachView, type GradeTrackView } from '@/lib/csat/map/v5/compose'
import type { BasisInfo } from '@/lib/csat/map/v5/basis'
import { BASES, BASIS_LABEL, BASIS_TABLE, exactCells, marginCells, MIN_ITEMS, parseCell, scoreTarget, STABLE_MIN_ITEMS, TASKS, taskOf, tasksOf, type Basis, type CellId, type Grade, type Level } from '@/lib/csat/map/v5/definition'
import { EXAM_KIND_LABEL, type ExamKind, type NoItemPage } from '@/lib/csat/map/v5/input-only'
import type { GoalView, ScoreRecordView, SessionView } from '@/lib/csat/map/v5/load'
import { BASELINE, LESSON_ITEMS, LESSONS_PER_WEEK, methodsForCell, methodOf, type MethodId, type PlanChoice, type ProductPick } from '@/lib/csat/map/v5/plan'
import { EDITION_KEPT_SAYS, EDITION_MOVED_SAYS, EDITION_WAITING_SAYS, editionKeptPlanSays } from '@/lib/csat/map/v5/edition'
import { allDoneOf, allDoneSays, BANK_NOTE, newEditionSays, fitSays, neighborKindSays, itemsOf, lessonsOf, noOfferSays, OFFERS_SHOWN, PASSAGE_BAND_LABEL, typeLabel, weeksAtBase, type CellOffer, type Fit, type LessonRow, type TypeRule, type WeekTask } from '@/lib/csat/map/v5/bank'
import { bankAuxSays } from '@/lib/csat/map/v5/bank-aux'
import type { BankView } from '@/lib/csat/map/v5/bank-server'
import { blankNumbers, bulkFillSays, bulkMismatch, draftWorthKeeping, keyFor, KEPT_SAYS, OFFLINE_SAYS, parseAnswerString, readSheetDraft, reviewGroups, sendSheet, SHEET_DRAFT_KEY, SHIFT_ASK, tooEarlySays, type SameSheet, type SentSheet, type SheetDraft } from '@/lib/csat/map/v5/sheet-input'
import { offersShortCheck, toolsForCell, type CheckToolId } from '@/lib/csat/map/v5/short-check'
import type { CheckResultView, LiveTool, ShortChecksView, ToolView } from '@/lib/csat/map/v5/check-view'
import type { BasicsImpact } from '@/lib/csat/map/v5/server'
import { nextStepOf, type NextStep } from '@/lib/csat/map/v5/next-step'
import { CheckpointsV2 } from './v2/CheckpointsV2'
import { DiagnosisMapV2 } from './v2/DiagnosisMapV2'
import { GoalHeroV2 } from './v2/GoalHeroV2'
import { nextLessonOf, pickChoices, PlanWeeksV2, WeekStrip } from './v2/PlanWeeksV2'
import { OPEN_SEAT_KEY } from './v2/GuideSceneV2'
import { ProgressToGoalV2 } from './v2/ProgressToGoalV2'
import { StartStepsV2 } from './v2/StartStepsV2'
import { GoalJourneyV2 } from './v2/GoalFocusV2'
import { CheckNoteV2, RoadStripV2 } from './v2/RoadStripV2'
import { GoalBookDialogV2 } from './v2/GoalBookDialogV2'
import { GoalAreaV2, GoalInputPartV2, GoalRecordScrollV2, GoalWorkspaceBodyV2, GoalWorkspaceContext, GoalWorkspaceNavV2, tabForAnchor, type GoalTab } from './v2/GoalWorkspaceV2'
import { GoalFormDialogV2 } from './v2/GoalFormDialogV2'
import { OPEN_SHEET_EVENT, openSheetInput } from './v2/sheetEntry'
import { FirstEntryV2, recallFirstGrade } from './v2/FirstEntryV2'
import { FIRST_GOAL_NOTICE, FIRST_GOAL_SAVED, firstGoalBody } from './v2/firstGoal'
import { GuideLecturePlayer } from '../lecture/GuideLecturePlayer'
import { lectureL2 } from '@/lib/csat/lecture/guide-scripts'
import journey from './v2/goal-journey.module.css'
import { noBookNext, noExactBook } from './v2/noBook'
import { InsertTrainingV2 } from './v2/InsertTrainingV2'
import type { InsertTraining } from '@/lib/csat/map/v5/reading-training'
import { GoalEvidencePathV2 } from './v2/GoalEvidencePathV2'
import { motion } from 'motion/react'
import { SheetSaveScene, type SaveSceneInput } from './v2/SheetSaveScene'
import sheetSave from './v2/sheet-save.module.css'
import { guideSceneDataOf } from './scene/scene-data'
import type { GuideSceneData } from './scene/types'
import type { EvidenceSheet } from '@/lib/csat/map/v5/goal-evidence'
import { PlainContext, withPlain } from './v2/plainTree'
import { V2_GLOSS_LINE, V2_INTRO, bookTitle } from '@/lib/csat/map/v5/plain-words'
import { aboveTargetSays, outlookSays, PERIOD_SHORT_SAYS, periodTooShort, reachedCellsLeftSays, reachSkippedSays, scoreMetCellsLeftSays, unjudgeableSays } from '@/lib/csat/map/v5/outlook-says'
import { DONT_KNOW, evidenceLimit, evidenceText, UNVERIFIED_NOTE, type BasicsMethod } from '@/lib/csat/map/v5/vocab-check'

// 「안정」 · 「흔들림」 은 제품 전체에서 한 벌의 이름이다(`memory-labels` 레지스트리) — 화면에서 다시 짓지 않고 거기서 가져온다.
// 뜻은 다르다: 저쪽은 낱말의 기억 상태, 여기는 칸(유형 × 난도)에서 맞힌 비율의 구간이다(지도 설명 줄이 그 뜻을 풀어 준다).
const STATE_LABEL: Record<CellState, string> = { stable: MEMORY_LABEL.stable.label, stable_few: `${MEMORY_LABEL.stable.label}(문항 적음)`, shaky: MEMORY_LABEL.shaky.label, empty: '비어 있음', insufficient: '자료 부족' }
const STATE_MARK: Record<CellState, string> = { stable: '●', stable_few: '◕', shaky: '◐', empty: '○', insufficient: '·' }
const OUTLOOK_LABEL = { on_track: '순조', caution: '주의', risk: '손볼 때' } as const
/** 전망 계산은 그대로인데 화면이 바꿔 말하는 경우의 제목(S37 · 작업 F S-1 · S-2 · v5-canon-1.12) — 점수 · 응답지로 확인이 먼저일 때 「순조」 라고 하지 않는다 */
const OUTLOOK_CHECK_FIRST = '확인할 때'
/** 계획을 저장하기 전 — 따라갈 진행이 없으니 「순조」 라 하지 않는다(작업 F B-W7) */
const OUTLOOK_NOT_STARTED = '시작 전'
/** 메뉴 v3 탭 → 이 화면의 구역(길 · 기록 · 교재·계획 · 점검·평가 · 넣기) */
const V3_TAB: Record<string, GoalTab> = { '': 'today', record: 'map', plan: 'plan', check: 'review', inputs: 'inputs' }
const cellName = (cell: CellId) => { const p = parseCell(cell)!; return `${taskOf(p.task).name} · 난도 ${p.level}단계` }
const isListening = (cell: CellId) => taskOf(parseCell(cell)!.task).section === 'listening'
const countText = (s: Pick<CellStatus, 'n' | 'correct'>) => (s.n === 0 ? '넣은 문항 없음' : `${s.n}문항 중 ${s.correct}개 맞힘`)
const dayText = (iso: string) => new Date(iso).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric' })
const uuid = () => crypto.randomUUID()
const box = 'rounded-md border border-[var(--bd)] p-4'
const btnBase = 'min-h-[44px] rounded-md border border-[var(--bd)] px-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] disabled:opacity-50'
const btn = `${btnBase} text-[var(--t1)]`
// 주 단추 — 글자색을 하나만 둔다(두 글자색 클래스가 겹치면 어두운 바탕에 어두운 글자가 이긴다)
const btnMain = `${btnBase} bg-[var(--p)] text-[var(--on-p,#fff)]`
const field = 'min-h-[44px] rounded-md border border-[var(--bd)] bg-[var(--bg)] px-3 text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]'
const linkBox = 'inline-flex min-h-[44px] items-center rounded-md border border-[var(--bd)] px-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]'

export const POST_TIMEOUT_MS = 30_000
export const POST_TIMEOUT_SAYS = '응답이 너무 늦어 기다리기를 멈췄어요. 저장됐을 수도 있어요 — 화면을 다시 열어 확인하거나 다시 눌러 주세요'
export async function post(body: Record<string, unknown>, url = '/api/csat/goal-reach', method = 'POST'): Promise<Record<string, unknown>> {
  // 서버에 닿지 못하면(연결 끊김) 브라우저의 영어 메시지 대신 우리말로(S53)
  // 응답이 오지 않으면 한도에서 끊는다 — busy 가 풀리지 않아 단추가 흐린 채 멈추지 않게(N 15:45 (나)). 늦게 저장됐을 수 있어 말에 그 사실을 함께 둔다
  const ac = new AbortController(), timer = setTimeout(() => ac.abort(), POST_TIMEOUT_MS)
  const res = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ac.signal }).catch(() => { throw new Error(ac.signal.aborted ? POST_TIMEOUT_SAYS : OFFLINE_SAYS) }).finally(() => clearTimeout(timer))
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>
  if (!res.ok) throw new Error(typeof json.error === 'string' ? json.error : '저장하지 못했어요. 잠시 뒤 다시 시도해 주세요')
  return json
}

/** 교재만 다시 읽기(S51) — 화면 읽기 API 를 다시 불러 교재 부분만 가져온다. 연결 실패 · 오류 응답 · 교재 읽기 또 실패면 null(화면은 실패 말을 그대로 둔다) */
export async function bankAgain(get: typeof fetch = fetch): Promise<BankView | null> {
  try {
    const res = await get('/api/csat/goal-reach', { cache: 'no-store' })
    const json = (await res.json().catch(() => ({}))) as { bank?: BankView | null }
    return res.ok && json.bank && !json.bank.failed ? json.bank : null
  } catch {
    return null
  }
}

/** 교재를 다시 불러온 뒤 초점(S54 · 작업 F B-W22) — 누른 단추가 사라져도 초점이 문서 처음으로 빠지지 않게.
 *  맨 위 「다음에 할 것」 에서 눌렀으면 그 줄의 링크(다음 행동)로, 교재 실패 상자에서 눌렀으면 돌아온 교재가 놓인 「채울 칸」 제목으로 */
export type BankRetryFrom = 'top' | 'box'
export const BANK_BACK_SAYS = '교재를 다시 불러왔어요 — 칸의 교재와 이번 주 꼭지가 채워졌어요.'
/** 다시 불러오기가 또 실패했을 때(S57 · 작업 F B-W25) — 초점이 문서 처음(body)으로 빠지지 않게 누른 그 단추로.
 *  이미 그 단추에 있으면 건드리지 않는다(화면 읽기가 같은 이름을 두 번 읽지 않게) */
/** 다시 읽기 전후로 초점 자리를 잇는다(B-W19) — 브라우저 저장소가 막혀도 화면은 그대로(초점만 처음으로) */
export const FOCUS_KEY = 'csat-goal-focus-after-reload'
export function rememberFocus(id: string, store: Pick<Storage, 'setItem'> | null = typeof window === 'undefined' ? null : window.sessionStorage) {
  try { store?.setItem(FOCUS_KEY, id) } catch { /* 저장소를 못 쓰면 초점만 처음으로 */ }
}
export function restoreFocus(store: Pick<Storage, 'getItem' | 'removeItem'> | null = typeof window === 'undefined' ? null : window.sessionStorage, doc: Pick<Document, 'getElementById'> | null = typeof document === 'undefined' ? null : document) {
  let id: string | null = null
  try { id = store?.getItem(FOCUS_KEY) ?? null; store?.removeItem(FOCUS_KEY) } catch { return null }
  const el = id && doc ? doc.getElementById(id) : null
  if (!el) return null
  if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1')
  el.focus()
  return id
}
/** 다시 읽지 않는 저장(계획) 뒤 — 저장 단추가 잠기며 빠진 초점을 그 구역 제목으로(B-W19) */
export function focusSection(id: string, doc: Pick<Document, 'getElementById'> = document) {
  const el = doc.getElementById(id)
  if (!el) return null
  if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1')
  el.focus()
  return id
}
/** 도달 표시 — 두 장 연속 규칙(S66 · ①㉣)일 때의 말: 닿았다고 단정하지 않고 확인 중으로 말한다 */
export const TWO_IN_ROW_SAYS = '두 번 연속 목표 등급이 나왔어요 — 확인할 수 있는 필요 칸도 모두 안정이에요. 다음 응답지로 한 번 더 확인해요.'
/** 거짓 표시 줄이기 2(CSAT_MAP_REACH_CONFIRM) — 처음 도달은 확정으로 말하지 않는다 */
export const REACH_TENTATIVE_SAYS = '목표에 닿은 것 같아요 — 한 번 더 확인해요. 다음 응답지에서도 목표 등급이 나오고 필요 칸이 안정이면 도달로 봐요.'
export const THREE_IN_ROW_SAYS = '세 번 연속 목표 등급이 나왔어요 — 확인할 수 있는 필요 칸도 안정이에요. 목표에 닿은 것으로 봐요(문항이 적은 칸은 다음 응답지로 계속 확인해요).'
export function focusAfterRetryFail(from: BankRetryFrom, doc: Pick<Document, 'querySelector' | 'activeElement'> = document) {
  const el = doc.querySelector<HTMLElement>(from === 'top' ? '[data-testid="next-step-bank-reload"]' : '[data-testid="bank-reload"]')
  if (!el) return null
  if (doc.activeElement !== el) el.focus()
  return from === 'top' ? 'next-step-bank-reload' : 'bank-reload'
}
export function focusAfterBank(from: BankRetryFrom, doc: Pick<Document, 'querySelector'> = document) {
  const el = (from === 'top' ? doc.querySelector<HTMLElement>('[data-testid="next-step-link"]') : null) ?? doc.querySelector<HTMLElement>('#gap-h')
  if (!el) return null
  // 제목은 원래 초점을 받지 않는다 — 이때만 받게 한다(교재가 없을 때의 화면 글자는 그대로)
  if (el.tagName === 'H2' && !el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1')
  el.focus()
  return el.tagName === 'H2' ? 'gap-h' : 'next-step-link'
}

/** 처음 화면의 「응답지 넣기」가 시험 기준을 저장하고 다시 연 뒤 입력 창을 열라는 표식(한 번 쓰고 지운다) */
const FIRST_OPEN_SHEET = 'csat-goal-first-open-sheet'
interface ExamOption { id: string; label: string; kind: ExamKind; year: number }
interface Props {
  evidenceSheets?: EvidenceSheet[]
  /** 판정 창 밖(더 옛) 본인 응답지의 본 시각 — 지나온 길 단추만 쓴다(읽기 전용) */
  pastRounds?: { at: string; date: string }[]
  training?: InsertTraining | null
  trainingUnavailable?: boolean
  initial: GoalReachView
  /** 새 화면(CSAT_MAP_SCREEN_V2 · 기본 끔) — 「목표까지」 머리 · 진단 지도 · 계획 띠 · 점검 카드 */
  screenV2?: boolean
  goal: GoalView | null
  sessions: SessionView[]
  scoreRecords: ScoreRecordView[]
  exams: ExamOption[]
  hasPlan: boolean
  /** 짧은 확인 화면 한 벌 — 지도 화면 한 벌(initial)과 따로 온다(지도 계산에 들어가지 않는다) */
  checks: ShortChecksView
  /** 「기초를 매일 조금씩」 을 켜면 칸의 주차 배분이 얼마나 달라지는가(고르기 전에 알려 준다) — 말할 것이 없으면 null */
  basicsImpact: BasicsImpact | null
  /** 지도의 기준 — 학습자가 고른다(학년을 묻지 않는다). current 가 null 이면 처음에 고르게 한다 */
  basis: BasisInfo
  /** 보류 관문이 가린 응답지 — 수와 판정 실패 여부 */
  held: { sheets: number; failed: boolean }
  /** 교재 은행(S25) — 칸마다 고를 수 있는 교재 · 이번 주에 할 것. 없거나 비면 계획 화면은 지금과 같다 */
  bank?: BankView | null
  /** 「고3 · 수능 기준만」(S41 · 서버 환경 변수 CSAT_GOAL_KICE3_ONLY=1) — 기준 바꾸기를 숨긴다. 없으면 꺼짐 */
  kice3Only?: boolean
  /** 검수용 미리보기 상태(?preview=low|mid|one · 개발 서버에서만 page 가 만든다) — 아무것도 저장하지 않는다 */
  preview?: 'low' | 'mid' | 'one' | null
}
/** 풀고 있는 어휘 확인 — 서버가 준 정답 없는 문항 */
type CheckRun =
  | { tool: 'vocab_check'; cell: CellId | null; setId: string; repeat: boolean; items: { id: string; word: string; options: string[] }[] }
  | { tool: 'speed_check'; cell: CellId | null; setId: string; repeat: boolean; passages: { ref: string; passage: string; words: number; statements: string[] }[] }
const TOOL_PANEL: Record<LiveTool, string> = { vocab_check: 'vocab-check-h', speed_check: 'speed-check-h' }
/** where — 실패를 어디에 말하는가(S53): 응답지 · 점수 입력은 그 저장 단추 옆, 나머지는 화면 위 */
/** 시험 종류를 아직 안 고른 학습자의 오늘 할 일(새 화면 머리 · 물음 1 · 2) */
export const BASIS_FIRST_STEP: NextStep = { key: 'goal', says: '어떤 시험을 볼지 먼저 골라요 — 고르면 목표와 남은 거리가 여기에 그려져요.', href: '#basis-first', cta: '시험 종류 고르기' }
type ErrorAt = 'top' | 'sheet' | 'score'
type Run = (fn: () => Promise<void>, where?: ErrorAt) => Promise<void>

export function GoalReachScreen(props: Props) {
  const [view, setView] = useState(props.initial)
  const [bank, setBank] = useState<BankView | null>(props.bank ?? null)
  const [checks, setChecks] = useState(props.checks)
  const [checkRun, setCheckRun] = useState<CheckRun | null>(null)
  const [basicsImpact, setBasicsImpact] = useState(props.basicsImpact)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{ says: string; at: ErrorAt } | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  // 미리보기(?preview=low|mid|one)는 아무것도 저장하지 않는다 — 저장 단추는 모두 이 한 곳을 지난다
  const previewBlock = props.screenV2 === true && process.env.NODE_ENV !== 'production' && (props.preview ?? null) !== null
  const run = useCallback<Run>(async (fn, where = 'top') => {
    if (previewBlock) { setNotice('미리보기라 저장하지 않아요.'); return }
    setBusy(true); setError(null); setNotice(null)
    try { await fn() } catch (e) { setError({ says: e instanceof Error ? e.message : '저장하지 못했어요', at: where }) } finally { setBusy(false) }
  }, [previewBlock])
  // 저장 뒤 다시 읽어도 초점이 문서 처음으로 가지 않게(B-W19) — 저장한 구역의 제목을 적어 두고 다시 연 뒤 그 제목으로
  // 새 화면: 시험 결과 · 목표를 넣은 뒤에는 바뀐 「목표까지」 머리로 돌아온다(물음 3 · N 15:23) — 넣은 상자가 아니라 결과가 보이게
  const screenV2 = props.screenV2 === true
  const search = useSearchParams()
  // 처음 온 학습자의 길 탭(06 묶음 4) — 응답지가 하나도 없을 때. 응답지가 있는 계정의 길은 그대로다.
  // ?preview=first — 개발 서버에서만 듣는 미리보기(운영 빌드에서는 무시) · 아무것도 저장하지 않는다
  const previewFirst = screenV2 && process.env.NODE_ENV !== 'production' && search?.get('preview') === 'first'
  const previewState = screenV2 && process.env.NODE_ENV !== 'production' ? props.preview ?? null : null
  const firstEntry = screenV2 && (previewFirst || (props.sessions.length === 0 && previewState === null))
  const [activeTab, setActiveTab] = useState<GoalTab>(firstEntry || props.initial.stage === 'ready' ? 'today' : 'inputs')
  const selectTab = useCallback((tab: GoalTab) => { setActiveTab(tab) }, [])
  // 메뉴 v3 — 위 탭 줄(주소의 ?tab=)이 이 화면의 구역을 고른다. 안의 옛 탭 줄은 그리지 않는다
  const navV3 = useNavV3() && screenV2
  const v3Tab = search?.get('tab') ?? null
  useEffect(() => { if (navV3) setActiveTab(V3_TAB[v3Tab ?? ''] ?? 'today') }, [navV3, v3Tab])
  const [bookCell, setBookCell] = useState<CellId | null>(null)
  const [bookPick, setBookPick] = useState<string | null>(null)
  const [restoredCell, setRestoredCell] = useState<CellId | null>(null)
  const closeBook = useCallback(() => {
    setBookCell(null); setBookPick(null)
    const url = new URL(window.location.href)
    if (url.searchParams.get('map_origin') === 'goal') {
      for (const key of ['map_origin', 'goal_cell', 'goal_book']) url.searchParams.delete(key)
      window.history.replaceState(window.history.state, '', url.href)
      if (restoredCell) requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-testid="map-v2-cell"][data-cell="${restoredCell}"]`)?.focus())
    }
  }, [restoredCell])
  const openBook = (cell: CellId) => { setError(null); setBookPick(null); setBookCell(cell) }
  useEffect(() => {
    if (!screenV2) return
    const ctx = parseMapReturn(returnQueryOf(Object.fromEntries(new URLSearchParams(window.location.search))))
    if (ctx.mapOrigin !== 'goal' || !ctx.goalCell) return
    if (!props.initial.map.cells[ctx.goalCell]) { setNotice('돌아온 자리를 지금 기준에서 찾지 못했어요. 현재 지도를 확인해 주세요.'); return }
    setActiveTab('map'); setRestoredCell(ctx.goalCell); setBookCell(ctx.goalCell); setBookPick(ctx.goalBook)
  }, [screenV2, props.initial.map.cells])
  const reload = useCallback((to?: string) => {
    const at = screenV2 && (to === 'rec-h' || to === 'goal-h' || to === 'basis-h') ? 'goal-hero' : to
    if (at) rememberFocus(at)
    // 저장 장면의 「이 자리 보기」 — 길 탭 주소로 다시 연다(?tab=inputs 에 길이 그려지지 않게 · 검수 묶음2 ④)
    if (screenV2 && to === 'evidence-path-h') {
      // 「이 자리 보기」 표식 — 다시 연 길이 「먼저」 자리 카드를 연 채로 시작한다(그 밖의 진입은 닫힌 채 · 검수 첫화면 ③)
      try { window.sessionStorage.setItem(OPEN_SEAT_KEY, '1') } catch { /* 못 쓰면 닫힌 채로 연다 */ }
      const url = new URL(window.location.href)
      const hadTab = url.searchParams.has('tab')
      url.searchParams.delete('tab'); url.hash = ''
      if (hadTab) { window.location.replace(url.href); return }
      if (window.location.hash) window.history.replaceState(window.history.state, '', url.href)
    }
    window.location.reload()
  }, [screenV2])
  useEffect(() => {
    // 길 머리로 돌아오면 가리킨 자리 줄(「1」 표시)이 화면 안에 오게
    if (restoreFocus() === 'evidence-path-h') requestAnimationFrame(() => document.querySelector('[data-testid="scene-rank"]')?.closest('button')?.scrollIntoView({ block: 'nearest' }))
  }, [])
  useEffect(() => {
    if (!screenV2) return
    const reveal = () => {
      const id = window.location.hash.slice(1)
      const tab = tabForAnchor(id)
      if (!tab) return
      setActiveTab(tab)
      const el = document.getElementById(id)
      for (let node = el?.parentElement; node; node = node.parentElement) if (node instanceof HTMLDetailsElement) node.open = true
      if (el) requestAnimationFrame(() => focusSection(id))
    }
    reveal()
    window.addEventListener('hashchange', reveal)
    return () => window.removeEventListener('hashchange', reveal)
  }, [screenV2])
  // 교재만 다시 읽는다(S51) — 목표 · 계획 · 기록은 그대로 두고 화면의 교재 부분만 바꾼다. 다시 실패하면 교재 자리의 말이 그대로 남는다
  const [bankRetry, setBankRetry] = useState<'idle' | 'loading' | 'again'>('idle')
  // 진행 중에는 다시 보내지 않는다(S57) — 단추는 disabled 대신 aria-disabled 라 눌려도 여기서 막는다
  const bankInFlight = useRef(false)
  const reloadBank = useCallback(async (from: BankRetryFrom) => {
    if (bankInFlight.current) return
    bankInFlight.current = true
    setBankRetry('loading')
    const again = await bankAgain().finally(() => { bankInFlight.current = false })
    if (!again) {
      setBankRetry('again')
      // 또 실패: 누른 단추에 초점을 남긴다(S57 · B-W25) — 「잠시 뒤 다시 눌러 주세요」 의 그 단추
      window.requestAnimationFrame(() => { focusAfterRetryFail(from) })
      return
    }
    setBank(again); setBankRetry('idle'); setNotice(BANK_BACK_SAYS)
    // 실패 말과 단추가 사라진 뒤(다음 그리기) 초점을 옮긴다(S54 · B-W22)
    window.requestAnimationFrame(() => { focusAfterBank(from) })
  }, [])
  const chooseBasis = (basis: Basis, fromSuggestion = false) => run(async () => {
    await post({ action: 'basis', clientKey: uuid(), basis, ...(props.basis.suggested ? { suggested: props.basis.suggested } : {}) })
    track({ name: 'csat_goal_basis_chosen', props: { basis, first: !props.basis.chosen, from_suggestion: fromSuggestion } })
    reload('basis-h')
  })
  /** 지금 풀고 있거나 방금 끝낸 확인이 「다시 하기」 였는가 */
  const repeatOf = (tool: LiveTool | null) => (tool && checkRun?.tool === tool ? checkRun.repeat : false)
  const focusPanel = (tool: LiveTool) => window.requestAnimationFrame(() => document.getElementById(TOOL_PANEL[tool])?.focus())
  // 짧은 확인을 시작한다(서버가 낼 묶음을 고른다 — 아직 하지 않은 묶음이 먼저). 화면은 그 도구의 영역으로 옮겨 간다
  const startCheck = (tool: LiveTool, cell: CellId | null) => run(async () => {
    const out = await post({ action: 'check_start', tool })
    setCheckRun({ ...(out as unknown as CheckRun), cell })
    track({ name: 'csat_goal_short_check_started', props: { tool, repeat: out.repeat === true, from_cell: cell !== null } })
    focusPanel(tool)
  })
  const skipCheck = (tool: LiveTool | null, cell: CellId | null) => run(async () => { const out = await post({ action: 'check_skip', clientKey: uuid(), ...(tool ? { tool } : {}), ...(cell ? { cell } : {}), ...(checkRun && checkRun.tool === tool ? { setId: checkRun.setId } : {}) })
    // 풀던 것을 그만둔 것(quit)과 제안을 넘긴 것(skipped)을 가른다
    track({ name: 'csat_goal_short_check_ended', props: { tool: tool ?? 'none', how: tool !== null && checkRun?.tool === tool ? 'quit' : 'skipped', repeat: repeatOf(tool) } })
    setChecks(out.checks as ShortChecksView); setCheckRun(null)
  })
  const submitCheck = (payload: Record<string, unknown>) => run(async () => {
    if (!checkRun) return
    const tool = checkRun.tool
    const out = await post({ action: 'check_submit', clientKey: uuid(), tool, setId: checkRun.setId, ...(checkRun.cell ? { cell: checkRun.cell } : {}), ...payload })
    track({ name: 'csat_goal_short_check_ended', props: { tool, how: 'submitted', repeat: checkRun.repeat } })
    setChecks(out.checks as ShortChecksView); setCheckRun(null); focusPanel(tool)
  })
  const chooseMethod = (checkId: number, method: string) => run(async () => {
    const out = await post({ action: 'check_method', clientKey: uuid(), checkId, method })
    const next = out.view as GoalReachView
    const tool: LiveTool = checks.speed.latest?.id === checkId ? 'speed_check' : 'vocab_check'
    const evidence = (tool === 'speed_check' ? checks.speed : checks.vocab).methods.find((m) => m.id === method)?.evidence
    if (evidence) track({ name: 'csat_goal_short_check_method', props: { tool, evidence } })
    // 기초에 시간을 쓰면 칸 줄이 뒤로 밀릴 수 있다 — 숨기지 않고 말한다
    const moved = JSON.stringify(view.alloc?.weeks.map((w) => w.cells)) !== JSON.stringify(next.alloc?.weeks.map((w) => w.cells))
    setChecks(out.checks as ShortChecksView); setView(next); setBasicsImpact((out.basicsImpact ?? null) as BasicsImpact | null)
    setNotice(`고른 방법을 계획의 「기초를 매일 조금씩」 줄에 넣었어요.${moved ? ' 기초에 쓰는 시간만큼 칸의 주차 배분이 달라졌어요 — 아래 주차 배분을 확인해 주세요.' : ''}`)
  })
  /** 계획 저장 이벤트 — 줄 수 · 주 수만(어느 칸인지는 싣지 않는다) */
  const planSaved = (next: GoalReachView, kind: 'first' | 'edit' | 'rebuild', dailyBasics: boolean) => track({ name: 'csat_goal_plan_saved', props: { basis: next.basis, kind, lines: next.lines.filter((l) => l.included).length, excluded: next.lines.filter((l) => !l.included).length, weeks: next.alloc?.weeks.filter((w) => w.cells.length > 0).length ?? 0, daily_basics: dailyBasics } })
  // 진입 이벤트(D2) — 기존 학습지도 진입 이벤트를 그대로 쓴다(goal = 목표 점수 · 없으면 0)
  useEffect(() => { track({ name: 'csat_map_viewed', props: { goal: props.goal?.targetScore ?? 0 } }) }, [props.goal?.targetScore])

  const savePlan = (choices: PlanChoice[], dailyBasics: boolean) => run(async () => { const out = await post({ action: 'plan', clientKey: uuid(), choices, dailyBasics }); setView(out.view as GoalReachView); if ('bank' in out) setBank((out.bank ?? null) as BankView | null)
              for (const c of choices) if (c.product && !view.lines.some((l) => l.cell === c.cell && l.product?.id === c.product!.id)) track({ name: 'csat_goal_bank_product_added', props: { basis: view.basis, lessons_per_week: c.product.lessonsPerWeek } }); planSaved(out.view as GoalReachView, view.planFrozen ? 'edit' : 'first', dailyBasics); setNotice(view.planFrozen ? `고친 계획을 저장했어요. ${planDiffSays(view, out.view as GoalReachView)}` : '계획을 저장했어요. 고른 대로 계획해요.'); if (!bookCell) { if (screenV2) setActiveTab('plan'); window.requestAnimationFrame(() => { const d = document.querySelector<HTMLDetailsElement>('[data-testid="plan-details"]'); if (d) d.open = true; focusSection('plan-h') }) } })
  /** 길 탭 첫 줄의 「풀기」(검수 첫화면 ①) — 제안된 계획을 계획 표 · 교재 창의 「이 교재로」 와 같은 저장(action plan · pickChoices)으로 시작하고,
   *  저장 뒤 교재 차례에서 그 교재의 다음 꼭지로 곧장 간다. 꼭지를 못 찾으면 계획 탭에 저장 알림(지금 저장과 같은 끝) */
  const startToday = (cell: CellId, offer: CellOffer) => {
    if (previewState) return
    void run(async () => {
      const dailyBasics = (view.alloc?.basicsMinutes ?? 0) > 0
      const out = await post({ action: 'plan', clientKey: uuid(), choices: pickChoices(view, cell, offer), dailyBasics })
      const next = out.view as GoalReachView
      const nextBank = 'bank' in out ? ((out.bank ?? null) as BankView | null) : bank
      setView(next); setBank(nextBank)
      track({ name: 'csat_goal_bank_product_added', props: { basis: view.basis, lessons_per_week: LESSONS_PER_WEEK.base } })
      planSaved(next, 'first', dailyBasics)
      const lesson = nextLessonOf(nextBank, offer.id)
      if (lesson) { window.location.assign(lesson.href); return }
      setNotice('계획을 저장했어요. 고른 대로 계획해요.'); setActiveTab('plan')
    })
  }
  // 처음 온 학습자(V2) — 지금 걸음 하나만 펼치고 기준 · 다른 입력 · 시험 기록은 접는다(검수 15:45 ②). 다 넣었으면 null(전처럼 모두 펼침)
  const sceneCtx = useMemo(() => (screenV2 ? { goal: props.goal, bank, sheets: props.evidenceSheets ?? [] } : undefined), [screenV2, props.goal, bank, props.evidenceSheets])
  const [flowOpen, setFlowOpen] = useState(false)
  const [howOpen, setHowOpen] = useState(false)
  const firstToday = firstEntry && activeTab === 'today'
  // 시험 기준을 저장하고 다시 연 뒤 「시험 결과 입력」 창을 연다(처음 화면의 「응답지 넣기」)
  useEffect(() => {
    if (!screenV2) return
    try { if (sessionStorage.getItem(FIRST_OPEN_SHEET) !== '1') return; sessionStorage.removeItem(FIRST_OPEN_SHEET) } catch { return }
    window.requestAnimationFrame(() => openSheetInput())
  }, [screenV2])
  /** 처음 화면의 「응답지 넣기」 — 고른 시험이 지금 기준과 다를 때만 기준을 저장한다(목표 등급은 입력 창 뒤의 목표 칸에서 정한다) */
  // 처음 화면에서 목표를 저장했으면 다시 연 뒤 한 줄로 알린다
  useEffect(() => {
    if (!screenV2) return
    try { if (sessionStorage.getItem(FIRST_GOAL_SAVED) !== '1') return; sessionStorage.removeItem(FIRST_GOAL_SAVED) } catch { return }
    setNotice(FIRST_GOAL_NOTICE)
  }, [screenV2])
  /** 처음 화면의 「응답지 넣기」 — 고른 시험이 지금 기준과 다를 때 기준을 저장하고, 고3 · 수능 기준에 등급을 골랐으면 목표(등급 · 다음 수능일)도 저장한다.
   *  주간 시간은 서버 기본값. 고1 · 고2 기준 · 등급 안 고름 · 목록 밖의 해 · 이미 목표가 있음 · 미리보기 → 목표는 저장하지 않는다 */
  const startFirst = (b: Basis | null, grade: Grade | null = null) => {
    const want = b ?? props.basis.current ?? props.basis.suggested ?? 'kice3'
    if (previewFirst) { if (props.basis.current !== null) openSheetInput(); return }
    const goalBody = props.goal?.targetGrade == null ? firstGoalBody(want, grade, view.asOf) : null
    const basisSame = props.basis.current !== null && props.basis.chosen && want === props.basis.current
    if (basisSame && !goalBody) { openSheetInput(); return }
    void run(async () => {
      if (!basisSame) {
        await post({ action: 'basis', clientKey: uuid(), basis: want, ...(props.basis.suggested ? { suggested: props.basis.suggested } : {}) })
        track({ name: 'csat_goal_basis_chosen', props: { basis: want, first: !props.basis.chosen, from_suggestion: false } })
      }
      if (goalBody) {
        await post({ ...goalBody, expectedGoalVersion: props.goal?.versionId ?? null, clientKey: uuid() }, '/api/csat/diagnosis/map/goal', 'PUT')
        track({ name: 'csat_map_goal_set', props: { goal: goalBody.target } })
        try { sessionStorage.setItem(FIRST_GOAL_SAVED, '1') } catch { /* 알림 한 줄만 못 보일 뿐 */ }
      }
      try { sessionStorage.setItem(FIRST_OPEN_SHEET, '1') } catch { /* 못 쓰면 다시 연 뒤 입력 창을 직접 연다 */ }
      reload('basis-h')
    })
  }
  const slimHead =screenV2 && props.basis.current !== null && view.stage === 'ready' && (props.sessions.length > 0 || previewState !== null)
  const setupNow = props.screenV2 && props.basis.current !== null ? firstSetupStep({ hasGoal: props.goal?.targetGrade != null, hasDate: Boolean(props.goal?.targetDate && props.goal?.weeklyMinutes), hasSheet: props.sessions.length > 0 }) : null
  return (
    <PlainContext.Provider value={props.screenV2 === true}>
    <GoalWorkspaceContext.Provider value={{ active: activeTab, enabled: screenV2, select: selectTab }}>
    <main className={screenV2 ? journey.screen + ' mx-auto max-w-5xl break-keep px-4 py-6 sm:px-6 sm:py-8 text-[var(--t1)]' : 'mx-auto max-w-5xl break-keep px-6 py-8 text-[var(--t1)]'} data-testid="goal-reach" data-goal-tab={screenV2 ? activeTab : undefined} onClickCapture={(e) => {
      if (!screenV2 || !(e.target instanceof Element)) return
      const href = e.target.closest('a')?.getAttribute('href')
      if (!href?.startsWith('#')) return
      const target = document.getElementById(href.slice(1))
      const tab = tabForAnchor(href.slice(1)); if (tab) setActiveTab(tab)
      for (let node = target?.parentElement; node; node = node.parentElement) if (node instanceof HTMLDetailsElement) node.open = true
    }}>
      {navV3 && firstToday && <FlowGate key="first" kind="map" bandless cut="first" words="v2" remember={!previewFirst} forceOpen={previewFirst} cta={{ label: '응답지 넣기', href: '#first-h' }} />}
      {navV3 && activeTab === 'today' && !firstToday && <FlowGate kind="map" bandless={slimHead} words="v2" cta={view.stage === 'ready' ? { label: '오늘 꼭지 열기', href: '/csat/goal' } : { label: '목표와 시험 결과 넣기', href: '/csat/goal?tab=inputs' }} />}
      {firstToday && (<>
        <FirstEntryV2 initialBasis={props.basis.current} kice3Only={props.kice3Only === true} busy={busy} preview={previewFirst} onStart={startFirst} onReplay={() => setFlowOpen(true)} />        {flowOpen && <FlowDialog kind="map" words="v2" onClose={() => setFlowOpen(false)} />}
      </>)}
      {firstToday ? null : slimHead ? (
        // 응답지가 있으면 머리는 제목 한 줄 — 「다시 보기」 · 「지도를 읽는 방법」은 제목 줄 오른쪽 작은 링크(검수 묶음3 ⑤)
        <header className="mb-3" data-testid="head-slim">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-2xl font-semibold">내 학습지도{previewState && <span className="ml-3 rounded border border-[var(--t1)] px-2 py-0.5 align-middle text-sm font-semibold" data-testid="goal-preview-badge">미리보기</span>}</h1>
            <div className="flex items-center gap-4 text-xs text-[var(--t2)]">
              {navV3 && <button type="button" className="min-h-[44px] underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" aria-haspopup="dialog" onClick={() => setFlowOpen(true)} data-testid="head-flow-again">다시 보기</button>}
              <button type="button" className="min-h-[44px] underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" aria-expanded={howOpen} aria-controls="head-how" onClick={() => setHowOpen((v) => !v)} data-testid="term-cell-more">지도를 읽는 방법</button>
            </div>
          </div>
          {howOpen && <div id="head-how" className="text-sm text-[var(--t2)]"><p>{V2_INTRO}</p><p data-testid="term-cell">{V2_GLOSS_LINE}</p></div>}
          {flowOpen && <FlowDialog kind="map" words="v2" onClose={() => setFlowOpen(false)} />}
        </header>
      ) : <header className="mb-6">
        <h1 className="text-2xl font-semibold">{props.screenV2 ? '내 학습지도' : '목표까지'}</h1>
        {props.screenV2 ? (<>
        <p className="mt-2 text-sm text-[var(--t2)]" data-testid="intro-v2">시험 결과에서 채울 자리를 찾고, 오늘 연습할 꼭지로 이어 가요.</p>
        <details className="text-sm text-[var(--t2)]" data-testid="term-cell-more"><summary className="min-h-[44px] cursor-pointer py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">지도를 읽는 방법</summary><p>{V2_INTRO}</p><p data-testid="term-cell">{V2_GLOSS_LINE}</p></details>
        </>) : (<>
        <p className="mt-2 text-[var(--t2)]">여기서는 문제를 풀지 않아요. 밖에서 푼 수능 · 모의평가 · 학력평가의 응답지(내가 고른 답 45개)를 넣으면 지금 채워진 칸을 보여 주고, 목표 등급에 필요한 칸을 채울 계획을 세워요. 무엇을 할지는 내가 정해요.</p>
        <p className="mt-1 text-[var(--t2)]" data-testid="term-cell">칸은 문제 유형 하나와 난도 한 단계가 만나는 자리예요. 채울 칸은 목표 등급에 필요한데 아직 안정이 아닌 칸이에요.</p>
        </>)}
      </header>}
      {/* 「다음에 할 것」 한 줄(LONG_B 4단계) — 화면이 길어 다음 일이 아래에 묻히지 않게 맨 위에 하나만 */}
      {/* 흐름 띠(4걸음)는 새 길 탭에서 뺀다 — 응답지 전 단계에서만 남긴다(06 묶음 3) */}
      {props.screenV2 && !firstToday && view.stage !== 'ready' && <GoalJourneyV2 view={view} />}
        {props.trainingUnavailable&&<p role="alert" className={box}>오답과 훈련 자료의 연결을 지금 읽지 못했어요. 기존 지도와 기록은 그대로예요. 목표·시험 기록 또는 교재 목록에서 확인하고 잠시 뒤 다시 열어 주세요.</p>}
      {/* 길 보드는 길(오늘) 탭에만 — 다른 탭은 한 줄 띠(06 묶음 3 · 탭마다 보드를 되풀이하지 않는다) */}
      {screenV2&&!firstToday&&(props.basis.current!==null?(view.stage==='ready'?<><GoalAreaV2 tabs={['today']}><GoalEvidencePathV2 view={view} goal={props.goal} bank={bank} sheets={props.evidenceSheets} older={props.pastRounds} onBook={openBook} onStartToday={startToday} busy={busy} preview={previewState!==null}/></GoalAreaV2><GoalAreaV2 tabs={['inputs','map','plan','review']}><RoadStripV2 view={view} goal={props.goal} bank={bank} sheets={props.evidenceSheets}/></GoalAreaV2></>:<GoalEvidencePathV2 view={view} goal={props.goal} bank={bank} sheets={props.evidenceSheets} onBook={openBook}/>):<GoalHeroV2 view={view} goal={props.goal} busy={busy} next={BASIS_FIRST_STEP}/>)}
      {screenV2&&!firstToday&&props.training&&<GoalAreaV2 tabs={['today']}><details className={box}><summary className="min-h-[44px] cursor-pointer py-3 focus-visible:outline focus-visible:outline-2">문장 삽입 · 내 오답에서 이어서 훈련</summary><InsertTrainingV2 training={props.training} onBook={openBook} summary={{current:view.current.grade,target:props.goal?.targetGrade??null,date:props.goal?.targetDate??null}}/></details></GoalAreaV2>}
      {screenV2 && !navV3 && <GoalWorkspaceNavV2 view={view}/>}
      <GoalWorkspaceBodyV2>
      {screenV2 && !firstToday && (props.basis.current === null || view.stage !== 'ready') && <GoalAreaV2 tabs={['today', 'map', 'plan', 'review']}><section className={box} data-testid="workspace-needs-input"><h2 className="text-lg font-semibold">먼저 목표와 시험 결과를 준비해요</h2><p className="mt-2">지도의 기준·목표·시험 결과가 갖춰지면 내 오답, 계획과 점검이 연결돼요. 입력한 내용은 작업면을 옮겨도 그대로예요.</p><a className={`${linkBox} mt-3`} href={props.basis.current === null ? '#basis-first' : props.goal ? '#rec-h' : '#goal-h'}>목표·시험 기록으로 가기</a></section></GoalAreaV2>}
      {/* 「내 오답에서 오늘 할 일로」 3줄은 길 위 순서 표시 1 · 2 · 3 으로 옮겼다(06 묶음 3) — 옛 화면에는 원래 없다 */}
      <GoalAreaV2 tabs={['inputs']}>
      {props.screenV2 && props.basis.current !== null && <StartStepsV2 stage={view.stage} hasGoal={props.goal?.targetGrade != null} hasSheet={props.sessions.length > 0} hasDate={Boolean(props.goal?.targetDate && props.goal?.weeklyMinutes)} />}
      </GoalAreaV2>
      {!props.screenV2 && props.basis.current !== null && (() => {
        const n = nextStepOf(view, bank?.week ?? null)
        const line = <><strong>다음에 할 것</strong> — {n.says} <a href={n.href} className="inline-flex min-h-[44px] items-center font-semibold underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" data-testid="next-step-link">{n.cta}</a></>
        // 교재 실패 중이면 같은 상자 안에 이유와 다시 불러오기(S54 · B-W21) — 아니면 전과 같은 한 줄
        return view.stage === 'ready' && bank?.failed
          ? <div className={`${box} mb-4`} data-testid="next-step" data-key={n.key}><p>{line}</p><NextStepBankFailed retry={bankRetry} onRetry={() => { void reloadBank('top') }} /></div>
          : <p className={`${box} mb-4`} data-testid="next-step" data-key={n.key}>{line}</p>
      })()}
      {error?.at === 'top' && <p role="alert" className={`${box} mb-4 border-[var(--danger,#9C3A30)]`} data-testid="goal-error">{error.says}</p>}
      {notice && <p role="status" className={`${box} mb-4`} data-testid="goal-notice">{notice}</p>}

      <GoalAreaV2 tabs={['inputs']}>{props.basis.current === null ? <PBasisPicker info={props.basis} busy={busy} first onChoose={chooseBasis} /> : (<>
        <FirstFold on={setupNow !== null || (screenV2 && view.stage === 'ready')} title="지도의 기준 — 시험 종류 · 주의할 점" testid="fold-basis"><PBasisBar plainOn={props.screenV2 === true} info={props.basis} basis={view.basis} busy={busy} onChoose={chooseBasis} kice3Only={props.kice3Only === true} /></FirstFold>
        <FirstFold on={setupNow === 'sheet' || (screenV2 && view.stage === 'ready')} title="목표 — 정한 등급 · 기간 고치기" testid="fold-goal"><PGoalForm plainOn={props.screenV2 === true} goal={props.goal} basis={view.basis} busy={busy} onSave={(g) => run(async () => {
          // 고3 · 수능 기준의 목표는 기존 목표 API 그대로 · 고1 · 고2 기준의 목표는 그 기준의 등급으로 따로 저장한다(다른 기준으로 옮기지 않는다)
          if (view.basis === 'kice3') { await post({ target: [90, 80, 70, 60, 50, 40, 30, 20, 0][g.grade - 1], grade: g.grade, exam: 'suneung', date: g.date, budget: { weeklyMinutes: g.minutes }, expectedGoalVersion: props.goal?.versionId ?? null, clientKey: uuid() }, '/api/csat/diagnosis/map/goal', 'PUT'); track({ name: 'csat_map_goal_set', props: { goal: [90, 80, 70, 60, 50, 40, 30, 20, 0][g.grade - 1] } }) }
          else {
            await post({ action: 'basis_goal', clientKey: uuid(), basis: view.basis, grade: g.grade, date: g.date, weeklyMinutes: g.minutes })
            track({ name: 'csat_goal_target_set', props: { basis: view.basis, weeks_left: Math.max(0, Math.round((Date.parse(`${g.date}T00:00:00+09:00`) - Date.parse(view.asOf)) / (7 * 86_400_000))), weekly_hours: Math.round((g.minutes / 60) * 10) / 10 } })
          }
          reload('goal-h')
        })} /></FirstFold>
      </>)}</GoalAreaV2>
      {props.held.sheets > 0 && (
        <p role="status" className={`${box} mt-6`} data-testid="held-note" data-failed={String(props.held.failed)}>{props.held.failed
          ? `넣어 둔 응답지 ${props.held.sheets}개를 지금 보여 줄 수 있는지 확인하지 못해 잠시 가려 두었어요. 저장된 기록은 그대로예요 — 잠시 뒤 다시 열어 주세요. 아래 지도와 채울 칸은 그 응답지 없이 계산한 것이에요.`
          : `넣어 둔 응답지 ${props.held.sheets}개는 아직 공개 전인 시험이라 지금은 지도에 넣지 않았어요. 저장된 기록은 그대로이고, 시험이 공개되면 지도에 들어가요.`}</p>)}
      <GoalAreaV2 tabs={['inputs']}>{props.basis.current !== null && <PRecords plainOn={props.screenV2 === true} view={view} sessions={props.sessions} scoreRecords={props.scoreRecords} exams={props.exams} busy={busy} run={run} reload={reload} error={error && error.at !== 'top' ? error : null} sceneCtx={sceneCtx} />}</GoalAreaV2>

      <GoalAreaV2 tabs={['inputs']}>{props.basis.current !== null && view.stage === 'need_goal' && <p className={`${box} mt-6`} data-testid="stage-need-goal">목표 등급 · 목표일 · 주간 시간을 정하고 응답지를 넣으면 채울 칸이 나와요.</p>}
      {view.stage === 'need_record' && (
        <section className={`${box} mt-6`} data-testid="stage-need-record">
          <p>{view.basis === 'kice3' ? '시험 기록을 하나 넣어 주세요. 답 45개를 넣으면 칸마다 맞힌 개수가 바로 보여요. 한 회에는 칸마다 1~3문항뿐이라, 칸의 상태는 2~3회가 쌓여야 정해져요. 점수만 넣으면 지도에는 아무것도 놓이지 않고, 기출 한 회차를 풀어 응답지를 넣어야 놓여요.' : `${BASIS_LABEL[view.basis]} 한 회를 풀고 응답지를 넣어 주세요. 답 45개를 넣으면 칸마다 맞힌 개수가 바로 보여요. 칸의 상태는 2~3회가 쌓여야 정해져요. 아직 본 시험이 없어도 괜찮아요 — 아래 회차 가운데 하나를 골라 풀어 보면 돼요.`}</p>
          {view.basis !== 'kice3' && <StarterExams basis={view.basis} exams={props.exams} />}
        </section>
      )}
      {view.stage === 'need_sheet' && (
        <>
          <PCurrent plainOn={props.screenV2 === true} view={view} goal={props.goal} />
          <section className={`${box} mt-6`} aria-labelledby="sheet-h" data-testid="stage-need-sheet">
            <h2 id="sheet-h" className="text-lg font-semibold">기출 한 회차를 풀고 응답지를 넣어 주세요</h2>
            <p className="mt-1">점수만으로는 어느 유형 · 난도가 비었는지 알 수 없어요. 응답지를 넣기 전까지 지도에는 아무것도 놓이지 않아요.</p>
            <Recommend view={view} />
          </section>
        </>
      )}
      </GoalAreaV2>
      {view.stage === 'ready' && (
        <>
          <GoalAreaV2 tabs={['review']}>{props.screenV2 && <section id="chk-h" className={box} data-testid="review-next"><h2 className="text-lg font-semibold">연습과 새 시험 결과를 나눠 확인해요</h2><p className="mt-2">{view.checkDue ? '2주가 지난 자리의 실행과 새 응답지를 아래에서 비교해요.' : view.planFrozen ? '계획의 자리마다 2주 뒤에 점검해요. 그 사이 새로 푼 시험 결과가 필요해요.' : '계획을 저장하면 2주 점검이 시작돼요. 새 응답지를 넣어 실력을 확인해요.'}</p><CheckNoteV2 view={view} goal={props.goal} bank={bank} sheets={props.evidenceSheets} /><a className={`${linkBox} mt-3`} href="#rec-h">새 시험 결과 넣기</a></section>}<PCurrent plainOn={props.screenV2 === true} view={view} goal={props.goal} />
          {props.screenV2 && <ProgressToGoalV2 view={view} scoreRecords={props.scoreRecords} sessions={props.sessions} />}</GoalAreaV2>
          <GoalAreaV2 tabs={['map']}>{props.screenV2 ? <DiagnosisMapV2 key={restoredCell ?? 'current-map'} defaultCell={restoredCell ?? undefined} view={view} bank={bank} targetGrade={view.gap?.targetGrade ?? null} onOpenBook={openBook} /> : <MapTable view={view} sessions={props.sessions} exams={props.exams} />}</GoalAreaV2>
          <GoalAreaV2 tabs={['plan']}>{props.screenV2 && <PlanWeeksV2 view={view} bank={bank} busy={busy} onOpenBook={openBook} onPick={(cell, offer) => savePlan(pickChoices(view, cell, offer), (view.alloc?.basicsMinutes ?? 0) > 0)} onChange={(cell) => { const d = document.querySelector<HTMLDetailsElement>('[data-testid="plan-details"]'); if (d) d.open = true; document.querySelector(`[data-testid="plan-material-${cell}"]`)?.scrollIntoView({ block: 'center' }) }} />}</GoalAreaV2>
          <GoalAreaV2 tabs={['today', 'plan']}>{!firstToday && bank?.failed && <BankFailed retry={bankRetry} onRetry={() => { void reloadBank('box') }} />}</GoalAreaV2>
          <GoalAreaV2 tabs={['map']}>{(() => { const el = <PGapList plainOn={props.screenV2 === true} view={view} bank={bank} checksAvailable={checks.available} busy={busy} onStart={startCheck} onSkip={(cell) => skipCheck(null, cell)} />; return props.screenV2 && view.gap ? <details className={`${box} mt-6`} data-testid="gap-details"><summary className="min-h-[44px] cursor-pointer py-2 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">자리별 자세한 근거 보기</summary>{el}</details> : el })()}</GoalAreaV2>
          <GoalAreaV2 tabs={['map']}>{(['vocab_check', 'speed_check'] as LiveTool[]).map((tool) => (
            <PCheckPanel key={tool} tool={tool} basis={view.basis} available={checks.available} v={tool === 'vocab_check' ? checks.vocab : checks.speed} run={checkRun?.tool === tool ? checkRun : null} busy={busy} basicsImpact={basicsImpact}
              onStart={() => startCheck(tool, null)} onQuit={() => skipCheck(tool, checkRun?.cell ?? null)} onSubmit={submitCheck} onMethod={chooseMethod} />))}</GoalAreaV2>
          <GoalAreaV2 tabs={['plan']}>{(() => { const el = <PPlan plainOn={props.screenV2 === true} key={checks.basicsMethods.map((m) => m.id).join(',') || 'no-basics-method'} view={view} hasPlan={props.hasPlan} busy={busy} error={error?.at === 'top' ? error.says : null} basicsMethods={checks.basicsMethods}
            bank={bank}
            onSave={savePlan}
            onDone={(cell, done) => run(async () => { const out = await post({ action: 'done', cell, done }); setView(out.view as GoalReachView) })}
            onRebuild={() => run(async () => { const out = await post({ action: 'plan', clientKey: uuid(), rebuild: true }); setView(out.view as GoalReachView); if ('bank' in out) setBank((out.bank ?? null) as BankView | null); planSaved(out.view as GoalReachView, 'rebuild', checks.basicsMethods.length > 0); setNotice(`바뀐 채울 칸에 맞춰 이번 주부터 계획을 고쳤어요. 지난 주의 계획과 한 것 표시는 그대로예요. ${planDiffSays(view, out.view as GoalReachView)}`); if (!bookCell) { if (screenV2) setActiveTab('plan'); window.requestAnimationFrame(() => { const d = document.querySelector<HTMLDetailsElement>('[data-testid="plan-details"]'); if (d) d.open = true; focusSection('plan-h') }) } })}
            onKeep={() => run(async () => { const out = await post({ action: 'keep_plan' }); setView(out.view as GoalReachView); track({ name: 'csat_goal_plan_kept', props: { basis: view.basis } }); setNotice('지금 계획 그대로 둘게요.') })} />; return props.screenV2 && view.planFrozen ? <details className={`${box} mt-6`} data-testid="plan-details"><summary className="min-h-[44px] cursor-pointer py-2 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">계획 표 — 자세히 보기 · 고치기</summary>{el}</details> : el })()}</GoalAreaV2>
          <GoalAreaV2 tabs={['review']}>{(() => {
            const onChoose: ChooseCheck = (cell, dueOn, kind, method) => run(async () => {
            const outcome = view.checkpoints.find((c) => c.cell === cell && c.dueOn === dueOn)?.result.outcome
            const out = await post({ action: 'after_check', clientKey: uuid(), cell, dueOn, kind, ...(method ? { method } : {}) })
            if (outcome && outcome !== 'pending') track({ name: 'csat_goal_check_resolved', props: { basis: view.basis, outcome, choice: kind === 'filled' ? 'ack' : kind } })
            setView(out.view as GoalReachView); setNotice('고른 대로 계획을 고쳤어요.') })
            const onKeepAll = () => run(async () => {
              // 모으는 중인 칸을 한 번에 — 요청 하나(after_check_keep_all · 17:35 ⑤). 대상은 서버가 지금 화면에서 다시 고르고, 칸마다 「같은 방법으로 이어 가기」 와 같은 결과를 한 번에 저장한다.
              // 실패하면 아무 칸도 저장되지 않는다(점검 기록은 한 번에 넣는다) — 다시 누르면 처음부터 한다
              const all = keepAllOf(view)
              setNotice(keepAllProgressSays(all.length))
              let out: Record<string, unknown>
              try { out = await post({ action: 'after_check_keep_all', clientKey: uuid() }) } catch (e) {
                setNotice(null)
                throw new Error(keepAllFailedSays(all.length, e instanceof Error ? e.message : null))
              }
              const kept = typeof out.kept === 'number' ? out.kept : all.length
              for (let i = 0; i < kept; i++) track({ name: 'csat_goal_check_resolved', props: { basis: view.basis, outcome: 'collecting', choice: 'keep_basic' } })
              setView(out.view as GoalReachView); setNotice(`모으는 중인 ${kept}칸을 모두 같은 방법으로 이어 가요.`)
            })
            return props.screenV2
              ? <CheckpointsV2 view={view} lessons={bank?.lessons ?? {}} busy={busy} onChoose={onChoose} onKeepAll={onKeepAll} />
              : <Checkpoints view={view} lessons={bank?.lessons ?? {}} busy={busy} onChoose={onChoose} onKeepAll={onKeepAll} />
          })()}</GoalAreaV2>
        </>
      )}
      <GoalAreaV2 tabs={['map']}>{view.tracks.map((t) => <POtherBasis key={t.track} t={t} />)}</GoalAreaV2>
      </GoalWorkspaceBodyV2>
      {screenV2 && bookCell && <GoalBookDialogV2 key={bookCell} cell={bookCell} initialPick={bookPick} view={view} bank={bank} busy={busy} error={error?.at === 'top' ? error.says : null} onClose={closeBook} onPick={(cell, offer) => savePlan(pickChoices(view, cell, offer), (view.alloc?.basicsMinutes ?? 0) > 0)} />}
    </main>
    </GoalWorkspaceContext.Provider>
    </PlainContext.Provider>
  )
}

function GoalForm({ goal, basis, busy, onSave }: { goal: GoalView | null; basis: Basis; busy: boolean; onSave: (g: { grade: Grade; date: string; minutes: number }) => void }) {
  const [grade, setGrade] = useState(String(goal?.targetGrade ?? ''))
  // 목표가 아직 없으면 처음 화면에서 고른 등급(기기 기억)을 미리 골라 둔다 — 저장은 여기서 「저장」을 눌러야 한다
  useEffect(() => { if (goal?.targetGrade == null) { const g = recallFirstGrade(); if (g) setGrade((cur) => cur || String(g)) } }, [goal?.targetGrade])
  const [date, setDate] = useState(goal?.targetDate ?? '')
  const [hours, setHours] = useState(goal?.weeklyMinutes != null ? String(Math.round((goal.weeklyMinutes / 60) * 10) / 10) : '')
  const [goalSaving, markGoal] = usePressed(busy)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const g = Number(grade) as Grade, minutes = Math.round(Number(hours) * 60)
    if (!scoreTarget(g, basis) || !date || !(minutes > 0)) return
    markGoal()
    onSave({ grade: g, date, minutes })
  }
  return (
    <section className={`${box} mt-4`} aria-labelledby="goal-h" data-testid="goal-form" data-basis={basis}>
      <h2 id="goal-h" className="text-lg font-semibold">목표 — {BASIS_LABEL[basis]} 기준</h2>
      <form onSubmit={submit} className="mt-3 flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1"><span>목표 등급({BASIS_LABEL[basis]})</span>
          <select className={field} value={grade} onChange={(e) => setGrade(e.target.value)} required data-testid="goal-grade">
            <option value="">고르기</option>{[1, 2, 3, 4, 5, 6].map((g) => <option key={g} value={g}>{g}등급{marginCells(g as Grade, basis).length === 0 ? ' — 칸 기준표 없음' : ''}</option>)}
          </select>{grade && marginCells(Number(grade) as Grade, basis).length === 0 && <span className="max-w-xs text-[var(--t2)]" data-testid="goal-no-table">이 기준에는 {grade}등급에 필요한 칸 기준표가 아직 없어요 — 채울 칸을 말할 수 없고, 실제 시험 점수로만 확인해요.</span>}</label>
        <label className="flex flex-col gap-1"><span>목표일</span><input className={field} type="date" value={date} onChange={(e) => setDate(e.target.value)} required data-testid="goal-date" /></label>
        <label className="flex flex-col gap-1"><span>주간 시간(시간)</span><input className={`${field} w-28`} type="number" min="0.5" max="80" step="0.5" value={hours} onChange={(e) => setHours(e.target.value)} required data-testid="goal-hours" /></label>
        <button type="submit" className={btnMain} disabled={busy} data-testid="goal-save">{goal ? '목표 바꾸기' : '목표 정하기'}</button>
        <SavingNote on={goalSaving} what="목표를" />
      </form>
      <p className="mt-2 text-[var(--t2)]">이 등급은 {BASIS_LABEL[basis]} 기준의 등급이에요. 다른 기준의 등급으로 바꿔 말하지 않아요.</p>
    </section>
  )
}

/** 이 단추로 시작한 저장인가 — 다른 저장(계획 · 응답지)의 busy 에 진행 표시를 붙이지 않게 */
function usePressed(busy: boolean): [boolean, () => void] {
  const [mine, setMine] = useState(false)
  useEffect(() => { if (!busy) setMine(false) }, [busy])
  return [mine && busy, () => setMine(true)]
}
/** 저장 진행 표시(새 화면) — 단추가 흐린 채 멈춘 것처럼 보이지 않게, 움직이는 막대와 지난 초. 다시 계산이 길면 그 까닭을 한 줄 */
export function SavingNote({ on, what }: { on: boolean; what: string }) {
  const v2 = useContext(PlainContext)
  const [sec, setSec] = useState(0)
  useEffect(() => {
    if (!on) { setSec(0); return }
    const t = window.setInterval(() => setSec((v) => v + 1), 1000)
    return () => window.clearInterval(t)
  }, [on])
  if (!v2 || !on) return null
  return (
    <span role="status" className="inline-flex min-h-[44px] items-center gap-2 text-sm text-[var(--t2)]" data-testid="saving-note">
      <span className={sheetSave.busyBar} aria-hidden="true"><span /></span>
      {what} 저장하고 지도를 다시 계산하고 있어요{sec >= 3 ? ` · ${sec}초` : ''}{sec >= 10 ? ' — 응답지가 많으면 조금 더 걸려요' : ''}
    </span>
  )
}

/** 그 기준의 한계 — 화면에 늘 적어 둔다(S12 §0-3). 고3 · 수능 기준에도 같은 종류의 한계가 있다 */
const limitsOf = (basis: Basis): string[] => (basis === 'kice3' ? [
  '평가원 응시자 통계에 맞춘 모형에서 나온 기준이에요. 실제 학습자로 확인된 기준이 아니에요.',
  '등급별 필요 칸을 정한 표(기준표)는 만든 자료에 따라 조금 달라져요. 그렇게 들어왔다 나갔다 한 칸에는 「이 칸은 기준이 아직 불안정해요」 라고 적어요.',
  '다른 기준의 등급으로 바꿔 말하지 않아요.',
] : [
  '2022~2026년 학력평가의 등급 비율로 만든 기준이에요.',
  '실제 학습자로 확인된 기준이 아니에요(고3 · 수능 기준도 같아요).',
  '등급별 필요 칸을 정한 표(기준표)는 만든 자료에 따라 조금 달라져요. 그렇게 들어왔다 나갔다 한 칸에는 「이 칸은 기준이 아직 불안정해요」 라고 적어요.',
  '듣기는 유형을 나누지 않고 한 덩어리로 봐요.',
  '다른 기준의 등급으로 바꿔 말하지 않아요 — 이 기준의 등급이 수능 몇 등급인지는 말하지 않아요.',
])

/** 기준 고르기 — 학습자가 고른다. 실제 학년을 묻지 않는다(중학생도 고1 기준부터 시작할 수 있다) */
function BasisPicker({ info, busy, first, onChoose }: { info: BasisInfo; busy: boolean; first: boolean; onChoose: (b: Basis) => void }) {
  const [pick, setPick] = useState<Basis | ''>(info.current ?? info.suggested ?? '')
  const [basisSaving, markBasis] = usePressed(busy)
  return (
    <fieldset id={first ? 'basis-first' : undefined} className={first ? box : 'mt-3'} data-testid="basis-picker">
      <legend className="font-semibold">{first ? '지도(유형 × 난도 표)를 어느 시험 기준으로 볼지 골라 주세요' : '기준 바꾸기'}</legend>
      <p className="mt-1 text-[var(--t2)]">학년을 묻지 않아요 — 지금 준비하는 시험에 맞춰 골라요. 중학생이거나 처음이라면 고1 기준부터 시작하면 돼요. 나중에 바꿀 수 있어요.</p>
      <div className="mt-2 flex flex-col">{BASES.map((b) => (
        <label key={b} className="flex min-h-[44px] items-start gap-2 py-1"><input type="radio" className="mt-1 h-5 w-5" name="basis" checked={pick === b} onChange={() => setPick(b)} data-testid={`basis-${b}`} />
          <span><span className="font-semibold">{BASIS_LABEL[b]} 기준</span>{info.suggested === b && <span className="text-[var(--t2)]"> · 가장 최근에 넣은 응답지가 이 시험이에요</span>}
            <span className="block text-[var(--t2)]">{b === 'kice3' ? '수능 · 모의평가 · 고3 학력평가 응답지로 지도를 채워요' : `${BASIS_LABEL[b]} 응답지로 지도를 채워요`} · {BASIS_TABLE[b]}</span></span></label>))}</div>
      <button type="button" className={`${btnMain} mt-2`} disabled={busy || pick === '' || (!first && pick === info.current && info.chosen)} onClick={() => { if (pick !== '') { markBasis(); onChoose(pick) } }} data-testid="basis-save">이 기준으로 보기</button>
      <SavingNote on={basisSaving} what="기준을" />
    </fieldset>
  )
}

/** 지금의 기준과 그 한계 — 늘 화면 위에 둔다. 가장 최근 응답지가 다른 시험이면 그 기준을 제안만 한다(바꾸는 것은 학습자) */
/** 처음 온 학습자의 지금 걸음 — 시작 세 걸음 띠(StartStepsV2)와 같은 차례: 목표 → 기간 → 시험 결과. 다 넣었으면 null */
export function firstSetupStep(d: { hasGoal: boolean; hasDate: boolean; hasSheet: boolean }): 'goal' | 'date' | 'sheet' | null {
  return !d.hasGoal ? 'goal' : !d.hasDate ? 'date' : !d.hasSheet ? 'sheet' : null
}
/** on 이면 <details> 로 접는다(제목 한 줄 · 44px · 초점 표시) — 아니면 그대로 */
export function FirstFold({ on, title, testid, children }: { on: boolean; title: string; testid: string; children: ReactNode }) {
  if (!on) return <>{children}</>
  return (
    <details className="mt-6 rounded-md border border-[var(--bd)] px-4" data-testid={testid}>
      <summary className="flex min-h-[44px] cursor-pointer items-center break-keep font-semibold text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">{title}</summary>
      <div className="pb-4">{children}</div>
    </details>
  )
}
function BasisBar({ info, basis, busy, onChoose, kice3Only = false }: { info: BasisInfo; basis: Basis; busy: boolean; onChoose: (b: Basis, fromSuggestion?: boolean) => void; kice3Only?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <section className={box} aria-labelledby="basis-h" data-testid="basis-bar" data-basis={basis} data-chosen={String(info.chosen)}>
      <h2 id="basis-h" className="text-lg font-semibold">지도의 기준 — {BASIS_LABEL[basis]}</h2>
      <p className="mt-1 text-[var(--t2)]">{BASIS_TABLE[basis]}{info.chosen ? ' · 내가 고른 기준이에요' : ' · 넣은 응답지에 맞춰 잡은 기준이에요(바꿀 수 있어요)'}</p>
      <ul className="mt-2 list-disc pl-5 text-[var(--t2)]" data-testid="basis-limits">{limitsOf(basis).map((l) => <li key={l}>{l}</li>)}</ul>
      {kice3Only && <p className="mt-2" data-testid="basis-kice3-only">지금은 고3 · 수능 기준만 열려 있어요. 고1 · 고2 기준은 준비가 끝나면 열어요.</p>}
      {!kice3Only && info.suggested !== null && info.suggested !== basis && (
        <p className="mt-2" role="note" data-testid="basis-suggest">가장 최근에 넣은 응답지는 {BASIS_LABEL[info.suggested]} 시험이에요. <button type="button" className={`${btn} ml-1`} disabled={busy} onClick={() => onChoose(info.suggested!, true)} data-testid="basis-suggest-apply">{BASIS_LABEL[info.suggested]} 기준으로 보기</button></p>)}
      {!kice3Only && <button type="button" className={`${btn} mt-2`} onClick={() => setOpen(!open)} aria-expanded={open} data-testid="basis-change">기준 바꾸기</button>}
      {!kice3Only && open && <PBasisPicker info={info} busy={busy} first={false} onChoose={onChoose} />}
    </section>
  )
}

/** 응답지가 아직 없는 학습자(선행 포함)에게 — 그 기준의 최근 회차 이름만 보여 준다(문항을 주지 않는다 · 밖에서 풀고 응답지를 넣는다) */
function StarterExams({ basis, exams }: { basis: Basis; exams: ExamOption[] }) {
  const kind: ExamKind = basis === 'g1' ? 'hak_g1' : 'hak_g2'
  const list = exams.filter((e) => e.kind === kind).slice(0, 5)
  if (list.length === 0) return null
  return (
    <div className="mt-3" data-testid="starter-exams">
      <h3 className="font-semibold">풀어 볼 수 있는 회차 — 최근 것부터</h3>
      <ol className="mt-1 list-decimal pl-6">{list.map((e) => <li key={e.id} data-testid="starter-exam" data-exam={e.id}>{e.label}</li>)}</ol>
      <p className="mt-1 text-[var(--t2)]">종이나 문제집으로 풀고, 위 「응답지 넣기」 에 답을 넣어 주세요.</p>
    </div>
  )
}

type MarkChoice = 'none' | 'guess' | 'timeout'
/** 새 화면 저장 장면에 쓰는 지금 화면 자료(길을 그리는 것과 같은 값) */
interface SceneCtx { goal: GoalView | null; bank: BankView | null; sheets: EvidenceSheet[] }
/** 장면 자료 — 길이 서지 않은 단계(응답지 전 · 목표 전)면 null */
export function sceneDataOrNull(view: GoalReachView | null | undefined, goal: GoalView | null, bank: BankView | null, sheets: EvidenceSheet[]): GuideSceneData | null {
  if (!view || view.stage !== 'ready') return null
  try { return guideSceneDataOf(view, goal, bank, sheets) } catch { return null }
}
function Records({ view, sessions, scoreRecords, exams, busy, run, reload, error = null, sceneCtx }: { view: GoalReachView; sessions: SessionView[]; scoreRecords: ScoreRecordView[]; exams: ExamOption[]; busy: boolean; run: Run; reload: (to?: string) => void; error?: { says: string; at: ErrorAt } | null; sceneCtx?: SceneCtx }) {
  const v2 = useContext(PlainContext)
  const { enabled: workspaceEnabled, select: selectWorkspace } = useContext(GoalWorkspaceContext)
  const [mode, setMode] = useState<'none' | 'sheet' | 'score'>('none')
  const [sceneState, setSceneState] = useState<'off' | 'on' | 'saved'>('off')
  const savedRef = useRef(false)
  // 저장된 뒤 창을 닫으면(장면 중 · 끝) 지도를 다시 읽는다 — 「이 자리 보기」와 같은 끝 화면
  // 길의 빈 네모에서 열었으면 저장하지 않고 닫을 때 길 탭으로 돌아간다
  const fromRoad = useRef(false)
  const closeInput = useCallback(() => {
    setMode('none'); setSceneState('off')
    const back = fromRoad.current; fromRoad.current = false
    if (savedRef.current) { savedRef.current = false; reload('evidence-path-h') } else if (back && workspaceEnabled) selectWorkspace('today')
  }, [reload, workspaceEnabled, selectWorkspace])
  const sceneLink = useMemo<SheetSceneLink | undefined>(() => (v2 && sceneCtx ? {
    before: sceneDataOrNull(view, sceneCtx.goal, sceneCtx.bank, sceneCtx.sheets),
    afterOf: (json) => { const sheets = Array.isArray(json.sheets) ? (json.sheets as EvidenceSheet[]) : []; return { after: sceneDataOrNull(json.view as GoalReachView, sceneCtx.goal, (json.bank ?? null) as BankView | null, sheets), sheets } },
    onState: (st) => { setSceneState(st); if (st === 'saved') savedRef.current = true; if (st === 'off') savedRef.current = false },
  } : undefined), [v2, sceneCtx, view])
  const afterInput = useRef<(() => void) | null>(null)
  const reloadInput = useCallback((to?: string) => {
    if (!v2) { reload(to); return }
    afterInput.current = () => reload(to)
    setMode('none')
  }, [reload, v2])
  // 넣던 응답지가 이 탭에 남아 있으면(새로 고침) 응답지 칸을 연 채로 시작한다 — 첫 그림 뒤에 본다(서버가 그린 것과 어긋나지 않게)
  useEffect(() => { try { if (readSheetDraft(window.sessionStorage.getItem(SHEET_DRAFT_KEY), view.basis)) { setMode('sheet'); if (workspaceEnabled) selectWorkspace('inputs') } } catch { /* 저장소를 못 쓰는 브라우저 — 되살리지 않을 뿐이다 */ } }, [view.basis, workspaceEnabled, selectWorkspace])
  // 길의 「다음 시험」 빈 네모를 누르면 이 창이 열린다(새 화면만 · 검수 묶음2 ③)
  useEffect(() => {
    if (!v2) return
    const open = () => { if (workspaceEnabled) { fromRoad.current = true; selectWorkspace('inputs') } setMode('sheet') }
    window.addEventListener(OPEN_SHEET_EVENT, open)
    return () => window.removeEventListener(OPEN_SHEET_EVENT, open)
  }, [v2, workspaceEnabled, selectWorkspace])
  const examLabel = useMemo(() => new Map(exams.map((e) => [e.id, e.label])), [exams])
  const rows = [...sessions.map((s) => ({ key: s.id, takenAt: s.takenAt, enteredAt: s.enteredAt, label: examLabel.get(s.examId) ?? s.examId, kind: 'sheet' as const, s, r: null as ScoreRecordView | null })), ...scoreRecords.map((r) => ({ key: r.id, takenAt: r.takenAt, enteredAt: r.enteredAt, label: r.examLabel, kind: 'score' as const, s: null as SessionView | null, r }))].sort((a, b) => Date.parse(a.takenAt) - Date.parse(b.takenAt))
  const lastSheet = [...sessions].sort((a, b) => Date.parse(b.takenAt) - Date.parse(a.takenAt))[0]
  return (
    <section className={`${box} mt-6`} aria-labelledby="rec-h" data-testid="records">
      <h2 id="rec-h" className="text-lg font-semibold">시험 기록</h2>
      <p className="mt-1 text-[var(--t2)]">언제든 넣을 수 있어요. 지난 시험을 나중에 넣어도 실제로 본 날짜 순으로 다시 계산해요. 지도는 여기 넣은 응답지로만 채워져요.</p>
      {rows.length > 0 && (
        <GoalRecordScrollV2><table className="mt-3 w-full text-left" data-testid="record-list">
          <thead><tr className="text-[var(--t2)]"><th className="py-1 pr-3 font-normal">본 날짜</th><th className="pr-3 font-normal">시험</th><th className="pr-3 font-normal">점수</th><th className="pr-3 font-normal">표시</th><th className="font-normal">넣은 날짜</th></tr></thead>
          <tbody>{rows.map(({ key, takenAt, enteredAt, label, s, r }) => (
            <tr key={key} className="border-t border-[var(--bd)] align-top" data-testid="record-row" data-counts={s ? String(s.track === view.basis) : 'score'}>
              <td className="py-2 pr-3">{dayText(takenAt)}</td>
              <td className="pr-3">{label}{s && s.track !== view.basis && <span className="block text-[var(--t2)]" data-testid="reference-note">{BASIS_LABEL[s.track]} 기준의 기록이에요 — 지금 기준({BASIS_LABEL[view.basis]})의 지도에는 넣지 않고 아래에 따로 보여 드려요</span>}{s && s.scope === 'reading' && <span className="block text-[var(--t2)]">독해만 넣음</span>}</td>
              <td className="pr-3">
                {s ? (s.scope === 'full' ? `${s.rawScore ?? '—'}점${s.grade ? ` · ${s.grade}등급` : ''}` : `독해 ${s.readingScore ?? '—'}점`) : `${r!.total !== null ? `${r!.total}점` : '—'}${r!.grade ? ` · ${r!.grade}등급` : ''}`}
                {s && s.scope === 'full' && s.reportRawScore !== null && s.reportRawScore !== s.rawScore && <span role="note" className="block text-[var(--danger,#9C3A30)]" data-testid="score-mismatch">성적표({s.reportRawScore}점)와 채점 결과가 달라요 — 입력한 답을 확인해 주세요</span>}
              </td>
              <td className="pr-3">{s ? (s.marksAsked ? `찍음 ${s.guessed} · 시간이 없어 못 풂 ${s.timedOut}${s.seenBefore ? ` · 전에 풀어 본 문항 ${s.seenBefore}` : ''}` : '찍음 여부 모름') : '점수만'}{s && s.unanswered > 0 && <span className="block text-[var(--t2)]" data-testid="record-unanswered">답이 모자란 채 넣음({s.unanswered}문항)</span>}</td>
              <td className="text-[var(--t2)]">{dayText(enteredAt)}</td>
            </tr>))}</tbody>
        </table></GoalRecordScrollV2>
      )}
      {/* 새 화면: 계획 카드마다 되풀이되던 「찍었는지 표시하지 않은 …」을 이 한 곳으로(계획 카드 까닭에서는 뺀다 · PlanWeeksV2 reasonOf) */}
      {v2 && sessions.some((s) => s.track === view.basis && !s.marksAsked) && <p className="mt-2 break-keep text-[var(--t2)]" data-testid="record-marks-unknown">「찍음 여부 모름」인 시험 결과에는 찍어서 맞힌 문항이 섞였을 수 있어요.</p>}
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" className={btn} onClick={() => setMode(mode === 'sheet' ? 'none' : 'sheet')} aria-expanded={mode === 'sheet'} data-testid="open-sheet">응답지 넣기</button>
        {view.basis === 'kice3' && <button type="button" className={btn} onClick={() => setMode(mode === 'score' ? 'none' : 'score')} aria-expanded={mode === 'score'} data-testid="open-score">점수만 넣기</button>}
      </div>
      {mode === 'sheet' && (v2 ? <GoalFormDialogV2 title="시험 결과 입력" kind="sheet" onClose={closeInput} form="goal-sheet-form" busy={busy && sceneState !== 'saved'} quiet={sceneState !== 'off'} afterUnwindRef={afterInput}><SheetForm inDialog basis={view.basis} exams={exams} busy={busy} run={run} reload={(to) => { savedRef.current = false; reloadInput(to) }} error={error?.at === 'sheet' ? error.says : null} scene={sceneLink} /></GoalFormDialogV2> : <SheetForm basis={view.basis} exams={exams} busy={busy} run={run} reload={reloadInput} error={error?.at === 'sheet' ? error.says : null} />)}
      {mode === 'score' && (v2 ? <GoalFormDialogV2 title="점수만 입력" kind="score" onClose={closeInput} form="goal-score-form" busy={busy} afterUnwindRef={afterInput}><ScoreForm inDialog busy={busy} run={run} reload={reloadInput} error={error?.at === 'score' ? error.says : null} /></GoalFormDialogV2> : <ScoreForm busy={busy} run={run} reload={reloadInput} error={error?.at === 'score' ? error.says : null} />)}
      {view.changes.since && view.changes.cells.length > 0 && (
        <div className="mt-4" data-testid="changes">
          <h3 className="font-semibold">달라진 것 — {dayText(view.changes.since)} 시험 뒤</h3>
          <ul className="mt-1 list-disc pl-5">{view.changes.cells.map((c) => <li key={c.cell}>{cellName(c.cell)}: {STATE_LABEL[c.before]}({c.beforeCount[1]}문항 중 {c.beforeCount[0]}개 맞힘) → {STATE_LABEL[c.after]}({c.afterCount[1]}문항 중 {c.afterCount[0]}개 맞힘)</li>)}</ul>
          <p className="mt-1 text-[var(--t2)]" data-testid="state-pointer">안정 · 흔들림 같은 칸의 상태는 아래 지도에 풀이가 있어요.</p>
        </div>
      )}
      {lastSheet && lastSheet.wrong.length > 0 && (
        <div className="mt-4 border-t border-[var(--bd)] pt-3" data-testid="analyze">
          <h3 className="font-semibold">분석할 문항 — {examLabel.get(lastSheet.examId) ?? lastSheet.examId}에서 틀리거나 찍은 {lastSheet.wrong.length}문항</h3>
          <p className="mt-1 text-[var(--t2)]">기출분석에서 한 문항씩 살펴볼 수 있어요. 그곳은 문제를 푸는 곳이 아니라 분석하는 곳이라, 거기서 한 것은 지도에 넣지 않아요.</p>
          <ul className="mt-2 flex flex-wrap gap-2">{lastSheet.wrong.map((w) => (
            <li key={w.itemId} data-testid="analyze-item">{w.hasItemPage
              ? <Link className={linkBox} href={v2 ? withMapReturn(`/csat/item/${toItemSlug(w.itemId)}?dx=${encodeURIComponent(lastSheet.id)}`, {mapOrigin:'goal',goalCell:w.cell,goalBook:view.lines.find(l=>l.cell===w.cell&&!l.closed)?.product?.id}) : `/csat/item/${toItemSlug(w.itemId)}?dx=${lastSheet.id}`}>{w.no}번{w.mark === 'guess' ? ' · 찍음' : w.mark === 'timeout' ? ' · 시간이 없어 못 풂' : ''}</Link>
              : <span className={`${linkBox} text-[var(--t2)]`} data-testid="analyze-item-none" data-reason={w.noPage ?? 'not_ready'}>{w.no}번 · {NO_PAGE_TEXT[w.noPage ?? 'not_ready']}</span>}</li>))}</ul>
        </div>
      )}
    </section>
  )
}

/** 저장 실패를 저장 단추 바로 위에서 말한다(S53) — 45문항 아래의 단추를 누른 학습자에게 화면 맨 위의 말은 보이지 않는다. 넣은 것은 그대로임을 함께 */
export function SaveFailed({ says, testid }: { says: string; testid: string }) {
  return <p role="alert" className={`${box} mt-4 border-[var(--danger,#9C3A30)]`} data-testid={testid}>{says} {KEPT_SAYS}</p>
}

const SHEET_KINDS_OF: Record<Basis, ExamKind[]> = { kice3: ['suneung', 'mock', 'hak_g3'], g2: ['hak_g2'], g1: ['hak_g1'] }
const MISSING_SAYS: Record<string, string> = { 'sheet-exam': '회차를 골라 주세요', 'sheet-date': '실제로 본 날짜가 빠졌어요' }

/** 저장 장면 연결 — before = 저장 전 길, afterOf = 저장 뒤 다시 읽은 화면 자료 → 새 길(새 화면에서만) */
export interface SheetSceneLink {
  before: GuideSceneData | null
  afterOf: (json: Record<string, unknown>) => { after: GuideSceneData | null; sheets: EvidenceSheet[] }
  /** on = 장면이 서 있음(창의 저장 단추를 숨긴다) · saved = 저장됨(창을 닫으면 지도를 다시 읽는다) */
  onState: (s: 'off' | 'on' | 'saved') => void
}

export function SheetForm({ basis, exams, busy, run, reload, error = null, inDialog = false, scene }: { basis: Basis; exams: ExamOption[]; busy: boolean; run: Run; reload: (to?: string) => void; error?: string | null; inDialog?: boolean; scene?: SheetSceneLink }) {
  const [part, setPart] = useState<'exam' | 'answers' | 'review'>('exam')
  // 저장 전 확인 — blank = 답을 넣지 않은 문항이 있다 · same = 같은 회차 · 같은 날짜의 기록이 이미 있다
  const [ask, setAsk] = useState<null | { kind: 'shift'; read: number; want: number } | { kind: 'blank'; numbers: number[] } | { kind: 'same'; existing: SameSheet[] }>(null)
  useEffect(() => { if (inDialog && (ask || error)) { setPart('review'); requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-testid="sheet-review"]')?.scrollIntoView({ block: 'start' })) } }, [ask, error, inDialog])
  // 넣던 응답지(이 탭에 잠깐 둔 것) — 이 칸은 누른 뒤에만 그려지므로 처음 값으로 바로 읽어도 된다
  const [draft0] = useState<SheetDraft | null>(() => { try { return readSheetDraft(window.sessionStorage.getItem(SHEET_DRAFT_KEY), basis) } catch { return null } })
  const [restored, setRestored] = useState(draft0 !== null)
  const [bulkRead, setBulkRead] = useState<number | null>(draft0?.bulkRead ?? null)
  const [bulkUsed, setBulkUsed] = useState(false)
  // 같은 내용을 다시 보낼 때는 같은 요청 키를 쓴다 — 응답지는 저장됐는데 딸린 정보가 실패했거나 연결이 끊겨 결과를 모를 때, 다시 눌러도 기록이 하나 더 생기지 않고 「이미 넣은 기록」 을 잘못 묻지 않는다(sendSheet)
  const sent = useRef<SentSheet | null>(null)
  const [examId, setExamId] = useState(draft0?.examId ?? '')
  const [scope, setScope] = useState<'full' | 'reading'>(draft0?.scope ?? 'full')
  const [takenAt, setTakenAt] = useState(draft0?.takenAt ?? '')
  const [takenTime, setTakenTime] = useState(draft0?.takenTime ?? '')
  const [choices, setChoices] = useState<Record<number, number | null>>(draft0?.choices ?? {})
  const [marks, setMarks] = useState<Record<number, MarkChoice>>((draft0?.marks ?? {}) as Record<number, MarkChoice>)
  const [seen, setSeen] = useState<Record<number, boolean>>(draft0?.seen ?? {})
  const [marksAsked, setMarksAsked] = useState(draft0?.marksAsked ?? false)
  const [finished, setFinished] = useState<'yes' | 'no' | ''>(draft0?.finished ?? '')
  const [through, setThrough] = useState(draft0?.through ?? '')
  const [reportScore, setReportScore] = useState(draft0?.reportScore ?? '')
  const [reportGrade, setReportGrade] = useState(draft0?.reportGrade ?? '')
  const [bulk, setBulk] = useState('')
  const [bulkNote, setBulkNote] = useState<string | null>(null)
  // 새 화면: 고른 기준에 맞는 회차만, 종류별로(수능 / 모의평가 / 학력평가). 옛 화면은 전처럼 다섯 묶음 전부
  const groups = useMemo(() => (inDialog ? SHEET_KINDS_OF[basis] : (['suneung', 'mock', 'hak_g3', 'hak_g2', 'hak_g1'] as ExamKind[])).map((k) => ({ kind: k, label: inDialog && basis === 'kice3' && k === 'hak_g3' ? '학력평가' : EXAM_KIND_LABEL[k], list: exams.filter((e) => e.kind === k) })).filter((g) => g.list.length > 0), [exams, inDialog, basis])
  // 빠진 값 — 그 칸 옆에 무엇이 빠졌는지(말없이 첫 단계로 돌아가지 않게)
  const [missingField, setMissingField] = useState<Record<string, string>>({})
  // 저장 장면(새 화면) — 저장을 누른 순간부터 점이 화면에 남는다. wrong = 서버 채점, after = 저장 뒤 다시 읽은 길
  const [saving, setSaving] = useState<SaveSceneInput | null>(null)
  const from = scope === 'reading' ? 18 : 1
  // 넣는 동안 이 탭에만 잠깐 둔다(새로 고쳐도 되살리려고) — 서버에는 저장 전까지 아무것도 보내지 않는다. 저장되면 지운다
  useEffect(() => {
    const d: SheetDraft = { basis, examId, scope, takenAt, takenTime, choices, marks, seen, marksAsked, finished, through, reportScore, reportGrade, bulkRead }
    try { if (draftWorthKeeping(d)) window.sessionStorage.setItem(SHEET_DRAFT_KEY, JSON.stringify(d)); else window.sessionStorage.removeItem(SHEET_DRAFT_KEY) } catch { /* 저장소를 못 쓰면 되살리지 않을 뿐이다 */ }
  }, [basis, examId, scope, takenAt, takenTime, choices, marks, seen, marksAsked, finished, through, reportScore, reportGrade, bulkRead])
  const dropDraft = () => { try { window.sessionStorage.removeItem(SHEET_DRAFT_KEY) } catch { /* 없음 */ } }
  const clearAll = () => { setExamId(''); setScope('full'); setTakenAt(''); setTakenTime(''); setChoices({}); setMarks({}); setSeen({}); setMarksAsked(false); setFinished(''); setThrough(''); setReportScore(''); setReportGrade(''); setBulk(''); setBulkNote(null); setBulkRead(null); setAsk(null); setRestored(false); dropDraft() }
  /** 그 문항의 답 묶음으로 초점을 옮긴다 — 고른 답이 있으면 그 단추, 없으면 1번 단추(한 문항에 탭 정지점 하나) */
  const focusRow = (no: number) => { if (no < from || no > 45) return; const focus = () => document.querySelector<HTMLElement>(`[data-sheet-row="${no}"] [tabindex="0"]`)?.focus(); if (inDialog && part !== 'answers') { setPart('answers'); requestAnimationFrame(focus) } else focus() }
  const choose = (no: number, c: number | null) => setChoices((p) => ({ ...p, [no]: c }))
  const toggleMark = (no: number, m: MarkChoice) => setMarks((p) => ({ ...p, [no]: p[no] === m ? 'none' : m }))
  /**
   * 답 묶음의 키보드(S13) — 숫자 1~5 = 그 답을 넣고 다음 문항으로 · ← → = 답을 옮겨 고름 · ↑ ↓ = 문항 옮기기 · 0 · Backspace · Delete = 지움.
   * 표시를 켰으면 G = 찍음 · T = 시간이 없어 못 풂(그 문항에 머문다). 그 밖의 키(Tab 포함)는 건드리지 않는다.
   */
  const onRowKey = (no: number) => (e: KeyboardEvent<HTMLElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const k = e.key, now = choices[no] ?? null
    const done = () => { e.preventDefault() }
    if (k >= '1' && k <= '5') { choose(no, Number(k)); window.requestAnimationFrame(() => focusRow(no < 45 ? no + 1 : no)); return done() }
    if (k === '0' || k === 'Backspace' || k === 'Delete') { choose(no, null); window.requestAnimationFrame(() => focusRow(no)); return done() }
    if (k === 'ArrowDown') { focusRow(no + 1); return done() }
    if (k === 'ArrowUp') { focusRow(no - 1); return done() }
    if (k === 'ArrowRight' || k === 'ArrowLeft') { const next = now === null ? (k === 'ArrowRight' ? 1 : 5) : Math.min(5, Math.max(1, now + (k === 'ArrowRight' ? 1 : -1))); choose(no, next); window.requestAnimationFrame(() => focusRow(no)); return done() }
    if (marksAsked && (k === 'g' || k === 'G')) { toggleMark(no, 'guess'); return done() }
    if (marksAsked && (k === 't' || k === 'T')) { toggleMark(no, 'timeout'); return done() }
  }
  const fillBulk = () => {
    const want = 46 - from, p = parseAnswerString(bulk, want)
    if (p.answers.length > 0) { setBulkUsed(true); setChoices((prev) => { const next = { ...prev }; p.answers.forEach((a, i) => { next[from + i] = a }); return next }) }
    setBulkNote(bulkFillSays(p, want, from))
    setBulkRead(p.read > 0 ? p.read : null)
  }
  const answered = Array.from({ length: 46 - from }, (_, i) => i + from).filter((no) => (choices[no] ?? null) !== null).length
  const metaOf = () => ({ scope, takenTime: takenTime || null, reportRawScore: reportScore === '' ? null : Number(reportScore), reportGrade: reportGrade === '' ? null : Number(reportGrade), solvedThrough: finished === 'yes' ? 45 : finished === 'no' && through !== '' ? Number(through) : null, marksAsked, seenBefore: Object.entries(seen).filter(([no, v]) => v && Number(no) >= from).map(([no]) => Number(no)) })
  const allChoices = () => { const all: Record<number, number | null> = {}; for (let no = 1; no <= 45; no++) all[no] = no >= from ? choices[no] ?? null : null; return all }
  /** 저장 — skip: 이미 물어본 확인은 다시 묻지 않는다 */
  const save = (skip: { blank?: boolean; shift?: boolean } = {}) => run(async () => {
    // 그 시험이 있기 전 날짜는 받지 않는다(서버의 저장 전 확인도 같은 것을 본다)
    const early = tooEarlySays(examId, takenAt, exams.find((x) => x.id === examId)?.label)
    if (early) throw new Error(early)
    // 한꺼번에 넣은 숫자의 수가 문항 수와 다르면 한 칸씩 밀렸을 수 있다 — 저장 전에 한 번 묻는다
    if (bulkMismatch(bulkRead, 46 - from) && !skip.shift) { setAsk({ kind: 'shift', read: bulkRead!, want: 46 - from }); return }
    const blank = blankNumbers(choices, from)
    if (blank.length > 0 && !skip.blank) { setAsk({ kind: 'blank', numbers: blank }); return }
    const all = allChoices()
    const flags: Record<number, string> = {}
    if (marksAsked) for (const [no, m] of Object.entries(marks)) if (m !== 'none' && Number(no) >= from) flags[Number(no)] = m
    // 새 화면: 창이 접히고 점이 남는다 — 서버 응답 전에도(같은 기록 · 실패면 창으로 돌아간다)
    const sceneInput: SaveSceneInput | null = scene ? { nos: Array.from({ length: 46 - from }, (_, i) => i + from), wrong: null, before: scene.before, after: null, sheets: [], seen: Object.entries(seen).filter(([no, v]) => v && Number(no) >= from).map(([no]) => Number(no)) } : null
    if (sceneInput) { setSaving(sceneInput); scene!.onState('on') }
    const back = () => { if (scene) { setSaving(null); scene.onState('off') } }
    let out: Awaited<ReturnType<typeof sendSheet>>
    try { out = await sendSheet((b, url) => post(b, url), sent, { examId, takenAt, choices: all, flags, meta: metaOf() }, uuid) } catch (e) { back(); throw e }
    if (out.kind === 'same') back()
    if (out.kind === 'same') { setAsk({ kind: 'same', existing: out.existing }); return }
    const saved = out.saved
    const answeredAll = Object.values(all).filter((v) => v !== null).length
    track({ name: 'csat_dx_attempt_saved', props: { ready: Boolean(saved.ready), retake: false, answered: answeredAll } })
    const kind = exams.find((x) => x.id === examId)?.kind
    track({ name: 'csat_goal_sheet_saved', props: { basis, scope, answered: answeredAll, marks_asked: marksAsked, bulk_used: bulkUsed, exam_matches_basis: (kind === 'hak_g1' ? 'g1' : kind === 'hak_g2' ? 'g2' : 'kice3') === basis } })
    if (scene && sceneInput) {
      dropDraft()
      // 채점은 저장 응답의 틀린 문항 번호 그대로 — 화면에서 정답을 계산하지 않는다
      const wrong = Array.isArray(saved.wrong) ? (saved.wrong as unknown[]).filter((x): x is number => typeof x === 'number') : []
      setSaving({ ...sceneInput, wrong }); scene.onState('saved')
      // 자리 · 안정 · 「먼저」는 지도를 다시 읽어 그대로 옮긴다. 못 읽으면 채점까지만 그리고 「이 자리 보기」(다시 열기)로
      try {
        const res = await fetch('/api/csat/goal-reach', { cache: 'no-store' })
        const json = (await res.json().catch(() => ({}))) as Record<string, unknown>
        if (res.ok && json.view) { const a = scene.afterOf(json); setSaving({ ...sceneInput, wrong, after: a.after, sheets: a.sheets }) }
      } catch { /* 장면은 채점까지 — 끝 화면(다시 연 지도)은 같다 */ }
      return
    }
    dropDraft()
    reload('rec-h')
  }, 'sheet')
  /** 넣어 둔 기록은 그대로 두고 딸린 정보(끝까지 풀었는지 · 표시를 물었는지 · 성적표 점수 · 전에 풀어 본 문항)만 다시 저장한다. 답은 바꾸지 않는다 */
  const fixMeta = (sessionId: string) => run(async () => { await post({ action: 'record_meta', sessionId, ...metaOf() }); dropDraft(); reload('rec-h') }, 'sheet')
  const submit = (e: FormEvent) => { e.preventDefault(); if (inDialog && part !== 'review') { setPart('review'); return } setAsk(null); void save() }
  return (<>
    {saving && <SheetSaveScene input={saving} onOpen={() => reload('evidence-path-h')} />}
    <form hidden={saving !== null} id={inDialog ? 'goal-sheet-form' : undefined} onSubmit={submit} onInvalidCapture={inDialog ? e => { e.preventDefault(); setPart('exam'); const el = e.target as HTMLElement; const key = el.getAttribute('data-testid') ?? ''; setMissingField((p) => ({ ...p, [key]: MISSING_SAYS[key] ?? '빠진 값이 있어요' })); requestAnimationFrame(() => el.focus()) } : undefined} className="mt-4 border-t border-[var(--bd)] pt-4" data-testid="sheet-form">
      {inDialog && <nav className={journey.workspaceNav} aria-label="시험 결과 입력 순서">{(['exam', 'answers', 'review'] as const).map((p, i) => <button key={p} type="button" aria-current={part === p ? 'step' : undefined} onClick={() => setPart(p)} data-testid={`sheet-part-${p}`}>{i + 1}. {p === 'exam' ? '시험 정보' : p === 'answers' ? '고른 답' : '저장 전 확인'}</button>)}</nav>}
      {restored && <p role="status" className="mb-3 rounded-md border border-[var(--bd)] p-3" data-testid="sheet-restored">넣던 응답지를 되살렸어요. 아직 저장된 것이 아니에요 — 이 브라우저에만 잠깐 두었던 것이에요. <button type="button" className={`${btn} ml-2`} onClick={clearAll} data-testid="sheet-restored-clear">비우고 새로 넣기</button></p>}
      <GoalInputPartV2 enabled={inDialog} shown={part === 'exam'}>
      <p className="text-[var(--t2)]" data-testid="sheet-scope-note">정답과 문항 정보가 있는 수능 · 모의평가 · 학력평가만 응답지로 넣을 수 있어요. {basis === 'kice3' ? '목록에 없는 회차와 사설 모의고사는 「점수만 넣기」 로 넣어 주세요.' : `목록에 없는 회차와 사설 모의고사는 ${BASIS_LABEL[basis]} 기준에서는 넣을 수 없어요.`}</p>
      <div className="mt-3 flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1"><span>회차</span>
          <select className={field} value={examId} onChange={(e) => { setExamId(e.target.value); setMissingField((p) => ({ ...p, 'sheet-exam': '' })) }} required aria-describedby={missingField['sheet-exam'] ? 'sheet-exam-missing' : undefined} data-testid="sheet-exam"><option value="">고르기</option>{groups.map((g) => <optgroup key={g.kind} label={g.label}>{g.list.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</optgroup>)}</select>
          {missingField['sheet-exam'] && <span id="sheet-exam-missing" role="alert" className="text-sm text-[var(--danger,#9C3A30)]" data-testid="sheet-exam-missing">{missingField['sheet-exam']}</span>}</label>
        <label className="flex flex-col gap-1"><span>실제로 본 날짜</span><input className={field} type="date" value={takenAt} onChange={(e) => { setTakenAt(e.target.value); setMissingField((p) => ({ ...p, 'sheet-date': '' })) }} required aria-describedby={missingField['sheet-date'] ? 'sheet-date-missing' : undefined} data-testid="sheet-date" />
          {missingField['sheet-date'] && <span id="sheet-date-missing" role="alert" className="text-sm text-[var(--danger,#9C3A30)]" data-testid="sheet-date-missing">{missingField['sheet-date']}</span>}</label>
        <label className="flex flex-col gap-1"><span>본 시각(선택)</span><input className={field} type="time" value={takenTime} onChange={(e) => setTakenTime(e.target.value)} data-testid="sheet-time" /></label>
        <label className="flex flex-col gap-1"><span>성적표 원점수(선택)</span><input className={`${field} w-24`} type="number" min="0" max="100" value={reportScore} onChange={(e) => setReportScore(e.target.value)} data-testid="sheet-report-score" /></label>
        <label className="flex flex-col gap-1"><span>성적표 등급(선택)</span><input className={`${field} w-20`} type="number" min="1" max="9" value={reportGrade} onChange={(e) => setReportGrade(e.target.value)} /></label>
      </div>
      <fieldset className="mt-4">
        <legend>어디까지 넣나요?</legend>
        <div className="mt-1 flex flex-wrap items-center gap-4">
          <label className="flex min-h-[44px] items-center gap-2"><input type="radio" name="scope" checked={scope === 'full'} onChange={() => setScope('full')} data-testid="sheet-scope-full" /> 전체(듣기 1~17 + 독해 18~45)</label>
          <label className="flex min-h-[44px] items-center gap-2"><input type="radio" name="scope" checked={scope === 'reading'} onChange={() => setScope('reading')} data-testid="sheet-scope-reading" /> 독해만(18~45)</label>
        </div>
        {scope === 'reading' && <p className="text-[var(--t2)]">독해만 넣으면 듣기 칸과 총점 · 등급은 계산하지 않아요.</p>}
      </fieldset>
      <fieldset className="mt-3">
        <legend>끝까지 풀었나요?</legend>
        <div className="mt-1 flex flex-wrap items-center gap-4">
          <label className="flex min-h-[44px] items-center gap-2"><input type="radio" name="finished" checked={finished === 'yes'} onChange={() => setFinished('yes')} data-testid="sheet-finished-yes" /> 끝까지 풀었어요</label>
          <label className="flex min-h-[44px] items-center gap-2"><input type="radio" name="finished" checked={finished === 'no'} onChange={() => setFinished('no')} data-testid="sheet-finished-no" /> 다 못 풀었어요</label>
          {finished === 'no' && <label className="flex items-center gap-2">몇 번까지 풀었나요 <input className={`${field} w-20`} type="number" min="0" max="45" value={through} onChange={(e) => setThrough(e.target.value)} data-testid="sheet-through" /></label>}
        </div>
      </fieldset>
      <div className="mt-3 flex flex-wrap items-center gap-x-4" data-lecture-target="sheet:guess">
        <label className="flex min-h-[44px] items-center gap-2"><input type="checkbox" checked={marksAsked} onChange={(e) => setMarksAsked(e.target.checked)} data-testid="sheet-marks" /> 찍은 문항 · 시간이 없어 못 푼 문항을 표시할게요(선택)</label>
        {/* 길 강의 L2(새 화면) — 「찍음」 표시 옆 글자 단추 */}
        {scene && <GuideLecturePlayer lecture={lectureL2()} present={['sheet:guess']} testid="lecture-l2" />}
      </div>
      <p className="text-[var(--t2)]">찍어서 맞힌 문항은 맞힌 것으로 세지 않아요. 표시하지 않으면 「찍음 여부 모름」 으로 남아요. 문항별 풀이 시간은 묻지 않아요.</p>
      {inDialog && <button type="button" className={`${btnMain} mt-3`} onClick={() => setPart('answers')}>고른 답 넣기 →</button>}
      </GoalInputPartV2><GoalInputPartV2 enabled={inDialog} shown={part === 'answers'}>
      <div className="mt-4 border-t border-[var(--bd)] pt-3" data-testid="sheet-bulk-box">
        <label className="flex flex-col gap-1" htmlFor="sheet-bulk"><span>한꺼번에 넣기(선택) — {from}번부터 차례로, 답을 숫자로 이어 적거나 붙여 넣어요</span></label>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <input id="sheet-bulk" className={`${field} min-w-[20rem] flex-1 tabular-nums`} inputMode="numeric" autoComplete="off" value={bulk} onChange={(e) => { setBulk(e.target.value); setBulkNote(null) }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); fillBulk() } }} aria-describedby="sheet-bulk-help" data-testid="sheet-bulk" />
          <button type="button" className={btn} onClick={fillBulk} data-testid="sheet-bulk-fill">아래 칸에 채우기</button>
        </div>
        <p id="sheet-bulk-help" className="mt-1 text-[var(--t2)]">예: 3 1 4 5 2 … 답을 적지 않은 문항은 0 으로 자리를 채워요. 채운 뒤 아래에서 하나씩 고칠 수 있어요.</p>
        {bulkNote && <p role="status" className="mt-1" data-testid="sheet-bulk-note">{bulkNote}</p>}
        {/* LONG_B 후속(응답지 입력 편의) — 답을 다 넣었으면 45줄 아래의 「응답지 저장」 으로 바로 간다(내려가며 고칠 수도 있다) */}
        {answered === 46 - from && <button type="button" className={`${btn} mt-2`} onClick={() => { const b = document.getElementById('sheet-save'); b?.scrollIntoView({ block: 'center' }); b?.focus() }} data-testid="sheet-go-save">답을 다 넣었어요 — 저장하러 가기</button>}
      </div>
      <p id="sheet-keys" className="mt-3 text-[var(--t2)]" data-testid="sheet-keys">키보드로 넣기: 문항에서 숫자 1~5 를 누르면 답이 들어가고 다음 문항으로 넘어가요. ↑ ↓ 로 문항을 옮기고, 0 이나 Backspace 로 지워요.{marksAsked ? ' 표시는 G(찍음) · T(시간이 없어 못 풂)를 누르거나 문항 옆에서 골라요.' : ''}</p>
      {/* 새 화면: 답을 넣을 때마다 속 빈 점 하나(아직 맞고 틀림은 모른다) — 저장하면 이 점들이 그대로 장면으로 간다 */}
      {scene && !saving && (
        <div className={sheetSave.inputStrip} aria-hidden="true" data-testid="sheet-strip" data-on={answered}>
          {Array.from({ length: 46 - from }, (_, i) => i + from).map((no) => (choices[no] ?? null) !== null
            ? <motion.span key={no} layoutId={`sheet-dot-${no}`} className={sheetSave.dot} />
            : <span key={no} className={sheetSave.slot} data-on="false" />)}
        </div>)}
      {scene && answered === 46 - from && <p className="font-semibold" data-testid="sheet-strip-done">{46 - from}개 다 넣었어요</p>}
      <p className="mt-1" role="status" data-testid="sheet-progress">{46 - from}문항 중 {answered}문항에 답을 넣었어요.</p>
      <div className="mt-2 grid grid-cols-1 gap-x-8 gap-y-1 md:grid-cols-2" role="group" aria-label="고른 답" aria-describedby="sheet-keys">
        {Array.from({ length: 46 - from }, (_, i) => i + from).map((no) => (
          <div key={no} className="flex flex-wrap items-center gap-2 border-b border-[var(--bd)] py-1" data-testid={`sheet-row-${no}`}>
            <span className="w-8 text-right tabular-nums" aria-hidden="true">{no}</span>
            <span role="radiogroup" aria-label={`${no}번 고른 답`} className="flex gap-1" data-sheet-row={no} onKeyDown={onRowKey(no)}>
              {[1, 2, 3, 4, 5].map((c) => (
                <button key={c} type="button" role="radio" aria-checked={choices[no] === c} tabIndex={choices[no] === c || ((choices[no] ?? null) === null && c === 1) ? 0 : -1} onClick={() => setChoices((p) => ({ ...p, [no]: p[no] === c ? null : c }))}
                  className={`h-11 w-11 rounded-md border border-[var(--bd)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] ${choices[no] === c ? 'bg-[var(--p)] font-semibold text-[var(--on-p,#fff)]' : ''}`} data-testid={`sheet-${no}-${c}`}>{c}</button>))}
            </span>
            {marksAsked && (
              <select aria-label={`${no}번 표시`} className={`${field} px-2`} value={marks[no] ?? 'none'} onChange={(e) => setMarks((p) => ({ ...p, [no]: e.target.value as MarkChoice }))} data-testid={`sheet-mark-${no}`}>
                <option value="none">표시 없음</option><option value="guess">찍음</option><option value="timeout">시간이 없어 못 풂</option>
              </select>)}
            <label className="flex min-h-[44px] items-center gap-1 text-[var(--t2)]"><input type="checkbox" className="h-5 w-5" checked={seen[no] ?? false} onChange={(e) => setSeen((p) => ({ ...p, [no]: e.target.checked }))} aria-label={`${no}번 전에 풀어 봄`} data-testid={`sheet-seen-${no}`} /> 전에 풀어 봄</label>
          </div>))}
      </div>
      {inDialog && <button type="button" className={`${btnMain} mt-3`} onClick={() => setPart('review')}>저장 전에 답 대조하기 →</button>}
      </GoalInputPartV2><GoalInputPartV2 enabled={inDialog} shown={part === 'review'}>
      <div className="mt-4 border-t border-[var(--bd)] pt-3" data-testid="sheet-review" aria-labelledby="sheet-review-h">
        <h3 id="sheet-review-h" className="font-semibold">넣은 답 다시 보기 — 다섯 문항씩</h3>
        <p className="text-[var(--t2)]">종이의 답과 다섯 개씩 견줘 보세요. 한 자리가 밀리면 그 뒤가 모두 어긋나요. 「–」 는 답을 넣지 않은 문항이에요.</p>
        <ol className="mt-1 grid grid-cols-2 gap-x-6 gap-y-1 md:grid-cols-3">{reviewGroups(choices, from).map((g) => (
          <li key={g.from} className="flex gap-2 tabular-nums" data-testid="sheet-review-group" data-from={g.from} data-blank={g.blank}><span className="w-16 text-[var(--t2)]">{g.from}~{g.to}번</span><span className="font-semibold tracking-wider">{g.text}</span></li>))}</ol>
      </div>
      {ask?.kind === 'shift' && (
        <div role={inDialog ? "alert" : "alertdialog"} aria-labelledby="sheet-shift-h" className={`${box} mt-4`} data-testid="sheet-shift" data-read={ask.read} data-want={ask.want}>
          <h3 id="sheet-shift-h" className="font-semibold">한꺼번에 넣은 숫자가 {ask.read}개예요 — 문항은 {ask.want}개예요</h3>
          <p className="mt-1">{SHIFT_ASK} 위 「넣은 답 다시 보기」 에서 종이의 답과 다섯 개씩 견줘 보세요.{ask.read < ask.want ? ' 이대로 저장하면 「답이 모자란 채 넣음」 으로 남아요.' : ''}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={btnMain} disabled={busy} onClick={() => { setAsk(null); window.requestAnimationFrame(() => focusRow(from)) }} data-testid="sheet-shift-back">돌아가서 확인</button>
            <button type="button" className={btn} disabled={busy} onClick={() => { setAsk(null); void save({ shift: true }) }} data-testid="sheet-shift-save">확인했어요 — 이대로 저장</button>
          </div>
        </div>)}
      {ask?.kind === 'blank' && (
        <div role={inDialog ? "alert" : "alertdialog"} aria-labelledby="sheet-blank-h" className={`${box} mt-4`} data-testid="sheet-blank">
          <h3 id="sheet-blank-h" className="font-semibold">답을 넣지 않은 문항 {ask.numbers.length}개 — 이대로 저장할까요?</h3>
          <p className="mt-1">{ask.numbers.join(' · ')}번. 답을 넣지 않은 문항은 틀린 것으로 세요. 빠뜨린 것이면 돌아가서 넣어 주세요.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={btn} disabled={busy} onClick={() => { const first = ask.numbers[0]; setAsk(null); window.requestAnimationFrame(() => focusRow(first)) }} data-testid="sheet-blank-back">돌아가서 넣기</button>
            <button type="button" className={btnMain} disabled={busy} onClick={() => { setAsk(null); void save({ blank: true, shift: true }) }} data-testid="sheet-blank-save">이대로 저장</button>
          </div>
        </div>)}
      {ask?.kind === 'same' && (
        <div role={inDialog ? "alert" : "alertdialog"} aria-labelledby="sheet-same-h" className={`${box} mt-4`} data-testid="sheet-same" data-differing={ask.existing[0].differing}>
          <h3 id="sheet-same-h" className="font-semibold">이미 넣은 기록이에요 — 고칠까요?</h3>
          <p className="mt-1">이 시험을 같은 날짜에 본 기록이 이미 있어요({dayText(ask.existing[0].enteredAt)}에 넣음). 새로 하나 더 만들지 않았어요.{' '}
            {ask.existing[0].differing === 0 ? '넣어 둔 답과 지금 넣은 답이 같아요.' : `넣어 둔 답과 지금 넣은 답이 ${ask.existing[0].differing}문항 달라요 — 여기서는 넣어 둔 답을 바꾸지 않아요.`}</p>
          <p className="mt-1 text-[var(--t2)]">같은 시험을 다른 날 다시 본 것이라면 위의 「실제로 본 날짜」 를 그날로 바꿔 저장해 주세요 — 따로 들어가요.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={btnMain} disabled={busy} onClick={() => { const id = ask.existing[0].sessionId; setAsk(null); void fixMeta(id) }} data-testid="sheet-same-fix">넣어 둔 기록의 딸린 정보만 고치기</button>
            <button type="button" className={btn} disabled={busy} onClick={() => setAsk(null)} data-testid="sheet-same-cancel">그만두기</button>
          </div>
          <p className="mt-1 text-[var(--t2)]">딸린 정보 = 끝까지 풀었는지 · 찍음 표시를 했는지 · 성적표 점수 · 전에 풀어 본 문항.</p>
        </div>)}
      {error && <SaveFailed says={error} testid="sheet-error" />}
      </GoalInputPartV2>{!inDialog && <button type="submit" id="sheet-save" className={`${btnMain} mt-4`} disabled={busy} data-testid="sheet-save">응답지 저장</button>}
    </form>
  </>)
}

export function ScoreForm({ busy, run, reload, error = null, inDialog = false }: { busy: boolean; run: Run; reload: (to?: string) => void; error?: string | null; inDialog?: boolean }) {
  const [f, setF] = useState(() => {
    const empty = { examLabel: '', takenAt: '', listening: '', reading: '', total: '', grade: '' }
    if (!inDialog || typeof window === 'undefined') return empty
    try { const saved = JSON.parse(sessionStorage.getItem('csat-goal-score-draft') || 'null'); return saved && Object.keys(empty).every(k => typeof saved[k] === 'string') ? saved as typeof empty : empty } catch { return empty }
  })
  useEffect(() => { if (inDialog) { try { sessionStorage.setItem('csat-goal-score-draft', JSON.stringify(f)) } catch { /* A denied browser store does not prevent saving. */ } } }, [f, inDialog])
  // 같은 내용이면 같은 요청 키(S53) — 연결이 끊겨 결과를 모른 채 다시 눌러도 점수 기록이 두 번 들어가지 않는다(서버가 키로 한 번만 저장)
  const sent = useRef<{ sig: string; key: string } | null>(null)
  const n = (v: string) => (v === '' ? null : Number(v))
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }))
  return (
    <form id={inDialog ? 'goal-score-form' : undefined} className="mt-4 border-t border-[var(--bd)] pt-4" data-testid="score-form" onSubmit={(e) => { e.preventDefault(); void run(async () => { await post({ action: 'score_record', clientKey: keyFor(sent, JSON.stringify(f), uuid), examLabel: f.examLabel, takenAt: f.takenAt, listening: n(f.listening), reading: n(f.reading), total: n(f.total), grade: n(f.grade) }); if (inDialog) { try { sessionStorage.removeItem('csat-goal-score-draft') } catch { /* No draft store. */ } } reload('rec-h') }, 'score') }}>
      <p className="text-[var(--t2)]">답을 모르거나 목록에 없는 시험(사설 모의고사 포함)은 점수만 넣어요. 점수는 「가장 최근 실제 시험」 에만 쓰이고 지도는 채워지지 않아요. 듣기와 독해를 나눠 넣으면 더 정확해요.</p>
      <div className="mt-3 flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1"><span>시험 이름</span><input className={field} value={f.examLabel} onChange={set('examLabel')} maxLength={60} required placeholder="예: 10월 학력평가" data-testid="score-label" /></label>
        <label className="flex flex-col gap-1"><span>실제로 본 날짜</span><input className={field} type="date" value={f.takenAt} onChange={set('takenAt')} required data-testid="score-date" /></label>
        <label className="flex flex-col gap-1"><span>듣기(37점)</span><input className={`${field} w-24`} type="number" min="0" max="37" value={f.listening} onChange={set('listening')} data-testid="score-listening" /></label>
        <label className="flex flex-col gap-1"><span>독해(63점)</span><input className={`${field} w-24`} type="number" min="0" max="63" value={f.reading} onChange={set('reading')} data-testid="score-reading" /></label>
        <label className="flex flex-col gap-1"><span>총점</span><input className={`${field} w-24`} type="number" min="0" max="100" value={f.total} onChange={set('total')} data-testid="score-total" /></label>
        <label className="flex flex-col gap-1"><span>등급</span><input className={`${field} w-20`} type="number" min="1" max="9" value={f.grade} onChange={set('grade')} data-testid="score-grade" /></label>
        {!inDialog && <button type="submit" className={btnMain} disabled={busy} data-testid="score-save">점수 저장</button>}
      </div>
      {error && <SaveFailed says={error} testid="score-error" />}
      {inDialog && <section className={`${box} mt-4`} aria-label="점수 저장 전 확인"><h3 className="font-semibold">저장 전 확인</h3><p className="mt-2">{f.examLabel || '시험 이름을 입력해 주세요'} · {f.takenAt || '본 날짜를 입력해 주세요'}</p><p>입력한 총점 {f.total || '—'}점 · 등급 {f.grade || '—'}{f.listening !== '' || f.reading !== '' ? ` · 듣기 ${f.listening || '—'} / 독해 ${f.reading || '—'}` : ''}</p><p className="mt-2 text-[var(--t2)]">점수 기록으로 저장돼요. 문항별 정오와 지도의 실력 상태는 응답지로 확인해요.</p></section>}
    </form>
  )
}

function Recommend({ view }: { view: GoalReachView }) {
  if (view.recommend.length === 0) return <p className="mt-2 text-[var(--t2)]" data-testid="recommend-none">추천할 회차가 남아 있지 않아요. 다음 실제 시험({view.basis === 'kice3' ? '모의평가 · 학력평가' : BASIS_LABEL[view.basis]})의 응답지를 넣어 주세요.</p>
  return (
    <div className="mt-3" data-testid="recommend">
      <h3 className="font-semibold">풀 회차 추천 — 아직 응답지를 넣지 않은 회차</h3>
      <ol className="mt-1 list-decimal pl-6">{view.recommend.map((r) => <li key={r.examId} data-testid="recommend-exam" data-exam={r.examId}>{r.label} <span className="text-[var(--t2)]">— {r.why.join(' · ')}</span></li>)}</ol>
      <p className="mt-1 text-[var(--t2)]">종이나 문제집으로 풀고, 위 「응답지 넣기」 에 답을 넣어 주세요. 전체가 어려우면 독해만 넣어도 돼요. {view.basis === 'kice3' ? '수능 · 모의평가 · 고3 학력평가를 먼저, 최근 학년도부터 골랐어요.' : `${BASIS_LABEL[view.basis]} 가운데 골랐어요.`}</p>
    </div>
  )
}

function Current({ view, goal }: { view: GoalReachView; goal: GoalView | null }) {
  const t = view.targetScore
  const targetGrade = view.gap?.targetGrade ?? goal?.targetGrade ?? null
  // 전망 계산값은 그대로 — 전망 규칙이 말하지 못하는 경우(채울 칸 0 인데 점수 미달 · 계획 뒤 응답지 없음 · 남은 주 2주 미만)만 화면이 바꿔 말한다
  const says = outlookSays(view, targetGrade)
  const above = view.stage === 'ready' ? aboveTargetSays(view, targetGrade) : null
  const scoreMet = scoreMetCellsLeftSays(view, targetGrade)
  return (
    <section className={`${box} mt-6`} aria-labelledby="cur-h" data-testid="current">
      <h2 id="cur-h" className="text-lg font-semibold">지금과 목표</h2>
      <dl className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">
        <div><dt className="text-[var(--t2)]">가장 최근 실제 시험</dt><dd data-testid="current-grade">{view.current.takenAt ? `${dayText(view.current.takenAt)} · ${view.current.score !== null ? `${view.current.score}점` : '점수 없음'}${view.current.grade ? ` · ${view.current.grade}등급` : ''}` : '전체(듣기 + 독해)를 넣은 시험 기록이 아직 없어요'}</dd></div>
        <div><dt className="text-[var(--t2)]">목표</dt><dd>{BASIS_LABEL[view.basis]} {goal?.targetGrade}등급 · {goal?.targetDate ? dayText(`${goal.targetDate}T12:00:00+09:00`) : ''}까지 · 주 {goal?.weeklyMinutes != null ? Math.round((goal.weeklyMinutes / 60) * 10) / 10 : '—'}시간{t ? ` · 독해 ${t.readingP25}~${t.readingP75}점 · 듣기 ${t.listeningP25}~${t.listeningP75}점 대` : ''}</dd></div>
      </dl>
      {above && <p className="mt-2" data-testid="above-target">{above}</p>}
      {scoreMet && <p className="mt-2" data-testid="score-met-cells-left">{scoreMet}</p>}
      {(() => { const say = unjudgeableSays(view, cellName); return say ? <p className="mt-2" data-testid="unjudgeable-cells">{say}</p> : null })()}
      {(() => { const say = reachSkippedSays(view, cellName); return say ? <p className="mt-2 break-keep" data-testid="reach-skipped-cells">{say}</p> : null })()}
      <p className="mt-2 text-[var(--t2)]">등급은 실제 시험 점수로만 말해요. 아래 칸의 상태는 등급이 아니라 그 유형 · 난도에서 맞힌 개수예요.</p>
      {view.outlook && says && (
        <div className="mt-3 border-t border-[var(--bd)] pt-3" data-testid="outlook" data-level={view.outlook.level} {...(says.why ? { 'data-says': says.why } : {})}>
          <h3 className="font-semibold" data-testid="outlook-title">계획 진행 — {!view.planFrozen && view.outlook.level === 'on_track' ? OUTLOOK_NOT_STARTED : says.why && view.outlook.level === 'on_track' ? OUTLOOK_CHECK_FIRST : OUTLOOK_LABEL[view.outlook.level]}</h3>
          <ul className="mt-1 list-disc pl-5">{says.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
          {says.levers.length > 0 && <p className="mt-1">바꿀 수 있는 것: {says.levers.join(' · ')}</p>}
          <p className="mt-1 text-[var(--t2)]">진행과 배분을 규칙으로 본 것이에요. 점수 예측이 아니에요.</p>
        </div>)}
      {view.stage === 'ready' && view.reached.cellsMet && <p className="mt-3" data-testid="reached" data-score-met={String(view.reached.scoreMet)} data-confirm={view.reached.confirm}>{view.reached.scoreMet ? (view.reached.confirm === 'tentative' ? REACH_TENTATIVE_SAYS : view.reached.scoreRule === 'three_in_row' ? THREE_IN_ROW_SAYS : view.reached.scoreRule === 'two_in_row' ? TWO_IN_ROW_SAYS : '목표에 닿았어요 — 목표 등급의 필요 칸이 모두 안정이고 실제 시험 점수도 목표 등급이에요.') : '목표 등급에 필요한 칸(필요 칸)은 모두 안정이에요. 실제 시험 점수로 확인해요 — 점수가 안 나오면 시간 배분과 긴 글을 살펴볼 수 있어요(긴 글은 아직 확인할 방법이 없어요).'}</p>}
      {view.stage === 'ready' && view.reached.cellsMet && <p className="mt-1 text-[var(--t2)]" data-testid="state-pointer">안정 · 흔들림 같은 칸의 상태는 아래 지도에 풀이가 있어요.</p>}
      {(() => { const say = reachedCellsLeftSays(view); return say ? <p className="mt-1 break-keep" data-testid="reached-cells-left">{say}</p> : null })()}
      {view.anchors.length > 0 && <p className="mt-3 text-[var(--t2)]" data-testid="anchors">점검에 쓰는 시험: {view.anchors.map((a) => { const m = `${Number(a.month.slice(5))}월`; return `${a.month.slice(0, 4)}년 ${a.label.startsWith(m) ? a.label : `${m} ${a.label}`}` }).join(' · ')} — 시험을 보면 응답지를 넣어 주세요. 가장 확실한 근거예요.</p>}
    </section>
  )
}

/** 평가원 기출이 0~1문항뿐인 칸(대상 밖 · B_EMPTY_CELLS_20261121 §1 · §2) — 판정은 그대로, 지도에서 「왜 채울 칸이 아닌지」 만 말한다 */
export const RARE_CELLS: Record<Basis, readonly CellId[]> = { kice3: ['R5-D2', 'R5-D3', 'R1-D3', 'R6-D4', 'E2-D3'], g1: ['E2-D3'], g2: ['E2-D3'] }
const GRADES_ALL: Grade[] = [1, 2, 3, 4, 5, 6, 7, 8, 9]
/** 어느 등급의 여유 판에도 없는 칸 — 응답지에서 틀려도 채울 칸 · 계획 줄이 되지 않는다 */
export const outsideTables = (basis: Basis): Set<CellId> => { const inAny = new Set<CellId>(GRADES_ALL.flatMap((g) => marginCells(g, basis))); return new Set(TASKS.flatMap((t) => ([1, 2, 3, 4] as Level[]).map((l) => `${t.id}-D${l}` as CellId)).filter((c) => !inAny.has(c))) }
/** 지도 칸 아래 한 줄 — 응답지에 문항이 있고 안정이 아닌데 채울 칸이 아닌 「대상 밖」 칸만 */
export function outsideCellSays(cell: CellId, basis: Basis, st: Pick<CellStatus, 'n' | 'state'>): string | null {
  if (st.n === 0 || st.state === 'stable' || !outsideTables(basis).has(cell)) return null
  return RARE_CELLS[basis]?.includes(cell) ? '평가원 기출이 0~1문항뿐인 칸이라 채울 칸 · 계획에 넣지 않아요.' : '어느 등급의 필요 칸에도 없어 채울 칸 · 계획에 넣지 않아요.'
}

const emptyStatus = (cell: CellId): CellStatus => ({ cell, ...parseCell(cell)!, n: 0, correct: 0, rate: null, state: 'insufficient', guessed: 0, guessedCorrect: 0, timedOut: 0, marksUnknown: 0, records: 0 })
/** 유형 × 난도 표 — idPrefix 로 수능 기준 지도(cell-)와 학년별 지도(g1-cell- · g2-cell-)의 칸을 가른다 */
function CellGrid({ map, tasks, need, idPrefix, basis }: { map: CellMap; tasks: typeof TASKS; need: Set<CellId>; idPrefix: string; basis?: Basis }) {
  return (
    <div className="mt-3 overflow-x-auto [contain:paint]" tabIndex={0} role="region" aria-label="지도 표(유형 × 난도) — 좁은 화면에서는 표 안에서 가로로 움직여 볼 수 있어요">
      <table className="w-full min-w-[640px] text-left">
        <thead><tr className="text-[var(--t2)]"><th scope="col" className="py-1 pr-3 font-normal">유형</th>{[1, 2, 3, 4].map((l) => <th key={l} scope="col" className="pr-3 font-normal">난도 {l}단계</th>)}</tr></thead>
        <tbody>{tasks.map((t) => (
          <tr key={t.id} className="border-t border-[var(--bd)] align-top">
            <th scope="row" className="py-2 pr-3 font-normal"><span className="font-semibold">{t.name}</span><span className="block text-[var(--t2)]">{t.section === 'listening' ? '듣기' : '독해'}</span></th>
            {([1, 2, 3, 4] as Level[]).map((l) => { const cell = `${t.id}-D${l}` as CellId; const st = map.cells[cell] ?? emptyStatus(cell); return (
              <td key={l} className="py-2 pr-3" data-testid={`${idPrefix}${cell}`} data-state={st.state} data-n={st.n} data-correct={st.correct}>
                <span aria-hidden="true">{STATE_MARK[st.state]} </span><span className={st.state === 'stable' ? 'font-semibold' : ''}>{STATE_LABEL[st.state]}</span>
                <span className="block tabular-nums">{countText(st)}</span>
                {st.guessedCorrect > 0 && <span className="block text-[var(--t2)]">찍어서 맞힌 {st.guessedCorrect}개는 빼고 셌어요</span>}
                {st.n > 0 && st.marksUnknown === st.n && <span className="block text-[var(--t2)]">찍음 여부 모름</span>}
                {need.has(cell) && st.n > 0 && st.n < MIN_ITEMS && <span className="block text-[var(--t2)]">3문항이 되면 판단할 수 있어요</span>}
                {need.has(cell) && <span className="block text-[var(--active-ink,#7E5A1B)]">채울 칸</span>}
                {(() => { const say = basis && !need.has(cell) ? outsideCellSays(cell, basis, st) : null; return say ? <span className="block text-[var(--t2)]" data-testid={`${idPrefix}${cell}-outside`}>{say}</span> : null })()}
              </td>) })}
          </tr>))}</tbody>
      </table>
    </div>
  )
}
/** 학력평가 듣기 한 덩어리 칸 — 과제를 가르지 못해 「듣기」 하나로 센다. 평가원 듣기 세 유형 칸과 섞지 않는다 */
function HakListening({ lump, testid }: { lump: LumpStatus; testid: string }) {
  return (
    <p className="mt-3 border-t border-[var(--bd)] pt-3" data-testid={testid} data-state={lump.state} data-n={lump.n} data-correct={lump.correct}>
      <span className="font-semibold">학력평가 듣기</span> <span className="text-[var(--t2)]">(유형 구분 없이 한 덩어리 · 응답지 {lump.records}회)</span> — <span aria-hidden="true">{STATE_MARK[lump.state]} </span>{STATE_LABEL[lump.state]} · <span className="tabular-nums">{countText(lump)}</span>
      {lump.guessedCorrect > 0 && <span className="text-[var(--t2)]"> · 찍어서 맞힌 {lump.guessedCorrect}개는 빼고 셌어요</span>}
      <span className="block text-[var(--t2)]">학력평가 듣기는 이 기준에서 유형을 나누지 않고 한 덩어리로 봐서, 위 듣기 세 유형 칸에 넣지 않았어요.</span>
    </p>
  )
}

function MapTable({ view, sessions = [], exams = [] }: { view: GoalReachView; sessions?: SessionView[]; exams?: ExamOption[] }) {
  const need = new Set(view.gap?.order.map((g) => g.cell) ?? [])
  return (
    <section className={`${box} mt-6`} aria-labelledby="map-h" data-testid="cell-map">
      <h2 id="map-h" className="text-lg font-semibold">지도 — 유형 × 난도</h2>
      <p className="mt-1 text-[var(--t2)]">실제로 본 날짜 기준 {view.map.window.rule === 'exams' ? '최근 3회' : '최근 8주'}의 응답지 {view.map.window.records}회로 계산했어요{view.map.window.history ? `(그 이전 ${view.map.window.history}회는 계산에 넣지 않았어요)` : ''}. 칸의 상태는 넷이에요: 안정 = 4문항에 3문항꼴(75%) 이상 맞힘, 흔들림 = 절반 이상, 비어 있음 = 절반 미만, 자료 부족 = 넣은 문항이 3개 미만. 한 회에는 칸마다 1~3문항뿐이라 2~3회가 쌓여야 판단할 수 있어요.</p>
      <p className="mt-1 text-[var(--t2)]" data-testid="level-note">난도는 그 시험을 본 사람들의 오답률로 나눈 네 단계예요. 1단계가 가장 쉬워요.</p>
      <CellGrid map={view.map} tasks={tasksOf(view.basis)} need={need} idPrefix="cell-" basis={view.basis} />
      {view.noLevel > 0 && <p className="mt-2 text-[var(--t2)]" data-testid="no-level-note">난도 정보가 없는 {view.noLevel}문항은 세지 않았어요.</p>}
      {view.basis !== 'kice3' && <p className="mt-2 text-[var(--t2)]" data-testid="hak-listening-note">듣기는 이 기준에서 유형을 나누지 않고 한 덩어리로 봐요. 난도 단계는 그 회차 응시자 통계로 붙였고, 통계가 없는 회차의 듣기는 세지 않아요.</p>}
      {view.hakListening && <HakListening lump={view.hakListening} testid="hak-listening" />}
      <ListeningEmpty view={view} sessions={sessions} exams={exams} />
    </section>
  )
}

/** 「분석할 문항」 링크를 못 낼 때의 까닭(작업 F · R-1) */
const NO_PAGE_TEXT: Record<NoItemPage, string> = { listening: '듣기 문항은 아직 기출분석에 없어요', chart: '도표 문항은 분석을 준비 중이에요', not_ready: '이 문항은 분석을 준비 중이에요', hak_closed: '학력평가 문항 화면은 아직 열지 않았어요' }
/**
 * 듣기 칸이 모두 0문항일 때 — 무엇을 넣으면 채워지는지 말한다(작업 F · R-3). 까닭이 기록에 있을 때만 그린다:
 * 독해만 넣은 응답지(듣기 1~17번을 세지 않는다) · 난도 정보(응시자 통계)가 없어 듣기를 세지 않은 회차. 칸 상태 · 계산은 그대로다.
 */
function ListeningEmpty({ view, sessions, exams }: { view: GoalReachView; sessions: SessionView[]; exams: ExamOption[] }) {
  const listening = Object.values(view.map.cells).filter((c) => c.task.startsWith('L'))
  if (listening.some((c) => c.n > 0) || (view.hakListening?.n ?? 0) > 0) return null
  const mine = sessions.filter((s) => s.track === view.basis)
  const readingOnly = mine.filter((s) => s.scope === 'reading').length
  const label = new Map(exams.map((e) => [e.id, e.label]))
  const noStats = [...new Set(mine.filter((s) => s.scope === 'full' && (s.listeningUncounted ?? 0) > 0).map((s) => label.get(s.examId) ?? s.examId))]
  if (readingOnly === 0 && noStats.length === 0) return null
  return (
    <div className="mt-3 border-t border-[var(--bd)] pt-3" role="note" data-testid="listening-empty" data-reading-only={readingOnly} data-no-stats={noStats.length}>
      <p className="font-semibold">듣기 칸이 비어 있는 까닭</p>
      <ul className="mt-1 list-disc pl-5">
        {readingOnly > 0 && <li data-testid="listening-empty-reading">독해만 넣은 응답지 {readingOnly}회는 듣기(1~17번)를 세지 않아요. 위 「응답지 넣기」 에서 범위를 「전체(듣기 1~17번 + 독해)」 로 넣으면 듣기 칸이 채워져요.</li>}
        {noStats.length > 0 && <li data-testid="listening-empty-nostats">{noStats.join(' · ')} — 이 회차는 듣기 문항의 난도 정보(응시자 통계)가 없어 듣기를 칸에 세지 않아요. 난도 정보가 있는 다른 회차의 응답지를 넣으면 채워져요.</li>}
      </ul>
    </div>
  )
}

const READING_TASKS = TASKS.filter((t) => t.section === 'reading')
/** 다른 기준의 지도 — 그 기준의 응답지로 칸 상태만 보여 준다. 지금 기준의 지도 · 채울 칸 · 계획과 섞지 않는다. 전에 골랐던 기준이면 「지난 기준 기록」 */
function OtherBasis({ t }: { t: GradeTrackView }) {
  const id = `track-${t.track}`
  return (
    <section className={`${box} mt-6`} aria-labelledby={`${id}-h`} data-testid={id} data-past={String(t.past)}>
      <h2 id={`${id}-h`} className="text-lg font-semibold">{BASIS_LABEL[t.track]} 기준 지도<span className="font-normal text-[var(--t2)]"> · {t.past ? '전에 골랐던 기준의 기록' : '다른 기준의 기록'}</span></h2>
      <p className="mt-1 text-[var(--t2)]" data-testid={`${id}-note`}>{BASIS_LABEL[t.track]} 기준의 응답지 {t.map.window.records}회로 계산했어요{t.map.window.history ? `(그 이전 ${t.map.window.history}회는 계산에 넣지 않았어요)` : ''}. 지금 기준의 지도와 이어 붙이지 않고 따로 둬요 — 난도 단계가 그 시험 응시자 안에서의 단계라 같은 단계끼리 견줄 수 없어요. 이 기준으로 목표와 계획을 보려면 위에서 기준을 바꿔요.{t.noLevel > 0 ? ` 난도 정보가 없는 ${t.noLevel}문항은 세지 않았어요.` : ''}</p>
      <CellGrid map={t.map} tasks={t.track === 'kice3' ? TASKS : READING_TASKS} need={new Set()} idPrefix={`${t.track}-cell-`} />
      {t.listening && <HakListening lump={t.listening} testid={`${id}-listening`} />}
    </section>
  )
}

function GapList({ view, bank, checksAvailable, busy, onStart, onSkip }: { view: GoalReachView; bank: BankView | null; checksAvailable: boolean; busy: boolean; onStart: (tool: LiveTool, cell: CellId) => void; onSkip: (cell: CellId) => void }) {
  if (!view.gap) return null
  const guide = new Map(view.guidance.map((g) => [g.cell, g]))
  // B-W26 — 도달 판단에서 뺀 칸 · (도달했을 때) 도달 판단 밖의 칸을 칸마다 밝힌다(표시만)
  const skipped = new Set<CellId>(view.gap.reachSkipped ?? view.gap.unjudgeable ?? [])
  const judgedCells = new Set<CellId>(exactCells(view.gap.targetGrade, view.basis))
  const reachMark = (cell: CellId): string | null => skipped.has(cell) ? '도달 판단에서 뺀 칸 — 지금 응답지에 이 칸 문항이 적어 목표 도달을 판단할 때 세지 않았어요.'
    : view.stage === 'ready' && view.reached.cellsMet && !judgedCells.has(cell) ? '도달 판단 밖의 칸 — 꼭 필요한 칸이 아니라 넉넉히 잡은 필요 칸이에요. 도달 표시와 따로 채워요.' : null
  return (
    <section className={`${box} mt-6`} aria-labelledby="gap-h" data-testid="gap">
      <h2 id="gap-h" className="text-lg font-semibold">채울 칸 — 목표 등급의 필요 칸에서 내 안정 칸을 뺀 것</h2>
      {view.map.window.records === 1 && view.gap.order.some((g) => g.kind === 'confirm') && <p className="mt-1" role="note" data-testid="gap-first-sheet">응답지 한 장으로는 대부분 확인할 칸이에요 — 두세 장을 넣으면 약한 칸이 가려져요.</p>}
      {view.gap.order.length === 0 ? <GapNone view={view} /> : view.gap.steps.map((step) => (
        <div key={step.grade} className="mt-3" data-testid={`gap-step-${step.grade}`}>
          <h3 className="font-semibold">{view.gap!.steps.length > 1 ? `중간 목표 ${step.grade}등급` : `${step.grade}등급`} — 필요 칸 {step.marginTotal}개 중 {step.marginStable}개 안정</h3>
          {step.unstableOutside.length > 0 && <p className="mt-1 text-[var(--t2)]" data-testid="unstable-outside">기준표를 만든 자료에 따라 필요 칸에 들어오기도 한 칸: {step.unstableOutside.map(cellName).join(', ')} — 지금 기준표에는 없어서 채울 칸으로 세지 않았어요.</p>}
          {step.toFill.length === 0 ? <p className="mt-1 text-[var(--t2)]" data-testid="gap-step-empty">{step.marginStable < step.marginTotal ? '이 등급에 필요한 칸은 앞 단계에 모두 들어 있어요.' : '이 등급의 칸은 모두 안정이에요.'}</p> : (
            <ol className="mt-1 list-decimal pl-6">{step.toFill.map((g) => { const gd = guide.get(g.cell); return (
              <li key={g.cell} className="mt-2" data-kind={g.kind} data-testid="gap-cell" data-cell={g.cell}>
                <span className="font-semibold">{g.kind === 'weak' ? '약한 칸' : '확인할 칸'}</span> · {cellName(g.cell)} — {STATE_LABEL[g.status.state]} · {countText(g.status)} <span className="text-[var(--t2)]">(회당 약 {g.pointsPerExam}점{g.overHalf ? ' · 절반 이상 맞히는 중' : ''})</span>
                {g.kind === 'confirm' && <span className="block text-[var(--t2)]" data-testid="confirm-cell" data-cell={g.cell}>{g.status.state === 'stable_few' ? `맞히고 있지만 문항이 ${g.status.n}개뿐이에요 — 5문항이 모이면 안정인지 확인돼요.` : '응답지에서 이 칸 문항이 아직 3개가 안 돼요 — 다음 응답지에서 확인될 칸이에요.'} 약한 칸 뒤에 두었어요.</span>}
                {(() => { const m = reachMark(g.cell); return m ? <span className="block break-keep text-[var(--t2)]" data-testid="gap-reach-mark" data-cell={g.cell}>{m}</span> : null })()}
                {bank?.aux?.[g.cell] && <span className="block break-keep text-[var(--t2)]" role="note" data-testid={`bank-aux-${g.cell}`}>{bankAuxSays(bank.aux[g.cell])}</span>}
                {g.unstable && <span className="block text-[var(--t2)]" data-testid="unstable-cell" data-cell={g.cell}>이 칸은 기준이 아직 불안정해요 — 기준표를 만든 자료에 따라 필요 칸에 들어왔다 나갔다 했어요.</span>}
                {gd && (
                  <dl className="mt-1 grid grid-cols-1 gap-x-6 gap-y-1 border-l-2 border-[var(--bd)] pl-3 md:grid-cols-[10rem_1fr]" data-testid="guidance" data-lacking={String(gd.lacking)}>
                    <dt className="text-[var(--t2)]">응답지에서 보이는 것</dt>
                    <dd>{gd.lacking ? <span data-testid="guidance-lacking">아직 판단할 자료가 부족해요 — 응답지에서 보이는 것이 아직 없어요. {gd.accumulate}</span> : <><ul className="list-disc pl-5" data-testid="guidance-facts">{gd.facts.map((f) => <li key={f}>{f}</li>)}</ul><span className="text-[var(--t2)]">{gd.accumulate}. 위는 응답지에서 센 사실이고, 왜 그런지는 아직 말할 수 없어요.</span></>}</dd>
                    {(gd.itemExplanations.length > 0 || view.explain.status === 'error') && (<>
                      <dt className="text-[var(--t2)]">문항별 설명</dt>
                      <dd data-testid="item-explanations">{view.explain.status === 'error' ? <span role="status">기출분석에서 따라가 본 기록을 지금 불러오지 못했어요.</span> : (<>
                        <ul className="list-disc pl-5">{gd.itemExplanations.map((e) => <li key={`${e.dxSession}-${e.itemRef}`} data-testid="item-explanation" data-item={e.itemRef}>{e.no}번 — 이 문항에서는 {e.says.join(' · ')}</li>)}</ul>
                        <span className="text-[var(--t2)]">기출분석에서 따라가 본 문항에서 확인된 것이에요. 문항 하나의 사실이라, 다른 문항에서도 그런지는 아직 말할 수 없어요. 기출분석의 확인 문항은 사람이 아니라 AI 검수만 거쳤어요.</span>
                      </>)}</dd>
                    </>)}
                    <dt className="text-[var(--t2)]">방법</dt><dd>{gd.basicMethod}</dd>
                    <dt className="text-[var(--t2)]">교재</dt><dd data-testid="guidance-textbook">{bank?.failed && !view.lines.some((l) => l.cell === g.cell && !l.closed && l.product) ? <span data-testid="gap-bank-failed">{BANK_FAILED_SHORT}</span> : <PGapTextbook basis={view.basis} cell={g.cell} offers={bank?.offers[g.cell] ?? []} mix={bank?.mix?.[g.cell] ?? null} rule={ruleOf(view, bank)} pick={view.lines.find((l) => l.cell === g.cell && !l.closed)?.product ?? null} />}</dd>
                    {offersShortCheck(gd) && (<><dt className="text-[var(--t2)]">짧은 확인(5~10분 · 시험 아님)</dt><dd><PShortCheck cell={g.cell} live={checksAvailable} busy={busy} onStart={onStart} onSkip={onSkip} /></dd></>)}
                  </dl>)}
              </li>) })}</ol>)}
        </div>))}
      <dl className="mt-3 break-keep text-[var(--t2)]" data-testid="gap-terms">
        <div><dt className="inline font-semibold">약한 칸</dt> <dd className="inline">— 응답지에서 틀리고 있는 칸(흔들림 · 비어 있음).</dd></div>
        <div><dt className="inline font-semibold">확인할 칸</dt> <dd className="inline">— 문항이 모자라 아직 판단하지 못한 칸(자료 부족 · 안정(문항 적음)).</dd></div>
        <div><dt className="inline font-semibold">문항 적음</dt> <dd className="inline">— 맞히고 있지만 이 칸 문항이 {STABLE_MIN_ITEMS}개가 안 돼 안정이라고 굳히지 않은 상태.</dd></div>
        <div><dt className="inline font-semibold">주기</dt> <dd className="inline">— 한 칸을 {BASELINE.weeksPerCell}주 동안 연습한 뒤 점검으로 확인하는 한 바퀴.</dd></div>
        <div><dt className="inline font-semibold">배분</dt> <dd className="inline">— 주간 시간 안에서 주마다 어느 칸을 할지 나눈 것.</dd></div>
        <div><dt className="inline font-semibold">기준표</dt> <dd className="inline">— 등급별로 어느 칸이 필요한지 정한 표.</dd></div>
        <div><dt className="inline font-semibold">이웃 유형</dt> <dd className="inline">— 같은 과제에서 난도가 한 단계 쉽거나 어려운 유형.</dd></div>
        <div><dt className="inline font-semibold">기초를 매일 조금씩</dt> <dd className="inline">— 칸과 따로 하루 {BASELINE.dailyBasicsMinutes}분씩 어휘 · 문장을 다지는 계획 줄.</dd></div>
      </dl>
      <p className="mt-3 text-[var(--t2)]">순서: 다음 등급에 필요한 칸 먼저 → 약한 칸(흔들림 · 비어 있음) 먼저 · 확인할 칸(자료 부족 · 안정(문항 적음)) 뒤 → 배점이 큰 유형 먼저 → 이미 절반 이상 맞히는 칸 먼저. 필요 칸은 「{BASIS_TABLE[view.basis]}」 에서 나왔어요 — {view.basis === 'kice3' ? '등급별 응시자 통계에 맞춘 모형의 값' : '학력평가의 등급 비율로 만든 값'}이고 실제 학습자로 확인된 것이 아니에요.</p>
    </section>
  )
}

function Plan({ view, hasPlan: hadPlan, busy, error = null, basicsMethods, bank, onSave, onDone, onRebuild, onKeep }: { view: GoalReachView; hasPlan: boolean; busy: boolean; error?: string | null; basicsMethods: BasicsMethod[]; bank: BankView | null; onSave: (choices: PlanChoice[], dailyBasics: boolean) => void; onDone: (cell: CellId, done: boolean) => void; onRebuild: () => void; onKeep: () => void }) {
  const v2 = useContext(PlainContext)
  const hasPlan = hadPlan || view.planFrozen
  // 굳은 계획에서 주기가 끝난 줄은 지난 주의 기록으로만 남는다 — 고치는 표에는 열려 있는 줄만 둔다
  const lines = view.lines.filter((l) => !l.closed)
  const [draft, setDraft] = useState<Record<string, PlanDraftLine>>(() => Object.fromEntries(view.lines.map((l) => [l.cell, { method: l.method, itemsPerWeek: l.itemsPerWeek, included: l.included, product: l.product ?? null }])))
  const offers = bank?.offers ?? {}
  const rule = ruleOf(view, bank)
  const anyBank = lines.some((l) => (offers[l.cell]?.length ?? 0) > 0 || l.product)
  // 짧은 확인에서 방법을 골랐으면 기초 줄이 켜진 채로 시작한다(아직 저장한 계획이 없을 때도)
  const [basics, setBasics] = useState((view.alloc ? view.alloc.basicsMinutes > 0 : false) || (!hadPlan && !view.planFrozen && basicsMethods.length > 0))
  if (!view.alloc || (lines.length === 0 && !view.planChange && view.alloc.weeks.every((w) => w.cells.length === 0))) return null
  const a = view.alloc
  const choices = (): PlanChoice[] => lines.map((l, i) => { const d = draft[l.cell] ?? { method: l.method, itemsPerWeek: l.itemsPerWeek, included: l.included, product: l.product ?? null }; return { cell: l.cell, method: d.method, itemsPerWeek: d.itemsPerWeek, included: d.included, priority: i, ...(d.product ? { product: d.product } : {}) } })
  return (
    <section className={`${box} mt-6`} aria-labelledby="plan-h" data-testid="plan">
      <h2 id="plan-h" className="text-lg font-semibold">계획</h2>
      {bank?.failed ? <p className="mt-3" data-testid="week-bank-failed">이번 주에 할 교재 꼭지는 교재를 다시 불러오면 보여요 — 위의 「교재 다시 불러오기」 를 눌러요.</p> : bank?.week ? <PWeekTasks tasks={bank.week} offers={bank.offers} /> : <PWeekPaused view={view} lessons={bank?.lessons ?? {}} />}
      {/* 계획 표 머리(R12 · 17:35 ⑤) — 한 문단에 몰던 네 사실을 짧은 줄로 나눈다(말은 그대로) */}
      <ul className="mt-1 list-disc pl-5 text-[var(--t2)]" data-testid="plan-head">
        <li>분량은 예측이 아니라 계획을 짜려고 정한 시작값이에요 — 한 칸에 주당 {BASELINE.itemsPerWeek}문항 · {BASELINE.weeksPerCell}주 뒤 점검에서 시작해요.</li>
        <li>연습은 앱 밖에서 해요.{anyBank ? ' 교재를 놓은 줄은 그 교재의 꼭지를 앱에서 풀어요.' : ''}</li>
        <li>방법과 분량은 바꿀 수 있고, 고른 대로 계획해요.</li>
        {hasPlan && <li>저장한 계획은 내가 고치기 전에는 바뀌지 않아요 — 응답지를 넣거나 주가 바뀌어도 그대로예요.</li>}
      </ul>
      {view.planChange && (
        <div role="status" className="mt-3 rounded-md border border-[var(--bd)] p-3" data-testid="plan-change">
          <h3 className="font-semibold">{view.planChange.added.length + view.planChange.removed.length > 0 ? '채울 칸이 바뀌었어요' : '목표가 바뀌었어요'} — 계획을 고칠까요?</h3>
          <ul className="mt-1 list-disc pl-5">
            {view.planChange.added.length > 0 && <li data-testid="plan-change-added">계획에 없는 채울 칸: {view.planChange.added.map(cellName).join(', ')}</li>}
            {view.planChange.removed.length > 0 && <li data-testid="plan-change-removed">계획에 있지만 지금은 안정인 칸: {view.planChange.removed.map(cellName).join(', ')}</li>}
            {view.planChange.goalChanged && <li>목표를 바꿨어요</li>}
          </ul>
          <p className="mt-1 text-[var(--t2)]">고르기 전에는 계획이 바뀌지 않아요. 고치면 이번 주부터 다시 배분하고, 지난 주의 계획과 한 것 표시는 그대로 남아요.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={btnMain} disabled={busy} onClick={onRebuild} data-testid="plan-rebuild">{view.planChange.added.length + view.planChange.removed.length > 0 ? '바뀐 칸에 맞춰 고치기' : '바뀐 목표에 맞춰 고치기'}</button>
            <button type="button" className={btn} disabled={busy} onClick={onKeep} data-testid="plan-keep">지금 계획 그대로</button>
          </div>
        </div>)}
      {lines.length > 0 && <div className="mt-3 overflow-x-auto [contain:paint]" tabIndex={0} role="region" aria-label="계획 표 — 좁은 화면에서는 표 안에서 가로로 움직여 볼 수 있어요" data-testid="plan-table-box"><table className="w-full min-w-[600px] text-left">
        <thead><tr className="text-[var(--t2)]"><th scope="col" className="py-1 pr-3 font-normal">넣기</th><th scope="col" className="pr-3 font-normal">채울 칸</th><th scope="col" className="pr-3 font-normal">방법</th><th scope="col" className="pr-3 font-normal">자료</th><th scope="col" className="pr-3 font-normal">주당 문항</th><th scope="col" className="font-normal">확인</th></tr></thead>
        <tbody>{lines.map((l) => { const d = draft[l.cell] ?? { method: l.method, itemsPerWeek: l.itemsPerWeek, included: l.included, product: l.product ?? null }; const set = (p: Partial<typeof d>) => setDraft((prev) => ({ ...prev, [l.cell]: { ...d, ...p } })); return (
          <tr key={l.cell} className="border-t border-[var(--bd)] align-top" data-testid="plan-line" data-cell={l.cell}>
            <td data-label={v2 ? '계획에 넣기' : undefined} className="py-2 pr-3">{v2 ? <label className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center"><input type="checkbox" className="h-5 w-5" aria-label={`${cellName(l.cell)} 계획에 넣기`} checked={d.included} onChange={(e) => set({ included: e.target.checked })} data-testid={`plan-include-${l.cell}`} /></label> : <input type="checkbox" className="h-5 w-5" aria-label={`${cellName(l.cell)} 계획에 넣기`} checked={d.included} onChange={(e) => set({ included: e.target.checked })} data-testid={`plan-include-${l.cell}`} />}</td>
            <td data-label={v2 ? '채울 자리' : undefined} className="pr-3">{cellName(l.cell)}{isListening(l.cell) && <span className="block text-[var(--t2)]" data-testid="listening-note">듣기 — 앱 밖에서 연습해요. 빼도 돼요.</span>}{a.unplaced.includes(l.cell) && <span className="block text-[var(--danger,#9C3A30)]">지금 시간으로는 배분하지 못했어요</span>}</td>
            <td data-label={v2 ? '연습 방법' : undefined} className="pr-3"><select aria-label={`${cellName(l.cell)} 방법`} className={field} value={d.method} onChange={(e) => set({ method: e.target.value as MethodId })} data-testid={`plan-method-${l.cell}`}>{methodsForCell(l.cell).map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select><span className="block text-[var(--t2)]">{methodOf(d.method).how}</span></td>
            <td data-label={v2 ? '교재·자료' : undefined} className="pr-3">{(() => { const kept = d.product ? view.editions?.find((n) => n.kind === 'kept' && n.cell === l.cell && n.productId === d.product!.id) : undefined; if (!kept || kept.kind !== 'kept') return null; const nextTitle = kept.next ? (offers[l.cell] ?? []).find((o) => o.id === kept.next)?.title ?? null : null; return <span className="mb-1 block text-[var(--t2)] break-keep" data-testid={`plan-edition-kept-${l.cell}`} data-next={kept.next ?? ''}>{editionKeptPlanSays(nextTitle, d.product?.title ?? null)}</span> })()}{(offers[l.cell]?.length ?? 0) > 0 || d.product ? <PMaterial view={view} cell={l.cell} offers={offers[l.cell] ?? []} pick={d.product} itemsPerWeek={d.itemsPerWeek} basis={view.basis} rule={rule} onPick={(product) => set({ product })} /> : <span data-testid={`plan-no-offer-${l.cell}`}>{bank?.failed && !isListening(l.cell) ? BANK_FAILED_SHORT : isListening(l.cell) ? '듣기 교재는 아직 없어요 — 앱 밖에서 연습해요.' : v2 ? (() => { const nb = noBookNext(view.basis, l.cell, []); return <>{nb.says}{nb.kind === 'past' && <Link className={`${linkBox} mt-1 w-fit font-semibold`} href={nb.href} data-testid={`plan-no-offer-past-${l.cell}`}>{nb.cta}</Link>}</> })() : noOfferSays(l.cell, d.itemsPerWeek, rule, view.basis)}{bank?.mix?.[l.cell] ? <span className="block text-[var(--t2)]" data-testid={`cell-mix-${l.cell}`}>{bank.mix[l.cell]}</span> : null}</span>}</td>
            <td data-label={v2 ? '주간 분량' : undefined} className="pr-3">{d.product ? <PLessonsPerWeek cell={l.cell} pick={d.product} onPick={(product) => set({ product })} /> : <input aria-label={`${cellName(l.cell)} 주당 문항 수`} className={`${field} w-20`} type="number" min="1" max="40" value={d.itemsPerWeek} onChange={(e) => set({ itemsPerWeek: Math.max(1, Math.min(40, Number(e.target.value) || 1)) })} data-testid={`plan-amount-${l.cell}`} />}</td>
            <td data-label={v2 ? '다음 확인' : undefined}>2주 뒤 점검 — 그 사이 넣은 응답지로</td>
          </tr>) })}</tbody>
      </table></div>}
      <label className="mt-3 flex min-h-[44px] items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={basics} onChange={(e) => setBasics(e.target.checked)} data-testid="plan-basics" /> 기초를 매일 조금씩(어휘 · 문장) — 하루 {BASELINE.dailyBasicsMinutes}분{basicsMethods.length > 0 && <span className="ml-1" data-testid="plan-basics-method">· 고른 방법: {basicsMethods.map((m) => m.label).join(' · ')}</span>}</label>
      <p className="text-[var(--t2)]" data-testid="plan-basics-note">켜면 주간 시간에서 하루 {BASELINE.dailyBasicsMinutes}분씩을 먼저 떼어 두고, 남은 시간으로 칸을 배분해요.</p>
      <button type="button" className={`${btnMain} mt-2`} disabled={busy} onClick={() => onSave(choices(), basics)} data-testid="plan-save">{hasPlan ? '고친 계획 저장' : '이 계획으로 시작'}</button>
      {error && <SaveFailed says={error} testid="plan-error" />}

      <div className="mt-4 border-t border-[var(--bd)] pt-3" data-testid="allocation" data-coverage={a.coverage}>
        <h3 className="font-semibold">주차 배분(주마다 어느 칸을 할지 나눈 것) — 목표일까지 {a.weeksAvailable}주 · 주 {Math.round((a.weeklyMinutes / 60) * 10) / 10}시간</h3>
        {a.coverage < 1 && (
          <div role="status" className="mt-2 rounded-md border border-[var(--danger,#9C3A30)] p-3" data-testid="shortfall">
            <p>지금 시간으로는 계획한 칸의 {Math.round(a.coverage * 100)}%까지 배분돼요({a.placed.length + a.unplaced.length}칸 중 {a.placed.length}칸).</p>
            <ul className="mt-1 list-disc pl-5">
              {periodTooShort(view) && <li data-testid="shortfall-period">{PERIOD_SHORT_SAYS}</li>}
              {a.options.needWeeklyMinutes !== null && !periodTooShort(view) && <li>주간 시간을 약 {Math.ceil((a.options.needWeeklyMinutes / 60) * 10) / 10}시간으로 늘리기</li>}
              {a.options.needWeeks !== null && <li>목표일을 약 {a.options.needWeeks}주 뒤로 늦추기</li>}
              {a.options.canLowerTarget && <li>목표 등급을 한 등급 바꾸기</li>}
              <li>계획에 넣은 칸 줄이기 — 위 표에서 칸을 빼거나 주당 문항 수를 줄이기</li>
            </ul>
          </div>)}
        {/* 새 화면: 주 문단 대신 주 띠(숫자 셋 · 누르면 자리 이름) — 굳은 계획이면 위 「주마다 할 것」 띠와 겹쳐 여기서는 숨긴다 */}
        {a.weeks.length > 0 && v2 && !view.planFrozen && <WeekStrip view={view} weeks={a.weeks.filter((w) => w.cells.length > 0)} now={view.progress?.week ?? null} />}
        {a.weeks.length > 0 && !v2 && (
          <ol className="mt-2 grid grid-cols-1 gap-1 md:grid-cols-2">{a.weeks.filter((w) => w.cells.length > 0).map((w) => (
            <li key={w.week} data-testid="week" data-week={w.week} data-cells={w.cells.join(' ')} className="border-b border-[var(--bd)] py-1">{w.week}주차({monthDay(w.startsOn)}부터){view.progress && w.week < view.progress.week ? ' · 지난 주' : ''}: {w.cells.map(cellName).join(', ')} <span className="text-[var(--t2)]">· {w.minutes}분{w.checkDue.length ? ` · 점검 ${w.checkDue.length}칸` : ''}</span></li>))}</ol>)}
        {hasPlan && view.progress && view.progress.cells.length > 0 && (
          <fieldset className="mt-3" data-testid="progress">
            <legend className="font-semibold">이번 주({view.progress.week}주차) 한 것 표시 — {view.progress.planned}칸 중 {view.progress.done}칸</legend>
            <div className="mt-1 flex flex-col">{view.progress.cells.map((c) => c.lessons ? (
              <p key={c.cell} className="flex min-h-[44px] items-center gap-2" data-testid={`lessons-${c.cell}`} data-done={c.lessons.done} data-planned={c.lessons.planned}>{cellName(c.cell)} — 교재 {c.lessons.planned}꼭지 중 {c.lessons.done}꼭지 마침</p>
            ) : (
              <label key={c.cell} className="flex min-h-[44px] items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={c.done} disabled={busy} onChange={(e) => onDone(c.cell, e.target.checked)} data-testid={`done-${c.cell}`} /> {cellName(c.cell)}</label>))}</div>
            <p className="text-[var(--t2)]" data-testid="progress-how">이번 주에 그 칸을 앱 밖에서 연습했으면 표시해요. 교재 줄은 꼭지를 마치면 저절로 세요. 표시는 진행을 보는 데만 써요. 칸의 상태는 응답지를 넣어야 바뀌어요.</p>
          </fieldset>)}
        {hasPlan && view.replan.length > 0 && <PReplan view={view} />}
      </div>
    </section>
  )
}

type PlanDraftLine = { method: MethodId; itemsPerWeek: number; included: boolean; product: ProductPick | null }
/** 교재 한 줄의 꼬리표 — 사실만(유형 · 문항 수 · 지문 수준 · 주 4꼭지면 걸리는 주). 기간은 학습자가 넣지 않고 보여 주기만 한다 */
const offerFacts = (o: CellOffer) => `${[...new Set(o.itemTypes)].map(typeLabel).join(' · ')} · ${lessonsOf(o)}꼭지 ${itemsOf(o)}문항(꼭지당 ${o.itemsPerLesson}문항 · 약 ${o.lessonMinutes}분) · ${PASSAGE_BAND_LABEL[o.passageBand]} · 주 4꼭지면 약 ${weeksAtBase(o)}주`
/** 계획에 놓인 교재의 붙는 꼴을 짧게(굳은 계획이 그때 저장한 값 · 옛 줄은 없다) */
/** 계획에 넣은 교재 줄 — 그 교재가 지금 보이는 교재 가운데 있으면 칸 카드와 같은 판정(같은 유형이면 난도)으로 말한다 */
function pickFitShort(pick: ProductPick, offers: CellOffer[], cell: CellId, rule: TypeRule | null): string {
  const o = offers.find((x) => x.id === pick.id)
  return (o && neighborKindSays({ ...o, fit: pick.fit ?? o.fit }, cell, rule)) || FIT_SHORT[pick.fit ?? 'exact']
}
const FIT_SHORT: Record<Fit, string> = { exact: '이 칸에 맞춘 것으로 추정한 교재', easier: '같은 과제의 한 단계 쉬운 유형 교재', harder: '같은 과제의 한 단계 어려운 유형 교재', mixed: '이 칸 유형과 한 단계 이웃 유형이 섞인 교재' }

/**
 * 계획 줄의 「자료」 — 규칙 B(S37 · v5-canon-1.12): 정확히 닿는 교재 먼저 · 없을 때만 한 단계 이웃을 밝혀서 · 셋까지 보이고 나머지는 「더 보기」.
 * 교재마다 붙는 꼴의 말(fitSays)을 곁에 둔다. 한 칸에 한 번에 한 권.
 */
/** 교재 맞춤의 유형 평균표(v5-canon-1.15 · S48) — 서버가 기준별 표를 썼다고 알리면(bank.byBasis) 같은 표로 말한다. 아니면 null(평가원 평균 · 지금 그대로) */
const ruleOf = (view: GoalReachView, bank: BankView | null): TypeRule | null => (bank?.byBasis ? { basis: view.basis, byBasis: true } : null)
function Material({ cell, offers, pick, onPick, itemsPerWeek = BASELINE.itemsPerWeek, basis, rule = null, view }: { cell: CellId; offers: CellOffer[]; pick: ProductPick | null; onPick: (p: ProductPick | null) => void; itemsPerWeek?: number; basis?: Basis; rule?: TypeRule | null; view?: GoalReachView }) {
  const v2 = useContext(PlainContext)
  const edition = basis ? newEditionSays(basis, cell, offers.filter((o) => o.fit === 'exact' || o.finished)) : null
  const [all, setAll] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const closeChooser = useCallback(() => setChoosing(false), [])
  const shown = all ? offers : offers.slice(0, OFFERS_SHOWN)
  if (v2 && view) return <div data-testid={`plan-material-${cell}`} data-material={pick ? 'bank_product' : 'past_items'}><p>{pick ? bookTitle(pick.title) : '앱 밖에서 기출 연습'}</p><button type="button" className={`${btn} mt-2`} onClick={() => setChoosing(true)} data-testid={`plan-book-choose-${cell}`}>{pick ? '교재 바꾸기' : '교재 선택'}</button>{pick && <button type="button" className={`${btn} mt-2 ml-2`} onClick={() => onPick(null)}>교재 빼기</button>}{choosing && <GoalBookDialogV2 cell={cell} view={view} bank={{ offers: { [cell]: offers }, lessons: {}, week: null, ...(rule?.byBasis ? { byBasis: true } : {}) }} draftPick={pick} planOnly busy={false} onClose={closeChooser} onPick={async (_, offer) => { onPick({ id: offer.id, title: offer.title, lessonsPerWeek: pick?.lessonsPerWeek ?? LESSONS_PER_WEEK.base, fit: offer.fit }); closeChooser() }} />}</div>
  return (
    <div data-testid={`plan-material-${cell}`} data-material={pick ? 'bank_product' : 'past_items'}>
      <p>{pick ? `교재: ${pick.title}` : v2 && basis && noExactBook(offers) ? noBookNext(basis, cell, offers).says : '앱 밖에서(기출)'}</p>
      {pick && !offers.some((o) => o.id === pick.id) && (<>
        {pick.fit && <p className="text-[var(--t2)]" data-testid="bank-pick-fit" data-fit={pick.fit}>{pickFitShort(pick, offers, cell, rule)}예요. AI 검수만 거쳤어요.</p>}
        <button type="button" className={`${btn} mt-1`} onClick={() => onPick(null)} aria-label={`${cellName(cell)}에서 교재 「${pick.title}」 빼기`} data-testid={`plan-product-remove-${cell}`}>교재 빼기</button>
      </>)}
      {shown.map((o) => (
        <div key={o.id} className="mt-2" data-testid="bank-offer" data-product={o.id} data-fit={o.fit} data-finished={String(o.finished)} data-next={String(o.next)}>
          {v2 ? (<>
            <p data-testid="bank-offer-line">{o.title}{o.finished ? ' · 다 풀었어요' : ''} · {lessonsOf(o)}꼭지 · 주 4꼭지면 약 {weeksAtBase(o)}주</p>
            <details className="text-[var(--t2)]" data-testid="bank-offer-more"><summary className="min-h-[44px] cursor-pointer py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">자세히</summary>
              <p>{offerFacts(o)}</p>
              <p data-testid="bank-fit-says">{fitSays(o, cell, rule)}</p>
            </details>
          </>) : (<>
          <p className="text-[var(--t2)]">{o.title}{o.finished ? ' · 다 풀었어요' : ''} — {offerFacts(o)}</p>
          <p className="text-[var(--t2)]" data-testid="bank-fit-says">{fitSays(o, cell, rule)}</p>
          </>)}
          {pick?.id === o.id
            ? <button type="button" className={`${btn} mt-1`} onClick={() => onPick(null)} aria-label={`${cellName(cell)}에서 교재 「${o.title}」 빼기`} data-testid={`plan-product-remove-${cell}`}>교재 빼기</button>
            : <button type="button" className={`${btn} mt-1`} onClick={() => onPick({ id: o.id, title: o.title, lessonsPerWeek: LESSONS_PER_WEEK.base, fit: o.fit })} aria-label={`${cellName(cell)}에 교재 「${o.title}」 넣기`} data-testid={`plan-product-add-${cell}`}>{pick ? '이 교재로 바꾸기' : '이 교재 넣기'}</button>}
        </div>))}
      {allDoneOf(offers) && <p className="mt-2" role="note" data-testid={`bank-all-done-${cell}`}>{allDoneSays(cell, itemsPerWeek, rule)}</p>}
      {edition && <p className="mt-1 text-[var(--t2)]" data-testid={`bank-new-edition-${cell}`}>{edition}</p>}
      {offers.length > OFFERS_SHOWN && <button type="button" className={`${btn} mt-2`} aria-expanded={all} onClick={() => setAll(!all)} data-testid={`bank-more-${cell}`}>{all ? '접기' : `교재 ${offers.length - OFFERS_SHOWN}개 더 보기`}</button>}
    </div>
  )
}
/** 교재를 놓은 줄의 분량 — 주당 꼭지 수(문항 수는 꼭지 × 2) */
function LessonsPerWeek({ cell, pick, onPick }: { cell: CellId; pick: ProductPick; onPick: (p: ProductPick) => void }) {
  const opts = Array.from({ length: LESSONS_PER_WEEK.max - LESSONS_PER_WEEK.min + 1 }, (_, i) => LESSONS_PER_WEEK.min + i)
  return (
    <label className="flex flex-col">
      <span className="sr-only">{cellName(cell)} 주당 꼭지 수</span>
      <select className={field} value={pick.lessonsPerWeek} onChange={(e) => onPick({ ...pick, lessonsPerWeek: Number(e.target.value) })} data-testid={`plan-lessons-${cell}`}>{opts.map((n) => <option key={n} value={n}>주 {n}꼭지</option>)}</select>
      <span className="text-[var(--t2)]">{pick.lessonsPerWeek * LESSON_ITEMS}문항</span>
    </label>
  )
}
/** 계획 맨 위 「이번 주에 할 것」 — 교재를 놓은 줄이 있을 때만 */
function WeekTasks({ tasks, offers }: { tasks: WeekTask[]; offers: Record<string, CellOffer[]> }) {
  return (
    <div className="mt-3 rounded-md border border-[var(--bd)] p-3" data-testid="week-tasks" role="group" aria-labelledby="week-tasks-h">
      <h3 id="week-tasks-h" className="font-semibold">이번 주에 할 것</h3>
      {tasks.some((t) => t.kind === 'bank') && <p className="text-[var(--t2)]" data-testid="week-tasks-carry">못 다 푼 꼭지는 없어지지 않고 다음 주에 이어서 나와요.</p>}
      <ul className="mt-1 flex flex-col gap-2">{tasks.map((t) => t.kind === 'bank' ? (
        <li key={t.cell} data-testid="week-task" data-kind="bank" data-cell={t.cell}>
          <p>{cellName(t.cell)} — 교재 「{t.title}」 · 이번 주 {t.perWeek}꼭지 중 {Math.min(t.doneThisWeek, t.perWeek)}꼭지 마침 <span className="text-[var(--t2)]">(전체 {t.total}꼭지 중 {t.finished}꼭지)</span></p>
          {t.edition && <p className="text-[var(--t2)]" data-testid="week-task-edition" data-edition={t.edition}>{t.edition === 'moved' ? EDITION_MOVED_SAYS : t.edition === 'kept' ? EDITION_KEPT_SAYS : EDITION_WAITING_SAYS}</p>}
          {t.edition === 'waiting' && t.finished < t.total ? null : t.next.length > 0 ? (
            <ol className="mt-1 flex flex-col gap-1">{t.next.map((n) => (
              <li key={n.lessonId} className="flex flex-wrap items-center gap-2" data-testid="week-lesson" data-lesson={n.lessonId}>
                <span>{n.unitNo}단원 {n.lessonNo}꼭지 · {typeLabel(n.itemType)} {n.items}문항 · 약 {n.estMinutes}분</span>
                <Link className={linkBox} href={`/csat/goal/lesson/${t.productId}/${n.lessonId}`} data-testid="week-lesson-open" aria-label={`${n.unitNo}단원 ${n.lessonNo}꼭지 풀기`}>풀기</Link>
              </li>))}</ol>
          ) : <p className="text-[var(--t2)]" data-testid="week-task-done">{t.finished >= t.total ? ((offers[t.cell] ?? []).some((o) => o.id !== t.productId && !o.finished) ? '이 교재의 꼭지를 모두 마쳤어요. 아래 계획의 이 칸 줄에서 다음 교재를 고를 수 있어요.' : '이 칸의 교재를 모두 풀었어요. 앱 밖에서 이어 가요.') : '이번 주 꼭지를 다 마쳤어요.'}</p>}
        </li>
      ) : (
        <li key={t.cell} data-testid="week-task" data-kind="outside" data-cell={t.cell}>{cellName(t.cell)} — 앱 밖에서 · {t.itemsPerWeek}문항</li>
      ))}</ul>
    </div>
  )
}

/** 교재 읽기 실패(S51 · 작업 F B-W1) — 교재 자리에서만 말하고 다시 불러온다. 목표 · 지도 · 계획 · 기록은 그대로 보인다 */
const BANK_FAILED_SHORT = '교재를 지금 불러오지 못했어요 — 위의 「교재 다시 불러오기」 로 다시 불러와요.'
function BankFailed({ retry, onRetry }: { retry: 'idle' | 'loading' | 'again'; onRetry: () => void }) {
  return (
    <div role="status" className={`${box} mt-6`} data-testid="bank-failed">
      <p><strong>교재를 지금 불러오지 못했어요.</strong> 목표 · 지도 · 계획과 저장된 기록은 그대로예요 — 교재 목록과 이번 주 꼭지만 비어 있어요.</p>
      {retry === 'again' && <p className="mt-1" data-testid="bank-failed-again">다시 불러오기도 실패했어요. 잠시 뒤 다시 눌러 주세요.</p>}
      <button type="button" className={`${btn} mt-2 aria-disabled:opacity-50`} aria-disabled={retry === 'loading' || undefined} onClick={retry === 'loading' ? undefined : onRetry} data-testid="bank-reload">{retry === 'loading' ? '불러오는 중…' : '교재 다시 불러오기'}</button>
    </div>)
}
/** 「다음에 할 것」 안의 교재 실패(S54 · 작업 F B-W21) — 맨 위에서 이번 주 꼭지가 비어 있는 이유와 다시 불러오기에 바로 닿게. 교재가 없다고 말하지 않는다 */
export function NextStepBankFailed({ retry, onRetry }: { retry: 'idle' | 'loading' | 'again'; onRetry: () => void }) {
  return (
    <div role="status" className="mt-2 border-t border-[var(--bd)] pt-2" data-testid="next-step-bank-failed">
      <p>교재를 지금 불러오지 못해 칸의 교재와 이번 주 꼭지가 비어 있어요. 목표 · 지도 · 계획과 저장된 기록은 그대로예요.</p>
      {retry === 'again' && <p className="mt-1" data-testid="next-step-bank-again">다시 불러오기도 실패했어요. 잠시 뒤 다시 눌러 주세요.</p>}
      <button type="button" className={`${btn} mt-2 aria-disabled:opacity-50`} aria-disabled={retry === 'loading' || undefined} onClick={retry === 'loading' ? undefined : onRetry} data-testid="next-step-bank-reload">{retry === 'loading' ? '불러오는 중…' : '교재 다시 불러오기'}</button>
    </div>)
}
/** 채울 칸의 「교재」 — 계획 줄과 같은 말을 한다(작업 F · E2E-B-1 · S37 규칙 B). 보일 교재가 없으면 없다고 말하고 대신 할 것을 말한다 */
function GapTextbook({ cell, offers, pick, mix = null, rule = null, basis = null }: { cell: CellId; offers: CellOffer[]; pick: ProductPick | null; mix?: string | null; rule?: TypeRule | null; basis?: Basis | null }) {
  if (pick) return <>계획에 넣은 교재 「{pick.title}」 — 아래 계획에서 꼭지를 풀어요. <span className="text-[var(--t2)]">{pick.fit && pick.fit !== 'exact' ? `${pickFitShort(pick, offers, cell, rule)}예요. AI 검수만 거쳤어요.` : BANK_NOTE}</span></>
  if (offers.length === 0) return <span data-testid="gap-no-offer">{isListening(cell) ? '듣기 교재는 아직 없어요 — 앱 밖에서 연습해요.' : noOfferSays(cell, BASELINE.itemsPerWeek, rule, basis)}{mix ? <span className="block text-[var(--t2)]" data-testid={`gap-cell-mix-${cell}`}>{mix}</span> : null}</span>
  const exact = offers.some((o) => o.tier === 'exact')
  return <>아래 계획의 {cellName(cell)} 줄에서 넣을 수 있는 교재 {offers.length}개 — {offers.slice(0, OFFERS_SHOWN).map((o) => `「${o.title}」`).join(' · ')}{offers.length > OFFERS_SHOWN ? ` 외 ${offers.length - OFFERS_SHOWN}개` : ''}. <span className="text-[var(--t2)]">{exact ? BANK_NOTE : '이 칸에 맞춘 교재는 아직 없어 같은 과제의 한 단계 이웃 유형 교재를 보여 줘요 — 무엇이 다른지는 계획 줄에 적어 두었어요.'}</span></>
}
/** 채울 칸이 0 일 때(S37 · 작업 F S-1) — 점수가 목표 미만이면 「다 됐다」 로 읽히는 말을 하지 않고 그 까닭을 말한다(계산값 그대로) */
function GapNone({ view }: { view: GoalReachView }) {
  const why = outlookSays(view, view.gap?.targetGrade ?? null)?.why ?? null
  const say = why === 'no_table'
    ? `이 기준에는 ${view.gap?.targetGrade}등급에 필요한 칸 기준표가 아직 없어요 — 칸으로는 채울 곳을 말할 수 없고, 실제 시험 점수로만 확인해요.`
    : why === 'cells_met_score_short'
      ? '목표 등급에 필요한 칸은 모두 안정인데 실제 시험 점수는 아직 목표 등급 아래예요 — 다음 응답지 점수로 확인해요.'
      : '지금 응답지로는 채울 칸이 남아 있지 않아요.'
  return <p className="mt-2" data-testid="gap-none" {...(why ? { 'data-why': why } : {})}>{say}</p>
}
/** 교재 진행 사실 — 마친 꼭지 수 / 전체 꼭지 수(칸 상태 · 점검의 재료가 아니다) */
const bankFact = (pick: ProductPick, lessons: Record<string, LessonRow[]>): string | null => {
  const rows = lessons[pick.id]
  return rows && rows.length > 0 ? `교재 「${pick.title}」 — 전체 ${rows.length}꼭지 중 ${rows.filter((r) => r.done).length}꼭지 마침` : null
}
/** 교재를 놓은 줄의 2주가 끝나 점검을 기다리는 동안 — 「이번 주에 할 것」 이 사라진 까닭과 교재 진행을 말한다(작업 F · E2E-B-4) */
function WeekPaused({ view, lessons }: { view: GoalReachView; lessons: Record<string, LessonRow[]> }) {
  if (!view.checkDue) return null
  const paused = view.lines.filter((l) => l.closed && l.material === 'bank_product' && l.product && view.checkpoints.some((c) => c.cell === l.cell) && !view.lines.some((o) => o.cell === l.cell && !o.closed))
  if (paused.length === 0) return null
  return (
    <div className="mt-3 rounded-md border border-[var(--bd)] p-3" data-testid="week-paused" role="group" aria-labelledby="week-paused-h">
      <h3 id="week-paused-h" className="font-semibold">이번 주에 할 것</h3>
      <ul className="mt-1 flex flex-col gap-2">{paused.map((l) => { const fact = bankFact(l.product!, lessons); return (
        <li key={l.cell} data-testid="week-paused-line" data-cell={l.cell}>{cellName(l.cell)} — 2주가 지나 이 칸을 점검할 때예요. 아래 「2주 점검」 에서 다음에 어떻게 할지 고르기 전에는 이번 주 꼭지를 내지 않아요.{fact && <span className="block text-[var(--t2)]">{fact}</span>}</li>) })}</ul>
    </div>
  )
}
/**
 * 실행 점검(v5-canon-1.13 · 두 층의 첫 층) — 이 주기에 계획한 주 가운데 한 것으로 표시된 주 · 교재 줄이면 꼭지 진행과 교재 풀이의 맞힌 비율.
 * 교재 풀이의 맞힌 비율은 **참고**다 — 칸 상태 · 점검 결과 · 계획을 바꾸지 않는다(정본 §1-4 규칙 7). 칸이 채워졌는지는 아래 「응답지 점검」 이 응답지로만 본다.
 */
type CheckCard = GoalReachView['checkpoints'][number]
type ChooseCheck = (cell: CellId, dueOn: string, kind: 'filled' | 'other_method' | 'lower_level' | 'keep_basic' | 'more_items', method?: MethodId) => void
const chooseAsk = (outcome: string) => outcome === 'collecting' ? '응답지를 모으는 동안 어떻게 할지 골라 주세요.' : outcome === 'insufficient' ? '다음 응답지를 넣을 때까지 어떻게 할지 골라 주세요.' : '다음에 어떻게 할지 골라 주세요.'
/** 점검 카드를 「같은 결과 · 같은 말」 끼리 묶는다 — 처음 나온 자리 순서를 지킨다(판정 · 제안은 그대로) */
export function checkGroups(cards: CheckCard[]): { key: string; outcome: string; message: string; cards: CheckCard[] }[] {
  const out: { key: string; outcome: string; message: string; cards: CheckCard[] }[] = []
  for (const c of cards) {
    const key = `${c.result.outcome}|${c.result.message}`
    const g = out.find((x) => x.key === key)
    if (g) g.cards.push(c); else out.push({ key, outcome: c.result.outcome, message: c.result.message, cards: [c] })
  }
  return out
}
function CheckpointCard({ c, view, lessons, busy, onChoose, grouped = false }: { c: CheckCard; view: GoalReachView; lessons: Record<string, LessonRow[]>; busy: boolean; onChoose: ChooseCheck; grouped?: boolean }) {
  return (
    <div className={grouped ? 'mt-3 pl-3 border-l-2 border-[var(--bd)]' : 'mt-3 border-t border-[var(--bd)] pt-3'} data-testid="checkpoint" data-cell={c.cell} data-outcome={c.result.outcome}>
      {grouped ? <h4 className="font-semibold">{cellName(c.cell)} <span className="font-normal text-[var(--t2)]">· {methodOf(c.method).label} · 점검일 {monthDay(c.dueOn)}</span></h4> : <h3 className="font-semibold">{cellName(c.cell)} <span className="font-normal text-[var(--t2)]">· {methodOf(c.method).label} · 점검일 {monthDay(c.dueOn)}</span></h3>}
      <CheckpointExecution view={view} c={c} lessons={lessons} />
      {!grouped && <p className="mt-2" data-testid="checkpoint-message"><span className="font-semibold">응답지 점검 — {CHECK_OUTCOME_LABEL[c.result.outcome] ?? c.result.outcome}</span> · {c.result.message}</p>}
      {c.result.outcome === 'filled' ? <button type="button" className={`${btn} mt-2`} disabled={busy} onClick={() => onChoose(c.cell, c.dueOn, 'filled')} data-testid={`ack-${c.cell}`}>확인했어요</button> : (
        <div className="mt-2" data-testid="proposals">
          {!grouped && <p>{chooseAsk(c.result.outcome)}</p>}
          <div className="mt-1 flex flex-wrap gap-2">{c.result.proposals.map((p) => <button key={`${p.kind}-${p.method ?? ''}`} type="button" className={btn} disabled={busy} onClick={() => onChoose(c.cell, c.dueOn, p.kind, p.method)} data-testid={`propose-${c.cell}-${p.kind}-${p.method ?? 'none'}`}>{p.label}</button>)}</div>
        </div>)}
    </div>
  )
}
function CheckpointExecution({ view, c, lessons }: { view: GoalReachView; c: GoalReachView['checkpoints'][number]; lessons: Record<string, LessonRow[]> }) {
  const line = view.lines.find((l) => l.cell === c.cell && l.material === 'bank_product' && l.product)
  const rows = line?.product ? lessons[line.product.id] ?? [] : []
  const tried = rows.reduce((n, r) => n + r.attempted, 0), right = rows.reduce((n, r) => n + r.correct, 0)
  // S46 — 교재를 이 주기 전에 다 마쳐 이번 주기에 할 꼭지가 없었다(「0주」 와 「8꼭지 중 8꼭지」 가 어긋나 보이지 않게 까닭을 말한다)
  const doneBefore = rows.length > 0 && rows.every((r) => r.done && r.lastAt !== null && r.lastAt < c.since)
  return (
    <div className="mt-2" data-testid="checkpoint-execution" data-weeks={c.execution.weeks} data-done={c.execution.done}>
      <p><span className="font-semibold">실행 점검</span> — 계획한 {c.execution.weeks}주 가운데 {c.execution.done}주를 한 것으로 표시했어요{line?.product ? '(교재 줄은 그 주의 꼭지를 다 마친 주)' : ''}.</p>
      {doneBefore && <p data-testid="checkpoint-bank-done-before">이 교재는 이 주기 전에 다 마쳐서 이번 주기에 할 꼭지가 없었어요 — 그래서 0주로 나와요. 이 칸에서 다음에 할 것은 계획 줄에서 골라요.</p>}
      {line?.product && rows.length > 0 && (
        <p className="text-[var(--t2)]" data-testid="checkpoint-bank">교재 「{line.product.title}」 — 전체 {rows.length}꼭지 중 {rows.filter((r) => r.done).length}꼭지 마침{tried > 0 ? ` · 푼 문항 ${tried}개 중 ${right}개 맞힘` : ''}. 교재 풀이는 참고예요 — 응답지 점검이 아니고, 칸 상태와 점검 결과에 넣지 않아요.</p>)}
    </div>
  )
}
/** 날짜(YYYY-MM-DD…)를 「11월 2일」 로 — 화면에 ISO 날짜를 그대로 보이지 않는다 */
export const monthDay = (iso: string): string => `${Number(iso.slice(5, 7))}월 ${Number(iso.slice(8, 10))}일`
/** 밀렸을 때 다시 짜기의 각 제안 — 무엇을 어디서 바꾸고 그러면 무엇이 달라지는지(제안 계산값은 그대로) */
export function replanHowSays(p: { kind: string; label: string }, hasLessons: boolean): string {
  if (p.kind === 'more_items') return `한 주 분량 줄이기 — 위 표의 「주당 문항」${hasLessons ? '(교재 줄은 「주 n꼭지」)' : ''}을 줄여요. 한 주에 할 양이 줄어 따라가기 쉬워져요.`
  if (p.kind === 'keep_basic') return `${p.label} — 위 표에서 그 칸의 「넣기」 를 끄면 이번 계획에서 빠지고, 다음에 계획을 고칠 때 다시 넣을 수 있어요.`
  return p.label
}
/** 밀린 계획 다시 짜기(작업 B 실행 화면 점검) — 제안 글만 있던 자리를 할 일 · 결과 · 가는 곳으로 */
function Replan({ view }: { view: GoalReachView }) {
  const hasLessons = view.lines.some((l) => !l.closed && l.material === 'bank_product')
  return (
    <div className="mt-3 rounded-md border border-[var(--bd)] p-3" data-testid="replan" role="group" aria-labelledby="replan-h">
      <h4 id="replan-h" className="font-semibold">밀렸을 때 — 계획 다시 짜기</h4>
      <ul className="mt-1 list-disc pl-5">{view.replan.map((p) => <li key={p.kind} data-testid={`replan-${p.kind}`}>{replanHowSays(p, hasLessons)}</li>)}</ul>
      <p className="mt-1 text-[var(--t2)]">바꾼 뒤 「고친 계획 저장」 을 누르면 이번 주부터 다시 나눠요. 지난 주의 계획과 한 것 표시는 그대로예요.</p>
      <a href="#plan-h" className="inline-flex min-h-[44px] items-center font-semibold underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" data-testid="replan-go">계획 표로 가기</a>
    </div>)
}
type WeekCells = { minutes: number; cells: readonly string[] }
/** 계획을 고쳐 저장한 뒤 — 주차 배분에서 무엇이 바뀌었는지 한 줄(바뀐 주 수 · 이번 주 분) */
export function planDiffSays(prev: GoalReachView, next: GoalReachView): string {
  const before = new Map((prev.alloc?.weeks ?? []).map((w) => [w.week, w as WeekCells]))
  const after = new Map((next.alloc?.weeks ?? []).map((w) => [w.week, w as WeekCells]))
  const same = (a?: WeekCells, b?: WeekCells) => !!a && !!b && a.minutes === b.minutes && a.cells.join() === b.cells.join()
  const changed = [...new Set([...before.keys(), ...after.keys()])].filter((k) => { const a = before.get(k), b = after.get(k); return ((a?.cells.length ?? 0) > 0 || (b?.cells.length ?? 0) > 0) && !same(a, b) }).length
  if (changed === 0) return '주차 배분은 그대로예요.'
  const now = next.progress?.week
  const a = now !== undefined ? before.get(now)?.minutes ?? 0 : 0, b = now !== undefined ? after.get(now)?.minutes ?? 0 : 0
  return `주차 배분에서 ${changed}개 주가 바뀌었어요${now !== undefined && a !== b ? ` — 이번 주 ${a}분 → ${b}분` : ''}. 아래 「주차 배분」 에서 확인해요.`
}
const CHECK_OUTCOME_LABEL: Record<string, string> = { filled: '채워짐', not_filled: '아직 안정 아님', collecting: '모으는 중', insufficient: '자료 부족' }

/** 한꺼번에 이어 가기의 진행 · 중간 실패 말(작업 F B-W6) */
export const keepAllProgressSays = (total: number) => `모으는 중인 ${total}칸을 한 번에 저장하고 있어요.`
export const keepAllFailedSays = (total: number, why: string | null) => `${total}칸을 저장하지 못했어요${why ? `(${why})` : ''}. 한 칸도 바뀌지 않았어요 — 단추를 다시 누르면 처음부터 저장해요.`
/**
 * 2주 점검의 「다음에 할 것」(S46 §1-2) — 점검 칸이 여럿이면 긴 목록 속에서 할 일이 흩어진다. 셈만 모아 순서대로 말한다(새 판단 없음).
 * 점검을 다 고르기 전에는 「이번 주에 할 것」 이 나오지 않는다는 것도 말한다(굳은 계획 — 점검을 고르면 다음 주기가 선다).
 */
function CheckpointNextSteps({ view, busy, onKeepAll }: { view: GoalReachView; busy: boolean; onKeepAll?: () => void }) {
  const cps = view.checkpoints
  if (cps.length < 2) return null
  const n = (o: string) => cps.filter((c) => c.result.outcome === o).length
  const collecting = n('collecting') + n('insufficient'), notFilled = n('not_filled'), filled = n('filled'), keepAll = keepAllOf(view).length
  return (
    <div className="mt-3 rounded-md border border-[var(--bd)] p-3" data-testid="checkpoint-next" role="group" aria-labelledby="chk-next-h">
      <h3 id="chk-next-h" className="font-semibold">다음에 할 것 — 점검할 칸 {cps.length}개</h3>
      <ol className="mt-1 list-decimal pl-6">
        {collecting > 0 && <li data-testid="next-sheet">응답지를 한 장 더 넣어요 — 아래 「풀 회차 추천」 가운데 하나를 풀고 「응답지 넣기」. 모으는 중인 {collecting}칸이 그 응답지로 이어서 확인돼요.</li>}
        {notFilled > 0 && <li data-testid="next-choose">「아직 안정 아님」 {notFilled}칸은 방법을 하나씩 골라요 — 같은 방법을 두 번 했으면 다른 방법이 앞에 있어요.</li>}
        {filled > 0 && <li data-testid="next-ack">「채워짐」 {filled}칸은 「확인했어요」 를 눌러요.</li>}
        <li>칸을 모두 고르면 「이번 주에 할 것」 이 다시 나와요.</li>
      </ol>
      {keepAll > 1 && onKeepAll && <button type="button" className={`${btn} mt-2`} disabled={busy} onClick={onKeepAll} data-testid="keep-all-collecting">모으는 중인 {keepAll}칸은 모두 같은 방법으로 이어 가기</button>}
    </div>
  )
}
function Checkpoints({ view, lessons, busy, onChoose, onKeepAll }: { view: GoalReachView; lessons: Record<string, LessonRow[]>; busy: boolean; onKeepAll?: () => void; onChoose: (cell: CellId, dueOn: string, kind: 'filled' | 'other_method' | 'lower_level' | 'keep_basic' | 'more_items', method?: MethodId) => void }) {
  if (!view.checkDue) return null
  return (
    <section className={`${box} mt-6`} aria-labelledby="chk-h" data-testid="checkpoints">
      <h2 id="chk-h" className="text-lg font-semibold">2주 점검 — 실행 점검과 응답지 점검</h2>
      <p className="mt-1 text-[var(--t2)]">계획한 칸의 2주가 지났어요. 두 가지를 봐요. <b>실행 점검</b>은 계획대로 했는지예요(한 것 표시 · 교재 꼭지). <b>응답지 점검</b>은 칸이 채워졌는지를 넣은 응답지로만 봐요 — 최근 응답지 3회를 합쳐(최근 것에 무게를 더 둬요) 그 칸 문항이 3개 모이면 보고, 모자라면 다음 응답지에서 이어 모아요(모으는 중).</p>
      {(() => { const say = scoreMetCellsLeftSays(view, view.gap?.targetGrade ?? null); return say ? <p className="mt-2" data-testid="checkpoints-score-met">{say}</p> : null })()}
      <CheckpointNextSteps view={view} busy={busy} onKeepAll={onKeepAll} />
      <Recommend view={view} />
      {checkGroups(view.checkpoints).map((g) => g.cards.length > 1 ? (
        // 같은 결과 · 같은 말인 점검 카드 묶음(R11 · 17:35 ⑤) — 결과 말과 「어떻게 할지」 를 한 번만 말하고, 칸마다 실행 점검과 고르기만 남긴다
        <div key={`group-${g.key}`} className="mt-3 border-t border-[var(--bd)] pt-3" data-testid="checkpoint-group" data-outcome={g.outcome} data-count={g.cards.length}>
          <p data-testid="checkpoint-group-message"><span className="font-semibold">응답지 점검 — {CHECK_OUTCOME_LABEL[g.outcome] ?? g.outcome} · {g.cards.length}칸</span> · {g.message}</p>
          {g.outcome !== 'filled' && <p className="mt-1">{chooseAsk(g.outcome)} 칸마다 따로 골라요.</p>}
          {g.cards.map((c) => <CheckpointCard key={`${c.cell}-${c.dueOn}`} c={c} view={view} lessons={lessons} busy={busy} onChoose={onChoose} grouped />)}
        </div>
      ) : <CheckpointCard key={`${g.cards[0].cell}-${g.cards[0].dueOn}`} c={g.cards[0]} view={view} lessons={lessons} busy={busy} onChoose={onChoose} />)}
    </section>
  )
}

const FLOW_TEXT = ['확인 — 5~10분', '결과 — 점수나 등급이 아니라, 참고값에 견준 사실과 오차 폭', '방법 고르기 — 결과에 맞는 방법 가운데 내가 골라요', '2주 뒤 — 같은 확인을 다시 권해 달라진 것을 봐요'] as const
/**
 * 「짧은 확인」 뼈대(설계서 §0-보2) — 안내가 「판단할 자료 부족」 인 칸에서 제안한다. 시험이 아니고, 결과는 지도에 넣지 않는다.
 * 확인 문항(재료)은 아직 연결되지 않았다 — 도구 자리는 「준비 중」 이다. 어느 단계에서든 건너뛸 수 있고, 건너뛰어도 계획은 선다.
 */
function ShortCheck({ cell, live, busy, onStart, onSkip }: { cell: CellId; live: boolean; busy: boolean; onStart: (tool: LiveTool, cell: CellId) => void; onSkip: (cell: CellId) => void }) {
  const [step, setStep] = useState<'offer' | 'pick' | 'tool' | 'skipped'>('offer')
  const [tool, setTool] = useState<CheckToolId | null>(null)
  const tools = toolsForCell(cell)
  const picked = tools.find((t) => t.id === tool) ?? null
  // 어휘 확인 · 읽기 속도 확인은 재료가 연결돼 있다 — 문장 확인 · 설계형은 자리만 있다(준비 중)
  const ready = (id: CheckToolId | null): id is LiveTool => live && (id === 'vocab_check' || id === 'speed_check')
  const skip = <button type="button" className={btn} disabled={busy} onClick={() => { setStep('skipped'); setTool(null); if (live) onSkip(cell) }} data-testid={`check-skip-${cell}`}>건너뛰기</button>
  return (
    <div data-testid="short-check" data-cell={cell} data-step={step}>
      {step === 'offer' && (<>
        <div className="flex flex-wrap gap-2"><button type="button" className={btn} onClick={() => setStep('pick')} data-testid={`check-open-${cell}`}>5~10분 확인으로 알아볼까요?</button>{skip}</div>
      </>)}
      {step === 'pick' && (
        <fieldset>
          <legend>응답지만으로는 이 칸을 왜 놓치는지 알 수 없어요. 어떤 것을 알아볼지 골라요 — 시험이 아니고, 결과는 지도에 넣지 않아요.</legend>
          <div className="mt-1 flex flex-col">{tools.map((t) => (
            <label key={t.id} className="flex min-h-[44px] items-start gap-2 py-1"><input type="radio" className="mt-1 h-5 w-5" name={`check-${cell}`} checked={tool === t.id} onChange={() => setTool(t.id)} data-testid={`check-tool-${cell}-${t.id}`} />
              <span><span className="font-semibold">{t.label}</span> <span className="text-[var(--t2)]">· 약 {t.minutes}분{ready(t.id) ? '' : ' · 준비 중'}</span><span className="block text-[var(--t2)]">{t.looksAt} — 결과는 「{t.saysAgainst}」 로 말해요</span></span></label>))}</div>
          <div className="mt-2 flex flex-wrap gap-2"><button type="button" className={btn} disabled={!tool || busy} onClick={() => { if (ready(tool)) { setStep('offer'); onStart(tool, cell) } else setStep('tool') }} data-testid={`check-start-${cell}`}>이 확인 하기</button>{skip}</div>
        </fieldset>
      )}
      {step === 'tool' && picked && (
        <div>
          <p role="status" data-testid="check-tool-slot" data-tool={picked.id}><span className="font-semibold">{picked.label}</span> — 확인 문항을 준비하고 있어요. 준비되면 여기서 바로 해요.</p>
          <ol className="mt-2 list-decimal pl-6 text-[var(--t2)]" data-testid="check-flow">{FLOW_TEXT.map((x) => <li key={x}>{x}</li>)}</ol>
          <div className="mt-2 flex flex-wrap gap-2"><button type="button" className={btn} onClick={() => setStep('pick')} data-testid={`check-back-${cell}`}>다른 확인 보기</button>{skip}</div>
        </div>
      )}
      {step === 'skipped' && <p data-testid="check-skipped">건너뛰었어요. 계획은 그대로 세울 수 있어요. <button type="button" className={`${btn} ml-2`} onClick={() => setStep('offer')} data-testid={`check-reopen-${cell}`}>다시 보기</button></p>}
    </div>
  )
}

const dateText = (iso: string) => new Date(iso).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric' })
const TOOL_TITLE: Record<LiveTool, string> = { vocab_check: '어휘', speed_check: '읽기 속도' }
const TOOL_TESTID: Record<LiveTool, string> = { vocab_check: 'vocab-check', speed_check: 'speed-check' }
const SET_WORD: Record<LiveTool, string> = { vocab_check: '낱말 묶음', speed_check: '글' }

/** 확인 한 번의 결과 — 어휘는 빈도대별 사실이 주이고 전체는 범위로만 · 읽기 속도는 잰 속도와 필요한 속도(가정)를 나란히 */
function CheckFacts({ r, testid }: { r: CheckResultView; testid: string }) {
  if (r.says.kind === 'vocab') {
    const v = r.says.vocab
    return (
      <div data-testid={testid}>
        <p className="mt-1 text-[var(--t2)]" data-testid="vocab-band-note">대역은 낱말을 자주 쓰이는 순서로 천 개씩(변화형은 한 낱말로 세어) 묶은 구간이에요. 1천 대역이 가장 흔한 낱말이에요.</p>
        <ul className="mt-1 list-disc pl-5">{v.strata.map((x) => <li key={x.stratum} data-testid="vocab-stratum" data-stratum={x.stratum} data-asked={x.asked} data-correct={x.correct}>{x.text}</li>)}</ul>
        {v.range && <p className="mt-2" data-testid="vocab-range">{v.range}</p>}
        <p className="mt-1 text-[var(--t2)]" data-testid="vocab-reference">{v.reference}</p>
      </div>
    )
  }
  const sp = r.says.speed
  return (
    <div data-testid={testid}>
      {sp.speed ? <p className="mt-1" data-testid="speed-wpm">{sp.speed}</p> : <p className="mt-1" role="status" data-testid="speed-none">{sp.none}</p>}
      <p className="mt-1" data-testid="speed-required">{sp.required}</p>
      <ul className="mt-1 list-disc pl-5 text-[var(--t2)]" data-testid="speed-notes">{sp.notes.map((n) => <li key={n}>{n}</li>)}</ul>
    </div>
  )
}

/** 어휘 확인 풀기 — 낱말마다 뜻 고르기(4지 + 「모르겠어요」 · 시간 제한 없음) */
function VocabForm({ run, busy, onSubmit, onQuit }: { run: Extract<CheckRun, { tool: 'vocab_check' }>; busy: boolean; onSubmit: (payload: Record<string, unknown>) => void; onQuit: () => void }) {
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const left = run.items.filter((i) => answers[i.id] === undefined).length
  return (
    <form className="mt-3" onSubmit={(e) => { e.preventDefault(); if (left === 0) onSubmit({ answers }) }} data-testid="vocab-form" data-set={run.setId}>
      <p>낱말 {run.items.length}개의 뜻을 골라요. 시간 제한은 없어요. 모르면 찍지 말고 「모르겠어요」 를 골라 주세요 — 찍어서 맞힌 것은 아는 것과 가를 수 없어요.{run.repeat ? ' 다른 낱말 묶음이 더 없어 전에 한 묶음을 다시 내요.' : ''}</p>
      <p className="mt-1 text-[var(--t2)]" data-testid="vocab-ai-note">문항은 사람이 아니라 AI 검수만 거쳤어요.</p>
      <ol className="mt-3 grid grid-cols-1 gap-x-8 md:grid-cols-2">{run.items.map((it, i) => (
        <li key={it.id} className="border-b border-[var(--bd)] py-2" data-testid="vocab-item" data-item={it.id}>
          <fieldset>
            <legend><span className="tabular-nums text-[var(--t2)]">{i + 1}.</span> <span lang="en" className="font-semibold">{it.word}</span></legend>
            <div className="mt-1 flex flex-col">{[...it.options.map((o, k) => ({ value: k + 1, label: o })), { value: DONT_KNOW, label: '모르겠어요' }].map((o) => (
              <label key={o.value} className="flex min-h-[44px] items-center gap-2"><input type="radio" className="h-5 w-5" name={`vocab-${it.id}`} checked={answers[it.id] === o.value} onChange={() => setAnswers((p) => ({ ...p, [it.id]: o.value }))} data-testid={`vocab-${i + 1}-${o.value}`} /> <span className={o.value === DONT_KNOW ? 'text-[var(--t2)]' : ''}>{o.label}</span></label>))}</div>
          </fieldset>
        </li>))}</ol>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="submit" className={btnMain} disabled={busy || left > 0} data-testid="vocab-submit">결과 보기</button>
        <button type="button" className={btn} disabled={busy} onClick={onQuit} data-testid="vocab-quit">그만두기</button>
        <span role="status" className="text-[var(--t2)]" data-testid="vocab-left">{left > 0 ? `아직 고르지 않은 낱말 ${left}개` : '다 골랐어요'}</span>
      </div>
    </form>
  )
}

interface PassageAnswer { ref: string; seconds: number; statements: (boolean | null)[]; away: boolean }
/**
 * 읽기 속도 확인 풀기 — 안내 → 글 읽기(시작 · 끝을 내가 누른다 · 앱이 시간을 잰다) → 진술 4개 가리기(글은 가린다) → 다음 글.
 * 읽는 동안 화면을 벗어나면(탭 전환 · 창 가림) 그 글은 속도에 쓰지 않는다고 바로 말한다. 빨리 읽기 시험이 아니다.
 */
function SpeedForm({ run, busy, onSubmit, onQuit }: { run: Extract<CheckRun, { tool: 'speed_check' }>; busy: boolean; onSubmit: (payload: Record<string, unknown>) => void; onQuit: () => void }) {
  const [at, setAt] = useState(0)
  const [phase, setPhase] = useState<'intro' | 'reading' | 'statements'>('intro')
  const [startedAt, setStartedAt] = useState(0)
  const [away, setAway] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [marks, setMarks] = useState<(boolean | null)[]>([])
  const [done, setDone] = useState<PassageAnswer[]>([])
  const p = run.passages[at]
  // 읽는 동안 화면을 벗어났는가 — 탭을 바꾸거나 창이 가려지면 그 글의 시간은 믿을 수 없다
  useEffect(() => {
    if (phase !== 'reading') return
    const mark = () => { if (document.visibilityState === 'hidden') setAway(true) }
    const blur = () => setAway(true)
    document.addEventListener('visibilitychange', mark); window.addEventListener('blur', blur)
    return () => { document.removeEventListener('visibilitychange', mark); window.removeEventListener('blur', blur) }
  }, [phase])
  const begin = () => { setAway(false); setStartedAt(performance.now()); setPhase('reading') }
  const finishReading = () => { setSeconds((performance.now() - startedAt) / 1000); setMarks(p.statements.map(() => null)); setPhase('statements') }
  const next = () => {
    const all = [...done, { ref: p.ref, seconds: Math.round(seconds * 10) / 10, statements: marks, away }]
    if (at + 1 < run.passages.length) { setDone(all); setAt(at + 1); setPhase('intro') } else onSubmit({ passages: all })
  }
  const quit = <button type="button" className={btn} disabled={busy} onClick={onQuit} data-testid="speed-quit">그만두기</button>
  return (
    <div className="mt-3" data-testid="speed-form" data-set={run.setId} data-phase={phase} data-passage={at + 1}>
      {phase === 'intro' && (<>
        {at === 0 ? (<>
          <p>글 {run.passages.length}개를 차례로 읽어요. 평소 시험 볼 때처럼 읽어 주세요 — 빨리 읽기 시험이 아니에요.{run.repeat ? ' 다른 글이 더 없어 전에 읽은 글을 다시 내요.' : ''}</p>
          <ul className="mt-1 list-disc pl-5 text-[var(--t2)]">
            <li>「읽기 시작」 을 누르면 글이 나오고, 다 읽으면 「다 읽었어요」 를 눌러요. 그 사이의 시간을 재요.</li>
            <li>그다음 글을 가린 채, 글에 나온 것인지 아닌지 진술 4개를 가려요. 4개를 모두 맞게 가린 글만 속도에 써요.</li>
            <li>읽는 동안 다른 창이나 탭으로 가면 그 글은 속도에 쓰지 않아요.</li>
            <li>새로 쓴 글이에요. 글 속의 사람 · 이름 · 수치는 지어낸 예이고, 글은 사람이 아니라 AI 검수만 거쳤어요.</li>
          </ul>
        </>) : <p>다음 글이에요({at + 1}번째 · 모두 {run.passages.length}개). 같은 방식으로 읽어 주세요.</p>}
        <div className="mt-3 flex flex-wrap gap-3"><button type="button" className={btnMain} disabled={busy} onClick={begin} data-testid="speed-begin">읽기 시작</button>{quit}</div>
      </>)}
      {phase === 'reading' && (<>
        <p lang="en" className="max-w-prose whitespace-pre-line text-lg leading-8" data-testid="speed-passage" data-words={p.words}>{p.passage}</p>
        {away && <p role="status" className="mt-2 text-[var(--t2)]" data-testid="speed-away">화면을 벗어났어요 — 이 글은 속도에 쓰지 않아요. 끝까지 읽고 진술은 그대로 가려도 돼요.</p>}
        <div className="mt-3 flex flex-wrap gap-3"><button type="button" className={btnMain} disabled={busy} onClick={finishReading} data-testid="speed-read-done">다 읽었어요</button>{quit}</div>
      </>)}
      {phase === 'statements' && (<>
        <p>글은 가렸어요. 아래 진술이 방금 읽은 글에 나온 것인지 가려 주세요.</p>
        <ol className="mt-2">{p.statements.map((st, i) => (
          <li key={i} className="border-b border-[var(--bd)] py-2" data-testid="speed-statement">
            <fieldset>
              <legend><span className="tabular-nums text-[var(--t2)]">{i + 1}.</span> {st}</legend>
              <div className="mt-1 flex flex-wrap gap-4">
                <label className="flex min-h-[44px] items-center gap-2"><input type="radio" className="h-5 w-5" name={`speed-${p.ref}-${i}`} checked={marks[i] === true} onChange={() => setMarks((m) => m.map((x, k) => (k === i ? true : x)))} data-testid={`speed-${i + 1}-yes`} /> 글에 나왔어요</label>
                <label className="flex min-h-[44px] items-center gap-2"><input type="radio" className="h-5 w-5" name={`speed-${p.ref}-${i}`} checked={marks[i] === false} onChange={() => setMarks((m) => m.map((x, k) => (k === i ? false : x)))} data-testid={`speed-${i + 1}-no`} /> 나오지 않았어요</label>
              </div>
            </fieldset>
          </li>))}</ol>
        <div className="mt-3 flex flex-wrap gap-3"><button type="button" className={btnMain} disabled={busy || marks.some((m) => m === null)} onClick={next} data-testid="speed-next">{at + 1 < run.passages.length ? '다음 글' : '결과 보기'}</button>{quit}</div>
      </>)}
    </div>
  )
}

/** 결과를 보고 방법 고르기 — 근거 표기는 둘(「연구에서 효과가 확인된 방법」 · 「아직 검증되지 않은 방법」). 고르지 않아도 된다 */
function MethodPicker({ tool, latest, methods, busy, basicsImpact, onMethod }: { tool: LiveTool; latest: CheckResultView; methods: readonly BasicsMethod[]; busy: boolean; basicsImpact: BasicsImpact | null; onMethod: (checkId: number, method: string) => void }) {
  const [method, setMethod] = useState('')
  const name = `${tool}-method`
  return (
    <div className="mt-4 border-t border-[var(--bd)] pt-3" data-testid={`${TOOL_TESTID[tool]}-methods`}>
      <h3 className="font-semibold">이 결과로 해 볼 수 있는 방법</h3>
      {latest.method ? <p className="mt-1" data-testid="method-chosen">고른 방법: {latest.method.label} — 계획의 「기초를 매일 조금씩」 줄에 넣었어요({latest.method.perDay}).</p> : (
        <fieldset className="mt-1">
          <legend className="text-[var(--t2)]">고르지 않아도 돼요. 고르면 계획의 「기초를 매일 조금씩」 줄에 넣어요.</legend>
          {methods.map((m) => { const limit = evidenceLimit(m); return (
            <label key={m.id} className="flex min-h-[44px] items-start gap-2 py-1"><input type="radio" className="mt-1 h-5 w-5" name={name} checked={method === m.id} onChange={() => setMethod(m.id)} data-testid={`method-${m.id}`} />
              <span><span className="font-semibold">{m.label}</span> <span className="text-[var(--t2)]">· {m.perDay} · <span data-testid="method-evidence" data-evidence={m.evidence}>{evidenceText(m.evidence)}</span></span>
                <span className="block text-[var(--t2)]">{m.how}</span>
                {limit && <span className="block text-[var(--t2)]" data-testid="method-evidence-limit">{limit}</span>}</span></label>) })}
          {methods.some((m) => m.evidence === 'unverified') && <p className="text-[var(--t2)]" data-testid="method-unverified-note">{UNVERIFIED_NOTE}</p>}
          {basicsImpact && (basicsImpact.moved > 0 || basicsImpact.unplaced > 0) && (
            <p className="mt-1" role="note" data-testid="basics-impact" data-moved={basicsImpact.moved} data-unplaced={basicsImpact.unplaced}>기초에 주 {basicsImpact.minutesPerWeek}분을 넣으면 지금 계획에서 {basicsImpact.moved > 0 ? `${basicsImpact.moved}칸이 뒤로 밀려요` : ''}{basicsImpact.moved > 0 && basicsImpact.unplaced > 0 ? ' · ' : ''}{basicsImpact.unplaced > 0 ? `${basicsImpact.unplaced}칸이 기간 안에 들어가지 않아요` : ''}. 밀리는 것이 싫으면 고르지 않아도 돼요.</p>)}
          <button type="button" className={`${btn} mt-2`} disabled={busy || !method} onClick={() => onMethod(latest.id, method)} data-testid={`${TOOL_TESTID[tool]}-method-save`}>이 방법으로 하기</button>
        </fieldset>)}
    </div>
  )
}

/**
 * 「짧은 확인」 한 도구의 영역(설계서 §0-보2) — 풀기 → 결과 → 방법 고르기(계획의 기초 줄에 반영) → 2주 뒤 다시 권함 · 앞 결과와 나란히.
 * 시험이 아니다: 결과는 지도 · 채울 칸 · 전망에 넣지 않고, 기준에 견준 사실과 폭으로만 말한다.
 */
function CheckPanel({ tool, basis, available, v, run, busy, basicsImpact, onStart, onQuit, onSubmit, onMethod }: { tool: LiveTool; basis: Basis; available: boolean; v: ToolView; run: CheckRun | null; busy: boolean; basicsImpact: BasicsImpact | null; onStart: () => void; onQuit: () => void; onSubmit: (payload: Record<string, unknown>) => void; onMethod: (checkId: number, method: string) => void }) {
  if (!available || (!run && !v.latest)) return null
  const id = TOOL_TESTID[tool]
  return (
    <section className={`${box} mt-6`} aria-labelledby={`${id}-h`} data-testid={id} data-state={run ? 'running' : 'result'}>
      <h2 id={`${id}-h`} tabIndex={-1} className="text-lg font-semibold">짧은 확인 — {TOOL_TITLE[tool]}</h2>
      <p className="mt-1 text-[var(--t2)]">시험이 아니에요. 여기 결과는 지도 · 채울 칸 · 계획 진행에 넣지 않고, 방법을 고르는 데만 써요.</p>
      <p className="mt-1 text-[var(--t2)]" data-testid="check-basis">{BASIS_LABEL[basis]} 기준의 지문에 견줘 말해요. 다른 기준의 결과와는 나란히 놓지 않아요.</p>
      {run?.tool === 'vocab_check' && <VocabForm key={run.setId} run={run} busy={busy} onSubmit={onSubmit} onQuit={onQuit} />}
      {run?.tool === 'speed_check' && <SpeedForm key={run.setId} run={run} busy={busy} onSubmit={onSubmit} onQuit={onQuit} />}
      {!run && v.latest && (
        <div className="mt-3" data-testid={`${id}-result`} data-check={v.latest.id} data-set={v.latest.setId}>
          <h3 className="font-semibold">{dateText(v.latest.takenAt)}에 한 확인</h3>
          <CheckFacts r={v.latest} testid={`${id}-latest`} />
          {v.prior && v.compare && (
            <div className="mt-4 border-t border-[var(--bd)] pt-3" data-testid={`${id}-compare`} data-comparable={String(v.compare.comparable)} data-sets={`${v.prior.setId} ${v.latest.setId}`}>
              <h3 className="font-semibold">앞 결과와 나란히 — {dateText(v.prior.takenAt)} · {dateText(v.latest.takenAt)}</h3>
              {v.compare.comparable && (
                <table className="mt-2 w-full max-w-xl text-left">
                  <thead><tr className="text-[var(--t2)]"><th scope="col" className="py-1 pr-3 font-normal">무엇</th><th scope="col" className="pr-3 font-normal">앞</th><th scope="col" className="font-normal">이번</th></tr></thead>
                  <tbody>{v.compare.rows.map((r) => <tr key={r.key} className="border-t border-[var(--bd)]" data-testid="compare-row"><th scope="row" className="py-1 pr-3 font-normal">{r.label}</th><td className="pr-3 tabular-nums">{r.before}</td><td className="tabular-nums">{r.after}</td></tr>)}</tbody>
                </table>)}
              <p className="mt-1 text-[var(--t2)]" data-testid="compare-note">{v.compare.note}</p>
            </div>)}
          <MethodPicker tool={tool} latest={v.latest} methods={v.methods} busy={busy} basicsImpact={basicsImpact} onMethod={onMethod} />
          <div className="mt-4 border-t border-[var(--bd)] pt-3" data-testid={`${id}-recheck`} data-due={String(v.recheckDue)} data-on={v.recheckOn ?? ''}>
            {v.recheckDue ? (<>
              <p>확인한 지 2주가 지났어요. 다시 해 보면 앞 결과와 나란히 볼 수 있어요.{v.freshSetLeft ? ` 다른 ${SET_WORD[tool]}${tool === 'speed_check' ? '로' : '으로'} 내요.` : ` 다른 ${SET_WORD[tool]}이 더 없어, 전에 한 것을 다시 내요(기억한 것이 섞일 수 있어요).`}</p>
              <button type="button" className={`${btn} mt-2`} disabled={busy} onClick={onStart} data-testid={`${id}-again`}>다시 확인하기</button>
            </>) : <p className="text-[var(--t2)]">{v.recheckOn ? `${dateText(`${v.recheckOn}T12:00:00+09:00`)}쯤 같은 확인을 다시 권할게요 — 방법을 2주 해 본 뒤 달라진 것을 보려고요.` : ''}</p>}
          </div>
        </div>
      )}
    </section>
  )
}

/** 새 화면(screenV2)에서 옛 컴포넌트 글자를 쉬운 말로(plain-words) — 꺼짐이면 그대로 */
const PBasisBar = withPlain(BasisBar)
const PGoalForm = withPlain(GoalForm)
const PRecords = withPlain(Records)
const PCurrent = withPlain(Current)
const PGapList = withPlain(GapList)
const PPlan = withPlain(Plan)
const PGapTextbook = withPlain(GapTextbook)
const PMaterial = withPlain(Material)
const PWeekTasks = withPlain(WeekTasks)
const PWeekPaused = withPlain(WeekPaused)
const PReplan = withPlain(Replan)
const PShortCheck = withPlain(ShortCheck)
const PLessonsPerWeek = withPlain(LessonsPerWeek)
const PBasisPicker = withPlain(BasisPicker)
const PCheckPanel = withPlain(CheckPanel)
const POtherBasis = withPlain(OtherBasis)
