// apps/web/src/components/csat/browse/CsatWorkspace.tsx
'use client'
//
// **전체 기출 서가 — 기출분석공간의 하위 화면.** (ia-design §1-2)
//
// 결은 홈(`/csat`)과 같다 — 같은 메뉴(`CsatRail`) · 상단 줄 · 흰 카드 · 도구줄. 해설 극장 판은
// 문항 해설(`/csat/item`)에만 쓴다(2026-09-24 사용자 지적 「극장 스타일 아님」).
//
// **기출 탐구(v3 M1)** — 상시 메뉴 「기출 탐구」 의 본문. 목적 · 유형 · 회차는 메뉴가 아니라 이 화면의 검색 조건이다:
//   목적 — 킬러 유형 · 근거 문장(지도 있음) · 최근 기출(조건) / 처음 시작 · 오답 설계 표(기존 화면으로 가는 링크)
//   유형 · 회차 · 출처 · 학년도 · 상태 · 검색어
// 고른 조건은 주소에 replaceState 로 싣는다(새로 고침 · 뒤로가기). 번호 칩은 `?ret=<지금 서가 주소>` 를 들고 가서
// 문항의 「뒤로」 가 같은 조건으로 돌아온다(browseReturn 이 서가 경로만 받는다). 옛 `?type=` · `?exam=` · `?status=` · `?from=` 주소도 그대로 열린다.
//
// **기출 찾기(2026-10-13)** — 유형 · 회차 · 학년도 · 학년 같은 상세 조건 편집은 도구줄의 「기출 찾기」 팝업으로 모았다.
//   도구줄에는 지금 걸린 상세 조건이 요약 칩(× 로 해제)으로 남는다. 팝업 안 조작은 주소 · 목록을 바꾸지 않고,
//   「서가에 적용」 에서만 조건을 확정한다(취소 = 원래 주소 · 목록 · 스크롤 그대로). 주소 계약(browse-url)은 그대로다.
//
// ⚠️ 발문·지문은 여기 없다(저작권 경계). 칩이 말하는 것은 번호 · 유형 · 배점뿐이다.
// ⚠️ 수치는 전부 카탈로그에서 센 값이다(AGENTS I5).

import Link from 'next/link'
import { ArrowUpRight, Check, Crosshair, Dices, Headphones, Library, Map as MapIcon, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { CsatRail, type NeedId, type RailPlace } from '@/components/csat/home/CsatRail'
import { useCsatRecord } from '@/components/csat/home/useCsatRecord'
import { track } from '@/lib/analytics/client'
import { activeSet, dueNow, touchedItems } from '@/lib/csat/continuity'
import { type BrowseParams, type BrowsePurpose } from '@/lib/csat/browse-url'
import { RECENT_FROM } from '@/lib/csat/trap-atlas'
import { EMPTY_FILTER, groupByExam, type BrowseCatalog, type BrowseFilter, type ExamKind } from '@/lib/csat/browse-model'
import { applySelection, finderBrowseHref, finderItemHref, sameSelection, selectionFromParams, type FinderSelection } from '@/lib/csat/item-finder'
import { MAP_HOME_HREF, mapReturnQuery, type MapReturnCtx } from '@/lib/csat/map-return'
import type { RailExam } from '@/lib/csat/rail-data'

import home from '../home/home.module.css'
import bc from './browse-conditions.module.css'
import fs from './item-finder.module.css'
import { ItemFinderDialog } from './ItemFinderDialog'
import { EvidenceArt, ExploreFlow, firstClue } from './TypeClue'
import explore from './explore.module.css'
import styles from '../space/space.module.css'
import system from '../home/system-workspace.module.css'
import { CsatTabs, useNavV3 } from '../nav/CsatNav'
import { FlowGate } from '../flows/FlowGate'

export type BrowseEntry = BrowseParams

const isEmpty = (f: BrowseFilter) =>
  f.kind === 'all' && (f.grade ?? 'all') === 'all' && f.year === 'all' && f.type === 'all' && f.status === 'all' && f.query.trim() === '' && (f.exam ?? 'all') === 'all' && (f.from ?? 'all') === 'all' && (f.level ?? 'all') === 'all'

export function CsatWorkspace({ browse, exams, entry, mapContext = null }: { browse: BrowseCatalog; exams: RailExam[]; entry: BrowseEntry; mapContext?: MapReturnCtx | null }) {
  const rec = useCsatRecord()
  // 첫 조건 — 주소 → 선택(필터 + 목적). 기출 찾기 팝업과 같은 변환(item-finder.selectionFromParams):
  //   killer 만 필터 밖 별도 상태(유형 묶음), 옛 목적 링크(?purpose=evidence · recent)는 status · from 조건으로 펼친다
  const [start] = useState(() => selectionFromParams(entry, browse))
  const [filter, setFilter] = useState<BrowseFilter>(start.filter)
  const [killer, setKiller] = useState(start.purpose === 'killer')
  const [finderOpen, setFinderOpen] = useState(false)
  const [detailItem, setDetailItem] = useState<string | null>(null)
  const [lastItem, setLastItem] = useState<string | null>(null)
  const set = <K extends keyof BrowseFilter>(key: K, value: BrowseFilter[K]) => setFilter((f) => ({ ...f, [key]: value }))

  const typeName = useMemo(() => new Map(browse.types.map((t) => [t.id, t.name])), [browse.types])
  const examLabel = useMemo(() => new Map(browse.exams.map((e) => [e.id, e.label])), [browse.exams])
  const purpose: BrowsePurpose | null = killer ? 'killer' : null
  const selection: FinderSelection = useMemo(() => ({ filter, purpose }), [filter, purpose])
  // 서가와 팝업이 같은 함수로 거른다(필터 AND → 목적 killer 제한)
  const items = useMemo(() => applySelection(browse, selection), [browse, selection])
  const grouped = useMemo(() => groupByExam(browse, items), [browse, items])
  const seen = useMemo(() => (rec ? touchedItems(rec.record) : new Set<string>()), [rec])
  const random = items.length ? items[Math.floor(Math.random() * items.length)] : null
  const { kind, type, status, query } = filter
  const grade = filter.grade ?? 'all'
  // 학력평가가 서가에 있을 때만 출처 칩에 「학력평가」를 보인다(발행된 학평이 없으면 칩도 없다)
  const hasHak = useMemo(() => browse.exams.some((e) => e.kind === 'hakpyeong'), [browse.exams])
  const exam = filter.exam ?? 'all'
  const reset = () => {
    setFilter(EMPTY_FILTER)
    setKiller(false)
  }
  // 지금 조건의 주소 — 새로 고침 · 뒤로가기 · 문항에서 돌아올 자리(history 를 쌓지 않는다)
  const mapCtxQuery = mapContext ? mapReturnQuery(mapContext) : ''
  const carry = { fromMap: mapContext !== null, mapCtxQuery }
  const here = finderBrowseHref(selection, carry)
  const itemHref = (id: string, ret = here) => finderItemHref(id, { ...carry, ret })
  useEffect(() => {
    // 팝업이 열린 동안에는 오버레이 이력 칸이 맨 위다 — 그 칸의 주소를 바꾸지 않는다(서가에 적용은 닫힌 뒤에 온다)
    if (finderOpen) return
    const cur = `${window.location.pathname}${window.location.search}`
    if (cur !== here) window.history.replaceState(window.history.state, '', here)
  }, [here, finderOpen])
  // 스크롤 위치 복귀(v3 M1) — 문항 칩을 누를 때 지금 조건 주소를 열쇠로 위치를 남기고, 같은 조건으로 돌아오면 그 자리로.
  //   sessionStorage(탭 단위 · 조건 주소별)라 다른 조건 · 다른 탭에는 남지 않는다. 저장소를 못 쓰면 맨 위에서 시작한다.
  const scrollKey = (href: string) => `csat-browse-scroll:${href}`
  const keepScroll = (itemId?: string) => {
    try {
      sessionStorage.setItem(scrollKey(here), String(Math.round(window.scrollY)))
      if (itemId) sessionStorage.setItem(`csat-browse-selected:${here}`, itemId)
    } catch {
      // 저장 실패 — 돌아오면 맨 위부터
    }
  }
  useEffect(() => {
    let y: number | null = null
    try {
      setLastItem(sessionStorage.getItem(`csat-browse-selected:${here}`))
      const raw = sessionStorage.getItem(scrollKey(`${window.location.pathname}${window.location.search}`))
      if (raw !== null) y = Number(raw)
      if (raw !== null) sessionStorage.removeItem(scrollKey(`${window.location.pathname}${window.location.search}`))
    } catch {
      y = null
    }
    if (y !== null && Number.isFinite(y) && y > 0) {
      const target = y
      requestAnimationFrame(() => window.scrollTo(0, target))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 처음 그릴 때 한 번(돌아온 조건 주소 기준)
  }, [])
  const choosePurpose = (p: BrowsePurpose) => {
    track({ name: 'csat_path_chosen', props: { axis: 'purpose', need: p } })
    if (p === 'killer') setKiller((k) => !k)
    if (p === 'evidence') set('status', status === 'map' ? 'all' : 'map')
    if (p === 'recent') set('from', filter.from === RECENT_FROM ? 'all' : RECENT_FROM)
  }
  const openFinder = () => {
    track({ name: 'csat_path_chosen', props: { axis: 'finder', need: 'none', origin: 'browse', action: 'open' } })
    setFinderOpen(true)
  }
  // 팝업에서 확정한 조건 — 오버레이 이력을 걷어낸 뒤에 온다(그래야 replaceState 가 서가 칸의 주소를 고친다)
  const applyFinder = (sel: FinderSelection) => {
    if (sel.filter.exam && sel.filter.exam !== 'all' && sel.filter.exam !== exam) track({ name: 'csat_path_chosen', props: { axis: 'exam', need: 'none' } })
    if (sel.filter.type !== 'all' && sel.filter.type !== type) track({ name: 'csat_path_chosen', props: { axis: 'type', need: 'none' } })
    setFilter(sel.filter)
    setKiller(sel.purpose === 'killer')
  }

  // 도구줄의 상세 조건 요약 — 팝업에서 고친 유형 · 회차 · 학년도 · 학년. × 로 바로 해제
  const detail: { key: 'type' | 'level' | 'exam' | 'year' | 'grade'; label: string; clear: () => void }[] = [
    ...(type !== 'all' ? [{ key: 'type' as const, label: `유형 ${typeName.get(type) ?? type}`, clear: () => set('type', 'all') }] : []),
    // 난도 단계 — 학습지도의 교재 0권 자리에서 온 길(`?level=`). 걸린 것을 말하고 한 번에 푼다
    ...((filter.level ?? 'all') !== 'all' ? [{ key: 'level' as const, label: `난도 ${filter.level} 만 보는 중 · 모두 보기`, clear: () => set('level', 'all') }] : []),
    ...(exam !== 'all' ? [{ key: 'exam' as const, label: `회차 ${examLabel.get(exam) ?? exam}`, clear: () => set('exam', 'all') }] : []),
    ...(filter.year !== 'all' ? [{ key: 'year' as const, label: `${filter.year}학년도`, clear: () => set('year', 'all') }] : []),
    ...(kind === 'hakpyeong' && grade !== 'all' ? [{ key: 'grade' as const, label: `고${grade}`, clear: () => set('grade', 'all') }] : []),
  ]

  // 메뉴에서 어느 줄이 「지금」인가 — 지금 걸린 조건을 그대로 비춘다
  const need: NeedId | null = status === 'map' ? 'evidence' : filter.from && filter.from !== 'all' ? 'recent' : null
  const place: RailPlace = exam !== 'all' ? 'exam' : type !== 'all' ? 'type' : need ? 'need' : 'browse'
  const current = place === 'exam' ? exam : place === 'type' ? type : need ?? undefined
  const title =
    exam !== 'all'
      ? examLabel.get(exam) ?? '회차'
      : type !== 'all'
        ? typeName.get(type) ?? type
        : need === 'evidence'
          ? '근거 문장 찾기 — 지문 지도가 있는 문항'
          : need === 'recent'
            ? `최근 기출부터 — ${filter.from}학년도 이후`
            : killer
              ? '킬러 유형'
              : '기출 탐구 — 전체'

  const navV3 = useNavV3()
  return (
    <div className={`${styles.root} ${explore.browse} ${system.system}`} data-csat-browse data-testid="csat-workspace">
      <CsatRail place={place} current={current} exams={exams} dueCount={rec ? dueNow(rec.record, rec.now).length + (activeSet(rec.record) ? 1 : 0) : null} />

      <div className="min-w-0">
        <CsatTabs />
        <header className={styles.topbar}>
          <span className={styles.topPill}>
            <Library size={13} aria-hidden="true" />
            서가 <b>{browse.items.length.toLocaleString('ko-KR')}</b>문항 · <b>{browse.exams.length}</b>회차 · <b>{browse.types.length}</b>유형
          </span>
          {random ? (
            <Link className={styles.topLink} href={itemHref(random.id)} onClick={() => keepScroll(random.id)} data-testid="browse-random">
              <Dices size={14} aria-hidden="true" />
              아무거나 한 문항
            </Link>
          ) : null}
          {mapContext ? <Link className={styles.topLink} href={`${MAP_HOME_HREF}${mapCtxQuery}`} data-testid="browse-back-map">학습 지도로</Link> : null}
        </header>

        <div className={styles.canvas}>
          {navV3 && place === 'browse' ? <FlowGate kind="kice" /> : null}
          <div className={styles.panel} style={{ marginTop: 0, borderRadius: 0, borderTop: 0 }}>
            <div className={explore.intro}>
              <div><h1>기출 탐구</h1><p>문항을 고르고, 내 판단과 정답의 근거를 연결해 보세요.</p><ExploreFlow /></div>
              <EvidenceArt />
            </div>
            <div className={styles.tabs}>
              <span className={styles.tab} aria-current="page" style={{ cursor: 'default' }}>
                <Library size={14} aria-hidden="true" />
                <span data-testid="browse-title">{title}</span>
                <span className={styles.tabCount} data-testid="browse-count">
                  {items.length}
                </span>
              </span>
              {!isEmpty(filter) || killer ? (
                <button type="button" className={styles.tabsRight} onClick={reset} data-testid="browse-reset">
                  <X size={13} aria-hidden="true" />
                  조건 지우기
                </button>
              ) : null}
            </div>

            <div className={bc.conditions} data-testid="browse-conditions">
            {/* 목적 — 메뉴가 아니라 검색 조건(v3 M1). 처음 시작 · 오답 설계 표는 기존 화면으로 */}
            <div className={home.tools} role="group" aria-label="목적" data-testid="browse-purpose">
              {(
                [
                  ['killer', '킬러 유형', killer],
                  ['evidence', '근거 문장 찾기', status === 'map'],
                  ['recent', '최근 기출부터', filter.from === RECENT_FROM],
                ] as const
              ).map(([p, label, on]) => (
                <button key={p} type="button" className={home.chip} aria-pressed={on} onClick={() => choosePurpose(p)} data-purpose={p}>
                  {label}
                </button>
              ))}
              <Link className={home.chip} href="/csat/dissect" onClick={() => track({ name: 'csat_path_chosen', props: { axis: 'purpose', need: 'start' } })} data-purpose="start">
                <Sparkles size={13} aria-hidden="true" /> 처음 시작하기
              </Link>
              <Link className={home.chip} href={`/csat?tab=type${carry.fromMap ? `&from=map${mapCtxQuery}` : ''}`} onClick={() => track({ name:'csat_path_chosen', props:{axis:'type',need:'none'} })}>유형별 풀이 단서</Link>
              <Link className={home.chip} href={`/csat?tab=trap${carry.fromMap ? `&from=map${mapCtxQuery}` : ''}`} onClick={() => track({ name: 'csat_path_chosen', props: { axis: 'purpose', need: 'trap' } })} data-purpose="trap">
                <Crosshair size={13} aria-hidden="true" /> 오답 설계 표
              </Link>
            </div>

            <div className={home.tools} role="group" aria-label="거르기">
              <label className={home.search}>
                <Search size={14} aria-hidden="true" />
                <span className="sr-only">유형 · 회차 · 번호로 찾기</span>
                <input id="csat-library-search" type="search" value={query} maxLength={40} placeholder="예: 빈칸 · 2026 34 · M2606" onChange={(e) => set('query', e.target.value)} />
              </label>
              {(
                [['all', hasHak ? '출처 전부' : '수능·모의'], ['suneung', '수능'], ['mock', '모의평가'], ...(hasHak ? ([['hakpyeong', '학력평가']] as const) : [])] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={home.chip}
                  aria-pressed={kind === value}
                  data-testid={`browse-kind-${value}`}
                  onClick={() => setFilter((f) => ({ ...f, kind: value as ExamKind | 'all', grade: value === 'hakpyeong' ? (f.grade ?? 'all') : 'all' }))}
                >
                  {label}
                </button>
              ))}
              {([['all', '상태 전부'], ['lecture', '강의 있음'], ['map', '지도 있음']] as const).map(([value, label]) => (
                <button key={value} type="button" className={home.chip} aria-pressed={status === value} onClick={() => set('status', value as BrowseFilter['status'])}>
                  {label}
                </button>
              ))}
              {/* 상세 조건(유형 · 회차 · 학년도 · 학년)은 기출 찾기 팝업에서 — 여기에는 걸린 것만 요약 칩으로 */}
              <button type="button" className={fs.trigger} onClick={openFinder} aria-haspopup="dialog" data-testid="browse-finder-open">
                <span className={fs.triggerFace}><SlidersHorizontal size={14} aria-hidden="true" />
                기출 찾기</span>
              </button>
              {detail.map((d) => (
                <button key={d.key} type="button" className={home.chip} aria-pressed onClick={d.clear} data-testid={`browse-detail-${d.key}`} aria-label={`${d.label} 조건 해제`}>
                  {d.label} <X size={12} aria-hidden="true" />
                </button>
              ))}
              <p className={home.breadth} role="status">
                <b>{items.length}</b>문항 · <b>{grouped.length}</b>회차
                {rec ? (
                  <>
                    {' '}
                    · 연 문항 <b>{items.filter((i) => seen.has(i.id)).length}</b>
                  </>
                ) : null}
              </p>
            </div>

            </div>

            <div data-testid="csat-library" id="csat-results">
              {browse.error ? <p className={`${home.section} ${home.empty}`}>목록 일부를 읽지 못했어요: {browse.error}</p> : null}
              {grouped.length === 0 ? (
                <div className={styles.empty}>
                  <p>이 조건에 맞는 문항이 없어요.</p>
                  <button type="button" className={styles.emptyReset} onClick={reset}>
                    조건 지우기
                  </button>
                </div>
              ) : (
                grouped.map(({ exam: e, items: rows }) => (
                  <section key={e.id} className={explore.exam}>
                    <div className={explore.examHead}>
                      <h2>{e.label}</h2>
                      <p>
                        {rows.length}문항{rows.length !== e.items ? ` / ${e.items}` : ''}
                      </p>
                    </div>
                    <div className={explore.columns} aria-hidden="true"><span>문항 · 유형</span><span>먼저 볼 단서</span><span>분석 자료</span><span className={explore.seen}>열람 상태</span><span>상세</span></div>
                    <ul className={explore.resultList}>
                      {rows.map((i) => (
                        <li key={i.id} className={explore.resultRow} data-selected={lastItem === i.id} data-testid="browse-result">
                          <Link
                            className={explore.itemLink}
                            href={itemHref(i.id)}
                            onClick={() => keepScroll(i.id)}
                            data-lecture={i.lecture}
                            data-seen={seen.has(i.id)}
                            aria-label={`${e.label} ${i.no}번 · ${typeName.get(i.type_id) ?? i.type_id}${i.points ? ` · ${i.points}점` : ''}${i.lecture ? ' · 강의 있음' : ' · 강의 없음'}${seen.has(i.id) ? ' · 연 문항' : ''}`}
                          >
                            <span className={explore.itemTile}>{i.no}</span>
                            <span className={explore.itemName}>{typeName.get(i.type_id) ?? i.type_id}<small>{i.points ? `${i.points}점 · ` : ''}먼저 풀기</small></span>
                          </Link>
                          <span className={explore.clueCell}>{firstClue(i.type_id).title}</span>
                          <span className={explore.assets}>{i.map ? <span><MapIcon size={13} aria-hidden />근거</span> : null}{i.lecture ? <span><Headphones size={13} aria-hidden />강의</span> : null}{!i.map && !i.lecture ? '자료 준비 중' : null}</span>
                          <span className={explore.seen}>{!rec ? '기록 확인 중' : rec.reason === 'server_unavailable' ? '기록 확인 불가' : seen.has(i.id) ? <><Check size={13} aria-hidden />열어 본 문항</> : '아직 열지 않음'}</span>
                          <button type="button" className={explore.detailButton} aria-haspopup="dialog" aria-label={`${e.label} ${i.no}번 문항 정보`} onClick={() => { setLastItem(i.id); setDetailItem(i.id); track({ name: 'csat_path_chosen', props: { axis: 'finder', need: 'none', origin: 'browse', action: 'open' } }); setFinderOpen(true) }} data-testid="browse-item-detail"><ArrowUpRight size={16} aria-hidden /></button>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))
              )}
            </div>
          </div>

          <div className={styles.foot}>
            <p>
              열어 본 문항은 열람 상태예요. 풀이의 정확도나 숙달을 뜻하지 않아요. 지문·선지는 받은 문제지 PDF에서 이 기기로만 읽어요.
            </p>
          </div>
        </div>
      </div>

      {finderOpen ? (
        <ItemFinderDialog
          origin="browse"
          initial={selection}
          initialItemId={detailItem}
          initialTab={detailItem ? 'details' : 'find'}
          // 서가에서 고른 문항 — 팝업의 확정 조건 주소를 ret 로(목적 포함). 기본 장면에서 시작한다
          hrefFor={(id, sel) => itemHref(id, finderBrowseHref(sel, carry))}
          onClose={() => { setFinderOpen(false); setDetailItem(null) }}
          onApply={applyFinder}
          // 조건이 지금 서가와 같을 때만 스크롤을 남긴다 — 다른 조건으로 돌아오면 처음 위치에서 시작한다
          onBeforeLeave={(sel, id) => {
            if (sameSelection(sel, selection)) keepScroll(id)
          }}
        />
      ) : null}
    </div>
  )
}
