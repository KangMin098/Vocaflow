// apps/web/src/components/csat/theater/AnalysisOverview.tsx
'use client'

import Link from 'next/link'
import { BookOpen, GitBranch, FileText, Headphones, Maximize2, Minimize2, Minus, Plus, Play, Pause, LocateFixed, Scan, ArrowRight, Network, Sparkles, List, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'

import { useLecture } from '@/components/csat/lecture/LectureStage'
import { track } from '@/lib/analytics/client'
import { useFocusTrap } from '@/lib/ui/use-focus-trap'
import { buildOverview, connectedNodes, overviewLectureNode, overviewRanges, type OverviewNode, type OverviewKind } from '@/lib/csat/overview'
import type { InquiryRecord, V3PairView } from '@/lib/csat/inquiry/labels'
import type { MeaningSupportView } from '@/lib/csat/meaning-support/labels'
import type { TheaterBlock, TheaterStep } from '@/lib/csat/theater'
import type { SkeletonSentence } from '@/lib/csat/passage-skeleton'
import type { SceneId } from '@/lib/csat/inquiry/scenes'
import type { LearnerCatalog } from '@/lib/csat/session/catalog'
import { ItemPaper, type PaperPassage } from './ItemPaper'
import styles from './overview.module.css'
import { JourneyDialog } from '../home/JourneyDialog'
import system from '../home/system-workspace.module.css'

type Camera = { x: number; y: number; scale: number }
const memory = new Map<string, { camera: Camera; selected: string | null }>()
const ICON = { task: BookOpen, meaning: GitBranch, option: GitBranch, design: Sparkles, principle: Network, comparison: FileText, analysis: FileText }
const HOME: Camera = { x: -8, y: 8, scale: .8 }

export function AnalysisOverview({ itemId, version, title, typeName, disclosed, inquiry, support, blocks, pairs, skeleton, paper, source, onSource, onReveal, revealPending, revealFailed, revealFailedText = null, onDetail, steps, cursor, onPlay, onStep, interrupted, currentSlug = '', carry = '', returnTo = null }: {
  itemId: string; version: number | null; title: string; typeName: string | null; disclosed: boolean
  inquiry: InquiryRecord | null; support: MeaningSupportView | null; blocks: TheaterBlock[]; pairs: V3PairView[]; skeleton: SkeletonSentence[] | null
  paper: { catalog: LearnerCatalog; examId: string; no: number }; source: PaperPassage | null
  onSource: (value: PaperPassage) => void; onReveal: () => Promise<boolean>; revealPending: boolean; revealFailed: boolean
  /** 실패 사유 문구(판본 변경 · 보류 · 로그인 · 그 밖) — 없으면 일반 문구 */
  revealFailedText?: string | null
  onDetail: (scene: SceneId) => void; steps: TheaterStep[]; cursor: number; onPlay: (from: number) => void; onStep: (index: number) => void
  interrupted: boolean
  /** The item page owns validation of these existing comparison-return values. */
  currentSlug?: string; carry?: string; returnTo?: { href: string; label: string } | null
}) {
  const lec = useLecture()
  const scope = `${itemId}@${version ?? 'none'}:${inquiry?.v3?.units_hash ?? ''}`
  const frame = useRef<HTMLDivElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const expandButton = useRef<HTMLButtonElement>(null)
  const [camera, setCamera] = useState<Camera>(() => memory.get(scope)?.camera ?? HOME)
  const [selected, setSelected] = useState<string | null>(() => memory.get(scope)?.selected ?? null)
  const [second, setSecond] = useState<string | null>(null)
  const [comparing, setComparing] = useState(false)
  const [full, setFull] = useState(false)
  const [list, setList] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)
  const [detailTab, setDetailTab] = useState<'meaning' | 'connections'>('meaning')
  useEffect(() => { if (window.matchMedia('(max-width: 760px)').matches) setList(true) }, [])
  const [activeSentence, setActiveSentence] = useState<{ start: number; end: number } | null>(null)
  const drag = useRef<{ pointer: number; x: number; y: number; camera: Camera } | null>(null)
  const graph = useMemo(() => buildOverview({ disclosed, inquiry, support, blocks, pairs, currentSlug, carry }), [disclosed, inquiry, support, blocks, pairs, currentSlug, carry])
  const chosen = graph.nodes.find(n => n.id === selected) ?? graph.nodes[0] ?? null
  const compared = graph.nodes.find(n => n.id === second) ?? null
  const passage = source?.itemId === itemId ? source.passage : null
  const ranges = useMemo(() => chosen ? overviewRanges(chosen, passage, skeleton) : [], [chosen, passage, skeleton])
  const comparedRanges = useMemo(() => compared ? overviewRanges(compared, passage, skeleton) : [], [compared, passage, skeleton])
  const ids = [chosen?.id, compared?.id].filter((x): x is string => Boolean(x))
  const connected = connectedNodes(graph, ids)
  const running = lec?.status === 'playing'
  const live = running || lec?.status === 'paused' ? overviewLectureNode(graph, lec.activeKey, lec.activeFocus ?? []) : null
  const anchor = (running || lec?.status === 'paused') ? /^anchor:sentence:(\d+)$/.exec(lec.activeKey ?? '') : null
  const liveSource = Boolean(anchor)
  const liveRanges = anchor && lec?.following ? overviewRanges({ sentences: [Number(anchor[1]) + 1] }, passage, skeleton) : []
  const highlighted = [...ranges, ...comparedRanges, ...liveRanges, ...(activeSentence ? [activeSentence] : [])]
  const detail = useRef<HTMLHeadingElement>(null)
  const detailPanel = useRef<HTMLElement>(null)
  useFocusTrap(full, frame)

  const event = (action: 'enter' | 'select' | 'source' | 'compare' | 'zoom' | 'fit' | 'fullscreen' | 'follow' | 'detail' | 'lecture', kind: OverviewKind | 'none' = 'none') => track({ name: 'csat_overview_action', props: { action, kind, zoom: Math.round(camera.scale * 100) } })
  useEffect(() => { event('enter') }, [scope]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    memory.set(scope, { camera, selected })
    if (memory.size > 100) memory.delete(memory.keys().next().value!)
  }, [scope, camera, selected])
  useEffect(() => { if (detailPanel.current) detailPanel.current.scrollTop = 0 }, [chosen?.id, compared?.id])
  useEffect(() => { if (interrupted) setFull(false) }, [interrupted])
  useEffect(() => {
    if (!full) return
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = old }
  }, [full])
  const manual = () => lec?.unfollow()
  const center = (node: OverviewNode | null, includeSource = false) => {
    const area = viewport.current
    if (!area) return
    if (!node) { setCamera(HOME); return }
    const scale = includeSource ? Math.min(1, Math.max(.5, (area.clientWidth - 48) / (node.x + 190))) : camera.scale
    setCamera({ scale, x: includeSource ? 12 : area.clientWidth / 2 - (node.x + 90) * scale, y: Math.max(-650, Math.min(20, area.clientHeight / 2 - (node.y + 24) * scale)) })
  }
  useEffect(() => {
    if (!lec?.following) return
    if (!live && liveSource) { setCamera(c => ({ ...c, x: 8, y: -105 })); return }
    if (!live) return
    setSelected(live.id); setSecond(null); setActiveSentence(null)
    const area = viewport.current
    if (area && (live.x * camera.scale + camera.x < 0 || (live.x + 180) * camera.scale + camera.x > area.clientWidth || live.y * camera.scale + camera.y < 0 || (live.y + 48) * camera.scale + camera.y > area.clientHeight)) center(live, true)
    // Cue changes, rather than camera animation frames, drive following.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live?.id, liveSource, lec?.index, lec?.following])
  const pick = (node: OverviewNode) => {
    manual(); setActiveSentence(null); setDetailOpen(true)
    if (comparing && chosen?.kind === 'option' && node.kind === 'option' && chosen.id !== node.id) { setSecond(node.id); setComparing(false); event('compare', 'option') }
    else { setSelected(node.id); setSecond(null); setComparing(false); event('select', node.kind) }
  }
  const sourcePick = (span: { start: number; end: number }) => {
    manual(); setActiveSentence(span); setSecond(null)
    const hit = graph.nodes.find(n => overviewRanges(n, passage, skeleton).some(r => r.start < span.end && r.end > span.start))
    if (hit) setSelected(hit.id)
    event('source', hit?.kind ?? 'none')
  }
  const zoom = (delta: number) => {
    manual(); const area = viewport.current
    if (!area) return
    const scale = Math.round(Math.max(.5, Math.min(1.5, camera.scale + delta)) * 100) / 100
    const x = area.clientWidth / 2, y = area.clientHeight / 2
    setCamera({ scale, x: x - (x - camera.x) * scale / camera.scale, y: y - (y - camera.y) * scale / camera.scale }); event('zoom')
  }
  const fit = () => {
    manual(); const area = viewport.current
    if (!area) return
    const bottom = Math.max(980, ...graph.nodes.map(n => n.y + 90))
    const scale = Math.max(.5, Math.min(1, (area.clientWidth - 32) / 1260, (area.clientHeight - 32) / bottom))
    setCamera({ x: 16, y: 16, scale }); event('fit')
  }
  const pointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button,a,input,textarea,[data-canvas-panel]')) return
    manual(); drag.current = { pointer: e.pointerId, x: e.clientX, y: e.clientY, camera }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const pointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.current || drag.current.pointer !== e.pointerId) return
    setCamera({ ...drag.current.camera, x: drag.current.camera.x + e.clientX - drag.current.x, y: drag.current.camera.y + e.clientY - drag.current.y })
  }
  const playHere = () => {
    if (!lec) return
    const found = chosen?.target ? steps.findIndex(s => s.targetKey === chosen.target) : -1
    event('lecture', chosen?.kind ?? 'none'); startPlayback(found >= 0 ? found : cursor)
  }
  const startPlayback = (index: number) => {
    // The existing disclosure chooser lives beside this surface. Reveal it before asking.
    if (full) { setFull(false); requestAnimationFrame(() => onPlay(index)) }
    else onPlay(index)
  }
  const openAnalysis = async () => {
    if (await onReveal()) requestAnimationFrame(() => detail.current?.focus())
  }
  const toggleFull = () => { event('fullscreen'); setFull(f => !f) }
  const nodeDetails = (node: OverviewNode) => <>
    <p className={styles.detailCategory}>{node.category}</p>
    <h3>{node.label}</h3>
    {node.provenance ? <p className={styles.provenance}>{node.provenance}</p> : null}
    {node.body.map((line, i) => <p key={i}>{line}</p>)}
    {node.sentences.length ? <p className={styles.reference}>참조 문장 · {node.sentences.join(', ')}</p> : null}
  </>


  const detailContent = chosen ? <div className={styles.detailContent}>          {comparing ? <p role="status">비교할 다른 선지를 골라 주세요.</p> : null}
          <div hidden={detailTab!=='meaning'} className={compared ? styles.compareColumns : undefined}>
            <article>{nodeDetails(chosen)}</article>{compared ? <article>{nodeDetails(compared)}</article> : null}
          </div>
          {ranges.length && passage ? <blockquote lang="en">{ranges.map(r => passage.slice(r.start, r.end)).join(' ')}</blockquote> : chosen.sentences.length ? <p className={styles.reference}>원문 대조가 가능한 문장만 강조합니다.</p> : null}
          <div hidden={detailTab!=='connections'}><h3>지문 · 선지의 연결</h3>
          {graph.edges.some(e => e.from === chosen.id || e.to === chosen.id) ? <nav className={styles.related} aria-label="선택 자료와 연결된 근거">
            {graph.edges.filter(e => e.from === chosen.id || e.to === chosen.id).map(e => {
              const other = graph.nodes.find(n => n.id === (e.from === chosen.id ? e.to : e.from))!
              return <button key={e.id} type="button" onClick={() => pick(other)}><small>{e.label}</small><span>{other.label}</span><ArrowRight size={14} /></button>
            })}
          </nav> : null}

          </div></div> : null
  const detailActions = chosen ? <>          <div className={styles.detailActions}>
            {chosen.kind === 'option' ? <button type="button" onClick={() => { manual(); setComparing(v => !v); setSecond(null); setDetailOpen(false) }} aria-pressed={comparing}>다른 선지와 비교</button> : null}
            {lec && chosen.target && steps.some(s => s.targetKey === chosen.target) ? <button type="button" onClick={playHere}><Headphones size={15} /> 여기부터 듣기</button> : null}
            <button type="button" onClick={() => { event('detail', chosen.kind); onDetail(chosen.scene) }}>상세 분석 열기<ArrowRight size={15} /></button>
            {chosen.href ? <Link href={chosen.href}>비교 문항 열기</Link> : null}
            {chosen.kind === 'comparison' && returnTo ? <Link href={returnTo.href} data-testid="overview-compare-return">← {returnTo.label}로 돌아가기</Link> : null}
          </div></> : null
  const detailTabs = <div className={system.viewTabs} aria-label="분석 자료 보기">{([['meaning','내용과 원문'],['connections','연결된 근거']] as const).map(([key,label]) => <button key={key} type="button" aria-pressed={detailTab===key} onClick={() => setDetailTab(key)}>{label}</button>)}</div>

  return (
    <div ref={frame} tabIndex={-1} data-list={list} className={`${styles.frame} ${full ? styles.full : ''}`} data-testid="analysis-overview" role={full ? 'dialog' : undefined} aria-modal={full || undefined} aria-label={full ? '한눈에 분석 전체화면' : undefined} onKeyDown={e => {
      if (e.key === 'Escape' && full) { e.stopPropagation(); setFull(false); requestAnimationFrame(() => expandButton.current?.focus()) }
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.stopPropagation()
    }}>
      <aside className={styles.guide} aria-label="한눈에 분석 안내">
        <div className={styles.symbols}><span><Network size={29} /></span><span><Sparkles size={29} /></span><span><FileText size={29} /></span></div>
        <p className={styles.eyebrow}>{typeName ?? '기출 분석'}</p>
        <h2>원문에서<br />판단까지,<br />한눈에 분석</h2>
        <p className={styles.description}>구절과 선지를 골라 근거가 어떻게 이어지는지 살펴보세요.</p>
        <p className={styles.exam}>{title}</p>
        <div className={styles.guideActions}>
          <button type="button" onClick={() => { manual(); setCamera({ x: 8, y: -105, scale: 1 }); event('fit') }}><BookOpen size={16} /> 원문 읽기</button>
          <button type="button" onClick={fit}><Scan size={16} /> 전체 관계 보기</button>
          <button type="button" onClick={() => { setList(v => !v); manual() }} aria-pressed={list}><List size={16} /> {list ? '캔버스로 보기' : '자료 목록으로 보기'}</button>
        </div>
        {chosen ? <div className={styles.current}><span>지금 보는 자료</span><b>{chosen.label}</b><button type="button" onClick={() => { center(chosen); event('fit', chosen.kind) }}><LocateFixed size={15} /> 선택한 곳으로</button></div> : null}
        <div className={styles.how}>
          <b>어떻게 학습하나요?</b>
          <p>원문과 연결 자료를 선택하거나 설명을 들으며 따라가세요.</p>
          {lec ? <button type="button" onClick={playHere}><Play size={15} fill="currentColor" /> 설명 따라가기</button> : <p>준비된 분석 자료를 직접 살펴보세요.</p>}
        </div>
      </aside>
<JourneyDialog open={detailOpen && !!chosen} onClose={() => setDetailOpen(false)} title={chosen?.label ?? '분석 자료'} tabs={detailTabs} footer={detailActions}>{detailContent}</JourneyDialog>
      <section className={styles.canvasArea} aria-label="원문과 분석 캔버스">
        <div ref={viewport} className={styles.viewport} data-testid="overview-viewport" tabIndex={0} role="region" aria-label="분석 캔버스 · 빈 곳을 드래그해 이동" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }} onKeyDown={e => {
          if (e.target !== e.currentTarget) return
          const delta: Record<string, [number, number]> = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }
          if (delta[e.key]) { e.preventDefault(); manual(); const [x, y] = delta[e.key]; setCamera(c => ({ ...c, x: c.x + x, y: c.y + y })) }
        }}>
          <div className={styles.world} data-testid="overview-world" style={{ transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.scale})` }}>
            <svg className={styles.connections} width="1380" height="1700" aria-hidden="true">
              {graph.edges.map(e => {
                const a = graph.nodes.find(n => n.id === e.from)!, b = graph.nodes.find(n => n.id === e.to)!
                const on = ids.includes(e.from) || ids.includes(e.to)
                const path = a.x === b.x
                  ? `M ${a.x + 150} ${a.y + 24} C ${a.x + 210} ${a.y + 24}, ${b.x + 210} ${b.y + 24}, ${b.x + 150} ${b.y + 24}`
                  : `M ${a.x + 150} ${a.y + 24} C ${a.x + 240} ${a.y + 24}, ${b.x - 90} ${b.y + 24}, ${b.x} ${b.y + 24}`
                return <path key={e.id} data-kind={e.kind} data-active={on} d={path}><title>{e.label}</title></path>
              })}
              {chosen && ranges.length ? <path data-kind="evidence" data-active="true" d={`M 485 400 C 520 400, ${chosen.x - 30} ${chosen.y + 24}, ${chosen.x} ${chosen.y + 24}`} /> : null}
            </svg>
            <div className={styles.introNote} data-canvas-panel><b>원문과 분석이 같은 작업면에 있어요.</b><p>자료를 고르면 연결된 근거가 강조돼요. 탐색은 학습 성취로 채점하지 않아요.</p></div>
            <section className={styles.paperPanel} data-canvas-panel data-testid="overview-source" data-live={liveSource} aria-label="기출 원문 자료">
              <header><FileText size={16} /><b>기출문제 원본</b><span>{paper.no}번</span></header>
              <div className={styles.paperBody}>
                <ItemPaper key={itemId} catalog={paper.catalog} examId={paper.examId} no={paper.no} onPassageChange={onSource} highlight={highlighted[0] ?? null} highlights={highlighted} autoScroll={false} onSentenceSelect={disclosed ? sourcePick : undefined} mark={chosen?.choice ? { kind: 'choice', n: chosen.choice } : { kind: 'implied' }} />
              </div>
            </section>
            {!disclosed ? <div className={styles.revealNote} data-canvas-panel data-testid="overview-reveal-gate">
              <span className={styles.revealIcon}><GitBranch size={28} /></span><h3>원문에서 판단으로 이어지는 관계</h3><p>정답·해설을 포함한 분석을 열면 의미와 선지의 연결을 함께 볼 수 있어요.</p>
              <button type="button" onClick={() => void openAnalysis()} disabled={revealPending}>{revealPending ? '분석을 여는 중…' : '정답·해설을 포함해 관계 보기'}<ArrowRight size={16} /></button>
              {revealFailed ? <p role="status" data-testid="overview-reveal-failed">{revealFailedText ?? '분석을 열지 못했어요. 잠시 뒤 다시 눌러 주세요.'}</p> : null}
            </div> : null}
            {!list && graph.nodes.map(node => {
              const Icon = ICON[node.kind]
              return <button key={node.id} type="button" className={styles.node} data-kind={node.kind} data-selected={ids.includes(node.id)} data-related={connected.has(node.id)} data-live={live?.id === node.id} data-testid="overview-node" data-node-id={node.id} style={{ left: node.x, top: node.y }} aria-pressed={ids.includes(node.id)} title={`${node.category} · ${node.label}`} onClick={() => pick(node)}>
                <span className={styles.nodeIcon}><Icon size={20} aria-hidden /></span><span className={styles.nodeText}><small>{node.category}</small><b>{node.label}</b></span>
              </button>
            })}
          </div>
          {list && disclosed ? <div className={styles.list} data-canvas-panel aria-label="분석 자료 목록">{graph.nodes.map(node => <button key={node.id} type="button" aria-pressed={chosen?.id === node.id} onClick={() => pick(node)}><small>{node.category}</small><b>{node.label}</b></button>)}</div> : null}
        </div>
        <button ref={expandButton} type="button" className={styles.expand} aria-label={full ? '전체화면 닫기' : '한눈에 분석 전체화면'} onClick={toggleFull}>{full ? <Minimize2 size={18} /> : <Maximize2 size={18} />}</button>
        {chosen && !detailOpen ? <section ref={detailPanel} className={styles.detail} aria-label="선택한 분석 자료" data-testid="overview-detail">
          <div className={styles.detailHeading}><h2 ref={detail} tabIndex={-1} className={styles.detailTitle}>선택한 자료</h2><button type="button" onClick={() => setDetailOpen(true)} aria-label="선택한 분석 자료 펼치기"><Maximize2 size={17} aria-hidden/></button></div>
          {detailTabs}
          {detailContent}
          {detailActions}
        </section> : null}
        <div className={styles.zoom} role="group" aria-label="캔버스 확대 조절"><button type="button" aria-label="캔버스 축소" disabled={camera.scale <= .5} onClick={() => zoom(-.1)}><Minus size={17} /></button><output>{Math.round(camera.scale * 100)}%</output><button type="button" aria-label="캔버스 확대" disabled={camera.scale >= 1.5} onClick={() => zoom(.1)}><Plus size={17} /></button><button type="button" onClick={fit}>맞춤</button></div>
        <footer className={styles.lecture} aria-label="강의와 화면 연결" data-testid="overview-lecture">
          {lec ? <>
            <button type="button" onClick={() => { if (lec.status === 'playing' || (lec.status === 'paused' && lec.index === cursor)) lec.toggle(); else startPlayback(cursor); event('lecture') }} aria-label={running ? '강의 일시정지' : '설명 따라가기'}>{running ? <Pause size={18} /> : <Play size={18} />}</button>
            <button type="button" aria-label="이전 설명" disabled={cursor <= 0} onClick={() => onStep(cursor - 1)}><ChevronLeft size={18} /></button>
            <span className={styles.cue}><small>{lec.mode === 'silent' ? '소리 없이 설명 따라가기' : '강의와 함께 보기'}</small><b>{steps[cursor]?.name ?? '설명을 시작해 보세요'}</b></span>
            <button type="button" aria-label="다음 설명" disabled={cursor >= steps.length - 1} onClick={() => onStep(cursor + 1)}><ChevronRight size={18} /></button>
            <button type="button" className={styles.follow} aria-pressed={Boolean((live || liveSource) && lec.following)} disabled={!live && !liveSource} onClick={() => { lec.follow(); center(live, true); event('follow') }}><LocateFixed size={15} />{(live || liveSource) && lec.following ? '설명 따라가는 중' : '지금 설명하는 곳으로'}</button>
          </> : <span>준비된 원문과 분석을 직접 연결해 보세요.</span>}
        </footer>
      </section>
    </div>
  )
}
