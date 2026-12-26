// apps/web/src/components/csat/space/SpaceScreen.tsx
'use client'

//
// **기출 작업 공간** — 참조(Tines 3B) 앱 화면의 골격을 우리 자산으로 채운 화면.
// tines-mapping §0 「앱 화면」 행이 ○(예정)으로 남아 있던 자리다.
//
// 참조에서 옮겨 온 것(구조):
//   ① 좌측 레일 — 두 무리 + 아래 「Spaces」 목록
//   ② 무늬 띠 + 그 위에 뜬 두 장짜리 명령 상자
//   ③ 판이 띠를 조금 올라타고, 그 머리에 개수 뱃지 달린 탭 + 오른쪽 도구 하나
//   ④ 한 줄이 한 작업인 표(아이콘 타일 · 이름 · 상태 한 줄 · 열 넷)
//
// 참조와 **다르게 한 것**(의도):
//   · 참조의 명령 상자는 AI 에게 시키는 자리다. 우리 것은 **실제로 거르는 입력**이다 —
//     안 되는 것을 되는 것처럼 그리지 않는다(누르면 아무 일도 없는 상자가 가장 나쁜 복제다).
//   · 참조 표의 행은 workflow 다. 우리 행은 유형 26 · 함정 32 이고, 수치는 전부
//     구운 코퍼스(`trap-atlas.json`)에서 온다 — 손으로 적은 수가 없다(AGENTS I5).
//   · 상세는 목록을 남기는 탭 팝업이다. 유형 단서·풀이 순서·실제 문항 진입을 구분한다.

import Link from 'next/link'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  ArrowUpRight,
  Crosshair,
  Layers,
  Microscope,
  Search,
  SlidersHorizontal,
  Star,
} from 'lucide-react'

import { JourneyHeader } from '../home/JourneyHeader'
import { JourneyDialog } from '../home/JourneyDialog'
import { TypeClue } from '../browse/TypeClue'
import { RootMap } from '../roots/RootMap'
import system from '../home/system-workspace.module.css'
import styles from './space.module.css'
import home from '../home/home.module.css'
import type { HomeDiagnosis } from '../diagnosis/DiagnosisHomeCard'
import { ContinuePanel } from '../home/ContinuePanel'
import { CsatRail, type NeedId } from '../home/CsatRail'
import { CsatTabs } from '../nav/CsatNav'
import { useCsatRecord } from '../home/useCsatRecord'
import { track } from '@/lib/analytics/client'
import { activeSet, coverage, dueBucket, dueNow, gapBucket, gapDays, visitState } from '@/lib/csat/continuity'
import { ATLAS_TYPES } from '@/lib/csat/trap-atlas'
import { EMPTY_SELECTION, finderBrowseHref, finderItemHref, type FinderReturnContext } from '@/lib/csat/item-finder'
import { fromItemSlug } from '@/lib/csat/item-slug'
import { MAP_HOME_HREF, mapReturnQuery, parseMapReturn, returnQueryOf } from '@/lib/csat/map-return'
import {
  EMPTY_SPACE_FILTER,
  filterRows,
  killerTypeIds,
  spaceHeadline,
  stepsFor,
  trapRows,
  typeRows,
  type TrapExamples,
  type SpaceFilter,
  type SpaceRow,
  type SpaceTab,
  type SpaceTone,
} from '@/lib/csat/space-model'

const TONE_CLASS: Record<SpaceTone, string> = {
  lavender: 'tone-lavender',
  green: 'tone-green',
  peach: 'tone-peach',
  yellow: 'tone-yellow',
  pink: 'tone-pink',
  teal: 'tone-teal',
}

const n = (value: number) => value.toLocaleString('ko-KR')

export interface SpaceExam {
  exam_id: string
  label: string
  items: number
}

const TAB_LABEL: Record<SpaceTab, string> = { type: '유형', trap: '함정' }

export function SpaceScreen({
  exams,
  itemTypes,
  initialTab = 'type',
  need = null,
  view = 'home',
  trapExamples,
}: {
  exams: SpaceExam[]
  /** 문항 id → 유형 id(넓이 · 「본 문항」 계산용). 서가 카탈로그에서 온다 */
  itemTypes: Record<string, string>
  initialTab?: SpaceTab
  /** 목적별 경로로 들어왔을 때 — 표를 그 묶음으로 미리 좁힌다 */
  need?: NeedId | null
  /** 'continue' = 이어서 · 복습 판(표 자리에 선다) */
  view?: 'home' | 'continue'
  /** 진단 요약 카드(서버가 읽는다). 없으면 카드를 그리지 않는다 */
  diagnosis?: HomeDiagnosis
  /** 함정 → 예시 문항(서버가 보류 필터 뒤 넘긴 식별 칸만 · Reveal Gate G3). 없으면 예시 없이 */
  trapExamples?: TrapExamples
}) {
  const head = useMemo(spaceHeadline, [])
  const all = useMemo(() => ({ type: typeRows(trapExamples), trap: trapRows(trapExamples) }), [trapExamples])
  const [tab, setTab] = useState<SpaceTab>(need === 'trap' ? 'trap' : initialTab)
  const [filter, setFilter] = useState<SpaceFilter>(need === 'killer' ? { ...EMPTY_SPACE_FILTER, keys: killerTypeIds() } : EMPTY_SPACE_FILTER)
  const rec = useCsatRecord()
  const typeOf = useCallback((id: string) => itemTypes[id], [itemTypes])
  const cov = useMemo(() => (rec ? coverage(rec.record, typeOf) : null), [rec, typeOf])
  const homeSent = useRef(false)
  // 홈 상태는 기록을 읽은 **뒤** 한 번만 센다 — 지속 학습 지표의 분모(ia-design §5)
  useEffect(() => {
    if (!rec || homeSent.current) return
    homeSent.current = true
    track({
      name: 'csat_home_viewed',
      props: {
        state: visitState(rec.record, rec.now),
        due: dueBucket(rec.dueBefore),
        gap: gapBucket(gapDays(rec.record, rec.now)),
        active: activeSet(rec.record) !== null,
        synced: rec.synced,
      },
    })
  }, [rec])
  const [draft, setDraft] = useState('')
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [restored, setRestored] = useState(false)
  const [mapContext, setMapContext] = useState<FinderReturnContext>({})
  const returnKey = `csat-type-return:${view}:${need ?? initialTab}`
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    setMapContext({fromMap:q.get('from')==='map',mapCtxQuery:mapReturnQuery(parseMapReturn(returnQueryOf(Object.fromEntries(q))))})
    let y = 0
    try {
      const saved = JSON.parse(sessionStorage.getItem(returnKey) ?? 'null')
      if (saved && (saved.tab==='type' || saved.tab==='trap') && typeof saved.filter?.query==='string' && typeof saved.filter.withExample==='boolean' && typeof saved.filter.recentOnly==='boolean') {
        setTab(saved.tab)
        setFilter({ query:saved.filter.query.slice(0,200), withExample:saved.filter.withExample, recentOnly:saved.filter.recentOnly, ...(Array.isArray(saved.filter.keys) ? {keys:saved.filter.keys.filter((k: unknown): k is string => typeof k==='string')} : {}) })
        setDraft(typeof saved.draft==='string' ? saved.draft.slice(0,200) : saved.filter.query)
        setSelectedKey(typeof saved.selected==='string' ? saved.selected : null)
        y = Number.isFinite(saved.y) ? saved.y : 0
      }
    } catch { /* 기기 저장을 못 쓰면 현재 주소의 기본 조건을 유지한다. */ }
    setRestored(true)
    const frame = requestAnimationFrame(() => window.scrollTo(0,y))
    return () => cancelAnimationFrame(frame)
  }, [returnKey])
  useEffect(() => {
    if (!restored) return
    const save = () => { try { sessionStorage.setItem(returnKey,JSON.stringify({tab,filter,draft,selected:selectedKey,y:window.scrollY})) } catch { /* 저장 실패는 탐구를 막지 않는다. */ } }
    save()
    window.addEventListener('scroll',save,{passive:true})
    window.addEventListener('pagehide',save)
    return () => { window.removeEventListener('scroll',save); window.removeEventListener('pagehide',save) }
  }, [restored,returnKey,tab,filter,draft,selectedKey])
  const listId = useId()
  const firstRow = useRef<HTMLButtonElement>(null)
  const openedCount = useRef(0)

  const rows = useMemo(() => filterRows(all[tab], filter), [all, tab, filter])
  // 뿌리 화면(INBOX 18:15 ⓑ #6) — 고른 뿌리와 이어진 유형 줄을 켠다(null = 고른 뿌리 없음)
  const [rootLinked, setRootLinked] = useState<ReadonlySet<string> | null>(null)
  const rootTypes = useMemo(() => ATLAS_TYPES.map((t) => ({ id: t.id, name: t.name })), [])
  const counts = useMemo(
    () => ({ type: filterRows(all.type, filter).length, trap: filterRows(all.trap, filter).length }),
    [all, filter],
  )

  /**
   * 범위를 바꾸는 **유일한 통로**. 탭·칩·찾기·회차가 전부 여기를 지난다 —
   * 갈래마다 따로 `track` 을 부르면 한 곳을 고칠 때 나머지가 조용히 빠진다(D2).
   */
  const scope = useCallback(
    (next: { tab?: SpaceTab; filter?: SpaceFilter }) => {
      const nextTab = next.tab ?? tab
      const nextFilter = next.filter ?? filter
      setTab(nextTab)
      setFilter(nextFilter)
      setOpenKey(null)
      track({
        name: 'csat_space_scoped',
        props: {
          tab: nextTab,
          withExample: nextFilter.withExample,
          recentOnly: nextFilter.recentOnly,
          queried: nextFilter.query.trim().length > 0,
          shown: filterRows(all[nextTab], nextFilter).length,
        },
      })
    },
    [all, tab, filter],
  )

  const submit = useCallback(() => {
    scope({ filter: { ...filter, query: draft } })
    // 거른 결과의 첫 줄로 초점을 옮긴다 — 누르고 나서 어디를 봐야 하는지 말해 준다.
    window.requestAnimationFrame(() => firstRow.current?.focus())
  }, [scope, filter, draft])

  const reset = useCallback(() => {
    setDraft('')
    scope({ filter: EMPTY_SPACE_FILTER })
  }, [scope])

  // ⚠️ `setOpenKey(updater)` 안에서 보내지 않는다 — StrictMode 가 갱신 함수를 두 번 부르면
  //    접을 때마다 이벤트가 둘이 된다(분자만 두 배가 되는 종류의 오염이다).
  const openRow = useCallback(
    (row: SpaceRow, index: number) => {
      if (openKey === row.key) {
        setOpenKey(null)
        return
      }
      setOpenKey(row.key)
      setSelectedKey(row.key)
      openedCount.current += 1
      track({
        name: 'csat_space_opened',
        props: {
          kind: row.kind,
          rank: index + 1,
          live: row.live,
          hasExample: row.example !== null,
          seq: openedCount.current,
        },
      })
    },
    [openKey],
  )


  return (
    <div className={`${styles.root} ${system.system}`} data-csat-space>
      {/* ── ① 좌측 레일 ─────────────────────────────────────────────────── */}
      <CsatRail
        place={view === 'continue' ? 'continue' : need ? 'need' : 'type'}
        current={need ?? undefined}
        exams={exams}
        dueCount={rec ? dueNow(rec.record, rec.now).length + (activeSet(rec.record) ? 1 : 0) : null}
      />

      <div className="min-w-0">
        <CsatTabs />
        {/* ── 상단 줄 ───────────────────────────────────────────────────── */}
        <header className={styles.topbar}>
          <span className={styles.topPill}>
            <Microscope size={13} aria-hidden="true" />
            기출 <b>{n(head.items)}</b>문항
            <span className={styles.topPillWide}>
              {' '}
              · {head.yearMin}–{head.yearMax}
            </span>
          </span>
          <Link className={styles.topLink} href="/csat/browse">
            <Search size={14} aria-hidden="true" />
            전체 서가
          </Link>
          {mapContext.fromMap ? <Link className={styles.topLink} href={`${MAP_HOME_HREF}${mapContext.mapCtxQuery ?? ''}`}>학습 지도로</Link> : null}
        </header>

        <div className={styles.canvas}>
          {/* ── ② 무늬 띠 + 명령 상자 ─────────────────────────────────── */}
          <JourneyHeader kind={view === 'continue' ? 'review' : 'explore'} title={view === 'continue' ? '이어서 · 복습' : tab === 'trap' ? '오답이 만들어지는 방식' : '유형에서 풀이 기준 찾기'} description={view === 'continue' ? '멈춘 문항과 다시 볼 문항을 구분해, 하던 자리에서 이어가세요.' : '유형과 오답 설계를 비교하고, 연결된 기출에서 근거를 직접 확인하세요.'} />
          {/* ── ③ 판 ─────────────────────────────────────────────────── */}
          <div className={`${styles.panel} ${system.panel}`}>
            <div className={styles.tabs} role="tablist" aria-label="보는 것" hidden={view === 'continue'}>
              {(['type', 'trap'] as SpaceTab[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  id={`${listId}-tab-${key}`}
                  aria-selected={tab === key}
                  aria-controls={`${listId}-panel`}
                  className={styles.tab}
                  onClick={() => scope({ tab: key })}
                >
                  {key === 'type' ? <Layers size={14} aria-hidden="true" /> : <Crosshair size={14} aria-hidden="true" />}
                  {TAB_LABEL[key]}
                  <span className={styles.tabCount}>{n(counts[key])}</span>
                </button>
              ))}
            </div>

            <form
              className={home.tools}
              hidden={view === 'continue'}
              onSubmit={(event) => {
                event.preventDefault()
                submit()
              }}
            >
              <label className={home.search}>
                <Search size={14} aria-hidden="true" />
                <span className="sr-only">유형 · 함정 · 회차 · 문항 번호로 찾기</span>
                <input
                  id={`${listId}-q`}
                  type="search"
                  value={draft}
                  placeholder="예: 빈칸 방향 뒤집기 · 2026 수능 31"
                  onChange={(event) => setDraft(event.target.value)}
                />
              </label>
              <button
                type="button"
                className={home.chip}
                aria-pressed={filter.withExample}
                onClick={() => scope({ filter: { ...filter, withExample: !filter.withExample } })}
              >
                <Star size={12} aria-hidden="true" />
                예시 있는 것만
              </button>
              <button
                type="button"
                className={home.chip}
                aria-pressed={filter.recentOnly}
                onClick={() => scope({ filter: { ...filter, recentOnly: !filter.recentOnly } })}
              >
                <SlidersHorizontal size={12} aria-hidden="true" />
                {head.recentFrom}학년도 이후
              </button>
              {filter.keys ? (
                <button type="button" className={home.chip} aria-pressed onClick={() => scope({ filter: { ...filter, keys: null } })} data-testid="need-chip">
                  킬러 유형만 · 풀기
                </button>
              ) : null}
              <p className={home.breadth} data-testid="breadth">
                {cov ? (
                  <>
                    본 유형 <b>{cov.types}</b>/{ATLAS_TYPES.length} · 만난 함정 계열 <b>{cov.families}</b> · 내 기준 <b>{cov.formulas}</b>
                  </>
                ) : (
                  '기록을 확인하는 중…'
                )}
              </p>
            </form>


            {tab === 'type' && view !== 'continue' ? (
              <RootMap types={rootTypes} onRootChange={(r, linked) => setRootLinked(r ? linked : null)} />
            ) : null}

            <div className={styles.tableHead} aria-hidden="true" hidden={view === 'continue'}>
              <span>{tab === 'type' ? '유형' : '함정'}</span>
              <span>걸친 범위</span>
              <span>{head.recentFrom}학년도 이후</span>
              <span>예시 기출</span>
            </div>

            {view === 'continue' ? <ContinuePanel state={rec} itemTypes={itemTypes} /> : null}

            <div id={`${listId}-panel`} role="tabpanel" aria-labelledby={`${listId}-tab-${tab}`} hidden={view === 'continue'}>
              {rows.length === 0 ? (
                <div className={styles.empty}>
                  <p>조건에 맞는 {TAB_LABEL[tab]}이 없습니다.</p>
                  <button type="button" className={styles.emptyReset} onClick={reset}>
                    조건 지우기
                  </button>
                </div>
              ) : (
                rows.map((row, i) => (
                  <Row
                    key={row.key}
                    row={row}
                    seen={row.kind === 'type' ? cov?.byType.get(row.key) ?? 0 : null}
                    index={i}
                    open={openKey === row.key}
                    selected={selectedKey === row.key}
                    rootLit={rootLinked && row.kind === 'type' ? rootLinked.has(row.key) : null}
                    mapContext={mapContext}
                    onToggle={() => openRow(row, i)}
                    buttonRef={i === 0 ? firstRow : undefined}
                  />
                ))
              )}
            </div>
          </div>

          {/* 바닥 — 「이 수치를 언제 잰 것인가」를 화면이 스스로 말한다.
              링크는 문장 안이 아니라 **밖**이다: 문장 안 13px 링크는 44px 하한에 걸린다(실측). */}
          <div className={styles.foot}>
            <p>
              기출 {n(head.items)}문항을 분석한 기록에서 셌습니다({head.builtAt.slice(0, 10)} 기준). 지문·선지 원문은 서버에
              싣지 않아요 — 받은 문제지 PDF 를 놓으면 이 기기에서만 보여요.
            </p>
            <Link className={styles.footLink} href="/csat/browse">
              전체 기출 서가로
              <ArrowUpRight size={12} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

function Row({
  row,
  seen,
  index,
  open,
  selected,
  rootLit,
  mapContext,
  onToggle,
  buttonRef,
}: {
  row: SpaceRow
  /** 이 학습자가 이 유형에서 연 문항 수(함정 줄은 null) */
  seen: number | null
  index: number
  open: boolean
  selected: boolean
  /** 뿌리 화면에서 고른 뿌리와 이어졌나(고른 뿌리 없음 = null) */
  rootLit: boolean | null
  mapContext: FinderReturnContext
  onToggle: () => void
  buttonRef?: React.RefObject<HTMLButtonElement>
}) {
  const steps = useMemo(() => stepsFor(row), [row])
  const browseHref = finderBrowseHref({...EMPTY_SELECTION,filter:{...EMPTY_SELECTION.filter,...(row.kind==='type'?{type:row.key}:{})}},mapContext)
  const hrefFor = (href: string) => href.startsWith('/csat/item/') ? finderItemHref(fromItemSlug(href.slice('/csat/item/'.length)),mapContext) : href.startsWith('/csat/browse') ? browseHref : href
  const [detailTab, setDetailTab] = useState<'clue' | 'steps' | 'source'>('clue')
  return (
    <>
      <button ref={buttonRef} type="button" className={styles.row} data-selected={selected} data-root={rootLit == null ? undefined : rootLit ? 'on' : 'off'} aria-haspopup="dialog" aria-expanded={open} onClick={onToggle}>
        <span className={styles.rowName}>
          <span className={`${styles.tile} ${TONE_CLASS[row.tone]}`} aria-hidden="true">
            {String(index + 1).padStart(2, '0')}
          </span>
          <span className="min-w-0">
            <span className={styles.rowTitle}>{row.name}</span>
            <span className={styles.rowMeta}>
              <span className={`${styles.dot} ${row.live ? '' : styles.dotOff}`} aria-hidden="true" />
              {row.liveLabel}
              {row.meta.map((fact) => (
                <span key={fact}>· {fact}</span>
              ))}
              {seen ? <span data-testid="row-seen">· 본 문항 {seen}</span> : null}
            </span>
          </span>
        </span>

        <span className={styles.cell}>
          <span className={styles.cellLabel}>걸친 범위 </span>
          {row.reach}
        </span>

        <span className={styles.recentCell}>
          {row.recent}
          <span className={styles.recentBar} aria-hidden="true">
            <span className={styles.recentFill} style={{ width: `${Math.round(row.recentRatio * 100)}%` }} />
          </span>
        </span>

        <span>
          {row.example ? (
            <span className={styles.exampleChip}>
              {row.example.label} {row.example.no}번
            </span>
          ) : (
            <span className={styles.exampleNone}>예시 없음</span>
          )}
        </span>
      </button>

      <JourneyDialog open={open} onClose={onToggle} title={row.name} tabs={<div className={system.viewTabs} aria-label="유형 상세 보기">{([['clue','먼저 볼 단서'],['steps','풀이 순서'],['source','예시와 탐구']] as const).map(([key,label]) => <button key={key} type="button" aria-pressed={detailTab===key} onClick={() => setDetailTab(key)}>{label}</button>)}</div>} footer={<><button type="button" className={system.secondary} onClick={onToggle}>목록으로 돌아가기</button><Link className={system.primary} href={browseHref}>기출에서 확인하기<ArrowUpRight size={15} aria-hidden/></Link></>}>
        <div hidden={detailTab!=='clue'}><h3>이 유형에서 판단을 시작하는 곳</h3>{row.kind==='type' ? <TypeClue typeId={row.key}/> : <p>{row.reach}. 먼저 지문의 범위와 고른 선지가 주장하는 범위를 나란히 확인해요.</p>}<p>{row.liveLabel} · {row.recent}</p></div>
        <div hidden={detailTab!=='steps'}><ol>
          {steps.map((step) => (
            <li key={step.title}>
              <h3>{step.title}</h3><p>{step.body}</p>
              {step.href ? (
                <Link className={styles.stepLink} href={hrefFor(step.href)}>
                  {step.hrefLabel}
                  <ArrowUpRight size={12} aria-hidden="true" />
                </Link>
              ) : null}
            </li>
          ))}
        </ol></div>
        <div hidden={detailTab!=='source'}><h3>실제 문항으로 관계 확인하기</h3><p>먼저 풀고 근거를 고르면, 내가 고른 문장과 선지의 연결을 대조할 수 있어요. 열람만으로 숙달이 기록되지는 않아요.</p>{row.example ? <Link className={system.secondary} href={hrefFor(`/csat/item/${row.example.slug}`)}>{row.example.label} {row.example.no}번 열기</Link> : <p>지금 표시할 예시가 없어요. 기출 탐구에서 열 수 있는 문항을 찾아보세요.</p>}</div>
      </JourneyDialog>
    </>
  )
}
