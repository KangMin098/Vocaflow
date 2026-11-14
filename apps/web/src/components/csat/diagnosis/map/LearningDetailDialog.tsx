// apps/web/src/components/csat/diagnosis/map/LearningDetailDialog.tsx
// One persistent dialog for map TASKs, linked workspaces, evidence and editable plans.
'use client'

import { ArrowRight, ClipboardList, FileSearch, LayoutList, PlayCircle, Target } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, type KeyboardEvent } from 'react'
import { track } from '@/lib/analytics/client'

import type { MapPageData } from '@/lib/csat/map/load'
import { nodeLine } from '@/lib/csat/map/v62/node-line'
import { DOMAIN_NAME, taskOf, type TaskId } from '@/lib/csat/map/v4/definition'
import type { V4View } from '@/lib/csat/map/v4/compose'
import type { TaskInspectorDTO } from '@/lib/csat/map/v62/graph'
import { outgoingCtx, type ReturnNote } from '@/lib/csat/map/v62/return-ctx'
import { wsOfTask, type WsRow } from '@/lib/csat/map/v62/workspace-list'
import { withMapReturn } from '@/lib/csat/map-return'

import { MapDialog } from './MapDialog'
import { PopupList, PopupRow, PopupSection } from './PopupContent'
import { BLOCKED_LABEL, EVIDENCE_V62_LABEL, NEED_V62_LABEL, TaskInspector, type ReturnRef } from './TaskInspector'
import { WorkspaceContent } from './WorkspaceModal'
import { TaskLearningScene } from './TaskLearningScene'
import { VocabLearningCard } from './VocabLearningCard'
import { Amount, StageTrack, wsIcon, WS_STATE_LABEL } from './WorkspaceList'
import d from './detail.module.css'
import p from './popup.module.css'

export type DetailTab = 'overview' | 'evidence' | 'plan'
export type DetailState = { id: string | null; task: TaskId | null; tab: DetailTab }

export function LearningDetailDialog({ state, ins, row, rows, view, data, past, goal, reason, notes, returnRef, returned, onTab, onClose, onPickTask, onPickWorkspace }: {
  state: DetailState; ins: TaskInspectorDTO; row: WsRow | null; rows: WsRow[]; view: V4View; data: MapPageData; past: boolean; goal: number; reason: string | null
  notes: readonly ReturnNote[] | null; returnRef: ReturnRef; returned: { task: TaskId; lines: string[] } | null
  onTab: (tab: DetailTab) => void; onClose: () => void; onPickTask: (task: TaskId) => void; onPickWorkspace: (id: string, tab?: DetailTab) => void
}) {
  const taskMode = state.task !== null
  const title = taskMode ? taskOf(ins.task.id).name : row?.name ?? '학습 상세'
  const Icon = wsIcon(row?.id ?? '')
  const hasPlan = !!row && !!view.plans[row.id]
  const tab = state.tab === 'plan' && !hasPlan ? 'overview' : state.tab
  const selectTab = (next: DetailTab) => {
    if (next === tab) return
    track({ name: 'csat_path_chosen', props: { axis: 'map_detail', need: 'none', action: 'go', tab: next, source: taskMode ? 'task' : 'workspace' } })
    onTab(next)
  }
  const tabs = [{ id: 'overview', label: '개요', Icon: LayoutList }, { id: 'evidence', label: '근거 · 학습 경로', Icon: FileSearch }, { id: 'plan', label: '학습계획', Icon: ClipboardList }] as const
  const next = taskMode ? ins.next : row?.next
  const links = wsOfTask(rows, ins.task.id)
  const panelRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // One persistent dialog keeps its identity; each selected view starts at its heading.
    if (panelRef.current?.parentElement) panelRef.current.parentElement.scrollTop = 0
  }, [tab, state.task, row?.id])
  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    const enabled = tabs.filter(t => t.id !== 'plan' || hasPlan)
    const index = enabled.findIndex(t => t.id === tab)
    const at = e.key === 'Home' ? 0 : e.key === 'End' ? enabled.length - 1 : (index + (e.key === 'ArrowRight' ? 1 : -1) + enabled.length) % enabled.length
    selectTab(enabled[at].id)
    document.getElementById(`detail-tab-${enabled[at].id}`)?.focus()
  }
  return <MapDialog wide labelledBy="learning-detail-title" testId={taskMode ? 'task-detail' : 'ws-modal'} dataWs={row?.id} onClose={onClose}
    head={<>
      <span className={d.identityIcon} aria-hidden="true"><Icon size={18} /></span>
      <div className={d.identity}><h2 id="learning-detail-title" className={d.title}>{title}</h2><span className={d.eyebrow}>{taskMode ? `${DOMAIN_NAME[ins.task.domain]} · 학습지도` : '학습 묶음'}</span></div>
      <div className={d.tabs} role="tablist" aria-label="학습 상세 보기">{tabs.map(t => <button key={t.id} id={`detail-tab-${t.id}`} type="button" role="tab" aria-selected={tab === t.id} aria-controls="learning-detail-panel" tabIndex={tab === t.id ? 0 : -1} disabled={t.id === 'plan' && !hasPlan} className={d.tab} onClick={() => selectTab(t.id)} onKeyDown={onKey} data-testid={t.id === 'plan' ? 'ws-tab-plan' : t.id === 'overview' ? 'ws-tab-overview' : 'detail-tab-evidence'}><span><t.Icon size={13} aria-hidden="true" />{t.label}</span></button>)}</div>
    </>}
    foot={<><span className={d.footNote}>{past ? '과거 기준 · 보기 전용' : '실제 수행 기록 기준'}</span>{!taskMode && row && <span className={d.state}>{WS_STATE_LABEL[row.state]}</span>}{next && !past ? <Link className={p.pillBtn} data-testid="ws-modal-next" href={withMapReturn(next.href, outgoingCtx(data.v4?.saved, state.task ?? row?.next?.task ?? ins.task.id, row?.id ?? null))}><PlayCircle size={14} aria-hidden="true" />{next.label}<ArrowRight size={14} aria-hidden="true" /></Link> : <button type="button" className={p.pillBtn} onClick={onClose}>닫기</button>}</>}
  >
    <div ref={panelRef} id="learning-detail-panel" role="tabpanel" aria-labelledby={`detail-tab-${tab}`} className={d.panel} data-tab={tab}>
      {tab === 'evidence' ? <div className={d.evidence}><TaskInspector key={ins.task.id} embedded ins={ins} view={view} data={data} past={past} restoreWs={row?.id ?? null} planOpen={false} onTogglePlan={id => onPickWorkspace(id, 'plan')} returned={notes} returnRef={returnRef} /></div> : <>
        {tab === 'overview' && taskMode && <div className={d.taskOverview}>
          <TaskLearningScene task={ins.task.id} criterion={taskOf(ins.task.id).learner_criterion}/>
          <section className={d.recordStrip} aria-label="내 확인 상태"><Target size={18} aria-hidden="true"/><div><span data-testid="pop-evidence">{nodeLine(ins.task.id, view.asIs, EVIDENCE_V62_LABEL[ins.now.evidence], data.v4?.otherEffort, data.v4?.changes?.byTask[ins.task.id]).text}</span>{ins.now.need && <small>{NEED_V62_LABEL[ins.now.need]}</small>}</div><button type="button" className={d.textButton} onClick={() => selectTab('evidence')} data-testid="pop-detail">내 기록·기출 보기<ArrowRight size={14} aria-hidden="true"/></button></section>
          {ins.task.id==='v.core_meaning' && !past && <VocabLearningCard compact kind="support" taskName={title} ctx={outgoingCtx(data.v4?.saved, ins.task.id, row?.id??null)}/>}
          <PopupSection id="detail-workspaces" title="함께 연습할 학습 묶음" icon={LayoutList}>
            {links.length ? <PopupList label="연결된 학습 묶음">{links.map(link => { const target = rows.find(r => r.id === link.id)!; return <PopupRow key={link.id} icon={wsIcon(target.id)} title={target.name} description={link.link === 'core' ? '이 힘을 중심으로 연습해요' : '다른 힘과 함께 연습해요'} end={link.link === 'core' ? '중심' : '함께'} onClick={() => onPickWorkspace(link.id)} testId="detail-workspace-link" /> })}</PopupList> : <p data-testid="pop-no-ws">이 학습의 자료를 준비하고 있어요.</p>}
          </PopupSection>
        </div>}
        {row && (!taskMode || tab==='plan') ? <>
          {tab === 'overview' && <div className={d.workspaceStrip}><strong>{row.name}</strong><StageTrack row={row} /><Amount row={row} /></div>}
          <div className={tab === 'overview' ? d.workspaceOverview : d.plan}><WorkspaceContent row={row} view={view} data={data} past={past} goal={goal} reason={reason} tab={tab === 'plan' ? 'plan' : 'overview'} onPickTask={onPickTask} returned={returned} /></div>
        </> : !taskMode ? <section className={d.empty}><h3>학습 자료 준비 상태</h3><p>{BLOCKED_LABEL[ins.blocked ?? 'no_next_activity']}</p></section> : null}
      </>}
    </div>
  </MapDialog>
}
