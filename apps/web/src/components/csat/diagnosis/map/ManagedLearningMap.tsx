// apps/web/src/components/csat/diagnosis/map/ManagedLearningMap.tsx
'use client'
import { useEffect, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, BookOpen, Search } from 'lucide-react'
import type { LearnerCatalog } from '@/lib/csat/map/management/model'
import { track } from '@/lib/analytics/client'
import s from './managed.module.css'
import { TaskLearningScene } from './TaskLearningScene'
import { MapDialog } from './MapDialog'
import map from './map.module.css'
import { useCloseOnBack } from '@/lib/ui/use-close-on-back'

export interface ManagedTaskState {
  label: string
  next: { href: string; label: string } | null
}
const ROLE = {
  explanation: '설명',
  practice: '연습',
  check: '확인',
  transfer: '다른 글 적용',
  delayed: '다시 확인',
}
/** Public projection only. Review history, research candidates and rules never enter these props. */
export function ManagedLearningMap({
  catalog,
  states,
  initialTask,
  readError = false,
}: {
  catalog: LearnerCatalog
  states: Record<string, ManagedTaskState>
  initialTask?: string | null
  readError?: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const retrying = useRef(false)
  const retryButton = useRef<HTMLButtonElement>(null)
  const selectedButton = useRef<HTMLButtonElement>(null)
  const searchInput = useRef<HTMLInputElement>(null)
  const restored = catalog.tasks.some((t) => t.id === initialTask) ? initialTask! : null
  const [selection, setSelection] = useState(() => ({
    restore: initialTask,
    id: restored ?? catalog.tasks[0]?.id ?? '',
  }))
  // A new valid return target wins; unrelated refreshes retain the learner's available choice.
  const selected =
    selection.restore !== initialTask && restored !== null
      ? restored
      : catalog.tasks.some((t) => t.id === selection.id)
        ? selection.id
        : (restored ?? catalog.tasks[0]?.id ?? '')
  if (selection.restore !== initialTask || selection.id !== selected)
    setSelection({ restore: initialTask, id: selected })
  const [detailOpen, setDetailOpen] = useState(restored !== null)
  const [detailTab, setDetailTab] = useState<'overview' | 'materials'>('overview')
  const dialogBody = useRef<HTMLDivElement>(null)
  const closeDetail = () => {
    setDetailOpen(false)
    const u = new URL(window.location.href)
    u.searchParams.delete('map_task')
    window.history.replaceState(window.history.state, '', u.href)
  }
  useCloseOnBack(detailOpen, closeDetail)
  useEffect(() => {
    if (restored) setDetailOpen(true)
  }, [restored])
  useEffect(() => {
    dialogBody.current?.parentElement?.scrollTo(0, 0)
  }, [detailTab, selected])
  const [query, setQuery] = useState('')
  const [section, setSection] = useState<'map' | 'workspace'>('map')
  const task = catalog.tasks.find((t) => t.id === selected)
  const state = task ? states[task.id] : null
  const related = task ? catalog.relations.filter((r) => r.from === task.id || r.to === task.id) : []
  const linked = new Set(related.flatMap((r) => [r.from, r.to]))
  const materials = catalog.materials.filter((m) => m.task === selected)
  useEffect(() => {
    track({ name: 'csat_map_viewed', props: { goal: 0 } })
  }, [])
  useEffect(() => {
    if (isPending || !retrying.current) return
    retrying.current = false
    ;(readError ? retryButton.current : (selectedButton.current ?? searchInput.current))?.focus({
      preventScroll: true,
    })
  }, [isPending, readError])
  function retry() {
    if (retrying.current) return
    retrying.current = true
    // Refresh merges the current route's records without replacing the learner's selection or URL.
    startTransition(() => router.refresh())
  }
  const unavailable = readError || isPending
  const unavailableLabel = isPending ? '기록을 다시 불러오고 있어요' : '기록을 확인할 수 없어요'
  function select(id: string) {
    setDetailTab('overview')
    setDetailOpen(true)
    setSelection({ restore: initialTask, id })
    track({ name: 'csat_map_node_opened', props: { kind: 'task' } })
    const u = new URL(window.location.href)
    u.searchParams.set('map_task', id)
    window.history.replaceState(window.history.state, '', u.href)
  }
  return (
    <section className={s.root} data-testid="managed-learning-map">
      <header className={s.header}>
        <div>
          <span className={s.caption}>나의 학습지도</span>
          <h2>읽는 과정에서 필요한 힘</h2>
          <p>영역과 학습 항목을 골라 실제 읽기 행동과 다음 학습을 살펴보세요.</p>
        </div>
        <Link className={s.link} href="/csat/diagnosis?tab=map&view=full&map_legacy=1">
          저장한 학습계획 이어가기 <ArrowRight size={15} />
        </Link>
      </header>
      <div className={s.toolbar}>
        <nav aria-label="학습지도 보기">
          <button aria-pressed={section === 'map'} onClick={() => setSection('map')}>
            학습지도
          </button>
          <button aria-pressed={section === 'workspace'} onClick={() => setSection('workspace')}>
            학습 묶음
          </button>
          <Link className={s.link} href="/csat/map-plan">
            저장한 계획
          </Link>
        </nav>
        <label className={s.search}>
          <Search size={16} aria-hidden="true" />
          <span className={s.srOnly}>학습 항목 찾기</span>
          <input
            ref={searchInput}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="학습 항목 찾기"
          />
        </label>
      </div>
      {unavailable && (
        <p role="status" aria-busy={isPending} className={s.notice}>
          {isPending
            ? '수행 기록을 다시 불러오고 있어요.'
            : '수행 기록을 불러오지 못했어요. 학습 설명을 살펴볼 수 있으며, 기록과 다음 활동은 다시 불러온 뒤 확인해 주세요.'}{' '}
          <button ref={retryButton} type="button" aria-disabled={isPending} onClick={retry}>
            {isPending ? '다시 불러오는 중…' : '수행 기록 다시 불러오기'}
          </button>
        </p>
      )}
      {section === 'map' ? (
        <div className={s.canvas} aria-label="영역별 학습 항목">
          {catalog.domains.map((d) => (
            <section key={d.id} className={s.domain}>
              <h3>{d.name}</h3>
              {d.description && <p>{d.description}</p>}
              {catalog.tasks
                .filter((t) => t.domain === d.id && `${t.name} ${t.learner.meaning}`.includes(query))
                .map((t) => (
                  <button
                    key={t.id}
                    ref={selected === t.id ? selectedButton : undefined}
                    aria-pressed={selected === t.id}
                    data-related={selected !== t.id && linked.has(t.id)}
                    onClick={() => select(t.id)}
                  >
                    <span>{t.name}</span>
                    <small>
                      {unavailable ? unavailableLabel : (states[t.id]?.label ?? '아직 확인하지 않았어요')}
                    </small>
                  </button>
                ))}
            </section>
          ))}
        </div>
      ) : (
        <ul className={s.workspaces}>
          {catalog.workspaces.map((w) => (
            <li key={w.id}>
              <div>
                <h3>{w.name}</h3>
                <p>{w.goal}</p>
              </div>
              <div className={s.related}>
                {w.core.map((id) => (
                  <button
                    key={id}
                    ref={selected === id ? selectedButton : undefined}
                    aria-pressed={selected === id}
                    onClick={() => select(id)}
                  >
                    {catalog.tasks.find((t) => t.id === id)?.name}
                  </button>
                ))}
                <Link className={s.link} href={`/csat/map-plan?workspace=${encodeURIComponent(w.id)}`}>
                  계획 보기·저장 <ArrowRight size={14} />
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
      {!catalog.tasks.some((t) => `${t.name} ${t.learner.meaning}`.includes(query)) && (
        <p role="status">검색한 학습 항목이 없어요. 검색어를 바꾸면 전체 목록으로 돌아갈 수 있어요.</p>
      )}
      {detailOpen && task && (
        <div className={`${map.root} ${s.managedDialog}`}>
          <MapDialog
            wide
            testId="managed-task-dialog"
            labelledBy="managed-task-title"
            onClose={closeDetail}
            head={
              <>
                <div>
                  <span className={s.caption}>내 기록에서 이어지는 학습</span>
                  <h2 id="managed-task-title">{task.name}</h2>
                </div>
                <nav className={s.detailTabs} role="tablist" aria-label="학습 항목 상세">
                  {(['overview', 'materials'] as const).map((tab, i) => (
                    <button
                      key={tab}
                      id={`managed-tab-${tab}`}
                      type="button"
                      role="tab"
                      aria-controls="managed-detail-panel"
                      aria-selected={detailTab === tab}
                      tabIndex={detailTab === tab ? 0 : -1}
                      onClick={() => setDetailTab(tab)}
                      onKeyDown={(e) => {
                        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
                        e.preventDefault()
                        const n = e.key === 'Home' ? 0 : e.key === 'End' ? 1 : 1 - i
                        const next = n === 0 ? 'overview' : 'materials'
                        setDetailTab(next)
                        document.getElementById(`managed-tab-${next}`)?.focus()
                      }}
                    >
                      {tab === 'overview' ? '의미·판단' : '상태·학습자료'}
                    </button>
                  ))}
                </nav>
              </>
            }
            foot={
              <>
                <span className={s.caption}>
                  {unavailable ? unavailableLabel : (state?.label ?? '아직 확인하지 않았어요')}
                </span>
                {!unavailable && state?.next ? (
                  <Link className={s.next} href={state.next.href}>
                    {state.next.label}
                    <ArrowRight size={16} />
                  </Link>
                ) : (
                  <button type="button" onClick={closeDetail}>
                    목록으로 돌아가기
                  </button>
                )}
              </>
            }
          >
            <div
              ref={dialogBody}
              role="tabpanel"
              id="managed-detail-panel"
              aria-labelledby={`managed-tab-${detailTab}`}
              className={s.detailContent}
            >
              <div hidden={detailTab !== 'overview'}>
                <div>
                  <span className={s.caption}>{catalog.domains.find((d) => d.id === task.domain)?.name}</span>
                  <h3>{task.name}</h3>
                  <p>{task.learner.meaning}</p>
                  {task.interpretation === 'preserve' && (
                    <TaskLearningScene task={task.id} criterion={task.learner.criterion} />
                  )}
                  <details>
                    <summary>연습 방법·확인 범위</summary>
                    <h3>실제 문제를 풀 때</h3>
                    <p>{task.learner.action}</p>
                    {task.learner.example && <blockquote>{task.learner.example}</blockquote>}
                    <h3>이렇게 연습해요</h3>
                    <p>{task.learner.practice || '맞는 학습자료를 준비하고 있어요.'}</p>
                    {task.learner.criterion && (
                      <details>
                        <summary>무엇을 확인하나요?</summary>
                        <p>{task.learner.criterion}</p>
                      </details>
                    )}
                  </details>
                </div>
              </div>
              <div hidden={detailTab !== 'materials'}>
                <aside>
                  <h3>지금 상태</h3>
                  <p className={s.notice}>
                    {unavailable ? unavailableLabel : (state?.label ?? '아직 확인하지 않았어요')}
                  </p>
                  {task.interpretation === 'recheck' && (
                    <p>이전 기록은 유지되며, 바뀐 학습 항목은 새 기준으로 확인이 필요해요.</p>
                  )}
                  {!unavailable && state?.next && (
                    <Link className={s.next} href={state.next.href}>
                      {state.next.label}
                      <ArrowRight size={16} />
                    </Link>
                  )}
                  <h3>학습자료</h3>
                  {materials.length ? (
                    <ul className={s.materials}>
                      {materials.map((m) => (
                        <li key={m.id}>
                          <Link href={m.href}>
                            <BookOpen size={16} />
                            <span>
                              <small>{ROLE[m.role]}</small>
                              {m.title}
                            </span>
                            <ArrowRight size={15} />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>이 항목의 학습자료를 준비하고 있어요. 자료 준비 상태는 실력과 다른 정보예요.</p>
                  )}
                  {related.length > 0 && (
                    <>
                      <h3>함께 쓰는 힘</h3>
                      <div className={s.related}>
                        {[...new Set(related.map((r) => (r.from === task.id ? r.to : r.from)))].map((id) => (
                          <button key={id} onClick={() => select(id)}>
                            {catalog.tasks.find((t) => t.id === id)?.name}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </aside>
              </div>
            </div>
          </MapDialog>
        </div>
      )}
    </section>
  )
}
