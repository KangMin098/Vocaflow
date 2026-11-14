// apps/web/src/components/csat/diagnosis/map/UnifiedLearningMap.tsx
//
// 학습지도 v6.2 단일 지도 — `/csat` 홈 · `?tab=map` · `?tab=map&view=full` 이 모두 이 화면 하나를 쓴다(교육 그래프 · 판정 출처 하나).
// LM-W1(2026-10-15) 학습지도 × Workspace 통합 — 위에서 아래로 한 줄기:
//   ① 상단 컴팩트 띠(목표 · 기록 · 지금 상태 · 다음 한 행동)   ② 관계도 캔버스(6영역 열 · TASK 30 · 관계선 — 화면 폭 전체)
//   ③ Workspace 리스트(홈은 배너 직후, 다른 진입은 캔버스 아래)   ④ TASK · Workspace 공통 상세   ⑤ PLAN 편집 = 상세의 계획 탭
// 선택(TASK · Workspace)과 열린 팝업은 **여기 한 곳**이 갖는다 — 리스트 · 지도 · 팝업은 값을 받고 요청만 올린다(서로 상태를 되먹이지 않는다).
// TASK 를 고르면 그 TASK 를 담은 Workspace 로(지금 Workspace 가 이미 담으면 그대로), Workspace 를 고르면 그 중심 TASK 로(지금 TASK 가 담기면 그대로).
// 고른 문맥은 주소(map_task · ws)에 replaceState 로 실어 새로 고침 · 뒤로가기 · 학습 후 복귀에서 같은 문맥으로 돌아온다(정본 TASK id · 묶음 id).
// 판정은 하지 않는다 — composeV4 → ranksOf · goalCoverageLedger · taskInspector · workspaceRows 결과만 그린다. 퍼센트 · 숙달 막대 없음.
// 기하: 참조 3B Access map 의 「종류별 열」(spec.json — 노드 206×46 · 피치 272). 개요는 고른 영역 열만 노드 폭, view=full 은 모든 열 노드 폭 + 캔버스 안 가로 스크롤.

'use client'

import { Boxes, Headphones, Map as MapIcon, MoreVertical, Search, Timer, X } from 'lucide-react'
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useTransition, type ReactNode, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useRouter } from 'next/navigation'

import { track } from '@/lib/analytics/client'
import type { MapPageData } from '@/lib/csat/map/load'
import type { MapReturnCtx } from '@/lib/csat/map-return'
import { composeV4, confirmLinksOf } from '@/lib/csat/map/v4/compose'
import { taskOf, type Domain, type TaskId } from '@/lib/csat/map/v4/definition'
import { goalCoverageLedger } from '@/lib/csat/map/v62/coverage'
import { domainTaskGraph, taskInspector, type GraphTask } from '@/lib/csat/map/v62/graph'
import type { WorkspacePlan } from '@/lib/csat/map/v4/workspace'
import { goalPlanRows } from '@/lib/csat/map/v62/goal-plan'
import { goalLearning, type GoalLearning } from '@/lib/csat/map/v62/goal-learning'
import { ReplanPanel } from './ReplanPanel'
import { ranksOf } from '@/lib/csat/map/v62/rank'
import { RETURN_NOTE_LABEL, returnNotes } from '@/lib/csat/map/v62/return-ctx'
import { taskForWs, workspaceRows, wsForTask, wsLinkOf, type WsLink } from '@/lib/csat/map/v62/workspace-list'

import type { CoreCode } from '@/lib/csat/map/core'

import { useGoal } from './GoalBar'
import { GoalPlanSummary } from './GoalPlanSummary'
import { GoalSchedule } from './GoalSchedule'
import { FinalAssessment } from './FinalAssessment'
import { GoalOutcome } from './GoalOutcome'
import { AXIS_ICON } from './icons'
import { GoalRecordBar } from './GoalRecordBar'
import { EVIDENCE_V62_LABEL, NEED_V62_LABEL, returnLinesFor } from './TaskInspector'
import { nodeLine } from '@/lib/csat/map/v62/node-line'
import { goalGapOf } from '@/lib/csat/map/today'
import { LearningDetailDialog, type DetailState, type DetailTab } from './LearningDetailDialog'
import u from './unified.module.css'
import { MapReadUnavailable } from './MapReadUnavailable'
import { evidenceReadOf } from '@/lib/csat/map/v62/evidence-read'
import { WorkspaceList } from './WorkspaceList'
import { nearestTask } from './task-proximity'

export type UnifiedMode = 'core' | 'full'

const FALLBACK_TASK: TaskId = 'r.central_meaning'

/**
 * 이 탭(브라우저 문서) 동안만 남는 지도 문맥 — 계획 저장 뒤 라우터 새로 고침으로 지도가 다시 올라올 때 열린 계획 모달을 잇는 데만 쓴다.
 * 고른 TASK · Workspace 는 주소(map_task · ws)가 정본이다.
 */
const SESSION_CTX: { selected: TaskId | null; ws: string | null; modal: DetailState | null } = { selected: null, ws: null, modal: null }

/** 대표 학습 묶음을 고른 이유(계획 머리에 한 줄) — 약점 확정 문구가 아니다 */
const REASON_LABEL: Record<NonNullable<WorkspacePlan['reason']>, string> = {
  goal_need: '목표와 관련된 확인 · 학습 순서에서 가장 앞에 있어요.',
  verified_need: '혼자 풀어 본 결과 연습이 필요하다고 나온 원리예요.',
  checking: '확인을 시작한 원리예요. 이어서 확인해요.',
  axis_check_first: '기출 기록에서 먼저 확인할 후보로 보인 영역이에요. 약점으로 정한 것은 아니에요.',
  available: '지금 바로 확인할 수 있는 묶음이에요. 결과를 보고 다음을 정해요.',
}

type WsSlug = 'central-meaning' | 'option-match' | 'evidence-locate' | 'cohesion'
/** 학습 묶음 id → 분석 이벤트의 닫힌 열거형(D3) */
export function wsSlug(id: string | null): WsSlug | null {
  const s = id?.replace(/^ws\./, '') ?? null
  return s === 'central-meaning' || s === 'option-match' || s === 'evidence-locate' || s === 'cohesion' ? s : null
}

type UnifiedProps = { data: MapPageData; mode: UnifiedMode; recordHref: string; asOf?: string; restore?: MapReturnCtx | null; viewToggle?: ReactNode; workspaceFirst?: boolean }

/**
 * T-0078 — 필수 원장(확인 첫 시도 · 수행 기록)을 못 읽으면 지도를 0건으로 계산하지 않고 복구 상태만 그린다.
 *   지도 본체는 읽힌 데이터가 왔을 때 새로 마운트돼 복귀 문맥(map_task · ws · map_plan)으로 처음 상태를 잡는다(빈 데이터로 굳은 상태를 잇지 않는다)
 */
export function UnifiedLearningMap(props: UnifiedProps) {
  const router = useRouter()
  const [retrying, startRetry] = useTransition()
  if (props.data.v4 && props.data.now && evidenceReadOf(props.data) !== 'ok') {
    return <MapReadUnavailable retrying={retrying} onRetry={() => startRetry(() => router.refresh())} />
  }
  return <UnifiedLearningMapView {...props} />
}

function UnifiedLearningMapView({ data, mode, recordHref, asOf, restore = null, viewToggle = null, workspaceFirst = false }: UnifiedProps) {
  const [homePanel, setHomePanel] = useState<'workspace' | 'map'>(() => restore?.mapTask || restore?.ws ? 'map' : 'workspace')
  const homeTabId = useId()
  const g = useGoal(data)
  const goalSet = data.model.goalSet || g.saved
  const view = useMemo(() => composeV4(data, { score: g.goal, set: goalSet }, asOf), [data, g.goal, goalSet, asOf])
  const graph = useMemo(() => domainTaskGraph(), [])
  const ranks = useMemo(() => (view ? ranksOf(view) : null), [view])
  const rows = useMemo(() => (view ? workspaceRows(view, data.v4?.pastItemTargets) : []), [view, data.v4?.pastItemTargets])
  const summary = useMemo(() => view && ranks ? goalPlanRows(view, ranks, data.v4?.saved) : null, [view, ranks, data.v4?.saved])
  const previousLearning = useRef<GoalLearning | null>(null)
  const learning = useMemo(() => summary && view && data.now ? goalLearning({ summary, saved: data.v4?.saved ?? null, plans: view.plans, taskPlans: view.taskPlans, sessions: data.v4?.sessions ?? [], activity: data.lifecycleActivity ?? [], asOf: data.now, profileWeeklyMinutes: data.v4?.profileWeeklyMinutes, finalAssessment: data.v4?.finalAssessment, previous: previousLearning.current }) : null, [summary, view, data])
  useEffect(() => { previousLearning.current = learning }, [learning])
  const ledger = useMemo(() => {
    if (!view) return null
    const confirmItems = Object.fromEntries(Object.entries(confirmLinksOf(data)).map(([k, l]) => [k, l.length]))
    // 시험 카탈로그 대조는 서버 실측(scripts/csat/map/v62/product-availability)에서 — 화면은 대조 전이면 unknown 으로 둔다(0 · 100 아님)
    return goalCoverageLedger({ view, exams: [], confirmItems, transferItems: data.v4?.transferItems ?? {} })
  }, [view, data])

  // 처음 고를 TASK — 복귀한 TASK(정의에 있을 때만) → 이 탭에서 방금 보던 TASK → 지금 할 수 있는 첫 행동 → 첫 학습 요구 → 글의 핵심
  const known = (id: string | null | undefined) => (id && graph.tasks.some((t) => t.id === id) ? (id as TaskId) : null)
  const initial = useMemo<TaskId>(
    () => known(restore?.mapTask) ?? known(SESSION_CTX.selected) ?? ranks?.actionRank[0]?.task ?? ranks?.needRank[0]?.task ?? FALLBACK_TASK,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [restore?.mapTask, graph.tasks, ranks],
  )
  const [selected, setSelected] = useState<TaskId>(initial)
  // 처음 Workspace — 복귀 문맥의 묶음(리스트에 있고 고른 TASK 를 담을 때) → 탭 기억 → 고른 TASK 의 묶음
  const [ws, setWs] = useState<string | null>(() => {
    const has = (id: string | null | undefined) => (id && rows.some((r) => r.id === id) ? id : null)
    return wsForTask(rows, initial, has(restore?.ws) ?? (restore?.mapTask ? null : has(SESSION_CTX.ws)))
  })
  const [focus, setFocus] = useState<Domain | null>(() => (mode === 'full' ? null : taskOf(initial).axis))
  const [query, setQuery] = useState('')
  // 초점(3B Access map 「Click to focus」) — 처음엔 꺼져 지도 전체가 선명하다. 노드 · Workspace 를 고르면 켜지고(관련만 선명 · 나머지 흐림) Esc 로 끈다.
  // 복귀 문맥(map_task · ws)으로 들어오면 켠 채로 시작한다(떠날 때 보던 초점)
  const [lit, setLit] = useState<boolean>(() => !!(restore?.mapTask || restore?.ws))
  // 열린 계획 모달 — ① 학습 뒤 복귀(저장 계획 문맥 ws + map_plan)면 그 묶음의 계획 탭을 다시 연다(옛 「계획 열림」 복귀 계약)
  //   ② 계획 저장 뒤 서버가 화면을 다시 그리면 열려 있던 모달을 잇는다. 주소의 map_task · ws 만으로는(새로 고침) 열지 않는다
  const [modal, setModal] = useState<DetailState | null>(() => {
    if (restore?.ws && restore.mapPlan && view?.plans[restore.ws]) return { id: restore.ws, tab: 'plan', task: null }
    return !restore?.mapPlan && SESSION_CTX.modal && (!SESSION_CTX.modal.id || view?.plans[SESSION_CTX.modal.id]) ? SESSION_CTX.modal : null
  })
  const opener = useRef<HTMLElement | null>(null)

  const rank = new Map(ranks?.actionRank.slice(0, 3).map((e, i) => [e.task, i + 1]) ?? [])
  const needOf = new Map(ranks?.needRank.map((e) => [e.task, e]) ?? [])
  const row = ws ? rows.find((r) => r.id === ws) ?? null : null

  // 고른 문맥 → 탭 기억 · 주소(replaceState — 새로 고침 · 뒤로가기에서 같은 문맥). 다른 쿼리(tab · view · asof)는 그대로 둔다
  useEffect(() => {
    // T-0078 — 계산 결과가 없으면(읽기 실패) 대체 TASK 로 탭 기억 · 주소 문맥(map_task · ws · 일회성 복귀 키)을 덮지 않는다 — 재조회 뒤 같은 문맥에서 잇는다
    if (!view) return
    SESSION_CTX.selected = selected
    SESSION_CTX.ws = ws
    SESSION_CTX.modal = modal
    const url = new URL(window.location.href)
    // 복귀 링크의 일회성 문맥(저장 계획 · 목표 버전 · 학습자 묶음 UUID)은 처음 그릴 때 한 번 쓰고 지운다 — 새로 고침마다 계획 모달 · 알림이 다시 뜨지 않게
    for (const k of ['map_ws', 'map_plan', 'map_goal']) url.searchParams.delete(k)
    // 초점이 있을 때만 주소에 싣는다 — 고르지 않은 처음 화면을 새로 고쳐도 초점이 저절로 켜지지 않게
    if (lit) url.searchParams.set('map_task', selected)
    else url.searchParams.delete('map_task')
    if (lit && ws) url.searchParams.set('ws', ws)
    else url.searchParams.delete('ws')
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url.href)
  }, [selected, ws, modal, lit, view])
  // 지도 진입(목표 점수만 — 숫자) · TASK 열기(닫힌 열거형). 옛 지도가 보내던 계측을 그대로 잇는다(D2 · D3)
  useEffect(() => {
    if (workspaceFirst && homePanel !== 'map') return
    track({ name: 'csat_map_viewed', props: { goal: goalSet ? g.goal : 0 } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceFirst, homePanel])

  /** Selection and detail share one TASK/Workspace context. */
  const chooseTask = (id: TaskId, openDetail = false) => {
    if (id !== selected) track({ name: 'csat_map_node_opened', props: { kind: 'task' } })
    setLit(true)
    setSelected(id)
    const nextWs = wsForTask(rows, id, ws)
    setWs(nextWs)
    if (mode !== 'full') setFocus(taskOf(id).axis)
    if (openDetail) {
      if (!modal) {
        opener.current = document.activeElement as HTMLElement | null
        track({ name: 'csat_path_chosen', props: { axis: 'map_detail', need: 'none', action: 'open', source: 'task' } })
      }
      setModal({ id: nextWs, task: id, tab: 'overview' })
    }
  }
  /** Workspace 고르기 — 지도에 중심 · 지원 TASK 를 강조. TASK 는 지금 것이 담기면 그대로, 아니면 첫 중심 TASK(팝업은 닫는다) */
  //   팝업으로 열 때(openWs)는 지금 TASK 가 담겨 있어도 그 묶음의 첫 중심 TASK 로 바꾼다 — 이어 열면 주소의 map_task 가 앞 묶음 것으로 남던 결함(지시 #8-5)
  const chooseWs = (id: string, ownTask = false) => {
    const r = rows.find((x) => x.id === id)
    if (!r) return
    setLit(true)
    setWs(id)
    const t = taskForWs(r, ownTask ? null : selected)
    if (t && t !== selected) {
      setSelected(t)
      if (mode !== 'full') setFocus(taskOf(t).axis)
    }
  }
  const openWs = (id: string, from: HTMLElement | null, tab: DetailTab = 'overview') => {
    if (!modal) track({ name: 'csat_path_chosen', props: { axis: 'map_detail', need: 'none', action: 'open', source: 'workspace' } })
    opener.current = from ?? document.activeElement as HTMLElement | null
    chooseWs(id, true)
    setModal({ id, tab, task: null })
  }
  const closeModal = useCallback(() => {
    setModal(null)
    const back = opener.current
    requestAnimationFrame(() => back?.isConnected && back.focus())
  }, [])
  // Esc — 열린 팝업 · 모달 · 드로어가 없을 때 초점을 끈다(3B 와 같은 해제)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || modal || document.querySelector('[aria-modal="true"], [data-testid="goal-popover"]')) return
      setLit(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [modal])
  // 대표 학습 묶음 노출 — 묶음 · 이유가 바뀔 때만(기존 NeedPanel 과 같은 이벤트)
  const primaryWs = wsSlug(view?.plan.primary?.id ?? null)
  const primaryReason = view?.plan.reason ?? null
  useEffect(() => {
    if (!view) return
    track({ name: 'csat_workspace_opened', props: { workspace: primaryWs ?? 'none', reason: primaryReason ?? 'none', goal_set: goalSet } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primaryWs, primaryReason, goalSet, view !== null])

  const q = query.trim()
  const matches = q ? new Set(graph.tasks.filter((t) => t.name.includes(q) || t.id.includes(q.toLowerCase()) || t.display.toLowerCase() === q.toLowerCase()).map((t) => t.id)) : null

  // 관계선 — 노드 중심 좌표를 재서 그린다. 평소엔 승인 관계만 희미하게. 진하게: 고른 TASK 의 관계 + 고른 Workspace 안의 TASK 끼리 관계
  const canvasRef = useRef<HTMLDivElement>(null)
  const [hovered, setHovered] = useState<TaskId | null>(null)
  const [focused, setFocused] = useState<TaskId | null>(null)
  const pointerFrame = useRef<number | null>(null)
  const preview = modal ? null : hovered ?? focused
  const clearHover = () => {
    if (pointerFrame.current !== null) cancelAnimationFrame(pointerFrame.current)
    pointerFrame.current = null
    setHovered(null)
  }
  useEffect(() => () => {
    if (pointerFrame.current !== null) cancelAnimationFrame(pointerFrame.current)
  }, [])
  const [lines, setLines] = useState<{ id: string; from: TaskId; to: TaskId; d: string; approval: 'approved' | 'proposed'; active: boolean }[]>([])
  const wsSet = useMemo(() => new Set<string>(lit && row ? [...row.core, ...row.support] : []), [row, lit])
  // 초점일 때 선명하게 남길 TASK — 고른 TASK · 그와 관계선으로 이어진 TASK · 고른 Workspace 의 TASK(나머지는 흐림 · 숨기지 않음)
  const related = useMemo(() => {
    const target = preview ?? (lit ? selected : null)
    if (!target) return null
    const out = new Set<string>(preview ? [target] : [target, ...wsSet])
    for (const e of graph.edges) {
      if (e.from === target) out.add(e.to)
      if (e.to === target) out.add(e.from)
    }
    return out
  }, [lit, selected, wsSet, graph.edges, preview])
  useLayoutEffect(() => {
    const el = canvasRef.current
    if (!el) return
    const draw = () => {
      const box = el.getBoundingClientRect()
      const gap = parseFloat(getComputedStyle(el.querySelector(`.${u.cols}`)!).columnGap)
      const rowGap = parseFloat(getComputedStyle(el.querySelector(`.${u.nodes}`)!).rowGap)
      const domainIndex = (id: string) => graph.domains.findIndex(domain => domain.id === taskOf(id).axis)
      const at = (id: string) => {
        const n = el.querySelector<HTMLElement>(`[data-node="${CSS.escape(id)}"]`)
        if (!n) return null
        const r = n.getBoundingClientRect()
        return { l: r.left - box.left, r: r.right - box.left, bottom: r.bottom - box.top, y: r.top - box.top + r.height / 2 }
      }
      const out: typeof lines = []
      for (const e of graph.edges) {
        const active = preview ? e.from === preview || e.to === preview : lit && (e.from === selected || e.to === selected || (wsSet.has(e.from) && wsSet.has(e.to)))
        if (!active && e.approval !== 'approved') continue
        const a = at(e.from)
        const b = at(e.to)
        if (!a || !b) continue
        // 같은 열 안의 연결은 열 오른쪽으로 둥글게, 다른 열은 가까운 변끼리
        const same = Math.abs(a.l - b.l) < 4
        // 여러 열을 건너는 선은 같은 높이의 카드 사이 빈 행으로 우회한다.
        // 곧바로 베지어 곡선을 그리면 중간 열의 TASK 뒤에 가려 연결이 끊겨 보인다.
        const skipsColumn = Math.abs(domainIndex(e.from) - domainIndex(e.to)) > 1
        const forward = a.l < b.l
        const source = forward ? a.r : a.l
        const target = forward ? b.l : b.r
        const outX = source + (forward ? gap / 2 : -gap / 2)
        const inX = target + (forward ? -gap / 2 : gap / 2)
        const laneY = a.bottom + rowGap / 2
        const d = skipsColumn
          ? `M ${source} ${a.y} H ${outX} V ${laneY} H ${inX} V ${b.y} H ${target}`
          : same
          ? `M ${a.r} ${a.y} C ${a.r + 22} ${a.y}, ${b.r + 22} ${b.y}, ${b.r} ${b.y}`
          : a.l < b.l
            ? `M ${a.r} ${a.y} C ${(a.r + b.l) / 2} ${a.y}, ${(a.r + b.l) / 2} ${b.y}, ${b.l} ${b.y}`
            : `M ${a.l} ${a.y} C ${(a.l + b.r) / 2} ${a.y}, ${(a.l + b.r) / 2} ${b.y}, ${b.r} ${b.y}`
        out.push({ id: e.id, from: e.from, to: e.to, d, approval: e.approval, active })
      }
      setLines(out)
    }
    draw()
    const ro = new ResizeObserver(draw)
    ro.observe(el)
    return () => ro.disconnect()
  }, [graph.edges, graph.domains, selected, wsSet, lit, focus, mode, q, preview])

  if (!view || !ranks) return null
  const ins = taskInspector(selected, view, ranks, ledger)
  // 돌아온 문맥 vs 지금 저장 상태 — 바뀐 점만 알린다(옛 계획 · Workspace 를 되살리지 않는다)
  const notes = returnNotes(data.v4?.saved, restore)
  const past = view.asIs.mode === 'past_reanalysis'
  const modalRow = modal ? rows.find((r) => r.id === modal.id) ?? null : null

  const workspace = (
      <WorkspaceList
        rows={rows}
        ranks={ranks}
        data={data}
        past={past}
        selectedTask={lit ? selected : null}
        selectedWs={lit ? ws : null}
        onSelectWs={(id) => {
          const chosen = rows.find((r) => r.id === id)
          const target = chosen ? taskForWs(chosen, selected) : null
          chooseWs(id)
          if (workspaceFirst) setHomePanel('map')
          if (target) requestAnimationFrame(() => {
            const node = document.querySelector<HTMLElement>(`[data-node="${CSS.escape(target)}"]`)
            node?.scrollIntoView({ block: 'center', inline: 'nearest' })
            node?.focus({ preventScroll: true })
          })
        }}
        onOpenWs={(id, el) => openWs(id, el)}
        onSelectTask={(id) => chooseTask(id, true)}
      />
  )

  const selectHomePanel = (panel: 'workspace' | 'map') => {
    if (panel === homePanel) return
    setHomePanel(panel)
    track({ name: 'csat_path_chosen', props: { axis: 'home_panel', need: 'none', action: 'apply', view: panel } })
  }
  const mapContent = (<>
      <GoalRecordBar data={data} g={g} goalSet={goalSet} asIs={view.asIs} view={view} ranks={ranks} recordHref={recordHref} past={past} currentHref={`${recordHref.split('?')[0]}?tab=map${mode === 'full' ? '&view=full' : ''}`} onSelect={(id) => chooseTask(id, false)} selected={selected} onOpenWs={(id, tab) => openWs(id, null, tab)} />
      {/* T-0070 — 목표 → TASK 별 근거 · 이번 학습량 · 도달 조건 → 지금 할 행동 · 같은 Workspace 계획 · 자료(접힌 요약 · 새 순위 없음) */}
      <GoalPlanSummary data={summary!} runnableSets={rows.filter((r) => r.next !== null).length} goalSet={goalSet} saved={data.v4?.saved ?? null} past={past} evidence={view.evidence ?? null} onSelect={(id) => chooseTask(id, false)} onOpenWs={(id, tab) => openWs(id, null, tab)} />
      {learning && <GoalSchedule learning={learning} past={past} onOpenWs={(id, tab) => openWs(id, null, tab)} />}
      {/* GOAL-ACHIEVEMENT 3차 — 목표 뒤 실제 시험 기록으로 목표 대비 판정(TASK 활동과 분리) */}
      <GoalOutcome outcome={learning?.outcome ?? null} past={past} gap={view ? goalGapOf(goalSet, g.goal, view.asIs.sessions.filter((x) => x.excluded !== 'after_as_of')) : null} />
      {/* 최종 평가 결속 — 학습자가 정한 응시일의 목표 시험 기록 하나로만 최종 목표를 판정한다 */}
      {!past && learning?.goal && learning.final && <FinalAssessment goal={learning.goal} final={learning.final} />}
      {!past && learning && <ReplanPanel p={learning.replan} onOpenWs={(id, tab) => openWs(id, null, tab)} />}

      <section className={u.canvasCard} aria-labelledby="umap-h">
        <div className={u.canvasHead}>
          <h2 id="umap-h" className={u.h}>학습지도</h2>
          <p className={u.headNote}>
            영역 {graph.domains.length} · 학습 항목 {graph.counts.tasks} · 번호 = 먼저 볼 순서
            <a href="#ws-h" className={u.wsJump} data-testid="umap-ws-jump" onClick={(e) => {
              e.preventDefault()
              const heading = document.getElementById('ws-h')
              heading?.scrollIntoView({ block: 'center' })
              heading?.focus({ preventScroll: true })
            }}>학습 묶음 {rows.length}개 ↓</a>
          </p>
          <label className={u.search}>
            <Search size={14} strokeWidth={1.9} aria-hidden="true" />
            <span className="sr-only">학습 항목 찾기</span>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="학습 항목 이름" aria-label="학습 항목 찾기" data-testid="umap-search" />
          </label>
          {viewToggle}
        </div>
        {notes.length > 0 && (
          <ul className={u.returnNote} data-testid="umap-return-note" role="status">
            {notes.map((n) => <li key={n.kind} data-kind={n.kind}>{RETURN_NOTE_LABEL[n.kind]}</li>)}
          </ul>
        )}
        {past && <p className={u.pastNote} data-testid="umap-past">과거 기준({view.asIs.asOf.slice(0, 10)})으로 다시 분석한 지도예요 — 보기 전용이고 학습 활동은 지금 기준에서 해요.</p>}

        <div className={u.mapStage}>
        <div className={u.canvas} data-focus={focus ?? 'all'} data-mode={mode} data-lit={lit} data-preview={preview ?? ''} data-testid="umap-canvas" onScroll={clearHover}>
         <div ref={canvasRef} className={u.inner} onPointerLeave={clearHover} onPointerMove={(event) => {
           if (event.pointerType === 'touch') return
           const point = { x: event.clientX, y: event.clientY }
           if (pointerFrame.current !== null) cancelAnimationFrame(pointerFrame.current)
           pointerFrame.current = requestAnimationFrame(() => {
             pointerFrame.current = null
             const canvas = canvasRef.current
             if (!canvas) return
             const reach = parseFloat(getComputedStyle(canvas).getPropertyValue('--g-hover-reach')) || 0
             const cards = Array.from(canvas.querySelectorAll<HTMLButtonElement>('[data-node]'), node => {
               const { left, right, top, bottom } = node.getBoundingClientRect()
               return { id: node.dataset.node as TaskId, left, right, top, bottom }
             })
             setHovered(nearestTask(point, cards, reach))
           })
         }}>
          <svg className={u.lines} aria-hidden="true">
            {lines.map((l) => (
              <path key={l.id} d={l.d} className={u.line} data-from={l.from} data-to={l.to} data-approval={l.approval} data-active={l.active} />
            ))}
          </svg>
          <div className={u.cols} data-mode={mode}>
            {graph.domains.map((d) => {
              const wide = mode === 'full' || focus === d.id
              const DomainIcon = AXIS_ICON[d.id as CoreCode]
              return (
                <section key={d.id} className={u.col} data-domain={d.id} data-wide={wide} data-hold={d.hold} aria-label={`${d.id} ${d.name}`}>
                  <button type="button" className={u.colHead} onClick={() => setFocus(focus === d.id && mode !== 'full' ? null : d.id)} aria-pressed={wide} data-testid="umap-domain" title={`${d.id} ${d.name} — ${d.question}`}>
                    <span className={u.colCode}><DomainIcon size={14} aria-hidden="true" /></span>
                    <span className={u.colName}>{d.name}</span>
                    {d.hold ? (
                      <span className={u.colTag}>
                        {d.id === 'L' ? <Headphones size={12} aria-hidden="true" /> : <Timer size={12} aria-hidden="true" />}
                        보류
                      </span>
                    ) : (
                      <span className={u.colTag}>{d.tasks.length}</span>
                    )}
                  </button>
                  <ul className={u.nodes}>
                    {d.tasks.map((id) => (
                      <li key={id}>
                        <Node
                          t={graph.tasks.find((x) => x.id === id)!}
                          selected={lit && selected === id}
                          preview={preview === id}
                          order={rank.get(id) ?? null}
                          link={lit && row ? wsLinkOf(row, id) : null}
                          faded={related !== null && !related.has(id)}
                          dim={matches !== null && !matches.has(id)}
                          need={needOf.get(id)?.need ?? null}
                          {...(() => { const line = nodeLine(id, view.asIs, EVIDENCE_V62_LABEL[taskInspector(id, view, ranks, null).now.evidence], data.v4?.otherEffort, data.v4?.changes?.byTask[id]); return { evidence: line.text, short: line.short } })()}
                          onClick={(element) => { opener.current = element; chooseTask(id, true) }}
                          onFocus={() => setFocused(id)}
                          onBlur={() => setFocused(null)}
                        />
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })}
          </div>
         </div>
        </div>
        {/* 3B Access map 의 떠 있는 알약 — 왼쪽 아래: 안내(초점 없음) / 고른 TASK 요약(초점) · 오른쪽 아래: 범례 */}
        {lit ? (
          <div className={u.dockL} data-testid="umap-dock" data-task={selected}>
            <span className={u.dockName}>{ins.task.name.replace(/\(통합 관찰\)$/, '')}</span>
            <span className={u.dockSub}>{nodeLine(ins.task.id, view.asIs, EVIDENCE_V62_LABEL[ins.now.evidence], data.v4?.otherEffort, data.v4?.changes?.byTask[ins.task.id]).text}{row ? ` · ${row.name}` : ''}</span>
            <button type="button" className={u.dockBtn} onClick={(e) => { opener.current = e.currentTarget; chooseTask(selected, true) }} aria-expanded={modal !== null} aria-haspopup="dialog" data-testid="umap-dock-more" aria-label="이 학습 항목 자세히" title="자세히">
              <MoreVertical size={14} aria-hidden="true" />
            </button>
            <button type="button" className={u.dockBtn} onClick={() => setLit(false)} data-testid="umap-dock-clear" aria-label="초점 해제" title="초점 해제(Esc)">
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <p className={u.dockL} data-testid="umap-dock-help">학습 항목을 누르면 상세 · 영역 제목으로 지도 펼치기 · Esc 초점 해제</p>
        )}
        <p className={u.dockR} data-testid="umap-legend">
          <span className={u.lgItem}><span className={u.lgOrder} aria-hidden="true">1</span>먼저 볼 순서</span>
          <span className={u.lgItem}><span className={u.lgCore} aria-hidden="true" />중심</span>
          <span className={u.lgItem}><span className={u.lgSupport} aria-hidden="true" />지원</span>
          <span className={u.lgItem}><span className={u.lgSolid} aria-hidden="true" />구성 연결</span>
          <span className={u.lgItem}><span className={u.lgDash} aria-hidden="true" />확인 중인 연결</span>
          <span className={u.lgItem}><span className={u.lgInt} aria-hidden="true" />통합 관찰</span>
        </p>
        </div>
      </section>

  </>)

  return (
    <div className={u.wrap} data-testid="unified-map" data-mode={mode} data-selected={selected} data-ws={ws ?? ''} data-lit={lit} data-goal-set={goalSet} data-workspace-first={workspaceFirst}>
      {workspaceFirst ? <>
        <div className={u.homeTabs} role="tablist" aria-label="학습 공간 보기">
          {(['workspace', 'map'] as const).map((panel, index) => <button key={panel} type="button" role="tab" id={homeTabId + '-' + panel} aria-selected={homePanel === panel} aria-controls={homeTabId + '-' + panel + '-content'} tabIndex={homePanel === panel ? 0 : -1} className={u.homeTab} onClick={() => selectHomePanel(panel)} onKeyDown={(event: ReactKeyboardEvent<HTMLButtonElement>) => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
            event.preventDefault()
            const next = event.key === 'Home' ? 'workspace' : event.key === 'End' ? 'map' : index === 0 ? 'map' : 'workspace'
            selectHomePanel(next)
            document.getElementById(homeTabId + '-' + next)?.focus()
          }} data-testid={'home-tab-' + panel}>{panel === 'workspace' ? <Boxes size={15} aria-hidden="true" /> : <MapIcon size={15} aria-hidden="true" />}{panel === 'workspace' ? '학습 묶음' : '학습지도'}{panel === 'workspace' && <span className={u.homeTabCount}>{rows.filter(r => r.kind !== 'preparing').length}</span>}</button>)}
        </div>
        <div id={homeTabId + '-workspace-content'} role="tabpanel" aria-labelledby={homeTabId + '-workspace'} hidden={homePanel !== 'workspace'} className={u.homeWorkspacePanel} data-testid="home-workspace-panel">{workspace}</div>
        <div id={homeTabId + '-map-content'} role="tabpanel" aria-labelledby={homeTabId + '-map'} hidden={homePanel !== 'map'} className={u.homeMapPanel} data-testid="home-map-panel">{mapContent}</div>
      </> : <>{mapContent}{workspace}</>}

      {modal && (
        <LearningDetailDialog
          state={modal} ins={ins} row={modalRow} rows={rows} view={view} data={data} past={past} goal={g.goal}
          reason={modalRow?.id === view.plan.primary?.id && view.plan.reason ? REASON_LABEL[view.plan.reason] : null}
          notes={restore?.mapTask === selected && (restore.mapItem || restore.mapAttempt) ? notes : null}
          returnRef={restore ? { item: restore.mapItem ?? null, attempt: restore.mapAttempt ?? null } : null}
          returned={restore?.mapTask && (restore.mapItem || restore.mapAttempt) && modalRow && (modalRow.core.includes(restore.mapTask as TaskId) || modalRow.support.includes(restore.mapTask as TaskId)) ? { task: restore.mapTask as TaskId, lines: returnLinesFor(restore.mapTask as TaskId, view, data, modalRow.id, notes, { item: restore.mapItem ?? null, attempt: restore.mapAttempt ?? null }) } : null}
          onTab={(tab) => setModal(current => current ? { ...current, tab } : null)}
          onClose={closeModal}
          onPickTask={(id) => chooseTask(id, true)}
          onPickWorkspace={(id, tab = 'overview') => { chooseWs(id); setModal({ id, tab, task: null }) }}
        />
      )}
    </div>
  )
}

function Node({ t, selected, preview, order, link, faded, dim, need, evidence, short, onClick, onFocus, onBlur }: { short: string; t: GraphTask; selected: boolean; preview: boolean; order: number | null; link: WsLink | null; faded: boolean; dim: boolean; need: string | null; evidence: string; onClick: (element: HTMLButtonElement) => void; onFocus: () => void; onBlur: () => void }) {
  const Icon = AXIS_ICON[t.domain as CoreCode]
  return (
    <button
      type="button"
      className={u.node}
      data-node={t.id}
      data-kind={t.kind}
      data-hold={t.hold}
      data-check={t.directCheck}
      data-selected={selected}
      data-preview={preview}
      data-priority={order !== null}
      data-link={link ?? 'none'}
      data-faded={faded}
      data-dim={dim}
      data-testid="umap-node"
      aria-pressed={selected}
      aria-haspopup="dialog"
      title={`${t.name} · ${t.hold ? '보류 · ' : ''}${evidence}`}
      aria-label={`${t.name} — ${evidence}${need ? ` · ${NEED_V62_LABEL[need as keyof typeof NEED_V62_LABEL] ?? ''}` : ''}${order ? ` · 먼저 볼 순서 ${order}` : ''}${link ? ` · 고른 학습 묶음의 ${link === 'core' ? '중심' : '지원'} 학습 항목` : ''} · 누르면 상세 보기`}
      onClick={(e) => onClick(e.currentTarget)}
      onFocus={onFocus}
      onBlur={onBlur}
    >
      {/* Compact cards retain the domain icon, name and evidence. Full names remain accessible. */}
      <span className={u.nodeTile} data-domain={t.domain} aria-hidden="true"><Icon size={16} strokeWidth={1.8} /></span>
      <span className={u.nodeText}>
        <span className={u.nodeName}>
          {t.name.replace(/\(통합 관찰\)$/, '')}</span>
        <span className={u.nodeState}>{t.hold ? '보류' : short}</span>
      </span>
      {order !== null && <span className={u.nodeOrder} aria-hidden="true">{order}</span>}
      {selected && <span className={u.nodeMore} data-testid="node-more" aria-hidden="true"><MoreVertical size={12} /></span>}
    </button>
  )
}
