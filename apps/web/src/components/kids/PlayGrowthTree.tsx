// apps/web/src/components/kids/PlayGrowthTree.tsx
'use client'
// 「나의 영어 나무」: 듣기·말하기·읽기·쓰기 네 가지가 실제 기록으로 자라는 모습.
// 매일 보이는 것은 「오늘 한 만큼」(학습량), 능력 변화(듣기 첫 시도·기억 낱말)는 주 단위로만 보여 준다.
// 다른 아이와 비교하지 않고, 기록이 모자라면 재지 않는다(없는 성장을 그리지 않는다). 설계: docs/vocaflow-2.0/PLAY_GROWTH_DESIGN.md
import { Award, BookOpen, CalendarDays, Check, Droplets, Ear, FlaskConical, Flower2, Lock, Mic, PenLine, Play, Sparkles, Sprout, Sun, X } from 'lucide-react'
import { itemCount, itemTotal, TREE_ITEMS, type TreeItem, type TreeItemId } from '@/lib/play-content/tree-items'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { PartyPopper } from 'lucide-react'
import { nextSpecies, speciesArt, speciesForLevel, type LevelProgress } from '@/lib/play-content/tree-species'
import { courseGrowth, LISTEN_STAGE_GATE, growthCelebrations, growthMarks, learnedCount, nextSkillToGrow, seoulDay, skillStage, STAGE_NAMES, STAGE_NAMES_EN, todayGoal, todayGoalCheer, treeNext, weekActivity, weekGoalCheer, weekSkillGains, weekTrend, wordsSinceLastWeek, wordsSinceYesterday, type WeekGoalSeen, type WordsSeen, WEEKLY_DAY_GOAL, SKILLS, type PlayGrowth, type Skill } from '@/lib/play-content/growth'
import { treeLayout, TREE_BASE } from '@/lib/play-content/growth-tree-layout'
import { stairLabel, stairLabelEn } from '@/lib/play-content/motto'
import { graduationEligible } from '@/lib/play-content/graduation'
import { PLAY_APP_PATH } from '@/lib/brand'
import { PlayBurst } from './PlayBurst'
import { PlayReadShelf } from './PlayReadShelf'
import { useCelebrationTurn } from '@/lib/play-content/celebrate-queue'
import { PlayHome } from './PlayHome'
import { PlayMuseum } from './PlayMuseum'
import { PlayGarden } from './PlayGarden'
import { PlayExpedition } from './PlayExpedition'
import { PlayMarket } from './PlayMarket'
import { GROWTH_TAB_EVENT } from '@/lib/play-content/market'
import { CoinMark, CompanionBook, CompanionPet, useCompanions, useGarden, useGranted, useTrackClaims, useWallet, WeeklyBox, DayStampBook, CoinShop, PetCare } from './PlayCompanions'
import { SeasonQuest } from './PlaySeasonTrack'
import type { CompanionState } from '@/lib/play-content/companions'
import type { DecorationId } from '@/lib/play-content/decorations'
import { sfx } from '@/lib/play-content/sfx'
import { useGrowthFloor } from './useGrowthFloor'
import { badgeBoard, badgeNameEn, badgeRecord, BADGES, badgeEarned, FAMILY_TITLE_EN, mergeBadgeFloor, newBadges, parseBadgeFloor, sameBadgeFloor, type BadgeDef, type BadgeFamily, type BadgeFloor, type BadgeNext } from '@/lib/play-content/growth-badges'
import { cleanSeasonStarts, cleanStageLog, cleanStickerLog, cleanWeekLog, nextSeasonStarts, nextWeekLog, pendingSeasonRewards } from '@/lib/play-content/seasons'
import { openPlots, plotStage, RIPE_STAGE, type GardenState } from '@/lib/play-content/garden'
import { cleanTrip, tripDone } from '@/lib/play-content/expedition'
import { buildMuseum, donatedFromSeenSlots, museumDonatedKey, museumSeenKey, newlyDonated, newlyFilled, parseSeen } from '@/lib/play-content/museum'
import { dayNumber } from '@/lib/play-content/pet-care'
import './play-growth-tabs.css'
import { HubWalletProvider } from './HubWalletContext'
import { playTransition } from './play-view-transition'
import './kids-motto.css'
import './papercut/motion/pick/paper-band.css'

const GROWTH_TABS = [
  { id: 'buddy', label: '동료', en: 'Buddies', icon: <img className="play-art-icon" src="/kids/icons/companions.webp" alt="" width={28} height={28} draggable={false} /> }, { id: 'home', label: '집', en: 'Home', icon: <img className="play-art-icon" src="/kids/icons/home.webp" alt="" width={28} height={28} draggable={false} /> }, { id: 'garden', label: '정원', en: 'Garden', icon: <img className="play-art-icon" src="/kids/icons/garden.webp" alt="" width={28} height={28} draggable={false} /> }, { id: 'market', label: '시장', en: 'Market', icon: <img className="play-art-icon" src="/kids/icons/market.webp" alt="" width={28} height={28} draggable={false} /> },
  { id: 'trip', label: '탐험', en: 'Trip', icon: <img className="play-art-icon" src="/kids/icons/expedition.webp" alt="" width={28} height={28} draggable={false} /> }, { id: 'museum', label: '박물관', en: 'Museum', icon: <img className="play-art-icon" src="/kids/icons/museum.webp" alt="" width={28} height={28} draggable={false} /> }, { id: 'event', label: '이벤트', en: 'Events', icon: <img className="play-art-icon" src="/kids/icons/event.webp" alt="" width={28} height={28} draggable={false} /> },
] as const
type GrowthTabId = typeof GROWTH_TABS[number]['id']
const tabKey = (childId?: string) => `everyen-play-growth-tab:${childId ?? 'guest'}`
const WIDE_QUERY = '(min-width: 1024px)'

/** 1024px 이상이면 두 칸 허브, 아래면 장면 우선(탭 = 아래 아이콘 줄, 패널 = 전체 화면 시트). matchMedia 가 없으면 넓은 화면으로 본다. */
function useWide() {
  const [wide, setWide] = useState(true)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const query = window.matchMedia(WIDE_QUERY)
    const sync = () => setWide(query.matches)
    sync(); query.addEventListener?.('change', sync)
    return () => query.removeEventListener?.('change', sync)
  }, [])
  return wide
}

/** 탭 알림 점의 말(수와 함께 탭 이름표에 붙는다 — 색만으로 알리지 않는다) */
export const HUB_ALERT_LABEL = { event: '받을 보상', garden: '다 핀 꽃', trip: '도착한 엽서', museum: '새 기증' } as const satisfies Partial<Record<GrowthTabId, string>>
export type HubAlerts = Partial<Record<keyof typeof HUB_ALERT_LABEL, number>>

/**
 * 허브 탭 알림 수 — 각 장르의 기존 순수 함수를 읽기만 한다(저장값을 고치지 않는다).
 * 이벤트 = 지금 「받기」를 누를 수 있는 보상 수(seasons pendingSeasonRewards — 이벤트 탭과 같은 입력: 주 기록은 그 탭처럼 지금 기록으로 한 번 넘긴 값을 메모리에서만) ·
 * 정원 = 열린 밭 중 다 핀 꽃(plotStage = RIPE_STAGE) · 탐험 = 돌아와 엽서를 받을 여행(tripDone) · 박물관 = 기증 의식을 아직 보지 않은 새 기억 낱말(newlyDonated).
 * read 는 저장소 원문(없으면 null). 한 장르가 실패해도 다른 장르 수는 낸다. 0 이면 그 탭은 빠진다.
 */
export function hubAlertCounts(growth: PlayGrowth, childId: string, now: Date, stores: { track: readonly string[]; owned: readonly DecorationId[]; garden: GardenState }, read: (key: string) => string | null): HubAlerts {
  const json = (key: string, fallback: unknown): unknown => { const raw = read(key); if (raw === null) return fallback; try { return JSON.parse(raw) } catch { return fallback } }
  const out: HubAlerts = {}
  const put = (id: keyof HubAlerts, count: () => number) => { try { const n = Math.max(0, Math.floor(count())); if (n > 0) out[id] = n } catch { /* 그 장르만 알리지 않는다 */ } }
  put('event', () => {
    const weeks = json(`everyen-play-event-weeks:${childId}`, {})
    const log = nextWeekLog(cleanWeekLog(weeks), growth, now)
    const starts = nextSeasonStarts(cleanSeasonStarts(weeks), growth, log, now)
    const stickers = cleanStickerLog(json(`everyen-play-season-stickers:${childId}`, []))
    const stageLog = cleanStageLog(json(`everyen-play-season-stage:${childId}`, []))
    return pendingSeasonRewards(growth, stores.track, stores.owned, log, now, stickers, { starts, stageLog })
  })
  put('garden', () => {
    const playDays = growth.playDays ?? 0
    return stores.garden.plots.slice(0, openPlots(stores.garden, playDays)).filter(plot => !!plot && plotStage(plot, playDays) >= RIPE_STAGE).length
  })
  put('trip', () => {
    const saved = json(`everyen-play-trip:${childId}`, null)
    const trip = saved ? cleanTrip(saved).trip : null
    return trip && tripDone(trip, growth, dayNumber(now)) ? 1 : 0
  })
  put('museum', () => {
    const keptRaw = read(museumDonatedKey(childId))
    const kept = keptRaw === null ? null : parseSeen(keptRaw)
    const museum = buildMuseum(growth, growth.knownWords ?? null, kept ?? [])
    const seen = parseSeen(read(museumSeenKey(childId)))
    if (museum.mode === 'words') return newlyDonated(museum, kept ?? donatedFromSeenSlots(museum, seen)).length
    const fresh = new Set(newlyFilled(museum, seen))
    return museum.halls.reduce((sum, hall) => sum + hall.slots.filter(slot => fresh.has(slot.id) && slot.word).length, 0)
  })
  return out
}

const sameAlerts = (a: HubAlerts, b: HubAlerts) => (Object.keys(HUB_ALERT_LABEL) as (keyof HubAlerts)[]).every(id => a[id] === b[id])

/** 탭 알림 수. 저장소를 읽으므로 그린 뒤(효과)에만 센다 — 탭을 바꾸거나 패널을 누른 뒤(poke)·다른 창 저장 때 다시 센다. */
function useHubAlerts(growth: PlayGrowth | undefined, childId: string | undefined, now: Date, poke: number): HubAlerts {
  const [track] = useTrackClaims(childId)
  const [owned] = useGranted(childId, 'events')
  const [garden] = useGarden(childId)
  const [alerts, setAlerts] = useState<HubAlerts>({})
  const [stored, setStored] = useState(0)
  useEffect(() => {
    const onStorage = () => setStored(n => n + 1)
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])
  useEffect(() => {
    if (!growth || !childId) { setAlerts(previous => (Object.keys(previous).length ? {} : previous)); return }
    const read = (key: string) => { try { return localStorage.getItem(key) } catch { return null } }
    const next = hubAlertCounts(growth, childId, now, { track, owned, garden }, read)
    setAlerts(previous => (sameAlerts(previous, next) ? previous : next))
  }, [growth, childId, now, poke, stored, track, owned, garden])
  return alerts
}

/** 탭 알림을 셀 시각. now 를 주입하면 그 값만 쓴다(시험·서버). 아니면 시계는 이 경계에서만 읽고 순수 함수(hubAlertCounts)에 넘긴다 —
 * 허브를 켜 둔 채 날이 바뀌어도 알림 수가 낡지 않게 1분마다·화면으로 돌아올 때·패널을 누른 뒤(poke) 다시 읽고, 날(dayNumber)이 바뀐 때만 바꾼다(불필요한 다시 그리기 없음). */
const HUB_CLOCK_MS = 60_000
function useHubClock(now: Date | undefined, poke: number): Date {
  const [clock, setClock] = useState(() => now ?? new Date())
  useEffect(() => {
    if (now) return
    const tick = () => { const next = new Date(); setClock(previous => (dayNumber(previous) === dayNumber(next) ? previous : next)) }
    tick()
    const id = window.setInterval(tick, HUB_CLOCK_MS)
    const onVisible = () => { if (document.visibilityState !== 'hidden') tick() }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('focus', onVisible) }
  }, [now, poke])
  return now ?? clock
}

/** 금화 숫자를 바뀐 쪽으로 세어 간다(약 0.8초 · 늘면 위로, 줄면 아래로). 처음 그릴 때와 움직임 줄이기에서는 바로 바뀐다. */
const COUNT_MS = 800
function reducedMotion(): boolean {
  try { return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true || document.documentElement.getAttribute('data-reduced-motion') === 'on' } catch { return false }
}
export function useCountTo(value: number): { shown: number; dir: 'up' | 'down' | null } {
  const [shown, setShown] = useState(value)
  const [dir, setDir] = useState<'up' | 'down' | null>(null)
  const current = useRef(value)
  useEffect(() => {
    const start = current.current
    if (start === value) return
    if (typeof requestAnimationFrame !== 'function' || reducedMotion()) { current.current = value; setShown(value); setDir(null); return }
    setDir(value > start ? 'up' : 'down')
    let begin: number | null = null
    let frame = 0
    const step = (t: number) => {
      if (begin === null) begin = t
      const k = Math.min(1, Math.max(0, (t - begin) / COUNT_MS))
      const next = k >= 1 ? value : Math.round(start + (value - start) * (1 - (1 - k) ** 3))
      current.current = next
      setShown(next)
      if (k < 1) frame = requestAnimationFrame(step)
      else setDir(null)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return { shown, dir }
}

/** 한 지갑 머리띠: 성장 허브 모든 탭 머리의 같은 자리(넓은 화면 = 탭 줄 오른쪽 · 시트 = 시트 머리). 값은 기존 지갑(useWallet)만 읽는다. */
function HubWallet({ growth, childId }: { growth: PlayGrowth; childId: string }) {
  const balance = useWallet(growth, childId)
  const { shown, dir } = useCountTo(balance)
  return <p className="play-hub-wallet" data-hub-wallet="" data-dir={dir ?? undefined}>
    <CoinMark size={26} /><b aria-hidden="true">{shown}</b><span className="sr-only">금화 {balance}개</span>
  </p>
}

/** 성장 허브 탭: 한 번에 한 패널만 그린다(화면 길이를 줄인다). 마지막 탭은 기기에 기억한다.
 * 좁은 화면에서는 패널을 장면 아래에 펼치지 않는다 — 탭을 누르면 장면 위 전체 화면 시트로 연다(닫기·Esc·초점 가둠·탭으로 초점 복귀).
 * growth 를 주면 모든 탭 머리에 같은 지갑(HubWallet)을 두고, 이벤트·정원·탐험·박물관 탭 단추에 알림 점(수 + 이름표)을 붙인다. now 는 시험·서버용 시각 주입. */
export function GrowthTabs({ childId, panels, growth, now }: { childId?: string; panels: Record<GrowthTabId, ReactNode>; growth?: PlayGrowth; now?: Date }) {
  const [tab, setTab] = useState<GrowthTabId>('buddy')
  const wide = useWide()
  const [sheet, setSheet] = useState(false)
  const sheetRef = useRef<HTMLDivElement>(null)
  const [poke, setPoke] = useState(0)
  const today = useHubClock(now, poke)
  const alerts = useHubAlerts(growth, childId, today, poke)
  // 패널 안에서 받기·심기·엽서 받기 등을 누르면 저장 직후 알림 수를 다시 센다(각 장르의 저장 알림을 따로 듣지 않는다)
  const recount = () => { window.setTimeout(() => setPoke(n => n + 1), 0) }
  const wallet = growth && childId ? <HubWallet growth={growth} childId={childId} /> : null
  // 넓은 화면의 패널은 스스로 스크롤하는 칸이다 — 탭을 바꾸면 새 패널을 맨 위부터 보여 준다
  const panelRef = useRef<HTMLDivElement>(null)
  useEffect(() => { if (panelRef.current) panelRef.current.scrollTop = 0 }, [tab])
  useEffect(() => {
    try { const raw = localStorage.getItem(tabKey(childId)); if (raw && GROWTH_TABS.some(entry => entry.id === raw)) setTab(raw as GrowthTabId) } catch { /* 저장소 없음 */ }
  }, [childId])
  useEffect(() => { if (wide) setSheet(false) }, [wide])
  // 장터의 상점 바로가기(GROWTH_TAB_EVENT): 그 탭으로 옮기고, 넓은 화면은 탭 단추로 · 시트는 닫기 단추로 초점을 옮긴다
  useEffect(() => {
    const onGo = (event: Event) => {
      const id = (event as CustomEvent<unknown>).detail
      if (!GROWTH_TABS.some(entry => entry.id === id)) return
      playTransition(() => setTab(id as GrowthTabId))
      try { localStorage.setItem(tabKey(childId), id as string) } catch { /* 저장소 없음 */ }
      if (!wide) setSheet(true)
      requestAnimationFrame(() => {
        if (wide) { document.getElementById(`play-growth-tab-${id as string}`)?.focus(); return }
        if (sheetRef.current) sheetRef.current.scrollTop = 0
        sheetRef.current?.querySelector<HTMLElement>('.play-hub-sheet-close')?.focus()
      })
    }
    window.addEventListener(GROWTH_TAB_EVENT, onGo)
    return () => window.removeEventListener(GROWTH_TAB_EVENT, onGo)
  }, [childId, wide])
  const choose = (id: GrowthTabId, focus = false) => {
    if (id !== tab) playTransition(() => setTab(id))
    try { localStorage.setItem(tabKey(childId), id) } catch { /* 저장소 없음 */ }
    if (focus) document.getElementById(`play-growth-tab-${id}`)?.focus()
  }
  const close = () => { setSheet(false); requestAnimationFrame(() => document.getElementById(`play-growth-tab-${tab}`)?.focus()) }
  useEffect(() => {
    if (!sheet) return
    sheetRef.current?.querySelector<HTMLElement>('.play-hub-sheet-close')?.focus()
  }, [sheet])
  const onSheetKey = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') { event.preventDefault(); close(); return }
    if (event.key !== 'Tab' || !sheetRef.current) return
    const items = [...sheetRef.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])')].filter(el => el.offsetParent !== null || el === document.activeElement)
    if (!items.length) return
    const first = items[0], last = items[items.length - 1]
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
  }
  const onKey = (event: React.KeyboardEvent) => {
    // 초점이 있는 탭 기준(선택 탭과 다를 수 있다)
    const focused = GROWTH_TABS.findIndex(entry => `play-growth-tab-${entry.id}` === (event.target as HTMLElement).id)
    const index = focused >= 0 ? focused : GROWTH_TABS.findIndex(entry => entry.id === tab)
    const last = GROWTH_TABS.length - 1
    const next = event.key === 'ArrowRight' ? (index + 1) % GROWTH_TABS.length : event.key === 'ArrowLeft' ? (index + last) % GROWTH_TABS.length : event.key === 'Home' ? 0 : event.key === 'End' ? last : null
    if (next === null) return
    event.preventDefault(); choose(GROWTH_TABS[next].id, true)
  }
  const label = GROWTH_TABS.find(entry => entry.id === tab)?.label ?? ''
  // 좁은 화면(장면 우선)에서 탭은 시트를 여는 단추다 — 시트가 닫혀 있으면 어느 탭도 「선택됨」이 아니다(강조·aria-selected 모두 해제).
  // 마지막 탭(tab)은 기억해 두고 키보드 차례(tabIndex 0)·닫은 뒤 초점 복귀에만 쓴다.
  const shown = wide || sheet ? tab : null
  const panel = <div ref={panelRef} className="play-hub-panel" role="tabpanel" id={`play-growth-panel-${tab}`} aria-labelledby={`play-growth-tab-${tab}`} data-tab={tab} onClickCapture={recount}><HubWalletProvider shown={!!wallet}>{panels[tab]}</HubWalletProvider></div>
  const alertOf = (id: GrowthTabId) => (id in HUB_ALERT_LABEL ? alerts[id as keyof HubAlerts] ?? 0 : 0)
  return <div className="play-hub-main" data-layout={wide ? 'wide' : 'scene'} data-wallet={wallet ? true : undefined}>
    <div className="play-hub-tabs" role="tablist" aria-label="성장 놀이터" onKeyDown={onKey}>
      {GROWTH_TABS.map(entry => {
        const count = alertOf(entry.id)
        return <button key={entry.id} type="button" role="tab" id={`play-growth-tab-${entry.id}`} aria-selected={entry.id === shown} aria-controls={entry.id === shown ? `play-growth-panel-${entry.id}` : undefined} tabIndex={entry.id === tab ? 0 : -1} className="play-hub-tab break-keep" data-alert={count > 0 || undefined}
          aria-label={count > 0 ? `${entry.label} — ${HUB_ALERT_LABEL[entry.id as keyof HubAlerts]} ${count}` : undefined} onClick={() => { choose(entry.id); setPoke(n => n + 1); if (!wide) setSheet(true) }}>
          <span className="play-hub-tab-icon" aria-hidden>{entry.icon}</span><span className="play-hub-tab-label"><EnKo en={entry.en} ko={entry.label} /></span>
          {count > 0 && <span className="play-hub-tab-dot" key={count} aria-hidden="true">{count > 99 ? '99+' : count}</span>}
        </button>
      })}
    </div>
    {wide && wallet}
    {wide ? panel : sheet && <div className="play-hub-sheet" ref={sheetRef} role="dialog" aria-modal="true" aria-label={label} onKeyDown={onSheetKey}>
      <div className="play-hub-sheet-head"><b className="break-keep">{label}</b>{wallet}<button type="button" className="play-hub-sheet-close" aria-label={`${label} 닫기`} onClick={close}><X size={28} aria-hidden /></button></div>
      {panel}
    </div>}
  </div>
}

/** 보이는 글은 영어, 화면 읽기는 한국어 — 섬 1~3 아이 화면 언어 규칙 */
const EnKo = ({ en, ko }: { en: ReactNode; ko: ReactNode }) => <><span lang="en" aria-hidden="true">{en}</span><span className="kids-sr">{ko}</span></>
const SKILL_EN: Record<Skill, string> = { listen: 'Listen', speak: 'Speak', read: 'Read', write: 'Write' }

const SKILL_VIEW: Record<Skill, { label: string; verb: string; icon: ReactNode }> = {
  listen: { label: '듣기', verb: '들었어요', icon: <Ear size={28} aria-hidden /> },
  speak: { label: '말하기', verb: '말했어요', icon: <Mic size={28} aria-hidden /> },
  read: { label: '읽기', verb: '읽었어요', icon: <BookOpen size={28} aria-hidden /> },
  write: { label: '쓰기', verb: '썼어요', icon: <PenLine size={28} aria-hidden /> },
}

/** 실제 수치에서만 만든 「할 수 있어요」 문장. 수준 등급(CEFR 등)을 붙이지 않는다. */
export function canDoLines(growth: PlayGrowth): string[] {
  const lines: string[] = []
  // 자랑 숫자는 한 번이라도 기억한 낱말(쉬어도 줄지 않는다)
  const learned = learnedCount(growth)
  if (learned > 0) lines.push(`영어 낱말 ${learned}개를 기억하고 있어요`)
  const { week, lastWeek } = growth.listening
  if (week !== null && lastWeek !== null && week > lastWeek) lines.push(`이번 주에는 처음 듣고 바로 맞힌 게 지난주보다 많아요`)
  if (growth.skills.read.total >= 10) lines.push(`영어 그림책과 문장을 ${growth.skills.read.total}번 읽었어요`)
  if (growth.skills.write.total >= 10) lines.push(`영어 글자와 낱말을 ${growth.skills.write.total}번 써 봤어요`)
  return lines.slice(0, 3)
}

/** 이번 주 vs 지난주: 기능별 실제 활동 수(최근 주 기록에서만). 지난주 기록이 없으면 그리지 않는다. */
function WeekCompare({ growth }: { growth: PlayGrowth }) {
  const weeks = growth.weeks
  if (!weeks || weeks.length < 2) return null
  const now = weeks[weeks.length - 1], before = weeks[weeks.length - 2]
  const max = Math.max(1, ...SKILLS.flatMap(skill => [now.skills[skill], before.skills[skill]]))
  return <div className="play-week-compare">
    <p className="play-week-compare-title break-keep"><EnKo en="This week · Last week" ko="이번 주 · 지난주 활동" /></p>
    <ul>
      {SKILLS.map(skill => {
        const a = now.skills[skill], b = before.skills[skill]
        return <li key={skill} data-skill={skill} aria-label={`${SKILL_VIEW[skill].label}: 이번 주 ${a}번, 지난주 ${b}번`}>
          <span className="play-week-compare-label break-keep" aria-hidden lang="en">{SKILL_EN[skill]}</span>
          <span className="play-week-compare-bars" aria-hidden>
            <i data-week="now" style={{ width: `${(a / max) * 100}%` }} />
            <i data-week="last" style={{ width: `${(b / max) * 100}%` }} />
          </span>
          <b aria-hidden>{a}<small> / {b}</small></b>
        </li>
      })}
    </ul>
  </div>
}

/** 4주 동안 놀이(패드 화면 주간 카드): 주마다 네 가지를 더한 실제 활동 수를 막대로. 숫자·주 이름을 글자로 함께 쓴다(색만으로 말하지 않는다).
 * 주별 기록이 없거나 4주 모두 0이면 그리지 않는다. 휴대폰은 첫 화면 높이를 지키려고 CSS 로 숨긴다. */
function WeekTrend({ growth }: { growth: PlayGrowth }) {
  const trend = weekTrend(growth)
  if (!trend) return null
  const last = trend.weeks.length - 1
  const name = (index: number) => index === last ? '이번 주' : index === last - 1 ? '지난주' : `${last - index}주 전`
  const nameEn = (index: number) => index === last ? 'This week' : index === last - 1 ? 'Last week' : `${last - index} weeks ago`
  return <section className="play-week-trend" aria-labelledby="play-week-trend-title">
    <p id="play-week-trend-title" className="play-week-trend-title break-keep"><EnKo en={`${trend.weeks.length} weeks of play`} ko={`${trend.weeks.length}주 동안 놀이`} /><small><EnKo en="Listen + Speak + Read + Write" ko="듣기·말하기·읽기·쓰기를 모두 더한 수" /></small></p>
    <ol>
      {trend.weeks.map((week, index) => <li key={week.start} data-now={index === last || undefined} aria-label={`${name(index)} ${week.total}번`}>
        <b aria-hidden="true">{week.total}</b>
        <span className="play-week-trend-bar" aria-hidden="true"><i style={{ '--bar': `${Math.round((week.total / trend.max) * 100)}%` } as React.CSSProperties} /></span>
        <small className="break-keep" aria-hidden="true" lang="en">{nameEn(index)}</small>
      </li>)}
    </ol>
  </section>
}

/** 기기에 둔 「마지막으로 본 낱말 수」 칸. 한 번이라도 기억한 낱말(learned) 기준으로 바꾸며 칸 이름도 바꿨다 —
 * 옛 칸(지금 기억 기준)과 비교하면 업데이트 첫날 「+N」이 부풀거나 쉰 뒤 음수가 나오므로, 새 칸은 첫 방문에 기준만 잡는다. */
export const wordsSeenKey = (childId: string) => `everyen-play-words-learned-seen:${childId}`
export const wordsWeekKey = (childId: string) => `everyen-play-words-learned-week:${childId}`

/** 「어제보다 기억한 낱말 +N」: 기기에 마지막으로 본 누적 기억 낱말 수를 두고 어제와 비교한다. 늘지 않았거나 처음이면 보이지 않는다. */
function WordsGain({ childId, count }: { childId: string; count: number }) {
  const [gain, setGain] = useState<number | null>(null)
  useEffect(() => {
    const key = wordsSeenKey(childId)
    try {
      const raw = localStorage.getItem(key)
      const seen = raw ? JSON.parse(raw) as WordsSeen : null
      const { next, gain: n } = wordsSinceYesterday(seen, count, seoulDay(new Date()))
      localStorage.setItem(key, JSON.stringify(next))
      setGain(n)
    } catch { setGain(null) }
  }, [childId, count])
  if (gain === null || gain <= 0) return null
  return <p className="play-words-gain break-keep" role="status"><EnKo en="New words since yesterday" ko="어제보다 기억한 낱말" /> <b>+{gain}</b></p>
}

/** 「다시 만날 낱말」을 누르면: 홈에 이미 있는 다시 만나기 칸(PlayReview — 잊을 때가 된 낱말)의 첫 낱말로 그 놀이를 바로 연다.
 * 그 칸이 없으면(오늘 다시 만날 차례인 낱말이 아직 없음) 다음 놀이로 보낸다. 새 경로를 만들지 않는다. */
export function openReviewPlay(root: ParentNode, fallback: () => void): boolean {
  const first = root.querySelector<HTMLButtonElement>('.play-review .play-review-word')
  if (first) { first.click(); return true }
  fallback()
  return false
}

/** 주간 성장 카드(패드 세로·가로): 칩 「기억한 낱말 62 · 지난주보다 +8」「이번 주 놀이 24번 · 지난주보다 +5」 + 자기 비교 한 줄 「지난주보다 듣기 +3번 · 낱말 +8」.
 * 낱말 비교 기준은 이 기기에서 지난주에 마지막으로 본 수(없으면 비교 없이 수만), 놀이 수·기능별 비교는 주별 기록에서만. 없으면 그리지 않는다.
 * 휴대폰은 첫 화면 높이(다음 놀이 1번)를 지키려고 CSS 로 숨긴다. */
function HubStats({ growth, childId, onMeetAgain }: { growth: PlayGrowth; childId?: string; onMeetAgain: () => void }) {
  const learned = learnedCount(growth)
  const fading = Math.max(0, Math.floor(growth.words.fading ?? 0))
  const weekStart = growth.weeks?.at(-1)?.start ?? null
  const [wordGain, setWordGain] = useState<number | null>(null)
  useEffect(() => {
    // 아이·주 기록이 없으면 앞서 잰 값을 남기지 않는다(다른 아이의 「낱말 +N」이 이어 보이지 않게)
    if (!childId || weekStart === null) { setWordGain(null); return }
    const key = wordsWeekKey(childId)
    try {
      const raw = localStorage.getItem(key)
      const { next, gain } = wordsSinceLastWeek(raw ? JSON.parse(raw) as WordsSeen : null, learned, weekStart)
      localStorage.setItem(key, JSON.stringify(next))
      setWordGain(gain)
    } catch { setWordGain(null) }
  }, [childId, learned, weekStart])
  const activity = weekActivity(growth)
  const showWords = learned > 0
  const showActivity = activity !== null && activity.now > 0
  // 읽기 첫 시도 정답률(이번 주, 5번 넘게 답했을 때만) — 재지 못했으면 숨긴다
  const reading = growth.reading?.week ?? null
  const readingLast = growth.reading?.lastWeek ?? null
  const showReading = reading !== null
  const gains = weekSkillGains(growth) ?? []
  const self = [...gains.map(gain => `${SKILL_VIEW[gain.skill].label} +${gain.n}번`), ...(wordGain !== null && wordGain > 0 ? [`낱말 +${wordGain}`] : [])]
  const selfEn = [...gains.map(gain => `${SKILL_EN[gain.skill]} +${gain.n}`), ...(wordGain !== null && wordGain > 0 ? [`Words +${wordGain}`] : [])]
  if (!showWords && !showActivity && !showReading && !self.length) return null
  return <>
    {(showWords || showActivity || showReading) && <ul className="play-hub-stats" aria-label="이번 주 기록">
      {showWords && <li data-stat="words" className="break-keep"><EnKo en="Words I know" ko="기억한 낱말" /> <b>{learned}</b>{wordGain !== null && wordGain > 0 && <small><EnKo en={`+${wordGain} this week`} ko={`지난주보다 +${wordGain}`} /></small>}</li>}
      {fading > 0 && <li data-stat="fading" className="break-keep">
        <button type="button" className="play-hub-fading" onClick={onMeetAgain} aria-label={`다시 만날 낱말 ${fading}개. 흐려진 낱말을 다시 만나면 반짝여요. 눌러서 다시 만나기`}>
          <span aria-hidden="true" lang="en">Meet again <b>{fading}</b></span><small aria-hidden="true" lang="en">They sparkle when you meet them</small>
        </button>
      </li>}
      {showActivity && <li data-stat="plays" className="break-keep"><EnKo en="Plays this week" ko="이번 주 놀이" /> <b>{activity.now}</b><span className="kids-sr">번</span>{activity.now > activity.last && <small><EnKo en={`+${activity.now - activity.last} vs last week`} ko={`지난주보다 +${activity.now - activity.last}`} /></small>}</li>}
      {showReading && <li data-stat="reading" className="break-keep"><EnKo en="Read right first try" ko="읽기 한 번에 맞힘" /> <b>{reading}</b>%{readingLast !== null && reading > readingLast && <small><EnKo en="Up from last week" ko="지난주보다 올랐어요" /></small>}</li>}
    </ul>}
    {self.length > 0 && <p className="play-week-self break-keep"><span><EnKo en="Since last week" ko="지난주보다" /></span>{self.map((text, index) => <b key={text}><EnKo en={selfEn[index]} ko={text} /></b>)}</p>}
  </>
}

/** 패드 가로 첫 화면용 한 줄 요약(오늘 목표 칸 맨 아래): 「기억한 낱말 60 · 다시 만날 낱말 8 · 지난주보다 4기능 +10」.
 * 세로 화면은 아래 주간 칩(HubStats)이 첫 화면에 보이지만, 가로 왼쪽 열은 「다음 놀이 1번」에서 끝나 그 칩이 스크롤 밖에 있었다.
 * 값은 HubStats 와 같은 계산(learnedCount · words.fading · weekSkillGains 합)에서만 — 없으면 그 칸을 빼고, 셋 다 없으면 그리지 않는다.
 * 누르는 단추는 두지 않는다(다시 만나기 단추는 아래 칩 그대로). 가로(1024px 이상)에서만 CSS 로 보인다. */
function HubGlance({ growth }: { growth: PlayGrowth }) {
  const learned = learnedCount(growth)
  const fading = Math.max(0, Math.floor(growth.words.fading ?? 0))
  const gains = weekSkillGains(growth) ?? []
  const gained = gains.reduce((total, gain) => total + gain.n, 0)
  if (learned <= 0 && fading <= 0 && gained <= 0) return null
  return <p className="play-hub-glance break-keep">
    {learned > 0 && <span data-stat="words"><EnKo en="Words I know" ko="기억한 낱말" /> <b>{learned}</b></span>}
    {fading > 0 && <span data-stat="fading"><EnKo en="Meet again" ko="다시 만날 낱말" /> <b>{fading}</b></span>}
    {gained > 0 && <span data-stat="week"><EnKo en="Since last week" ko="지난주보다 4기능" /> <b>+{gained}</b><span className="sr-only"> ({gains.map(gain => `${SKILL_VIEW[gain.skill].label} +${gain.n}번`).join(', ')})</span></span>}
  </p>
}

/** 주간 목표를 채운 주에 한 번: 축하 차례표(2순위 — 성장 축하 0 · 동료 진화 1 뒤)로 다른 큰 연출과 겹치지 않게 짧게 띄운다. */
function WeekGoalCheer({ childId, growth }: { childId: string; growth: PlayGrowth }) {
  const days = growth.daysThisWeek
  const weekStart = growth.weeks?.at(-1)?.start ?? null
  const [cheer, setCheer] = useState(false)
  const pending = useRef<WeekGoalSeen | null>(null)
  useEffect(() => {
    if (weekStart === null) return
    const key = `everyen-play-week-goal:${childId}`
    try {
      const raw = localStorage.getItem(key)
      const found = weekGoalCheer(raw ? JSON.parse(raw) as WeekGoalSeen : null, days, weekStart)
      // 축하할 주는 띠가 실제로 뜬 뒤에 「함」을 남긴다(아래 turn) — 먼저 남기면 다시 그려질 때 축하가 사라진다.
      if (found.cheer) { pending.current = found.next; setCheer(true) } else localStorage.setItem(key, JSON.stringify(found.next))
    } catch { /* 저장 못 하면 축하하지 않는다 — 같은 주에 여러 번 터지지 않게 */ }
  }, [childId, days, weekStart])
  const turn = useCelebrationTurn('week-goal', cheer, 2)
  useEffect(() => {
    if (!turn) return
    if (pending.current) try { localStorage.setItem(`everyen-play-week-goal:${childId}`, JSON.stringify(pending.current)); pending.current = null } catch { /* 못 남기면 다음에 한 번 더 */ }
    sfx('chime')
    const timer = setTimeout(() => setCheer(false), 2800)
    return () => clearTimeout(timer)
  }, [turn, childId])
  if (!cheer || !turn) return null
  return <div className="play-week-cheer" role="status">
    <PlayBurst pieces={16} />
    <span className="play-week-cheer-ring" aria-hidden="true"><WeekRing days={days} /></span>
    <p className="break-keep"><b><EnKo en="Week goal done!" ko={`이번 주 목표 ${WEEKLY_DAY_GOAL}일 달성!`} /></b><small><EnKo en={`${days} days this week`} ko={`이번 주 ${days}일 놀았어요`} /></small></p>
  </div>
}

export type StairSeen = Partial<Record<Skill, number>>
export type StairRise = { skill: Skill; stair: number; independentCount: number }
/** 지난번 본 계단보다 오른 기능(스스로 잰 계단만). 처음 보는 기록(null)은 지금 계단을 바닥값으로 삼고 축하하지 않는다. */
export function stairRises(seen: StairSeen | null, stairs: PlayGrowth['stairs']): { rises: StairRise[]; next: StairSeen } {
  const next: StairSeen = { ...(seen ?? {}) }
  const rises: StairRise[] = []
  for (const skill of SKILLS) {
    const motto = stairs?.[skill]
    if (!motto || motto.ready || !motto.measured) continue
    const before = seen?.[skill]
    if (seen && typeof before === 'number' && motto.stair > before) rises.push({ skill, stair: motto.stair, independentCount: motto.independentCount })
    next[skill] = Math.max(before ?? 0, motto.stair)
  }
  return { rises, next }
}

/** 계단이 오른 날 한 번: 무엇을 해내서 올랐는지(스스로 맞힌 수) 보여 준다. 기록은 띠가 실제로 뜬 차례에 남긴다. */
function StairUpCheer({ childId, growth }: { childId: string; growth: PlayGrowth }) {
  const [rises, setRises] = useState<StairRise[]>([])
  const pending = useRef<StairSeen | null>(null)
  const signature = SKILLS.map(skill => `${growth.stairs?.[skill]?.stair ?? '-'}${growth.stairs?.[skill]?.measured ? 'm' : ''}`).join('')
  useEffect(() => {
    const key = `everyen-play-stair:${childId}`
    try {
      const raw = localStorage.getItem(key)
      const found = stairRises(raw ? JSON.parse(raw) as StairSeen : null, growth.stairs)
      if (found.rises.length > 0) { pending.current = found.next; setRises(found.rises) } else localStorage.setItem(key, JSON.stringify(found.next))
    } catch { /* 저장 못 하면 축하하지 않는다 */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [childId, signature])
  const turn = useCelebrationTurn('stair-up', rises.length > 0, 2)
  useEffect(() => {
    if (!turn) return
    if (pending.current) try { localStorage.setItem(`everyen-play-stair:${childId}`, JSON.stringify(pending.current)); pending.current = null } catch { /* 다음에 한 번 더 */ }
    sfx('chime')
    const timer = setTimeout(() => setRises([]), 3200)
    return () => clearTimeout(timer)
  }, [turn, childId])
  if (rises.length === 0 || !turn) return null
  return <div className="play-week-cheer play-stair-cheer" role="status">
    <PlayBurst pieces={16} />
    {rises.map(rise => <p key={rise.skill} className="break-keep" data-skill={rise.skill}><b><EnKo en={`${SKILL_EN[rise.skill]} · Step ${rise.stair}!`} ko={`${SKILL_VIEW[rise.skill].label} ${rise.stair}계단으로 올랐어요!`} /></b><small><EnKo en={`${stairLabelEn(rise.stair as Parameters<typeof stairLabel>[0]).split(' · ')[1]} · By myself ${rise.independentCount}`} ko={`${stairLabel(rise.stair as Parameters<typeof stairLabel>[0]).split(' · ')[1]} · 스스로 ${rise.independentCount}번 해냈어요`} /></small></p>)}
  </div>
}

/** 「다음 놀이 1번」이 갈 곳을 받지 못했을 때 가는 곳: 아이 놀이 홈(추천 놀이 타일이 있는 곳) */
export const KIDS_PLAY_ROUTE = '/kids'

/**
 * 「다음 놀이 1번」이 키울 기능: 나무가 듣기 정답률 문턱(70%)에 막혀 있으면 듣기, 아니면 이번 주 가장 덜 한 가지(nextSkillToGrow).
 * 듣기 문턱 게이지를 눌러 다음 놀이로 갈 때 그 입구(홈 PlayExpansionHub focusSkill)가 듣기 판단 놀이를 추천하도록 같은 값을 넘기면 된다.
 */
export function nextPlaySkill(growth: PlayGrowth): Skill | null {
  return treeNext(growth).listenGate ? 'listen' : nextSkillToGrow(growth)
}

const BADGE_ICON: Record<BadgeFamily, (size: number) => ReactNode> = {
  words: size => <BookOpen size={size} aria-hidden="true" />,
  days: size => <CalendarDays size={size} aria-hidden="true" />,
  skills: size => <Flower2 size={size} aria-hidden="true" />,
  listen: size => <Ear size={size} aria-hidden="true" />,
  recall: size => <Sparkles size={size} aria-hidden="true" />,
}
/** 배지 바닥값은 이 기기에만 둔다(`everyen-local-` — 허브 동기화 밖). 다른 기기도 같은 서버 기록에서 같은 배지를 다시 센다. */
export const badgeFloorKey = (childId: string) => `everyen-local-play-badges:${childId}`
const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

/** 배지 진행값: 지금 기록 ∪ 기기 바닥값(줄지 않음). 새로 넘은 배지는 fresh 로(처음 보는 기기는 기준만 잡는다). */
function useBadgeFloor(record: ReturnType<typeof badgeRecord>, childId: string | undefined): { floor: BadgeFloor; fresh: BadgeDef[]; clear: () => void } {
  const base = useMemo(() => mergeBadgeFloor(null, record), [record])
  const [state, setState] = useState<{ key: string; floor: BadgeFloor } | null>(null)
  const [fresh, setFresh] = useState<BadgeDef[]>([])
  useClientLayoutEffect(() => {
    if (!childId) return
    const key = badgeFloorKey(childId)
    let stored: BadgeFloor | null = null
    try { const raw = localStorage.getItem(key); stored = raw ? parseBadgeFloor(JSON.parse(raw)) : null } catch { stored = null }
    const next = mergeBadgeFloor(stored, record)
    if (!sameBadgeFloor(stored, next)) { try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* 저장 못 해도 이번 화면은 바닥값으로 그린다 */ } }
    const found = newBadges(stored, next)
    if (found.length) setFresh(found)
    setState(previous => (previous && previous.key === key && sameBadgeFloor(previous.floor, next) ? previous : { key, floor: next }))
  }, [record, childId])
  const floor = childId && state?.key === badgeFloorKey(childId) ? mergeBadgeFloor(state.floor, record) : base
  return { floor, fresh, clear: () => setFresh([]) }
}

/** 배지판에 보이는 영어 한 줄(배지 이름·단위는 화면 읽기의 한국어 nextText 가 맡는다) */
function nextTextEn(next: BadgeNext): ReactNode {
  return next.gate ? <>Next badge: listen right <b>{LISTEN_STAGE_GATE}%</b></> : <>Next badge</>
}

/** 화면 읽기 전용(kids-sr) 문장 — 보이는 글은 nextTextEn(영어). 글 마디가 아닌 문자열로 두어 R9 정적 검사가 보이는 글로 세지 않는다. */
function nextText(next: BadgeNext): string {
  return next.gate ? `듣고 바로 맞히기 ${LISTEN_STAGE_GATE}% 넘으면 「${next.badge.name}」` : `「${next.badge.name}」`
}

/**
 * 업적 배지판(접힘): 실제 기록 이정표만 — 받은 배지 수와 다음 배지 이름(남은 수 없이)을 접힌 머리에, 펼치면 묶음마다 배지와 다음 배지.
 * 첫 화면 높이를 늘리지 않게 허브 왼쪽 열 맨 아래(다음 놀이 1번 · 주간 칩 뒤)에 접어 둔다. 새로 받은 배지는 축하 차례표(4순위)로 한 번.
 */
function GrowthBadges({ growth, childId, recallCorrect }: { growth: PlayGrowth; childId?: string; recallCorrect: number | null }) {
  const record = useMemo(() => badgeRecord(growth, recallCorrect), [growth, recallCorrect])
  const { floor, fresh, clear } = useBadgeFloor(record, childId)
  const board = badgeBoard(floor, record)
  return <>
    <BadgeCheer fresh={fresh} onDone={clear} />
    <details className="play-badges">
      <summary className="break-keep">
        <span className="play-badges-medal" aria-hidden="true"><Award size={26} /></span>
        <span className="play-badges-count"><EnKo en="Badges" ko="업적 배지" /> <b>{board.earned}</b></span>
        {board.next && <small className="play-badges-next"><EnKo en={nextTextEn(board.next)} ko={`다음 배지 ${nextText(board.next)}`} /></small>}
      </summary>
      <ul className="play-badges-families">
        {board.families.map(view => <li key={view.family} data-family={view.family}>
          <p className="play-badges-family break-keep">{BADGE_ICON[view.family](20)}<b><EnKo en={FAMILY_TITLE_EN[view.family]} ko={view.title} /></b><small>{view.earned.length}</small></p>
          <ul className="play-badges-row">
            {BADGES.filter(badge => badge.family === view.family).map(badge => {
              const got = badgeEarned(badge, floor)
              return <li key={badge.id} data-badge={badge.id} data-earned={got || undefined} aria-label={`${badge.name} ${got ? '받았어요' : '아직'}`}>
                <span className="play-badge-coin" aria-hidden="true">{BADGE_ICON[view.family](18)}{got ? <Check className="play-badge-mark" size={14} /> : <Lock className="play-badge-mark" size={12} />}</span>
                <span className="play-badge-name break-keep" aria-hidden="true" lang="en">{badgeNameEn(badge)}</span>
              </li>
            })}
          </ul>
          {view.next ? <p className="play-badges-left break-keep"><EnKo en={nextTextEn(view.next)} ko={`다음 배지 ${nextText(view.next)}`} /></p> : <p className="play-badges-left break-keep" data-done="true"><EnKo en="All badges here!" ko="이 묶음 배지를 모두 받았어요" /></p>}
        </li>)}
      </ul>
    </details>
  </>
}

/** 새 배지를 받은 순간 한 번: 축하 차례표 4순위(성장 축하·진화·주간 목표·오늘 미션 뒤)로 짧게 */
function BadgeCheer({ fresh, onDone }: { fresh: BadgeDef[]; onDone: () => void }) {
  const turn = useCelebrationTurn('growth-badges', fresh.length > 0, 4)
  useEffect(() => {
    if (!turn) return
    sfx('chime')
    const timer = setTimeout(onDone, 2800)
    return () => clearTimeout(timer)
  }, [turn]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!fresh.length || !turn) return null
  const names = fresh.slice(0, 2).map(badge => badge.name).join(' · ')
  const namesEn = fresh.slice(0, 2).map(badgeNameEn).join(' · ')
  return <div className="play-badges-cheer" role="status">
    <PlayBurst pieces={14} />
    <span className="play-badges-cheer-medal" aria-hidden="true">{BADGE_ICON[fresh[0].family](30)}</span>
    <p className="break-keep"><b><EnKo en="New badge!" ko="새 배지!" /></b><small><EnKo en={`${namesEn}${fresh.length > 2 ? ` +${fresh.length - 2}` : ''}`} ko={`${names}${fresh.length > 2 ? ` 외 ${fresh.length - 2}개` : ''}`} /></small></p>
  </div>
}

/** levelProgress: 지금 레벨 코스 진척(lib/play-content/tree-species levelProgress) — 주지 않으면 레벨 막대를 그리지 않는다.
 * recallCorrect: 다시 떠올리기 정답 누계(서버 기록) — 주지 않으면 그 배지 묶음을 그리지 않는다. now: 탭 알림 계산 시각 주입(시험용). */
export function PlayGrowthTree({ growth: serverGrowth, childId, levelOrder, levelProgress = null, onNextPlay, nextPlayHref, recallCorrect = null, now }: { growth: PlayGrowth; childId?: string; levelOrder?: number | null; levelProgress?: LevelProgress | null; onNextPlay?: () => void; nextPlayHref?: string; recallCorrect?: number | null; now?: Date }) {
  // 서버가 다시 계산한 기억 낱말 수가 (옛 코스 판을 못 읽는 등으로) 내려가도 이 기기에서 이미 본 수 아래로 그리지 않는다 — 아래 모든 장르가 같은 값을 받는다
  const growth = useGrowthFloor(serverGrowth, childId)
  // 사다리(next/previous)는 한 번이라도 기억한 낱말 기준 — 보이는 수도 같은 값을 쓴다(쉬어도 줄지 않는다)
  const { next, previous } = growth.words
  const learned = learnedCount(growth)
  const span = Math.max(1, next - previous)
  const ladder = Math.max(0, Math.min(100, Math.round(((learned - previous) / span) * 100)))
  const goNext = () => { if (onNextPlay) onNextPlay(); else window.location.assign(nextPlayHref ?? KIDS_PLAY_ROUTE) }
  // 다시 만나기 칸의 낱말 단추가 기존 기록(review_listen)을 남긴다 — 여기서 따로 세지 않는다
  const meetAgain = () => { openReviewPlay(document, goNext) }
  // 낱말 수는 바로 위 사다리(「N개 낱말 기억」)가 이미 보여 준다 — 같은 숫자를 두 번 쓰지 않는다
  const lines = canDoLines(growth).filter(line => !line.startsWith('영어 낱말 '))
  const { week, lastWeek } = growth.listening
  const suggest = nextSkillToGrow(growth)
  const goalMet = growth.daysThisWeek >= WEEKLY_DAY_GOAL
  const companions = useCompanions(growth, childId, levelOrder)
  return <section className="play-growth" aria-labelledby="play-growth-title">
    {childId && <GrowthCelebration childId={childId} growth={growth} levelOrder={levelOrder} />}
    {childId && <WeekGoalCheer childId={childId} growth={growth} />}
    {childId && <StairUpCheer childId={childId} growth={growth} />}
    <h2 id="play-growth-title" className="play-growth-title pk-band"><Sprout size={30} aria-hidden /> <EnKo en="My English Tree" ko="나의 영어 나무" /></h2>
    <div className="play-hub">
    <div className="play-hub-hero">
    {childId && <GrowthGain childId={childId} growth={growth} />}
    {childId && <WordsGain childId={childId} count={learned} />}
    {/* 「다음 놀이 1번」은 돌보기 단추(물·햇빛·영양제)와 한 덩어리(play-hub-dock)로 장면 바로 아래 — 패드 가로는 왼쪽 열 아래에 붙어 늘 보인다 */}
    <GrowthStageArt growth={growth} childId={childId} levelOrder={levelOrder} levelProgress={levelProgress} companion={companions.active} equipped={companions.equipped} cheer={companions.cheer} glance={<HubGlance growth={growth} />} onGate={goNext} dock={<div className="play-hub-next">
      {onNextPlay
        ? <button type="button" className="kids-button play-hub-next-play break-keep" data-skill={suggest ?? undefined} onClick={onNextPlay}><Play size={30} aria-hidden /><span><EnKo en="Next play" ko="다음 놀이 1번" /></span>{suggest && <small><EnKo en={`Grow ${SKILL_EN[suggest]}`} ko={`${SKILL_VIEW[suggest].label} 키우기`} /></small>}</button>
        : <a className="kids-button play-hub-next-play break-keep" data-skill={suggest ?? undefined} href={nextPlayHref ?? KIDS_PLAY_ROUTE}><Play size={30} aria-hidden /><span><EnKo en="Next play" ko="다음 놀이 1번" /></span>{suggest && <small><EnKo en={`Grow ${SKILL_EN[suggest]}`} ko={`${SKILL_VIEW[suggest].label} 키우기`} /></small>}</a>}
    </div>} />
    <GraduationEntry growth={growth} />
    {growth.stairs && !SKILLS.some(skill => growth.stairs?.[skill]?.measured) && <p className="play-growth-firstday break-keep" role="status">{(growth.playDays ?? 0) <= 1 ? <EnKo en="Words met today" ko="오늘 만난 낱말" /> : <EnKo en="Words met so far" ko="지금까지 만난 낱말" />} <b>{growth.words.met}</b><span className="kids-sr">개</span></p>}
    <HubStats growth={growth} childId={childId} onMeetAgain={meetAgain} />
    <WeekTrend growth={growth} />
    <GrowthBadges growth={growth} childId={childId} recallCorrect={recallCorrect} />
    <details className="play-growth-more">
      <summary className="break-keep"><EnKo en="My branches" ko="가지별 기록 보기" /></summary>
    <ul className="play-growth-branches">
      {SKILLS.map(skill => {
        const view = SKILL_VIEW[skill]
        const growthOf = growth.skills[skill]
        const stage = skillStage(skill, growth)
        const motto = growth.stairs?.[skill]
        if (motto) {
          const stairText = motto.ready ? '준비' : stairLabel(motto.stair)
          // §4.1 첫 일주일: 1계단은 「1계단 · 씨앗」으로만 보인다(「아직 재지 않음」은 2계단부터).
          const unmeasured = !motto.measured && !motto.ready && motto.stair > 1
          // 남은 수(다음 계단까지 n개)는 보이지 않는다 — 지나온 계단과 스스로 한 수만.
          return <li key={skill} className="play-growth-branch" data-skill={skill} data-grew={growthOf.today > 0 || undefined} data-stair={motto.ready ? 'ready' : motto.stair} data-measured={motto.measured || undefined}
            aria-label={`${view.label} ${stairText}: ${motto.measured ? `스스로 ${motto.independentCount}번, ` : unmeasured ? '스스로 아직 재지 않음, ' : ''}연습 ${growthOf.total}번`}>
            {view.icon}<span className="play-growth-label" lang="en" aria-hidden>{SKILL_EN[skill]}</span>
            <b className="play-growth-self" aria-hidden>{motto.measured ? motto.independentCount : '–'}</b>
            <span className="play-growth-stage" aria-hidden lang="en">{motto.measured || unmeasured || motto.ready ? `By myself${unmeasured ? ' · Not yet' : ''} · ` : ''}{motto.ready ? 'Ready' : stairLabelEn(motto.stair)}</span>
            <small className="play-growth-practice break-keep" aria-hidden lang="en">Practice {growthOf.total}</small>
            {growthOf.today > 0 && <span className="play-growth-today" aria-hidden lang="en">Today +{growthOf.today}</span>}
          </li>
        }
        return <li key={skill} className="play-growth-branch" data-skill={skill} data-grew={growthOf.today > 0 || undefined}
          data-stage={stage.stage} aria-label={`${view.label} ${stage.stage}단계 ${stage.name}: 모두 ${growthOf.total}번${growthOf.today > 0 ? `, 오늘 ${growthOf.today}번 ${view.verb}` : ''}${stage.gated ? ', 다음 단계는 한 번에 듣고 맞히기 70% 넘으면' : ''}`}>
          {view.icon}<span className="play-growth-label" lang="en" aria-hidden>{SKILL_EN[skill]}</span><b aria-hidden>{growthOf.total}</b><span className="play-growth-stage" aria-hidden lang="en">Stage {stage.stage} · {STAGE_NAMES_EN[stage.stage - 1]}</span>
          {growthOf.today > 0 && <span className="play-growth-today" aria-hidden lang="en">Today +{growthOf.today}</span>}
        </li>
      })}
    </ul>
    {growth.readingShelf && <PlayReadShelf shelf={growth.readingShelf} childId={childId} />}
    <div className="play-growth-ladder">
      <p className="play-growth-words"><EnKo en="Words I know" ko="기억한 낱말" /> <b>{learned}</b><span className="kids-sr">개</span></p>
      <div className="play-growth-bar" role="progressbar" aria-label="낱말 사다리" aria-valuemin={previous} aria-valuemax={next} aria-valuenow={learned}><span style={{ width: `${ladder}%` }} /></div>
    </div>
    <WeekCompare growth={growth} />
    {week !== null && <p className="play-growth-listen"><EnKo en="Heard right first try" ko="듣고 한 번에 맞힘: 이번 주" /> <b>{week}%</b>{lastWeek !== null && <> · <EnKo en="last week" ko="지난주" /> {lastWeek}%</>}</p>}
    {growth.reading?.week != null && <p className="play-growth-listen play-growth-read"><EnKo en="Read right first try" ko="읽고 한 번에 맞힘: 이번 주" /> <b>{growth.reading.week}%</b>{growth.reading.lastWeek != null && <> · <EnKo en="last week" ko="지난주" /> {growth.reading.lastWeek}%</>}</p>}
    <p className="play-growth-days" aria-label={`이번 주 ${growth.daysThisWeek}일 공부했어요`}>
      {Array.from({ length: 7 }, (_, index) => <span key={index} data-on={index < growth.daysThisWeek || undefined} aria-hidden />)}
      <span className="play-growth-days-text" aria-hidden lang="en">This week {growth.daysThisWeek} {growth.daysThisWeek === 1 ? 'day' : 'days'}{goalMet ? ' · Goal done!' : ''}</span>
    </p>
    </details>
    {suggest && <div className="play-buddy-say"><p className="play-growth-suggest" data-skill={suggest}>{SKILL_VIEW[suggest].icon} <EnKo en={<>This week, grow <b>{SKILL_EN[suggest]}</b>!</>} ko={`이번 주는 ${SKILL_VIEW[suggest].label} 가지를 키워요!`} /></p></div>}
    {lines.length > 0 && <ul className="play-growth-cando" aria-label="할 수 있게 된 것">{lines.map(line => <li key={line}><Check size={20} aria-hidden /><span className="kids-sr">{line}</span></li>)}</ul>}
    </div>
    <GrowthTabs childId={childId} growth={growth} now={now} panels={{
      buddy: <>
        <PetCare growth={growth} childId={childId} companionName={companions.active?.companion.name} />
        <CoinShop growth={growth} childId={childId} />
        <CompanionBook growth={growth} states={companions.states} active={companions.active} onPick={companions.pick} equipped={companions.equipped} onToggle={companions.toggle} childId={childId} />
      </>,
      home: <PlayHome growth={growth} childId={childId} companion={companions.active} />,
      garden: <PlayGarden growth={growth} childId={childId} />,
      market: <PlayMarket growth={growth} childId={childId} companionName={companions.active?.companion.name} />,
      trip: <PlayExpedition growth={growth} childId={childId} companion={companions.active} />,
      museum: <PlayMuseum growth={growth} childId={childId} knownWords={growth.knownWords ?? null} companion={companions.active} />,
      event: <>
        <SeasonQuest growth={growth} childId={childId} />
        <WeeklyBox growth={growth} childId={childId} />
        <DayStampBook growth={growth} childId={childId} />
      </>,
    }} />
    </div>
  </section>
}


/** 나무 전체 단계 = 네 가지(듣기·말하기·읽기·쓰기) 단계의 평균(내림). 한 기능만 늘려서는 나무가 자라지 않는다. */
export const GRADUATION_ENTRY_HREF = `${PLAY_APP_PATH}/assessment?kind=graduation`
/** 졸업 평가 입구 — 네 계단이 모두 6일 때만 보인다(PLAY_MOTTO_DESIGN §3). 등급·학년 이름은 쓰지 않는다. */
export function GraduationEntry({ growth }: { growth: PlayGrowth }) {
  if (!graduationEligible(growth.stairs)) return null
  return <a className="kids-button play-graduation-entry break-keep" href={GRADUATION_ENTRY_HREF}><Award size={30} aria-hidden /><EnKo en="Big challenge" ko="네 계단을 모두 올랐어요 · 졸업 도전" /></a>
}

export function treeStage(growth: PlayGrowth): number {
  const sum = SKILLS.reduce((total, skill) => total + skillStage(skill, growth).stage, 0)
  return Math.max(1, Math.min(STAGE_NAMES.length, Math.floor(sum / SKILLS.length)))
}

/** 살아 있는 성장 나무(은행 앱 「키우기」 비교 우위 작업): 장면 속 나무 + 늘 움직이는 생기 + 매일 「물 주기」 + 가지 방울 먹이기 + 단계 축하.
 * 물·방울은 오늘 실제로 한 학습 횟수에서만 나온다 — 누르는 행동은 이미 한 학습을 나무에 「보여 주는」 연출이지 성장을 새로 만들지 않는다.
 * 움직임 줄이기에서는 페이드만 남는다. */
const ITEM_ICON: Record<TreeItemId, ReactNode> = { water: <Droplets size={28} aria-hidden="true" />, sun: <Sun size={28} aria-hidden="true" />, feed: <FlaskConical size={28} aria-hidden="true" /> }

/** dock: 돌보기 단추 바로 아래에 함께 둘 것(성장 허브의 「다음 놀이 1번」). 패드 가로 왼쪽 열에서는 이 덩어리가 열 아래에 붙는다(CSS sticky).
 * glance: 오늘 목표 칸 맨 아래 한 줄(성장 허브의 주간 요약 — 패드 가로 첫 화면에서만 보인다).
 * onGate: 나무가 듣기 정답률 문턱에 막혔을 때 게이지를 누르면 부르는 곳(성장 허브 = 기존 「다음 놀이 1번」 입구). 없으면 게이지는 막대일 뿐이다. */
export function GrowthStageArt({ growth, childId, levelOrder, levelProgress = null, companion = null, equipped = [], cheer = null, dock = null, glance = null, onGate = null }: { growth: PlayGrowth; childId?: string; levelOrder?: number | null; levelProgress?: LevelProgress | null; companion?: CompanionState | null; equipped?: readonly DecorationId[]; cheer?: { id: DecorationId; n: number } | null; dock?: ReactNode; glance?: ReactNode; onGate?: (() => void) | null }) {
  const stage = treeStage(growth)
  const species = speciesForLevel(levelOrder)
  const upcoming = nextSpecies(species)
  const todayTotal = SKILLS.reduce((total, skill) => total + growth.skills[skill].today, 0)
  const grewToday = todayTotal > 0
  const ahead = SKILLS.filter(skill => skillStage(skill, growth).stage > stage).length
  // 다음 나무 단계: 채운 비율(게이지)과 막힌 조건만 보인다 — 남은 놀이 수는 보이지 않는다
  const { nextAt, percent, listenGate } = treeNext(growth)
  // 돌보기 아이템: 놀이 종류마다 다른 아이템(물·햇빛·영양제), 개수는 실제 놀이 기록에서만 센다
  const [used, setUsed] = useState<Record<TreeItemId, number | null>>({ water: null, sun: null, feed: null })
  useEffect(() => {
    if (!childId) return
    try { setUsed(Object.fromEntries(TREE_ITEMS.map(item => { const raw = localStorage.getItem(`everyen-play-tree-${item.id}:${childId}`); return [item.id, raw === null ? null : Number(raw)] })) as Record<TreeItemId, number | null>) } catch { /* 저장소 없음 */ }
  }, [childId])
  const [shake, setShake] = useState(0)
  const [active, setActive] = useState<{ id: TreeItemId; given: number; skills: Skill[] } | null>(null)
  const watered = active?.id === 'water'
  const [fed, setFed] = useState<Skill[]>([])
  useEffect(() => {
    if (!shake) return
    const timer = setTimeout(() => setShake(0), 1100)
    return () => clearTimeout(timer)
  }, [shake])
  const goal = todayGoal(growth, TREE_ITEMS.map(item => item.skills))
  // 오늘 미션을 다 채운 날 한 번: 나무가 한 번 펄쩍 반응한다(축하 차례표 3순위 — 큰 연출과 겹치지 않게). 날짜는 기기 시계에서 한 번 읽어 넘긴다.
  const [goalCheer, setGoalCheer] = useState(false)
  useEffect(() => {
    if (!childId || !goal.complete) return
    const key = `everyen-play-today-goal:${childId}`
    try {
      const raw = localStorage.getItem(key)
      // 기록은 띠가 실제로 뜬 뒤에 남긴다(아래 goalTurn) — 먼저 남기면 나무가 다시 그려질 때 축하가 사라진 채 「이미 함」이 된다.
      if (todayGoalCheer(raw === null ? null : Number(raw), goal.complete, seoulDay(new Date())).cheer) setGoalCheer(true)
    } catch { /* 저장 못 하면 반응하지 않는다 — 같은 날 여러 번 터지지 않게 */ }
  }, [childId, goal.complete])
  const goalTurn = useCelebrationTurn('today-goal', goalCheer, 3)
  useEffect(() => {
    if (!goalTurn) return
    if (childId) try { localStorage.setItem(`everyen-play-today-goal:${childId}`, String(seoulDay(new Date()))) } catch { /* 못 남기면 다음에 한 번 더 반응할 뿐 */ }
    sfx('grow')
    const timer = setTimeout(() => setGoalCheer(false), 1800)
    return () => clearTimeout(timer)
  }, [goalTurn, childId])
  const fill = ((stage - 1 + ahead / SKILLS.length) / (STAGE_NAMES.length - 1)) * 100
  const applyItem = (item: TreeItem) => {
    const given = itemCount(item, growth, used[item.id]); const total = itemTotal(item, growth)
    if (childId) { try { localStorage.setItem(`everyen-play-tree-${item.id}:${childId}`, String(total)) } catch { /* 저장소 없음 */ } }
    setUsed(now => ({ ...now, [item.id]: total }))
    const skills = item.skills.filter(skill => growth.skills[skill].today > 0)
    setActive({ id: item.id, given, skills }); setFed(skills); setShake(count => count + 1); sfx(item.id)
  }
  return <div className="play-tree-live" data-item={active?.id} data-species={species.id} style={{ '--sp-petal': species.petal, '--sp-fruit': species.fruit, '--sp-glow': species.glow } as React.CSSProperties} data-stage={stage} data-grew={grewToday || undefined} data-watered={watered || undefined} data-goal-cheer={goalTurn || undefined}>
    <div className="play-today-goal" data-complete={goal.complete || undefined} role="group" aria-label={`오늘의 미션 ${goal.total}개 중 ${goal.done}개 완료 · 이번 주 ${goal.days}일`}>
      <p className="play-today-goal-line break-keep">
        <span className="play-today-goal-today"><EnKo en="Today" ko="오늘" /> <b>{goal.done}</b><small>/{goal.total}</small>{goal.complete && <Check size={26} aria-hidden="true" />}</span>
        <span className="play-today-goal-sep" aria-hidden="true">·</span>
        <span className="play-today-goal-week"><EnKo en="This week" ko="이번 주" /> <b>{goal.days}</b><EnKo en={goal.days === 1 ? ' day' : ' days'} ko="일" /></span>
        <span className="play-today-goal-dots" role="img" aria-label={`이번 주 ${goal.days}일 놀았어요`}>{Array.from({ length: 7 }, (_, index) => <i key={index} data-on={index < goal.days || undefined} />)}</span>
      </p>
      <ul className="play-today-missions">{TREE_ITEMS.map(item => {
        const done = item.skills.some(skill => growth.skills[skill].today > 0)
        return <li key={item.id} data-item={item.id} data-done={done || undefined} className="break-keep">{done ? <Check size={18} aria-hidden /> : ITEM_ICON[item.id]}<EnKo en={MISSION_TEXT[item.id].en} ko={MISSION_TEXT[item.id].play} /><span className="kids-sr"> 1번 하면 {MISSION_TEXT[item.id].item}</span></li>
      })}</ul>
      {glance}
      {goalTurn && <p className="play-today-goal-cheer break-keep" role="status"><EnKo en="All done today! Your tree is happy" ko="오늘 미션을 다 했어요! 나무가 기뻐해요" /></p>}
    </div>
    <p className="play-tree-species break-keep"><b><EnKo en={`Level ${species.level}`} ko={`레벨 ${species.level}`} /></b> <EnKo en={species.en} ko={species.name} />{upcoming && <small><EnKo en={`Next: ${upcoming.en}`} ko={`다음 레벨: ${upcoming.name}`} /></small>}</p>
    {upcoming && levelProgress && <div className="play-tree-level">
      <p className="play-tree-level-text break-keep">{levelProgress.left > 0 ? <EnKo en={`To ${upcoming.en}`} ko={`${upcoming.name}까지`} /> : <EnKo en={`Level ${species.level} all done`} ko={`레벨 ${species.level} 코스를 모두 마쳤어요`} />}<small>{levelProgress.done}/{levelProgress.total}</small></p>
      <span className="play-tree-level-bar" role="progressbar" aria-label={`다음 레벨 ${upcoming.name}까지 코스`} aria-valuemin={0} aria-valuemax={levelProgress.total} aria-valuenow={levelProgress.done} style={{ '--level': `${levelProgress.percent}%` } as React.CSSProperties}><i /></span>
    </div>}
    <div className="play-tree-stage-box" data-tapped={shake || undefined}>
      <span className="play-tree-sky" aria-hidden="true" />
      <span className="play-tree-rays" aria-hidden="true" />
      <span className="play-tree-aura" aria-hidden="true" />
      <span className="play-tree-hill" aria-hidden="true"><i /><i /><i /><i /><i /></span>
      <span className="play-tree-fireflies" aria-hidden="true">{Array.from({ length: 14 }, (_, index) => <i key={index} style={{ '--ff-x': `${6 + ((index * 37) % 88)}%`, '--ff-y': `${6 + ((index * 53) % 66)}%`, '--ff-d': `${-(index % 7) * 0.6}s` } as React.CSSProperties} />)}</span>
      <span className="play-tree-petals" aria-hidden="true">{Array.from({ length: 6 }, (_, index) => <i key={index} style={{ '--pt-x': `${14 + index * 14}%`, '--pt-d': `${-index * 1.1}s` } as React.CSSProperties} />)}</span>
      {active && <PlayBurst big pieces={18} />}
      {goalTurn && <span className="play-tree-goal-glow" aria-hidden="true" />}
      {goalTurn && <PlayBurst pieces={14} />}
      <button type="button" className="play-tree-tap" data-shake={shake || undefined} aria-label={`${species.name} ${stage}단계 ${STAGE_NAMES[stage - 1]}. 눌러서 흔들어 봐요`} onClick={() => { setShake(count => count + 1); sfx('rustle') }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="play-growth-stage-now" src={speciesArt(species, stage)} alt="" draggable={false} />
        {shake > 0 && <span className="play-tree-tap-ring" key={`ring-${shake}`} aria-hidden="true"><i /><i /></span>}
        {shake > 0 && <PlayBurst key={`burst-${shake}`} pieces={10} />}
        {shake > 0 && <span className="play-tree-leaves" key={shake} aria-hidden="true">{Array.from({ length: 10 }, (_, index) => <i key={index} style={{ '--leaf-x': `${8 + index * 9}%`, '--leaf-d': `${index * 60}ms` } as React.CSSProperties} />)}</span>}
      </button>
      {active && <span className="play-tree-reward-backdrop" aria-hidden="true" />}
      {active && <span className="play-tree-fly" data-item={active.id} aria-hidden="true">{Array.from({ length: Math.min(8, Math.max(1, active.given)) }, (_, index) => <i key={index} style={{ '--fly-x': `${(index - 3.5) * 64}px`, '--fly-d': `${index * 110}ms` } as React.CSSProperties}>{ITEM_ICON[active.id]}</i>)}</span>}
      {active && <div className="play-tree-reward" role="status" data-item={active.id}>
        <span className="play-tree-reward-icon" aria-hidden="true">{ITEM_ICON[active.id]}</span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="play-tree-reward-pip" src={`/kids/pip-evo-${stage}.webp`} alt="" aria-hidden="true" draggable={false} />
        <b className="break-keep"><EnKo en={`${TREE_ITEMS.find(item => item.id === active.id)?.en} ${active.given} · Grow, tree!`} ko={`${TREE_ITEMS.find(item => item.id === active.id)?.label} ${active.given}개 · 나무가 쑥쑥!`} /></b>
        <ul>{active.skills.map(skill => <li key={skill} data-skill={skill}><EnKo en={SKILL_EN[skill]} ko={SKILL_VIEW[skill].label} /> <em>+{growth.skills[skill].today}</em></li>)}</ul>
        {learnedCount(growth) > 0 && <p className="break-keep"><i style={{ background: species.fruit }} aria-hidden="true" /><EnKo en="Word fruits" ko="기억한 낱말 열매" /> <em>{learnedCount(growth)}</em><span className="kids-sr">개</span></p>}
      </div>}
      {active?.id === 'sun' && <span className="play-tree-sunbeam" aria-hidden="true" />}
      {watered && <span className="play-tree-can" aria-hidden="true"><i /></span>}
      {active?.id === 'feed' && <span className="play-tree-bottle" aria-hidden="true"><FlaskConical size={56} /></span>}
      {active?.id === 'feed' && <span className="play-tree-glitter" aria-hidden="true">{Array.from({ length: 16 }, (_, index) => <i key={index} style={{ '--gl-x': `${20 + ((index * 41) % 60)}%`, '--gl-d': `${index * 70}ms` } as React.CSSProperties} />)}</span>}
      {watered && <span className="play-tree-rain" aria-hidden="true">{Array.from({ length: 9 }, (_, index) => <i key={index} style={{ '--rain-x': `${30 + index * 5}%`, '--rain-d': `${index * 90}ms` } as React.CSSProperties} />)}</span>}
      {companion && <CompanionPet state={companion} childId={childId} equipped={equipped} cheer={cheer} growth={growth} idle />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="play-tree-pip" data-pose={watered ? 'cheer' : grewToday ? 'point' : 'think'} data-form={stage} src={`/kids/pip-evo-${stage}.webp`} alt="" aria-hidden="true" draggable={false} />
      <ul className="play-tree-orbs" aria-label="오늘 자란 가지 — 아래 돌보기 단추로 나무에 줘요">
        {SKILLS.map(skill => {
          const today = growth.skills[skill].today
          const given = fed.includes(skill)
          // 오늘 0번인 가지는 줄 것이 없다 — 누를 수 없는 단추를 남기지 않는다(자리는 nth-child 배치 때문에 빈 hidden 칸으로 지킨다)
          if (today === 0) return <li key={skill} data-skill={skill} hidden />
          return <li key={skill} data-skill={skill} data-on={today > 0 || undefined} data-fed={given || undefined} style={{ '--orb': SKILL_COLOR[skill] } as React.CSSProperties}>
            <span className="play-tree-orb" role="img" aria-label={`${SKILL_VIEW[skill].label} 오늘 ${today}번${given ? ' · 나무에 줬어요' : ''}`}>
              {SKILL_VIEW[skill].icon}{today > 0 && <b aria-hidden="true">+{today}</b>}
            </span>
          </li>
        })}
      </ul>
      {grewToday && <p className="play-tree-ribbon break-keep" aria-hidden="true" lang="en">You grew today!</p>}
    </div>
    <ol className="play-growth-stage-path" aria-label="나무가 자라는 다섯 단계" style={{ '--path-fill': `${fill}%` } as React.CSSProperties}>
      {STAGE_NAMES.map((name, index) => <li key={name} data-state={index + 1 < stage ? 'done' : index + 1 === stage ? 'now' : 'next'} aria-current={index + 1 === stage ? 'step' : undefined}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={speciesArt(species, index + 1)} alt="" aria-hidden="true" draggable={false} /><EnKo en={STAGE_NAMES_EN[index]} ko={name} />
      </li>)}
    </ol>
    <div className="play-tree-care" data-go={(listenGate && onGate) ? 'listen' : undefined}>
      <div className="play-tree-gauge" data-gate={listenGate ? 'listen' : undefined} role="progressbar" aria-label={`다음 「${STAGE_NAMES[Math.min(stage, STAGE_NAMES.length - 1)]}」 단계까지`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
        <span style={{ '--gauge': `${percent}%` } as React.CSSProperties} />
        <p className="break-keep">{nextAt === null ? <EnKo en="Fully grown!" ko="나무가 다 자랐어요!" />
          : listenGate ? <><EnKo en={<>Listen right <b>{listenGate.need}%</b> → {STAGE_NAMES_EN[stage]}</>} ko={`듣고 바로 맞히기 ${listenGate.need}% 넘으면 「${STAGE_NAMES[stage]}」${josaIGa(STAGE_NAMES[stage])} 돼요`} /><small className="play-tree-gate-now">{listenGate.rate !== null ? <EnKo en={`Now ${listenGate.rate}%`} ko={`지금 ${listenGate.rate}%`} /> : <EnKo en="Listen 5 times to check" ko="듣기 5번 넘게 하면 재요" />}{onGate && <span className="play-tree-gate-go"><EnKo en=" · Tap to listen" ko=" · 눌러서 듣기 놀이" /></span>}</small></>
          : <EnKo en={<>{STAGE_NAMES_EN[stage]} <b>{percent}%</b></>} ko={`「${STAGE_NAMES[stage]}」까지 ${percent}%`} />}</p>
      </div>
      {/* 막힌 단계 바로 연습: 게이지 위에 겹친 단추(높이를 늘리지 않는다) — 기존 「다음 놀이 1번」 입구로 가서 첫 시도 정답률이 쌓이는 듣기 놀이를 한다 */}
      {listenGate && onGate && nextAt !== null && <button type="button" className="play-tree-gauge-go" data-skill="listen" onClick={onGate}
        aria-label={`듣기 놀이 하러 가기 — 듣고 바로 맞히기 ${listenGate.need}% 넘으면 「${STAGE_NAMES[stage]}」${josaIGa(STAGE_NAMES[stage])} 돼요${listenGate.rate !== null ? `. 지금 ${listenGate.rate}%` : ''}`} />}
    </div>
    <div className="play-hub-dock">
      <div className="play-tree-items">
        {TREE_ITEMS.map(item => {
          const count = itemCount(item, growth, used[item.id])
          const done = active?.id === item.id
          // 0개인 아이템은 줄 수 없다 — 얻는 방법은 위 미션 줄(화면 읽기 포함)이 이미 알려 준다
          if (count === 0 && !done) return null
          return <button key={item.id} type="button" className={`kids-button play-tree-item${item.id === 'water' ? ' play-tree-water' : ''}`} data-item={item.id} disabled={count === 0 || done} onClick={() => applyItem(item)} aria-label={done ? item.done : count > 0 ? `${item.label} 주기 ${count}개` : `${item.label}은 ${item.source}로 생겨요`}>
            {ITEM_ICON[item.id]}<span className="break-keep" lang="en">{done ? item.doneEn : `${item.en} ${count}`}</span>
          </button>
        })}
      </div>
      {dock}
    </div>
  </div>
}

/** 받침 있으면 「이」, 없으면 「가」 */
const josaIGa = (word: string) => (((word.charCodeAt(word.length - 1) - 0xac00) % 28) ? '이' : '가')

/** 오늘의 미션 — 아이템을 얻는 놀이 그대로(실제 오늘 기록으로 체크) */
// 보이는 글은 놀이 이름만(아이템은 앞 아이콘이 보여 준다) — 「1번 → 아이템」 설명은 화면 읽기에만 남긴다.
const MISSION_TEXT: Record<TreeItemId, { play: string; item: string; en: string }> = { water: { play: '듣기·쓰기', item: '물', en: 'Listen · Write' }, sun: { play: '말하기', item: '햇빛', en: 'Speak' }, feed: { play: '책 읽기', item: '영양제', en: 'Read' } }

const SKILL_COLOR: Record<Skill, string> = { listen: '#2f80ed', speak: '#ff8a1f', read: '#22b573', write: '#7b3fe4' }

/** 동적 나무 그림: 기록으로 모양이 정해지고, 오늘 돋은 잎·열매·반짝임이 움직인다(설명은 아래 목록이 맡는다 — 그림은 장식). */
export function GrowthTreeArt({ growth }: { growth: PlayGrowth }) {
  const layout = treeLayout(growth)
  const grewToday = SKILLS.some(skill => growth.skills[skill].today > 0)
  return <svg className="play-growth-art" viewBox={`0 0 400 ${layout.height}`} aria-hidden="true" focusable="false" data-grew={grewToday || undefined}>
    <defs>
      <radialGradient id="play-growth-glow" cx="50%" cy="45%" r="55%"><stop offset="0%" stopColor="#ffc93c" stopOpacity="0.35" /><stop offset="100%" stopColor="#ffc93c" stopOpacity="0" /></radialGradient>
      <clipPath id="play-growth-trunk-shade"><rect x={TREE_BASE.x + 2} y="0" width="200" height="1000" /></clipPath>
      <path id="play-growth-leaf" d="M0 0 C6 -10 16 -12 22 0 C16 12 6 10 0 0 Z" />
    </defs>
    <circle className="play-growth-halo" cx="200" cy="170" r="170" fill="url(#play-growth-glow)" />
    <ellipse cx={TREE_BASE.x} cy={TREE_BASE.y + 6} rx="150" ry="22" fill="#22b573" opacity="0.9" />
    <ellipse cx={TREE_BASE.x} cy={TREE_BASE.y + 2} rx="120" ry="12" fill="#1a9960" />
    <g className="play-growth-ground" aria-hidden="true">
      {[-128, -96, 92, 124].map(dx => <path key={dx} d={`M${TREE_BASE.x + dx} ${TREE_BASE.y + 8} q-3 -14 -8 -18 M${TREE_BASE.x + dx} ${TREE_BASE.y + 8} q2 -16 6 -20`} fill="none" stroke="#7ad35a" strokeWidth="4" strokeLinecap="round" />)}
      {[[-70, '#ff4f8b'], [76, '#ffc93c']].map(([dx, c]) => <g key={dx as number} transform={`translate(${TREE_BASE.x + (dx as number)} ${TREE_BASE.y - 2})`}><path d="M0 10 v-12" stroke="#1a9960" strokeWidth="3" /><circle cy="-6" r="7" fill={c as string} /><circle cy="-6" r="3" fill="#fff" /></g>)}
    </g>
    <g className="play-growth-sway">
      <path d={layout.trunk} fill="#8a5a3b" />
      <path d={layout.trunk} fill="#6b4329" clipPath="url(#play-growth-trunk-shade)" />
      <path d={`M${TREE_BASE.x - 26} ${TREE_BASE.y} q-14 2 -22 10 M${TREE_BASE.x + 26} ${TREE_BASE.y} q14 2 22 10`} fill="none" stroke="#8a5a3b" strokeWidth="8" strokeLinecap="round" />
      {layout.branches.map(branch => <g key={branch.skill} className="play-growth-limb" data-skill={branch.skill}>
        <path d={branch.path} fill="none" stroke="#8a5a3b" strokeWidth={6 + 6 * branch.reach} strokeLinecap="round" />
        {branch.leaves.length > 0 && <g className="play-growth-canopy" fill={SKILL_COLOR[branch.skill]} opacity="0.32">{branch.leaves.filter((_, i) => i % 3 === 0).map((leaf, i) => <circle key={i} cx={leaf.x + 8} cy={leaf.y} r={20 + 6 * branch.reach} />)}</g>}
        {branch.leaves.map((leaf, i) => <use key={i} href="#play-growth-leaf" className="play-growth-leaf" data-fresh={leaf.fresh || undefined}
          transform={`translate(${leaf.x} ${leaf.y}) rotate(${leaf.angle})`} fill={SKILL_COLOR[branch.skill]}
          style={{ animationDelay: `${leaf.delay}ms` }} />)}
        {(() => { const tip = branch.leaves[branch.leaves.length - 1]; if (!tip) return null; const stage = skillStage(branch.skill, growth).stage; const c = SKILL_COLOR[branch.skill]
          // 단계가 그림으로 보이게: 가지 끝에 새싹(2)·꽃봉오리(3)·꽃(4)·열매(5)
          return <g className="play-growth-stage-mark" data-stage={stage} transform={`translate(${tip.x + 10} ${tip.y - 14})`}>
            <circle r="17" fill="#fff" stroke={c} strokeWidth="3" />
            {stage <= 2 && <><path d="M0 8 V-2" stroke="#22b573" strokeWidth="3" strokeLinecap="round" /><path d="M0 -2 q-9 -2 -10 -9 q8 0 10 9 M0 -2 q9 -2 10 -9 q-8 0 -10 9" fill="#22b573" /></>}
            {stage === 3 && <><path d="M0 10 V0" stroke="#22b573" strokeWidth="3" /><ellipse cy="-4" rx="6" ry="9" fill={c} /></>}
            {stage === 4 && <>{[0, 72, 144, 216, 288].map(r => <ellipse key={r} cy="-7" rx="5" ry="7" fill={c} transform={`rotate(${r})`} />)}<circle r="4.5" fill="#ffc93c" /></>}
            {stage >= 5 && <><circle cy="2" r="9" fill="#ff4f4f" /><path d="M0 -7 q4 -5 8 -4" stroke="#22b573" strokeWidth="3" fill="none" strokeLinecap="round" /><circle cx="-3" cy="-1" r="2.5" fill="#fff" opacity=".7" /></>}
          </g> })()}
      </g>)}
      {layout.fruits.map((fruit, i) => <g key={i} className="play-growth-fruit" transform={`translate(${fruit.x} ${fruit.y})`} style={{ animationDelay: `${600 + i * 120}ms` }}>
        <circle r="9" fill="#ffc93c" /><circle r="3" cx="-3" cy="-3" fill="#fff" opacity="0.7" />
      </g>)}
    </g>
    {grewToday && [0, 1, 2, 3, 4].map(i => <circle key={i} className="play-growth-spark" cx={110 + i * 45} cy={60 + (i % 2) * 40} r="4" fill="#fff" style={{ animationDelay: `${i * 300}ms` }} />)}
  </svg>
}

/** 완료 화면: 이번 판에서 자란 가지. 이번 판의 활동 틀로만 센다(정답 수와 무관 — 해 본 만큼 자란다). */
export function TodayGrowthStrip({ kinds }: { kinds: readonly string[] }) {
  const counts = courseGrowth(kinds)
  const grown = SKILLS.filter(skill => counts[skill] > 0)
  if (!grown.length) return null
  return <section className="play-today-growth" aria-label="오늘 자란 것">
    <h2 className="play-today-growth-title"><EnKo en="Grew today" ko="오늘 자란 것" /></h2>
    <ul>{grown.map(skill => <li key={skill} data-skill={skill} aria-label={`${SKILL_VIEW[skill].label} ${counts[skill]}번`}>{SKILL_VIEW[skill].icon}<span lang="en" aria-hidden="true">{SKILL_EN[skill]}</span><b aria-hidden>+{counts[skill]}</b></li>)}</ul>
  </section>
}

const seenKey = (childId: string) => `everyen-play-growth-seen:${childId}`
function readSeen(childId: string) { try { const raw = localStorage.getItem(seenKey(childId)); return raw ? JSON.parse(raw) : null } catch { return null } }
function writeSeen(childId: string, value: unknown) { try { localStorage.setItem(seenKey(childId), JSON.stringify(value)) } catch { /* 저장 못 하면 다음에 다시 축하할 뿐 */ } }

/** 단계가 오르거나 낱말 이정표를 넘은 첫 순간에 한 번 축하한다(기기에 본 단계 기억 · 처음 보는 아이는 기준만 잡음). */
export function GrowthCelebration({ childId, growth, levelOrder }: { childId: string; growth: PlayGrowth; levelOrder?: number | null }) {
  const [party, setParty] = useState<{ skills: Skill[]; words: number | null } | null>(null)
  useEffect(() => {
    const marks = growthMarks(growth)
    const found = growthCelebrations(readSeen(childId), marks)
    writeSeen(childId, marks)
    if (found.skills.length || found.words) setParty(found)
  }, [childId, growth])
  // 다른 큰 연출(동료 진화·도장)과 겹치면 차례표에서 가장 먼저(0) 보여 준다
  const turn = useCelebrationTurn('growth-party', party !== null, 0)
  useEffect(() => { if (turn) sfx('grow') }, [turn])
  if (!party || !turn) return null
  const lines = [...party.skills.map(skill => `${SKILL_VIEW[skill].label} 가지가 ${skillStage(skill, growth).stage}단계 「${STAGE_NAMES[skillStage(skill, growth).stage - 1]}」로 자랐어요!`), ...(party.words ? [`영어 낱말 ${party.words}개를 넘었어요! 금빛 열매가 열렸어요.`] : [])]
  const linesEn = [...party.skills.map(skill => `${SKILL_EN[skill]} grew: ${STAGE_NAMES_EN[skillStage(skill, growth).stage - 1]}!`), ...(party.words ? [`${party.words} words! A golden fruit!`] : [])]
  return <div className="play-growth-party" role="dialog" aria-modal="false" aria-label="성장 축하">
    <span className="play-growth-party-rays" aria-hidden="true" />
    <PlayBurst big pieces={22} />
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {treeStage(growth) > 1 && <img className="play-growth-party-prev" src={speciesArt(speciesForLevel(levelOrder), treeStage(growth) - 1)} alt="" aria-hidden="true" draggable={false} />}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className="play-growth-party-tree" src={speciesArt(speciesForLevel(levelOrder), treeStage(growth))} alt="" aria-hidden="true" draggable={false} />
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className="play-growth-party-pip" src={`/kids/pip-evo-${treeStage(growth)}.webp`} alt="" aria-hidden="true" draggable={false} />
    <PartyPopper size={48} aria-hidden />
    <ul>{lines.map((line, index) => <li key={line}><EnKo en={linesEn[index]} ko={line} /></li>)}</ul>
    <button type="button" className="kids-button" onClick={() => setParty(null)}><EnKo en="Yay!" ko="좋아요!" /></button>
  </div>
}

/** 이번 주 N일 고리: 7칸 중 논 날만 채운다. 쉬어도 줄지 않고, 끊김·연속 문구를 쓰지 않는다(주가 바뀌면 새 고리). */
export function WeekRing({ days }: { days: number }) {
  const on = Math.max(0, Math.min(7, days))
  return <div className="play-week-ring" role="img" aria-label={`이번 주 ${on}일 놀았어요`}>
    <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      {Array.from({ length: 7 }, (_, index) => { const angle = (index / 7) * Math.PI * 2 - Math.PI / 2; return <circle key={index} cx={32 + 24 * Math.cos(angle)} cy={32 + 24 * Math.sin(angle)} r="6" data-on={index < on || undefined} /> })}
    </svg>
    <span aria-hidden="true"><b>{on}</b></span>
    <small aria-hidden="true" lang="en">This week</small>
  </div>
}

const gainKey = (childId: string) => `everyen-play-growth-gain:${childId}`
/** 지난 방문 뒤 늘어난 만큼(기능별 누적 횟수 차이)을 돌아왔을 때 한 번 「+3 말하기」 칩으로 나무에 날려 보낸다. 처음 보는 아이는 기준만 잡는다. */
export function GrowthGain({ childId, growth }: { childId: string; growth: PlayGrowth }) {
  const [gains, setGains] = useState<{ skill: Skill; n: number }[]>([])
  useEffect(() => {
    const now = Object.fromEntries(SKILLS.map(skill => [skill, growth.skills[skill].total])) as Record<Skill, number>
    let seen: Partial<Record<Skill, number>> | null = null
    try { const raw = localStorage.getItem(gainKey(childId)); seen = raw ? JSON.parse(raw) : null } catch { seen = null }
    try { localStorage.setItem(gainKey(childId), JSON.stringify(now)) } catch { /* 저장 못 하면 다음에 다시 보일 뿐 */ }
    if (!seen) return
    const found = SKILLS.map(skill => ({ skill, n: now[skill] - Number(seen?.[skill] ?? now[skill]) })).filter(gain => Number.isFinite(gain.n) && gain.n > 0)
    if (!found.length) return
    setGains(found)
    const timer = setTimeout(() => setGains([]), 2600)
    return () => clearTimeout(timer)
  }, [childId, growth])
  if (!gains.length) return null
  return <ul className="play-growth-gain" role="status" aria-label={`지난번보다 자랐어요: ${gains.map(gain => `${SKILL_VIEW[gain.skill].label} ${gain.n}번`).join(', ')}`}>
    {gains.map((gain, index) => <li key={gain.skill} data-skill={gain.skill} aria-hidden="true" style={{ '--gain-d': `${index * 160}ms`, '--orb': SKILL_COLOR[gain.skill] } as React.CSSProperties} lang="en">+{gain.n} {SKILL_EN[gain.skill]}</li>)}
  </ul>
}
