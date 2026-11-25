// apps/web/src/components/csat/goal/v2/GoalWorkspaceV2.tsx
'use client'
import { createContext, useContext, type ReactNode, type KeyboardEvent } from 'react'
import { BookOpen, ClipboardList, Map, RotateCcw, Target } from 'lucide-react'
import type { GoalReachView } from '@/lib/csat/map/v5/compose'
import { track } from '@/lib/analytics/client'
import s from './goal-journey.module.css'

export type GoalTab = 'today' | 'inputs' | 'map' | 'plan' | 'review'
export const GOAL_TABS = [
  { id: 'today', label: '오늘 할 일', Icon: Target },
  { id: 'inputs', label: '목표·시험 기록', Icon: ClipboardList },
  { id: 'map', label: '진단·오답', Icon: Map },
  { id: 'plan', label: '학습 계획', Icon: BookOpen },
  { id: 'review', label: '점검·도달', Icon: RotateCcw },
] as const
export function tabForAnchor(id: string): GoalTab | null {
  if (['rec-h', 'goal-h', 'basis-h', 'basis-first'].includes(id)) return 'inputs'
  if (['gap-h', 'map-v2-h', 'vocab-check-h', 'speed-check-h'].includes(id)) return 'map'
  if (['plan-h', 'plan-v2-h', 'week-tasks-h'].includes(id)) return 'plan'
  if (['chk-h', 'chk-v2-h', 'progress-v2-h'].includes(id)) return 'review'
  return null
}
export const GoalWorkspaceContext = createContext<{
  active: GoalTab
  enabled: boolean
  select: (tab: GoalTab) => void
}>({ active: 'today', enabled: false, select: () => {} })
/** All children stay mounted: switching views never discards a draft or triggers a save. */
export function GoalAreaV2({ tabs, children }: { tabs: readonly GoalTab[]; children: ReactNode }) {
  const { active, enabled } = useContext(GoalWorkspaceContext)
  return enabled ? (
    <div hidden={!tabs.includes(active)} data-goal-area={tabs.join(' ')}>
      {children}
    </div>
  ) : (
    <>{children}</>
  )
}
export function GoalWorkspaceBodyV2({ children }: { children: ReactNode }) {
  const { active, enabled } = useContext(GoalWorkspaceContext)
  return enabled ? (
    <div id="goal-workspace-panel" role="tabpanel" aria-labelledby={`goal-tab-${active}`}>
      {children}
    </div>
  ) : (
    <>{children}</>
  )
}
export function GoalInputPartV2({
  enabled,
  shown,
  children,
}: {
  enabled: boolean
  shown: boolean
  children: ReactNode
}) {
  return enabled ? <div hidden={!shown}>{children}</div> : <>{children}</>
}
export function GoalRecordScrollV2({ children }: { children: ReactNode }) {
  const { enabled } = useContext(GoalWorkspaceContext)
  return enabled ? <div className={s.recordScroll}>{children}</div> : <>{children}</>
}
export function GoalWorkspaceNavV2({ view }: { view: GoalReachView }) {
  const { active, select } = useContext(GoalWorkspaceContext)
  const choose = (tab: GoalTab) => {
    select(tab)
    track({
      name: 'csat_path_chosen',
      props: { axis: 'goal_workspace', need: 'none', action: 'go', goal_tab: tab },
    })
  }
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const n =
      e.key === 'ArrowRight'
        ? (index + 1) % GOAL_TABS.length
        : e.key === 'ArrowLeft'
          ? (index + GOAL_TABS.length - 1) % GOAL_TABS.length
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? GOAL_TABS.length - 1
              : null
    if (n === null) return
    e.preventDefault()
    choose(GOAL_TABS[n].id)
    document.getElementById(`goal-tab-${GOAL_TABS[n].id}`)?.focus()
  }
  return (
    <div className={s.workspaceNav} role="tablist" aria-label="학습지도 작업면">
      {GOAL_TABS.map(({ id, label, Icon }, i) => (
        <button
          type="button"
          role="tab"
          key={id}
          id={`goal-tab-${id}`}
          data-testid={`goal-tab-${id}`}
          aria-selected={active === id}
          aria-controls="goal-workspace-panel"
          tabIndex={active === id ? 0 : -1}
          onKeyDown={(e) => onKey(e, i)}
          onClick={() => choose(id)}
        >
          <Icon size={16} aria-hidden="true" />
          {label}
          {id === 'review' && view.checkpoints.length > 0 && <span>{view.checkpoints.length}</span>}
        </button>
      ))}
    </div>
  )
}
