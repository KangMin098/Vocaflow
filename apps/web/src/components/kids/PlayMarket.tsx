// apps/web/src/components/kids/PlayMarket.tsx
'use client'
// 장터(한 곳 상점): 부엉이 주문서(사흘짜리 큰 주문 + 지금 가진 것으로 채우는 쉬운 주문 — 영어로 듣고 납품) · 오늘의 가판대(바로 사기) ·
// 동료·집·정원 상점 바로가기 · 꽃·기념품 팔기와 선물 · 배움 가게(영어 그림책 한 쪽 · 동료 재주 수업 — 연 것은 듣고 읽는다) ·
// 저금 목표(작은 목표 · 큰 목표 — 늘 아직 못 산 가장 가까운 것을 추천) · 금화 장부(맨 위 한 문장 요약 + 들어온 합 − 쓴 합 = 지금 금화).
// 규칙은 lib/play-content/market.ts(순수 함수). 판 금화·주문서 금화는 지갑의 수입 marketEarned 로 더해진다(PlayCompanions useOtherSpent 에서 뺀다).
// 가판대 구매는 동료 금화 상점과 같은 보관함(everyen-play-bought)에 정가로 기록한다 — 낸 값 기록이 없으면 지갑이 정가로 센다.
// 이미 번 판매·주문서 수입은 화면을 열 때 장부에 고정한다(lockIncome) — 뒤에 꽃병이 줄어도 지갑 수입이 다시 계산으로 줄지 않는다.
// 기념품 주문은 아이가 가진 기념품 종류 중 하나를 영어 이름으로 부른다 — 그림·한국어 이름 보기(안 가진 다른 기념품이 섞인다)에서
// 맞는 종류를 골라야 납품(큰 주문은 수까지).
// 팔기·선물 줄은 그림 + 이름 + 가진 수 카드 — 팔면 카드 그림이 지갑 쪽으로 날아가 사라지며 실제로 지갑에 더해진 금화(+N)를 보여 준다.
import { iga } from '@/lib/play-content/josa'
import { BookOpen, Check, GraduationCap, Heart, Pin, RotateCcw, ShoppingBag, Volume2 } from 'lucide-react'
import { useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { DECORATIONS, type DecorationId } from '@/lib/play-content/decorations'
import type { PlayGrowth } from '@/lib/play-content/growth'
import { COIN_RULES, economyProjection, LEARNER_PROFILES, shopItems } from '@/lib/play-content/coins'
import { FURNITURE, homeItemArt } from '@/lib/play-content/home'
import { cleanCareStore, EMPTY_CARE } from '@/lib/play-content/pet-care'
import { cleanTrackClaims } from '@/lib/play-content/seasons'
import { CHEAPEST_SEED, flowerSellPrice, SEEDS, seedOf, type SeedId } from '@/lib/play-content/garden'
import { cleanTrip, EMPTY_TRIP, SOUVENIR_PRICE, type TripState } from '@/lib/play-content/expedition'
import { cleanPaid, weeklySale, weekOfDay } from '@/lib/play-content/shop-rotation'
import { BIG_GOAL_MIN, checkOrder, clearGoal, daysToGoal, deliverOrder, easyOrder, goalChoices, goalPool, goalPrice, goalProgress, goalSlotOf, GROWTH_TAB_EVENT, ledgerFromRecords, ledgerHeadline, ledgerSide, ledgerSum, ledgerTotals, orderDaysLeft, orderFromRecord, orderRecord, owlGreeting, owlOrder, recommendGoal, setGoal, type CoinLedger, type GoalItem, type GoalSlot, type OrderCheck, type OrderPick, type OwlOrder, type ShopTab } from '@/lib/play-content/market'
import { dailyPick, flowersLeft, giftFlower, giftMoodToday, heldKinds, heldSouvenirs, lockIncome, marketEarned, sellFlower, sellSouvenir, souvenirChoices, souvenirKind, type HeldSouvenir, type MarketState } from '@/lib/play-content/market'
import { buyGood, goodOf, GOOD_KINDS, nextGoods, ownedGoods, STORY_PAGES, TRICK_LESSONS, type GoodKind, type MarketGood } from '@/lib/play-content/market'
import { dayNumber } from '@/lib/play-content/pet-care'
import { sfx } from '@/lib/play-content/sfx'
import { speakEnglish } from '@/lib/play-content/speak'
import { CoinMark, DecorArt, useGarden, useGranted, useHome, useMarket, useWallet } from './PlayCompanions'
import { HUB_WALLET_SELECTOR, useHubWallet } from './HubWalletContext'
import { SouvenirArt } from './PlayExpeditionArt'
import './play-market.css'

const DECOR_BY_ID = Object.fromEntries(DECORATIONS.map(item => [item.id, item])) as Record<DecorationId, (typeof DECORATIONS)[number]>
const NAME = (id: DecorationId) => DECOR_BY_ID[id]?.name ?? ''

/* 장터 저장소(everyen-play-market:<childId>)는 PlayCompanions 의 useMarket 하나 — 지갑과 같은 값을 본다 */

/* 탐험 앨범은 읽기만 한다(쓰기는 PlayExpedition 소유) */
const tripListeners = new Set<() => void>()
const tripCache = new Map<string, { raw: string | null; state: TripState }>()
function readTrips(childId: string | undefined): TripState {
  if (!childId) return EMPTY_TRIP
  const key = `everyen-play-trip:${childId}`
  let raw: string | null = null
  try { raw = localStorage.getItem(key) } catch { /* 저장소 없음 */ }
  const hit = tripCache.get(key)
  if (hit && hit.raw === raw) return hit.state
  let state = EMPTY_TRIP
  try { state = raw ? cleanTrip(JSON.parse(raw)) : EMPTY_TRIP } catch { /* 깨진 값 */ }
  tripCache.set(key, { raw, state })
  return state
}
function useTrips(childId: string | undefined): TripState {
  return useSyncExternalStore(listener => { tripListeners.add(listener); return () => { tripListeners.delete(listener) } }, () => readTrips(childId), () => EMPTY_TRIP)
}

/* 돌봄·특가·보상 길 기록은 읽기만 한다(쓰기는 PlayCompanions 소유) — 장부 계산용. 정리 함수는 지갑과 같은 것 */
const readCache = new Map<string, { raw: string | null; value: unknown }>()
function readJson<T>(key: string | null, clean: (value: unknown) => T, empty: T): T {
  if (!key) return empty
  let raw: string | null = null
  try { raw = localStorage.getItem(key) } catch { /* 저장소 없음 */ }
  const hit = readCache.get(key)
  if (hit && hit.raw === raw) return hit.value as T
  let value = empty
  try { value = raw ? clean(JSON.parse(raw)) : empty } catch { /* 깨진 값 */ }
  readCache.set(key, { raw, value })
  return value
}
const subscribeStorage = (listener: () => void) => { window.addEventListener('storage', listener); return () => window.removeEventListener('storage', listener) }
const NO_CLAIMS: string[] = []
const NO_PAID: Partial<Record<DecorationId, number>> = {}
function cleanClaims(value: unknown): string[] {
  return Array.isArray(value) ? cleanTrackClaims(value) : NO_CLAIMS
}
function useStored<T>(key: string | null, clean: (value: unknown) => T, empty: T): T {
  return useSyncExternalStore(subscribeStorage, () => readJson(key, clean, empty), () => empty)
}

/** 성장 허브의 다른 탭(동료·집·정원·탐험)으로 옮겨 달라고 알린다 — PlayGrowthTree GrowthTabs 가 듣는다 */
function goTab(tab: ShopTab) {
  try { window.dispatchEvent(new CustomEvent(GROWTH_TAB_EVENT, { detail: tab })) } catch { /* 이벤트를 못 쓰는 환경 */ }
  sfx('tap')
}

/** 꽃 한 송이(SVG — 꽃잎 색은 씨앗 색) */
function FlowerIcon({ seed, size = 34 }: { seed: SeedId; size?: number }) {
  const color = seedOf(seed).color
  return <svg className="play-market-flower-art" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    {[0, 72, 144, 216, 288].map(angle => <ellipse key={angle} cx="12" cy="6" rx="3.6" ry="5" fill={color} stroke="rgba(0,0,0,.22)" strokeWidth=".8" transform={`rotate(${angle} 12 12)`} />)}
    <circle cx="12" cy="12" r="3.2" fill="#f6d04d" stroke="#c99a1e" strokeWidth=".6" />
  </svg>
}

/** 장부 한 편 — 들어온 금화(초록) 또는 쓴 금화(주황). 0 인 줄은 없다. 막대는 이 편·이 기준 안에서만 길이를 비교한다 */
function LedgerSide({ ledger, tone }: { ledger: CoinLedger; tone: 'in' | 'out' }) {
  const title = tone === 'in' ? '들어온 금화' : '쓴 금화'
  const sign = tone === 'in' ? '+' : '-'
  const groups = [
    { scope: 'week' as const, label: '이번 주' },
    { scope: 'total' as const, label: '지난주까지 · 날짜 없는 것' },
  ].map(group => ({ ...group, lines: ledgerSide(ledger, tone, group.scope) })).filter(group => group.lines.length > 0)
  return <section className="play-market-ledger-side" data-tone={tone} aria-label={title}>
    <h5 className="break-keep">{title}</h5>
    {groups.length === 0 && <p className="play-market-note break-keep">아직 없어요.</p>}
    {groups.map(group => <div key={group.scope} className="play-market-ledger-group">
      <p className="play-market-ledger-scope break-keep">{group.label} <span className="play-market-price">{sign}{ledgerSum(ledger, tone, group.scope)}<span className="sr-only">금화</span></span></p>
      <ul className="play-market-ledger-list">
        {group.lines.map(line => <li key={line.key} className="play-market-ledger-row">
          <span className="play-market-ledger-label break-keep">{line.label}</span>
          <span className="play-market-ledger-track" aria-hidden="true"><i style={{ transform: `scaleX(${line.ratio})` }} /></span>
          <span className="play-market-price"><CoinMark size={14} />{sign}{line.amount}<span className="sr-only">금화</span></span>
        </li>)}
      </ul>
    </div>)}
  </section>
}

/** 장부 맨 위 한 문장 요약 — 이번 주 가장 많이 번 곳 + 지금까지 번 금화 중 학습 행동(놀이·논 날·낱말)으로 번 몫. 값은 장부 줄에서 계산한다 */
function LedgerHeadlineBox({ ledger }: { ledger: CoinLedger }) {
  const head = ledgerHeadline(ledger)
  const other = head.earnedTotal - head.learnTotal
  const learnPct = head.earnedTotal > 0 ? (head.learnTotal / head.earnedTotal) * 100 : 0
  return <div className="play-market-headline">
    <p className="play-market-headline-top break-keep">
      {head.top
        ? <>이번 주 가장 많이 번 곳: <b>{head.top.label}</b> <span className="play-market-price"><CoinMark size={16} />+{head.top.amount}<span className="sr-only">금화</span></span></>
        : <>이번 주는 아직 번 금화가 없어요. 놀이 한 판이면 금화 {COIN_RULES.play}개!</>}
    </p>
    {head.earnedTotal > 0 && <>
      <div className="play-market-learnbar" role="img" aria-label={`지금까지 번 금화 ${head.earnedTotal}개 중 ${head.learnTotal}개는 영어 놀이·논 날·기억한 낱말로 벌었어요`}>
        <i data-part="learn" style={{ width: `${learnPct}%` }} />
        <i data-part="other" style={{ width: `${100 - learnPct}%` }} />
      </div>
      <p className="play-market-learn-legend break-keep" aria-hidden="true">
        <span data-part="learn">영어 놀이·논 날·낱말 <b>{head.learnTotal}</b></span>
        <span data-part="other">장터·주문·보상 <b>{other}</b></span>
      </p>
    </>}
  </div>
}

/** 목표 물건 그림 — 꾸미기는 원화 컴포넌트, 가구는 집 원화 */
function GoalArt({ item }: { item: GoalItem }) {
  if (item.kind === 'good') return <GoodIcon kind={goodOf(item.id)?.kind ?? 'page'} />
  // eslint-disable-next-line @next/next/no-img-element
  return item.kind === 'decor' ? <DecorArt id={item.id as DecorationId} /> : <img src={homeItemArt(item.id as Parameters<typeof homeItemArt>[0])} alt="" aria-hidden="true" draggable={false} />
}

/** 배움 가게 상품 그림 — 그림책은 펼친 책, 재주 수업은 학사모(꾸밈 아이콘 · 글로도 이름을 적는다) */
function GoodIcon({ kind, size = 30 }: { kind: GoodKind; size?: number }) {
  return kind === 'page' ? <BookOpen size={size} aria-hidden="true" /> : <GraduationCap size={size} aria-hidden="true" />
}

/** empty: 이 칸에 고를 물건이 하나도 안 남았을 때만(남아 있으면 부엉이가 늘 가장 가까운 것을 추천한다) */
const GOAL_TEXT: Record<GoalSlot, { title: string; sub: string; empty: string }> = {
  small: { title: '작은 목표', sub: `금화 ${BIG_GOAL_MIN}개 아래 · 며칠이면 모여요`, empty: '작은 목표로 고를 물건을 모두 모았어요.' },
  big: { title: '큰 목표', sub: `금화 ${BIG_GOAL_MIN}개부터 · 오래 모아요`, empty: '큰 목표로 고를 물건을 모두 모았어요.' },
}

/** 저금 목표 한 칸 — 고른 목표(없으면 부엉이 추천)의 진척 막대 · 약 N일 · 다음 할 일, 아래에 고르기 칩 */
function GoalCard({ slot, chosen, suggested, choices, balance, perDay, ready, onPick, onClear }: {
  slot: GoalSlot; chosen: GoalItem | null; suggested: GoalItem | null; choices: GoalItem[]; balance: number; perDay: number
  /** 다 모았을 때 보여 줄 사기 버튼(부모가 꾸미기·가구·특가에 맞게 만든다) */
  ready: (item: GoalItem) => ReactNode
  onPick: (id: string) => void; onClear: () => void
}) {
  const text = GOAL_TEXT[slot]
  const shown = chosen ?? suggested
  const progress = shown ? goalProgress(shown.price, balance) : null
  const days = shown ? daysToGoal(shown.price, balance, perDay) : null
  return <section className="play-market-goal" data-slot={slot} aria-label={text.title}>
    <div className="play-market-goal-head">
      <h5 className="break-keep">{text.title}</h5>
      <small className="break-keep">{text.sub}</small>
    </div>
    {!chosen && suggested && <p className="play-market-suggest break-keep"><b>부엉이 추천</b> {progress?.ready ? '지금 바로 살 수 있어요.' : '조금만 더 모으면 살 수 있어요.'}</p>}
    {shown && progress ? <div className="play-market-goal-body">
      <span className="play-market-wish-art"><GoalArt item={shown} /></span>
      <div className="play-market-goal-info">
        <p className="break-keep"><b>{shown.name}</b> <span className="play-market-price"><CoinMark size={14} />{shown.price}<span className="sr-only">금화</span></span></p>
        <div className="play-market-save">
          <span className="play-market-bar" role="progressbar" aria-valuemin={0} aria-valuemax={progress.price} aria-valuenow={Math.min(progress.have, progress.price)} aria-label={`${shown.name} 모으기`}>
            <i style={{ transform: `scaleX(${progress.ratio})` }} />
          </span>
          <span className="play-market-save-text break-keep" data-ready={progress.ready || undefined}>{progress.ready ? '살 수 있어요' : `${Math.min(progress.have, progress.price)} / ${progress.price}`}</span>
        </div>
        <p className="play-market-note break-keep">{days === 0 ? '금화를 벌써 다 모았어요!' : days === null ? '놀이를 하면 금화가 모여요.' : `금화 ${progress.left}개 더 · 하루 ${perDay}개쯤이면 약 ${days}일`}</p>
      </div>
    </div> : <p className="play-market-note break-keep">{text.empty}</p>}
    {shown && <div className="play-market-goal-actions">
      {chosen
        ? <>
          {progress?.ready && ready(chosen)}
          <button type="button" className="play-market-btn" onClick={onClear}><span className="break-keep">목표 풀기</span></button>
        </>
        : <button type="button" className="play-market-btn play-market-btn-main" onClick={() => onPick(shown.id)}><Pin size={18} aria-hidden="true" /><span className="break-keep">이걸로 정하기</span></button>}
    </div>}
    {choices.length > 0 && <ul className="play-market-chips" aria-label={`${text.title} 고르기 — 하나만`}>
      {choices.map(item => <li key={item.id}>
        <button type="button" className="play-market-btn" aria-pressed={chosen?.id === item.id} onClick={() => onPick(item.id)}>
          <span className="break-keep">{item.name}</span><span className="play-market-price"><CoinMark size={14} />{item.price}<span className="sr-only">금화</span></span>
        </button>
      </li>)}
    </ul>}
  </section>
}

/**
 * 장터 주인 — 동그란 부엉이(원작 캐릭터, SVG).
 * public/kids 에 부엉이 입체 원화가 없다(lumi-* 는 날개 달린 고양이 동료라 주인으로 쓰면 동료와 헷갈린다) — 원화가 생기면 바꾼다.
 */
function OwlKeeper({ thanks }: { thanks?: number }) {
  return <svg key={thanks ?? 0} className="play-market-owl" data-thanks={thanks ? true : undefined} viewBox="0 0 120 120" aria-hidden="true">
    <ellipse cx="60" cy="112" rx="34" ry="5" fill="rgba(0,0,0,0.12)" />
    <g className="play-market-owl-body">
      <path d="M28 40 L36 18 L48 34 Z M92 40 L84 18 L72 34 Z" fill="#8a5a3c" />
      <ellipse cx="60" cy="68" rx="36" ry="40" fill="#a8714b" />
      <ellipse cx="60" cy="80" rx="22" ry="24" fill="#f1dcb8" />
      <path d="M48 76 q4 4 8 0 M58 86 q4 4 8 0 M50 94 q4 4 8 0" stroke="#c9a77c" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <circle cx="45" cy="52" r="14" fill="#fff8ea" /><circle cx="75" cy="52" r="14" fill="#fff8ea" />
      <g className="play-market-owl-eyes">
        <circle cx="46" cy="53" r="6" fill="#2b2118" /><circle cx="74" cy="53" r="6" fill="#2b2118" />
        <circle cx="48" cy="51" r="2" fill="#fff" /><circle cx="76" cy="51" r="2" fill="#fff" />
      </g>
      <path d="M56 62 L60 70 L64 62 Z" fill="#f2b632" />
      <path className="play-market-owl-wing" d="M24 66 q-8 18 6 32 q6-14 2-30 Z" fill="#8a5a3c" />
      <path d="M96 66 q8 18 -6 32 q-6-14 -2-30 Z" fill="#8a5a3c" />
      <path d="M30 34 q30 -16 60 0 l-4 6 q-26 -12 -52 0 Z" fill="#3f8a6a" />
    </g>
  </svg>
}

const ORDER_FEEDBACK: Record<Exclude<OrderCheck, 'ok' | 'done'>, string> = {
  'wrong-kind': '음, 그건 주문한 것과 달라요. 다시 들어 봐요.',
  'wrong-count': '몇 개인지 다시 들어 봐요.',
  'not-enough': '맞게 골랐어요! 그런데 아직 모자라요.',
}

/** 다음 주문서가 오는 때 */
function nextOrderText(daysLeft: number): string {
  return daysLeft <= 1 ? '내일 새 주문서가 와요.' : `${daysLeft}일 뒤 새 주문서가 와요.`
}

/**
 * 부엉이 주문서 한 장: 영어 주문을 듣고·읽고 꽃(종류 + 수) 또는 기념품(종류, 큰 주문은 수까지)을 골라 납품한다. 틀려도 잃는 것 없이 다시 고른다.
 * 기념품 보기는 그림 + 한국어 이름 카드 — 가진 종류에 안 가진 다른 기념품이 섞여(souvenirChoices) 영어 이름을 듣고 뜻을 알아야 고른다.
 * (가진 수는 보기에 적지 않는다 — 적으면 「0개」 보기를 빼고 고르게 된다. 가진 수는 아래 팔기 카드에 있다.)
 * 큰 주문은 사흘 동안 유효하다(남은 날 표시). 납품한 주문은 기록(delivered)으로 무엇을 냈는지 보여 준다.
 */
function OwlOrderCard({ order, delivered, daysLeft, left, held, onCheck }: {
  order: OwlOrder; delivered: OwlOrder | null; daysLeft: number; left: Record<SeedId, number>; held: readonly HeldSouvenir[]
  onCheck: (pick: OrderPick) => OrderCheck
}) {
  const [seed, setSeed] = useState<SeedId | null>(null)
  const [count, setCount] = useState<number | null>(null)
  const [kind, setKind] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ n: number; result: OrderCheck; kind: string | null } | null>(null)
  const needId = useId()
  const main = order.slot === 'main'
  const shown = delivered ?? order
  const listen = () => { speakEnglish(shown.english); sfx('tap') }
  const choices = order.kind === 'souvenir' && held.length ? souvenirChoices(order, held) : []
  // 이름으로 부른 큰 기념품 주문은 수(one·two)까지 듣고 고른다
  const askCount = order.kind === 'flower' || (main && order.souvenirId !== null)
  const ready = order.kind === 'flower' ? seed !== null && count !== null : kind !== null && (!askCount || count !== null)
  const submit = () => {
    if (!ready) return
    const first = choices.find(entry => entry.id === kind)?.first
    if (order.kind !== 'flower' && first === undefined) return
    // 안 가진 헷갈리기 보기(first null) — 주문은 가진 종류만 부르므로 늘 다른 종류다(장부·저장 없이 다시 듣기)
    const result: OrderCheck = order.kind === 'flower' ? onCheck({ seed: seed!, count: count! })
      : first === null || first === undefined ? 'wrong-kind' : onCheck({ souvenir: first, ...(askCount ? { count: count! } : {}) })
    setFeedback(prev => ({ n: (prev?.n ?? 0) + 1, result, kind }))
    if (result !== 'ok') sfx('retry')
  }
  const choose = (apply: () => void) => { apply(); setFeedback(null); sfx('tap') }
  return <article className="play-market-order" data-slot={order.slot} data-done={delivered ? true : undefined} aria-label={main ? '큰 주문' : '쉬운 주문'}>
    <div className="play-market-order-head">
      <div className="play-market-order-title">
        <h5 className="break-keep">{main ? '큰 주문' : '쉬운 주문'}</h5>
        <small className="break-keep">{main ? '사흘 동안 받아요' : '지금 가진 것으로 채워요'}</small>
      </div>
      {main && !delivered && <span className="play-market-order-days break-keep" data-last={daysLeft <= 1 || undefined}>{daysLeft <= 1 ? '오늘까지' : `${daysLeft}일 남음`}</span>}
      <span className="play-market-order-reward break-keep"><CoinMark size={16} /><b>+{shown.reward}</b><span className="sr-only">금화</span></span>
    </div>
    <div className="play-market-order-say">
      <button type="button" className="play-market-btn play-market-listen" onClick={listen} aria-label={`주문 영어로 듣기: ${shown.english}`}>
        <Volume2 size={22} aria-hidden="true" />
      </button>
      <p className="play-market-order-en" lang="en">{shown.english}</p>
    </div>
    {delivered ? <p className="play-market-order-done break-keep" role="status"><Check size={20} aria-hidden="true" /><span><b>납품 완료!</b> {delivered.korean} {nextOrderText(daysLeft)}</span></p> : <>
      {order.kind === 'flower' ? <>
        <ul className="play-market-order-flowers" aria-label="꽃 고르기">
          {SEEDS.map(item => <li key={item.id}>
            <button type="button" className="play-market-pick" aria-pressed={seed === item.id} onClick={() => { setSeed(item.id); setFeedback(null); sfx('tap') }}>
              <FlowerIcon seed={item.id} />
              <span className="break-keep">{item.flower}</span>
              <small className="break-keep">꽃병 {left[item.id]}</small>
            </button>
          </li>)}
        </ul>
        <div className="play-market-order-count" role="group" aria-label="몇 송이">
          <span className="break-keep">몇 송이?</span>
          {[1, 2, 3].map(n => <button key={n} type="button" className="play-market-pick play-market-pick-n" aria-pressed={count === n} onClick={() => { setCount(n); setFeedback(null); sfx('tap') }}>{n}</button>)}
        </div>
      </> : choices.length ? <>
        <ul className="play-market-order-souvenirs" aria-label="기념품 고르기">
          {choices.map(entry => {
            const item = souvenirKind(entry.id)
            const missed = feedback?.result === 'wrong-kind' && feedback.kind === entry.id
            return <li key={entry.id}>
              <button type="button" className="play-market-pick play-market-pick-souvenir" aria-pressed={kind === entry.id} data-missed={missed || undefined}
                onClick={() => choose(() => setKind(entry.id))}>
                <span className="play-market-souvenir-art"><SouvenirArt id={entry.id} /></span>
                <span className="break-keep">{item?.name ?? '기념품'}</span>
              </button>
            </li>
          })}
        </ul>
        {askCount && <div className="play-market-order-count" role="group" aria-label="몇 개">
          <span className="break-keep">몇 개?</span>
          {[1, 2].map(n => <button key={n} type="button" className="play-market-pick play-market-pick-n" aria-pressed={count === n} onClick={() => choose(() => setCount(n))}>{n}</button>)}
        </div>}
      </> : <p className="play-market-note break-keep">가진 기념품이 없어요. 탐험에서 가져오면 납품할 수 있어요.</p>}
      <div className="play-market-order-actions">
        <button type="button" className="play-market-btn play-market-btn-main" disabled={!ready} aria-describedby={ready ? undefined : needId} onClick={submit}>
          <span className="break-keep">납품하기</span>
        </button>
        {!ready && <p id={needId} className="play-market-order-need break-keep">{order.kind === 'flower' ? '꽃과 몇 송이인지 고르면 납품할 수 있어요.' : askCount ? '기념품과 몇 개인지 고르면 납품할 수 있어요.' : '기념품을 하나 고르면 납품할 수 있어요.'}</p>}
        {feedback && feedback.result !== 'ok' && feedback.result !== 'done' && <p key={feedback.n} className="play-market-order-try break-keep" role="status">{ORDER_FEEDBACK[feedback.result]}</p>}
        {(feedback?.result === 'wrong-kind' || feedback?.result === 'wrong-count') && <button type="button" className="play-market-btn play-market-order-replay" onClick={listen} aria-label={`주문 다시 듣기: ${shown.english}`}>
          <RotateCcw size={18} aria-hidden="true" /><span className="break-keep">주문 다시 듣기</span>
        </button>}
        {feedback?.result === 'not-enough' && <button type="button" className="play-market-btn" onClick={() => goTab(order.kind === 'flower' ? 'garden' : 'trip')}>
          <span className="break-keep">{order.kind === 'flower' ? (main && daysLeft > 1 ? `정원에서 기르기 · ${daysLeft}일 남음` : '정원에서 기르기') : '탐험 가기'}</span>
        </button>}
      </div>
    </>}
  </article>
}

/** 쉬운 주문을 낼 것이 아직 없을 때 — 무엇을 하면 오는지. holding: 가진 것이 큰 주문과 같은 종류뿐이라 쉬운 주문이 없을 때 */
function EasyOrderEmpty({ holding }: { holding: boolean }) {
  return <article className="play-market-order" data-slot="easy" aria-label="쉬운 주문">
    <div className="play-market-order-head">
      <div className="play-market-order-title">
        <h5 className="break-keep">쉬운 주문</h5>
        <small className="break-keep">지금 가진 것으로 채워요</small>
      </div>
    </div>
    <p className="play-market-note break-keep">{holding
      ? '지금 가진 것은 큰 주문과 같은 종류예요. 큰 주문에 내 보고, 다른 꽃이나 기념품이 생기면 쉬운 주문이 와요.'
      : '꽃이나 기념품이 하나 생기면 부엉이가 쉬운 주문을 보내요. 정원·탐험 가는 길은 아래 「팔 것 만들기」에 있어요.'}</p>
  </article>
}

const GOOD_TEXT: Record<GoodKind, { title: string; total: number; done: string; open: string }> = {
  page: { title: '영어 그림책 「부엉이의 작은 장터」', total: STORY_PAGES.length, done: '그림책을 끝까지 다 열었어요.', open: '연 쪽' },
  lesson: { title: '동료 문장 수업', total: TRICK_LESSONS.length, done: '문장 수업을 모두 마쳤어요.', open: '배운 문장' },
}

/** 연 상품 한 줄 — 영어를 듣고 읽고, 뜻은 눌러야 보인다(먼저 영어로 떠올려 보게) */
function GoodLine({ good }: { good: MarketGood }) {
  const [meaning, setMeaning] = useState(false)
  const meaningId = useId()
  return <li className="play-market-good-line">
    <button type="button" className="play-market-btn play-market-listen" onClick={() => { speakEnglish(good.english); sfx('tap') }} aria-label={`${good.name} 영어로 듣기: ${good.english}`}>
      <Volume2 size={20} aria-hidden="true" />
    </button>
    <div className="play-market-good-text">
      <small className="break-keep">{good.kind === 'page' ? `${good.step}쪽` : good.name}</small>
      <p className="play-market-good-en" lang="en">{good.english}</p>
      {meaning && <p id={meaningId} className="play-market-note break-keep">{good.korean}</p>}
    </div>
    <button type="button" className="play-market-btn" aria-expanded={meaning} aria-controls={meaning ? meaningId : undefined} onClick={() => { setMeaning(open => !open); sfx('tap') }}>
      <span className="break-keep">{meaning ? '뜻 닫기' : '뜻 보기'}</span>
    </button>
  </li>
}

/**
 * 배움 가게 — 모은 금화로 영어 그림책 다음 쪽 · 동료 재주 수업을 연다(정해진 순서 · 고정가 · 뽑기 없음).
 * 연 것은 계속 남아 듣고 읽는다. 금화가 모자라면 몇 개 더인지 보여 주고 저금 목표로 정할 수 있다.
 */
function LearnShop({ market, balance, onBuy, onGoal }: { market: MarketState; balance: number; onBuy: (good: MarketGood) => void; onGoal: (good: MarketGood) => void }) {
  const next = nextGoods(market)
  const owned = ownedGoods(market)
  return <section className="play-market-learn" aria-labelledby="play-market-learn-title">
    <div className="play-market-goals-head">
      <h4 id="play-market-learn-title" className="break-keep">배움 가게</h4>
      <p className="play-market-note break-keep">모은 금화로 영어 그림책 한 쪽, 동료에게 가르칠 영어 재주를 열어요. 연 것은 언제든 다시 들어요.</p>
    </div>
    <div className="play-market-learn-grid">
      {GOOD_KINDS.map(kind => {
        const text = GOOD_TEXT[kind]
        const good = next.find(item => item.kind === kind) ?? null
        const mine = owned.filter(item => item.kind === kind)
        const goalSlot = good ? goalSlotOf(good.price) : 'small'
        const pinned = !!good && market.goals[goalSlot] === good.id
        return <section key={kind} className="play-market-learn-card" data-kind={kind} aria-label={text.title}>
          <div className="play-market-learn-head">
            <span className="play-market-wish-art"><GoodIcon kind={kind} /></span>
            <div className="play-market-goal-info">
              <h5 className="break-keep">{text.title}</h5>
              <small className="break-keep">{mine.length} / {text.total} 열었어요</small>
            </div>
          </div>
          {good ? <div className="play-market-learn-next">
            <p className="break-keep"><b>다음: {good.name}</b> <span className="play-market-price"><CoinMark size={14} />{good.price}<span className="sr-only">금화</span></span></p>
            <div className="play-market-goal-actions">
              <button type="button" className="play-market-btn play-market-btn-main" disabled={balance < good.price} onClick={() => onBuy(good)}
                aria-label={balance >= good.price ? `${good.name} 금화 ${good.price}개로 열기` : `${good.name} — 금화 ${good.price - balance}개 더 모으면 열 수 있어요`}>
                <ShoppingBag size={18} aria-hidden="true" /><span className="break-keep">{balance >= good.price ? '열기' : `${good.price - balance}개 더`}</span>
              </button>
              <button type="button" className="play-market-btn" aria-pressed={pinned} onClick={() => onGoal(good)}
                aria-label={`${good.name} ${goalSlot === 'big' ? '큰' : '작은'} 목표로 ${pinned ? '풀기' : '정하기'}`}>
                <Pin size={18} aria-hidden="true" /><span className="break-keep">{pinned ? '목표 풀기' : '목표로'}</span>
              </button>
            </div>
          </div> : <p className="play-market-note break-keep">{text.done}</p>}
          {mine.length > 0 && <ul className="play-market-good-list" aria-label={text.open}>
            {mine.map(item => <GoodLine key={item.id} good={item} />)}
          </ul>}
        </section>
      })}
    </div>
  </section>
}

/** 장터 패널: growth 로 지갑·상점을 계산하고, childId 로 저장소를 고르고, companionName 에게 꽃을 선물한다 */
export function PlayMarket({ growth, childId, companionName }: { growth: PlayGrowth; childId?: string; companionName?: string }) {
  const [market, saveMarket] = useMarket(childId)
  const [garden] = useGarden(childId)
  const trips = useTrips(childId)
  const balance = useWallet(growth, childId)
  // 성장 허브 안이면 머리 지갑(HubWallet)이 잔액을 보인다 — 장터 머리의 잔액 칩은 그리지 않고, 판 그림은 허브 지갑으로 날아간다
  const hubWallet = useHubWallet()
  const [gifts] = useGranted(childId)
  const [events] = useGranted(childId, 'events')
  const [bought, buy] = useGranted(childId, 'bought')
  const [today] = useState(() => dayNumber(new Date()))
  const [arc, setArc] = useState<{ n: number; amount: number } | null>(null)
  const [cheer, setCheer] = useState<{ n: number; seed: SeedId } | null>(null)
  const [got, setGot] = useState<{ n: number; id: DecorationId } | null>(null)
  const [opened, setOpened] = useState<{ n: number; good: MarketGood } | null>(null)
  // 판 카드의 그림이 지갑 쪽으로 날아가 사라지는 연출 — 출발점과 지갑까지의 거리, 실제 더해진 금화.
  // dest 'local' = 장터 안 좌표(장터 머리 지갑) · 'hub' = 화면 좌표(허브 머리 지갑 — 스스로 스크롤하는 패널 밖이라 문서 맨 위 층에 그린다)
  const [fly, setFly] = useState<{ n: number; x: number; y: number; dx: number; dy: number; amount: number; art: ReactNode; dest: 'local' | 'hub' } | null>(null)
  const rootRef = useRef<HTMLElement>(null)
  const walletRef = useRef<HTMLParagraphElement>(null)
  const [hour] = useState(() => new Date().getHours())
  const [home] = useHome(childId)
  const careStore = useStored(childId ? `everyen-play-care:${childId}` : null, cleanCareStore, EMPTY_CARE)
  const paid = useStored(childId ? `everyen-play-paid:${childId}` : null, cleanPaid, NO_PAID)
  const claims = useStored(childId ? `everyen-play-events:${childId}` : null, cleanClaims, NO_CLAIMS)
  // 이미 번 수입을 장부에 고정(올리기만 · 바뀐 것이 있을 때만 저장) — 꽃병이 줄어도 판매·주문서 수입이 줄지 않게
  useEffect(() => {
    if (!childId) return
    const locked = lockIncome(market, garden)
    if (locked !== market) saveMarket(locked)
  }, [childId, market, garden]) // eslint-disable-line react-hooks/exhaustive-deps -- saveMarket 은 렌더마다 새로 만들어진다
  if (!childId) return null

  const left = flowersLeft(market, garden)
  const held = heldSouvenirs(market, trips)
  const heldByKind = heldKinds(held)
  const items = shopItems(growth, [...gifts, ...events], bought)
  // 이번 주 특가 물건은 동료 금화 상점에서 할인가로 판다 — 가판대는 정가 물건만
  const onSale = new Set(weeklySale(weekOfDay(today)).map(entry => entry.id))
  const featured = dailyPick(items.filter(item => !onSale.has(item.id)), today)
  const ledger = ledgerFromRecords({ growth, bought, paid, care: careStore.log, careFolded: careStore.foldedCoins, home, garden, market, claims, today })
  const totals = ledgerTotals(ledger)
  // 저금 목표 후보: 아직 안 가진 가구 + 상점의 꾸미기. 값으로 작은·큰 칸이 갈려 같은 물건이 두 칸에 나오지 않는다
  const goalItems: GoalItem[] = [
    ...FURNITURE.filter(item => !home.owned.includes(item.id)).map(item => ({ id: item.id, name: item.name, price: item.price, kind: 'furniture' as const })),
    ...items.map(item => ({ id: item.id, name: NAME(item.id), price: item.price, kind: 'decor' as const })),
    // 배움 가게는 다음에 열 것만(순서대로 연다) — 금화가 많아도 늘 다음 목표가 남는다
    ...nextGoods(market).map(good => ({ id: good.id, name: good.name, price: good.price, kind: 'good' as const })),
  ]
  const perDay = economyProjection(LEARNER_PROFILES.typical, 1)
  const goalSlots = (['small', 'big'] as const).map(slot => {
    const chosen = goalItems.find(item => item.id === market.goals[slot]) ?? null
    return {
      slot, chosen,
      suggested: chosen ? null : recommendGoal(goalPool(goalItems, slot), balance),
      choices: goalChoices(goalItems, slot, balance, slot === 'small' ? 4 : 3),
    }
  })
  const mood = companionName ? giftMoodToday(market, companionName, today) : 0
  const order = owlOrder(today, held)
  const mainRecord = orderRecord(market, today, 'main')
  const easyRecord = orderRecord(market, today, 'easy')
  const easy = easyRecord ? null : easyOrder(today, left, held)
  const daysLeft = orderDaysLeft(order, today)
  const nextFurniture = FURNITURE.filter(item => !home.owned.includes(item.id)).sort((a, b) => a.price - b.price)[0] ?? FURNITURE[0]
  const decorArtId: DecorationId = featured?.id ?? items[0]?.id ?? 'star-lamp'
  const featuredSlot = featured ? goalSlotOf(goalPrice(featured.id) ?? featured.price) : 'small'

  /** 판매·납품 저장 — 보여 주는 금화는 지갑 수입(marketEarned)이 실제로 늘어난 만큼(늘지 않았으면 숫자를 보이지 않는다). 그 수를 돌려준다 */
  const earn = (next: MarketState): number => {
    if (next === market) return 0
    const gained = marketEarned(next, garden) - marketEarned(market, garden)
    saveMarket(next)
    if (gained > 0) setArc(prev => ({ n: (prev?.n ?? 0) + 1, amount: gained }))
    sfx('flip')
    return gained
  }
  /** 팔기 — 누른 카드 자리에서 그림이 지갑 쪽으로 날아가 사라지며 실제 받은 금화(+N)를 보인다 */
  const sell = (event: MouseEvent<HTMLButtonElement>, next: MarketState, art: ReactNode) => {
    const from = event.currentTarget.closest('.play-market-card')?.getBoundingClientRect()
    const hubTo = hubWallet ? document.querySelector(HUB_WALLET_SELECTOR)?.getBoundingClientRect() : undefined
    const gained = earn(next)
    if (next === market) return
    if (hubTo) {
      // 허브 머리 지갑까지 화면 좌표로 — 출발점을 못 재면 지갑 자리에서 제자리 페이드
      const hx = hubTo.left + hubTo.width / 2, hy = hubTo.top + hubTo.height / 2
      const x = from ? from.left + from.width / 2 : hx
      const y = from ? from.top + from.height / 2 : hy
      setFly(prev => ({ n: (prev?.n ?? 0) + 1, x, y, dx: hx - x, dy: hy - y, amount: gained, art, dest: 'hub' }))
      return
    }
    const box = rootRef.current?.getBoundingClientRect()
    const to = walletRef.current?.getBoundingClientRect()
    const x = from && box ? from.left - box.left + from.width / 2 : 0
    const y = from && box ? from.top - box.top + from.height / 2 : 0
    const dx = to && box ? to.left - box.left + to.width / 2 - x : 0
    const dy = to && box ? to.top - box.top + to.height / 2 - y : 0
    setFly(prev => ({ n: (prev?.n ?? 0) + 1, x, y, dx, dy, amount: gained, art, dest: 'local' }))
  }
  const gift = (seed: SeedId) => {
    if (!companionName) return
    const next = giftFlower(market, garden, seed, companionName, today)
    if (next === market) return
    saveMarket(next)
    setCheer(prev => ({ n: (prev?.n ?? 0) + 1, seed }))
    sfx('feed')
  }
  /** 정가로 사기 — 동료 금화 상점과 같은 보관함. 금화가 모자라면 아무것도 하지 않는다 */
  const purchase = (id: DecorationId, price: number) => {
    if (balance < price || bought.includes(id)) return
    buy(id)
    setGot(prev => ({ n: (prev?.n ?? 0) + 1, id }))
    sfx(`wear-${DECOR_BY_ID[id].tier}`)
  }
  /** 배움 가게 상품 열기 — 그 종류의 다음 상품이고 금화가 충분할 때만(buyGood 이 확인) */
  const purchaseGood = (good: MarketGood) => {
    const next = buyGood(market, good.id, balance)
    if (next === market) return
    saveMarket(next)
    setOpened(prev => ({ n: (prev?.n ?? 0) + 1, good }))
    sfx('open')
  }
  const checkDelivery = (target: OwlOrder) => (pick: OrderPick): OrderCheck => {
    const result = checkOrder(market, garden, trips, target, pick)
    if (result === 'ok') earn(deliverOrder(market, garden, trips, target, pick))
    return result
  }
  /** 다 모은 목표의 사기 — 꾸미기는 여기서 정가로(특가면 동료 상점), 가구는 집 상점에서 */
  const goalReady = (item: GoalItem): ReactNode => item.kind === 'good'
    ? <button type="button" className="play-market-btn play-market-btn-main" onClick={() => { const good = goodOf(item.id); if (good) purchaseGood(good) }}><ShoppingBag size={18} aria-hidden="true" /><span className="break-keep">지금 열기</span></button>
    : item.kind === 'furniture'
    ? <button type="button" className="play-market-btn play-market-btn-main" onClick={() => goTab('home')}><ShoppingBag size={18} aria-hidden="true" /><span className="break-keep">집 상점에서 사기</span></button>
    : onSale.has(item.id as DecorationId)
      ? <button type="button" className="play-market-btn" onClick={() => goTab('buddy')}><span className="break-keep">이번 주 특가 — 동료 상점에서 사기</span></button>
      : <button type="button" className="play-market-btn play-market-btn-main" onClick={() => purchase(item.id as DecorationId, item.price)}><ShoppingBag size={18} aria-hidden="true" /><span className="break-keep">지금 사기</span></button>
  const stock = SEEDS.filter(seed => left[seed.id] > 0)
  const shortcuts: { tab: ShopTab; title: string; sub: string; art: ReactNode }[] = [
    { tab: 'buddy', title: '동료 꾸미기 상점', sub: items.length ? `꾸미기 ${items.length}가지 · 이번 주 특가` : '꾸미기를 모두 모았어요', art: <DecorArt id={decorArtId} /> },
    // eslint-disable-next-line @next/next/no-img-element
    { tab: 'home', title: '집 가구 상점', sub: `가구 ${FURNITURE.filter(item => !home.owned.includes(item.id)).length}가지`, art: <img src={homeItemArt(nextFurniture.id)} alt="" aria-hidden="true" draggable={false} /> },
    // eslint-disable-next-line @next/next/no-img-element
    { tab: 'garden', title: '정원 씨앗 가게', sub: `씨앗 ${SEEDS.length}가지 · 금화 ${CHEAPEST_SEED}부터`, art: <img src="/kids/decor-flower-pot.webp" alt="" aria-hidden="true" draggable={false} /> },
  ]

  return <section ref={rootRef} className="play-market" aria-labelledby="play-market-title">
    <header className="play-market-head">
      <OwlKeeper thanks={arc?.n} />
      <div>
        <h3 id="play-market-title" className="break-keep">부엉이 장터</h3>
        <p key={arc?.n ?? 0} className="play-market-greet break-keep" data-thanks={arc ? true : undefined} aria-live="polite">{arc ? `고마워요! 금화 ${arc.amount}개 드릴게요.` : owlGreeting(hour)}</p>
      </div>
      {!hubWallet && <p ref={walletRef} className="play-market-wallet" aria-live="polite"><CoinMark size={26} /><b>{balance}</b><span className="sr-only">금화</span></p>}
      {arc && <span key={arc.n} className="play-market-arc" aria-hidden="true"><CoinMark size={20} /><b>+{arc.amount}</b></span>}
    </header>
    {fly && (() => {
      const flying = <span key={fly.n} className="play-market-fly" data-dest={fly.dest} aria-hidden="true"
        style={{ left: fly.x, top: fly.y, '--fly-x': `${fly.dx}px`, '--fly-y': `${fly.dy}px` } as CSSProperties}>
        <span className="play-market-fly-art">{fly.art}</span>
        {fly.amount > 0 && <b><CoinMark size={16} />+{fly.amount}</b>}
      </span>
      return fly.dest === 'hub' && typeof document !== 'undefined' ? createPortal(flying, document.body) : flying
    })()}

    <section className="play-market-orders" aria-labelledby="play-market-orders-title">
      <h4 id="play-market-orders-title" className="break-keep">부엉이 주문서</h4>
      <div className="play-market-orders-grid">
        <OwlOrderCard key={`main:${order.day}:${mainRecord ? 'done' : order.english}`} order={order} delivered={mainRecord ? orderFromRecord(mainRecord) : null} daysLeft={daysLeft}
          left={left} held={held} onCheck={checkDelivery(order)} />
        {easyRecord ? <OwlOrderCard key={`easy:${order.day}:done`} order={orderFromRecord(easyRecord) ?? order} delivered={orderFromRecord(easyRecord)} daysLeft={daysLeft}
          left={left} held={held} onCheck={() => 'done'} />
          : easy ? <OwlOrderCard key={`easy:${easy.day}:${easy.english}`} order={easy} delivered={null} daysLeft={daysLeft}
            left={left} held={held} onCheck={checkDelivery(easy)} />
            : <EasyOrderEmpty holding={stock.length > 0 || heldByKind.length > 0} />}
      </div>
    </section>

    <div className="play-market-stall">
      <h4 className="break-keep">오늘의 가판대</h4>
      {featured ? <div className="play-market-stall-item">
        <span className="play-market-stall-art"><DecorArt id={featured.id} /></span>
        <div className="play-market-stall-info">
          <b className="break-keep">{NAME(featured.id)}</b>
          <span className="play-market-price"><CoinMark size={18} />{featured.price}<span className="sr-only">금화</span></span>
        </div>
        <div className="play-market-stall-actions">
          <button type="button" className="play-market-btn play-market-btn-main" disabled={balance < featured.price} onClick={() => purchase(featured.id, featured.price)}
            aria-label={balance >= featured.price ? `${NAME(featured.id)} 금화 ${featured.price}개로 사기` : `${NAME(featured.id)} — 금화 ${featured.price - balance}개 더 모으면 살 수 있어요`}>
            <ShoppingBag size={20} aria-hidden="true" /><span className="break-keep">{balance >= featured.price ? '사기' : `${featured.price - balance}개 더`}</span>
          </button>
          <button type="button" className="play-market-btn" aria-pressed={market.goals[featuredSlot] === featured.id} onClick={() => saveMarket(setGoal(market, featured.id))}
            aria-label={`${NAME(featured.id)} ${featuredSlot === 'big' ? '큰' : '작은'} 목표로 ${market.goals[featuredSlot] === featured.id ? '풀기' : '정하기'}`}>
            <Pin size={18} aria-hidden="true" /><span className="break-keep">{market.goals[featuredSlot] === featured.id ? '목표 풀기' : '목표로'}</span>
          </button>
        </div>
      </div> : items.length
        // 남은 꾸미기가 모두 이번 주 특가면 가판대는 비지만 다 모은 것은 아니다 — 특가를 파는 동료 상점으로 안내
        ? <div className="play-market-stall-empty">
          <p className="play-market-note break-keep">남은 꾸미기는 모두 이번 주 특가예요. 동료 상점에서 살 수 있어요.</p>
          <button type="button" className="play-market-btn" onClick={() => goTab('buddy')}><span className="break-keep">동료 상점 가기</span></button>
        </div>
        : <p className="play-market-note break-keep">상점의 꾸미기를 모두 모았어요.</p>}
      {got && <p key={got.n} className="play-market-got break-keep" role="status">
        <span className="play-market-got-art"><DecorArt id={got.id} /></span>
        <span><b>{NAME(got.id)}</b> 샀어요! 동료 탭에서 달아 줄 수 있어요.</span>
      </p>}
    </div>

    <nav className="play-market-shops" aria-label="다른 상점 바로가기">
      {shortcuts.map(entry => <button key={entry.tab} type="button" className="play-market-shop" onClick={() => goTab(entry.tab)}>
        <span className="play-market-shop-art">{entry.art}</span>
        <b className="break-keep">{entry.title}</b>
        <small className="break-keep">{entry.sub}</small>
      </button>)}
    </nav>

    {stock.length || heldByKind.length ? <div className="play-market-sell">
      <h4 className="break-keep">팔기 · 선물하기</h4>
      <ul className="play-market-cards" aria-label="팔거나 선물할 것">
        {stock.map(seed => <li key={seed.id} className="play-market-card" data-kind="flower">
          <span className="play-market-card-art play-market-flower-pop" data-cheer={cheer?.seed === seed.id || undefined}><FlowerIcon seed={seed.id} size={52} /></span>
          <b className="play-market-card-name break-keep">{seed.flower}</b>
          <small className="play-market-card-count break-keep">{left[seed.id]}송이</small>
          <div className="play-market-card-actions">
            <button type="button" className="play-market-btn" onClick={event => sell(event, sellFlower(market, garden, seed.id), <FlowerIcon seed={seed.id} size={44} />)} aria-label={`${seed.flower} 한 송이 팔기 — 금화 ${flowerSellPrice(seed.id)}개`}>
              <span className="break-keep">팔기</span><span className="play-market-price"><CoinMark size={14} />{flowerSellPrice(seed.id)}</span>
            </button>
            {companionName && <button type="button" className="play-market-btn" onClick={() => gift(seed.id)} aria-label={`${companionName}에게 ${seed.flower} 선물하기`}>
              <Heart size={18} aria-hidden="true" /><span className="break-keep">선물</span>
            </button>}
          </div>
        </li>)}
        {heldByKind.map(kind => {
          const name = souvenirKind(kind.id)?.name ?? '기념품'
          return <li key={`s:${kind.id}`} className="play-market-card" data-kind="souvenir">
            <span className="play-market-card-art"><SouvenirArt id={kind.id} /></span>
            <b className="play-market-card-name break-keep">{name}</b>
            <small className="play-market-card-count break-keep">{kind.count}개</small>
            <div className="play-market-card-actions">
              <button type="button" className="play-market-btn" onClick={event => sell(event, sellSouvenir(market, trips, kind.first), <SouvenirArt id={kind.id} />)} aria-label={`${name} 하나 팔기 — 금화 ${SOUVENIR_PRICE}개`}>
                <span className="break-keep">팔기</span><span className="play-market-price"><CoinMark size={14} />{SOUVENIR_PRICE}</span>
              </button>
            </div>
          </li>
        })}
      </ul>
      {companionName && stock.length > 0 && <p className="play-market-note break-keep" aria-live="polite">
        {cheer ? `${iga(companionName)} 꽃을 받고 기뻐해요.` : `${companionName}에게 꽃을 주면 기분이 좋아져요.`} 오늘 받은 꽃 {mood}송이
      </p>}
    </div> : <div className="play-market-make">
      <h4 className="break-keep">팔 것 만들기</h4>
      <p className="play-market-note break-keep">꽃이나 기념품이 생기면 여기서 팔아요.</p>
      <div className="play-market-make-go">
        <button type="button" className="play-market-btn" onClick={() => goTab('garden')}><span className="break-keep">정원 가기</span></button>
        <button type="button" className="play-market-btn" onClick={() => goTab('trip')}><span className="break-keep">탐험 가기</span></button>
      </div>
    </div>}

    <LearnShop market={market} balance={balance} onBuy={purchaseGood} onGoal={good => saveMarket(setGoal(market, good.id))} />
    {opened && <p key={opened.n} className="play-market-got break-keep" role="status">
      <span className="play-market-got-art"><GoodIcon kind={opened.good.kind} size={26} /></span>
      <span><b>{opened.good.name}</b> 열었어요! 배움 가게에서 영어로 들어 봐요.</span>
    </p>}

    <section className="play-market-goals" aria-labelledby="play-market-goals-title">
      <div className="play-market-goals-head">
        <h4 id="play-market-goals-title" className="break-keep">저금 목표</h4>
        <p className="play-market-note break-keep">두 목표는 같은 지갑으로 모아요. 작은 것부터 사도 돼요.</p>
      </div>
      <div className="play-market-goals-grid">
        {goalSlots.map(entry => <GoalCard key={entry.slot} slot={entry.slot} chosen={entry.chosen} suggested={entry.suggested} choices={entry.choices}
          balance={balance} perDay={perDay} ready={goalReady} onPick={id => saveMarket(setGoal(market, id))} onClear={() => saveMarket(clearGoal(market, entry.slot))} />)}
      </div>
    </section>

    <div className="play-market-ledger">
      <h4 className="break-keep">금화 장부</h4>
      <LedgerHeadlineBox ledger={ledger} />
      <p className="play-market-sum break-keep" aria-label={`들어온 금화 ${totals.income}개 빼기 쓴 금화 ${totals.spend}개는 지금 금화 ${totals.balance}개`}>
        <span data-tone="in">들어온 <b>{totals.income}</b></span><span aria-hidden="true">−</span>
        <span data-tone="out">쓴 <b>{totals.spend}</b></span><span aria-hidden="true">=</span>
        <span data-tone="now"><CoinMark size={18} />지금 <b>{totals.balance}</b></span>
      </p>
      <div className="play-market-ledger-sides">
        <LedgerSide ledger={ledger} tone="in" />
        <LedgerSide ledger={ledger} tone="out" />
      </div>
      <p className="play-market-note break-keep">막대는 같은 칸 안에서만 비교해요. 날짜 기록이 없는 낱말·판매·보상은 아래 칸에 있어요.</p>
    </div>
  </section>
}
