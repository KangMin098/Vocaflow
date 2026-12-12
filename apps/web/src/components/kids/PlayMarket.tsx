// apps/web/src/components/kids/PlayMarket.tsx
'use client'
// 장터(한 곳 상점): 부엉이 주문서(영어 주문 듣고 납품) · 오늘의 가판대(바로 사기) · 동료·집·정원 상점 바로가기 ·
// 꽃·기념품 팔기와 선물 · 찜 · 꿈의 목표 · 금화 장부(들어온 합 − 쓴 합 = 지금 금화).
// 규칙은 lib/play-content/market.ts(순수 함수). 판 금화·주문서 금화는 지갑의 수입 marketEarned 로 더해진다(PlayCompanions useOtherSpent 에서 뺀다).
// 가판대 구매는 동료 금화 상점과 같은 보관함(everyen-play-bought)에 정가로 기록한다 — 낸 값 기록이 없으면 지갑이 정가로 센다.
import { iga } from '@/lib/play-content/josa'
import { Check, Heart, Pin, ShoppingBag, Volume2 } from 'lucide-react'
import { useState, useSyncExternalStore, type ReactNode } from 'react'
import { DECORATIONS, type DecorationId } from '@/lib/play-content/decorations'
import type { PlayGrowth } from '@/lib/play-content/growth'
import { economyProjection, LEARNER_PROFILES, shopItems } from '@/lib/play-content/coins'
import { FURNITURE, homeItemArt } from '@/lib/play-content/home'
import { cleanCare, type CareRecord } from '@/lib/play-content/pet-care'
import { cleanTrackClaims } from '@/lib/play-content/seasons'
import { CHEAPEST_SEED, flowerSellPrice, SEEDS, seedOf, type SeedId } from '@/lib/play-content/garden'
import { cleanTrip, EMPTY_TRIP, SOUVENIR_PRICE, type TripState } from '@/lib/play-content/expedition'
import { cleanPaid, weeklySale, weekOfDay } from '@/lib/play-content/shop-rotation'
import { checkOrder, daysToGoal, deliverOrder, dreamCandidates, GROWTH_TAB_EVENT, ledgerFromRecords, ledgerSide, ledgerSum, ledgerTotals, orderDone, owlGreeting, owlOrder, recommendDream, setDream, type CoinLedger, type DreamItem, type OrderCheck, type OwlOrder, type ShopTab } from '@/lib/play-content/market'
import { dailyPick, flowersLeft, giftFlower, giftMoodToday, sellFlower, sellSouvenir, setWish, souvenirsLeft, wishProgress, type MarketState } from '@/lib/play-content/market'
import { dayNumber } from '@/lib/play-content/pet-care'
import { sfx } from '@/lib/play-content/sfx'
import { speakEnglish } from '@/lib/play-content/speak'
import { CoinMark, DecorArt, useGarden, useGranted, useHome, useMarket, useWallet } from './PlayCompanions'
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
const NO_CARE: CareRecord[] = []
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

/** 꿈의 목표 진행 고리 */
function DreamRing({ ratio, label }: { ratio: number; label: string }) {
  const r = 30
  const c = 2 * Math.PI * r
  return <svg className="play-market-ring" viewBox="0 0 76 76" role="img" aria-label={label}>
    <circle cx="38" cy="38" r={r} fill="none" stroke="#efe3cc" strokeWidth="9" />
    <circle className="play-market-ring-fill" cx="38" cy="38" r={r} fill="none" stroke="#e0a526" strokeWidth="9" strokeLinecap="round"
      strokeDasharray={c} strokeDashoffset={c * (1 - ratio)} transform="rotate(-90 38 38)" />
    <text x="38" y="43" textAnchor="middle" fontSize="15" fontWeight="700" fill="#3b2a1c">{Math.round(ratio * 100)}%</text>
  </svg>
}

/** 장터 주인 — 동그란 부엉이(원작 캐릭터, SVG) */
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

/** 부엉이 주문서: 영어 주문을 듣고·읽고 꽃(종류 + 수) 또는 기념품을 골라 납품한다. 틀려도 잃는 것 없이 다시 고른다 */
function OwlOrderCard({ order, market, left, souvenirs, souvenirName, onCheck }: {
  order: OwlOrder; market: MarketState; left: Record<SeedId, number>; souvenirs: number[]; souvenirName: (n: number) => string
  onCheck: (pick: { seed: SeedId; count: number } | { souvenir: number }) => OrderCheck
}) {
  const [seed, setSeed] = useState<SeedId | null>(null)
  const [count, setCount] = useState<number | null>(null)
  const [souvenir, setSouvenir] = useState<number | null>(null)
  const [feedback, setFeedback] = useState<{ n: number; result: OrderCheck } | null>(null)
  const done = orderDone(market, order.day)
  const listen = () => { speakEnglish(order.english); sfx('tap') }
  const ready = order.kind === 'flower' ? seed !== null && count !== null : souvenir !== null
  const submit = () => {
    if (!ready) return
    const result = onCheck(order.kind === 'flower' ? { seed: seed!, count: count! } : { souvenir: souvenir! })
    setFeedback(prev => ({ n: (prev?.n ?? 0) + 1, result }))
    if (result !== 'ok') sfx('retry')
  }
  return <div className="play-market-order" data-done={done || undefined}>
    <div className="play-market-order-head">
      <h4 className="break-keep">부엉이 주문서</h4>
      <span className="play-market-order-reward break-keep"><CoinMark size={16} /><b>+{order.reward}</b><span className="sr-only">금화</span></span>
    </div>
    <div className="play-market-order-say">
      <button type="button" className="play-market-btn play-market-listen" onClick={listen} aria-label={`주문 영어로 듣기: ${order.english}`}>
        <Volume2 size={22} aria-hidden="true" />
      </button>
      <p className="play-market-order-en" lang="en">{order.english}</p>
    </div>
    {done ? <p className="play-market-order-done break-keep" role="status"><Check size={20} aria-hidden="true" /><span><b>납품 완료!</b> {order.korean} 내일 새 주문서가 와요.</span></p> : <>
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
      </> : souvenirs.length ? <ul className="play-market-chips" aria-label="기념품 고르기">
        {souvenirs.map(n => <li key={n}>
          <button type="button" className="play-market-pick" aria-pressed={souvenir === n} onClick={() => { setSouvenir(n); setFeedback(null); sfx('tap') }}>
            <span className="break-keep">{souvenirName(n)}</span>
          </button>
        </li>)}
      </ul> : <p className="play-market-note break-keep">가진 기념품이 없어요. 탐험에서 가져오면 납품할 수 있어요.</p>}
      <div className="play-market-order-actions">
        <button type="button" className="play-market-btn play-market-btn-main" disabled={!ready} onClick={submit}>
          <span className="break-keep">납품하기</span>
        </button>
        {feedback && feedback.result !== 'ok' && feedback.result !== 'done' && <p key={feedback.n} className="play-market-order-try break-keep" role="status">{ORDER_FEEDBACK[feedback.result]}</p>}
        {feedback?.result === 'not-enough' && <button type="button" className="play-market-btn" onClick={() => goTab(order.kind === 'flower' ? 'garden' : 'trip')}>
          <span className="break-keep">{order.kind === 'flower' ? '정원에서 기르기' : '탐험 가기'}</span>
        </button>}
        {order.kind === 'souvenir' && !souvenirs.length && <button type="button" className="play-market-btn" onClick={() => goTab('trip')}><span className="break-keep">탐험 가기</span></button>}
      </div>
    </>}
  </div>
}

/** 장터 패널: growth 로 지갑·상점을 계산하고, childId 로 저장소를 고르고, companionName 에게 꽃을 선물한다 */
export function PlayMarket({ growth, childId, companionName }: { growth: PlayGrowth; childId?: string; companionName?: string }) {
  const [market, saveMarket] = useMarket(childId)
  const [garden] = useGarden(childId)
  const trips = useTrips(childId)
  const balance = useWallet(growth, childId)
  const [gifts] = useGranted(childId)
  const [events] = useGranted(childId, 'events')
  const [bought, buy] = useGranted(childId, 'bought')
  const [today] = useState(() => dayNumber(new Date()))
  const [arc, setArc] = useState<{ n: number; amount: number } | null>(null)
  const [cheer, setCheer] = useState<{ n: number; seed: SeedId } | null>(null)
  const [got, setGot] = useState<{ n: number; id: DecorationId } | null>(null)
  const [hour] = useState(() => new Date().getHours())
  const [home] = useHome(childId)
  const care = useStored(childId ? `everyen-play-care:${childId}` : null, cleanCare, NO_CARE)
  const paid = useStored(childId ? `everyen-play-paid:${childId}` : null, cleanPaid, NO_PAID)
  const claims = useStored(childId ? `everyen-play-events:${childId}` : null, cleanClaims, NO_CLAIMS)
  if (!childId) return null

  const left = flowersLeft(market, garden)
  const souvenirs = souvenirsLeft(market, trips)
  const albumByN = new Map(trips.album.map(card => [card.n, card]))
  const souvenirName = (n: number) => albumByN.get(n)?.souvenir ?? '기념품'
  const items = shopItems(growth, [...gifts, ...events], bought)
  // 이번 주 특가 물건은 동료 금화 상점에서 할인가로 판다 — 가판대는 정가 물건만
  const onSale = new Set(weeklySale(weekOfDay(today)).map(entry => entry.id))
  const featured = dailyPick(items.filter(item => !onSale.has(item.id)), today)
  const wishItem = market.wish ? items.find(item => item.id === market.wish) ?? null : null
  const wish = wishItem ? wishProgress(wishItem.price, balance) : null
  const ledger = ledgerFromRecords({ growth, bought, paid, care, home, garden, market, claims, today })
  const totals = ledgerTotals(ledger)
  const dreamPool: DreamItem[] = [
    ...FURNITURE.filter(item => !home.owned.includes(item.id)).map(item => ({ id: item.id, name: item.name, price: item.price, kind: 'furniture' as const })),
    ...items.map(item => ({ id: item.id, name: NAME(item.id), price: item.price, kind: 'decor' as const })),
  ]
  const dreams = dreamCandidates(dreamPool)
  const chosen = [...dreams, ...dreamPool].find(item => item.id === market.dream) ?? null
  const suggested = chosen ? null : recommendDream(dreamPool, balance)
  const dream = chosen ?? suggested
  const dreamKnown = [...dreams.map(entry => entry.id), ...(suggested ? [suggested.id] : [])]
  const perDay = economyProjection(LEARNER_PROFILES.typical, 1)
  const dreamDays = dream ? daysToGoal(dream.price, balance, perDay) : null
  const dreamRatio = dream ? Math.min(1, balance / dream.price) : 0
  const mood = companionName ? giftMoodToday(market, companionName, today) : 0
  const order = owlOrder(today)
  const nextFurniture = FURNITURE.filter(item => !home.owned.includes(item.id)).sort((a, b) => a.price - b.price)[0] ?? FURNITURE[0]
  const decorArtId: DecorationId = featured?.id ?? items[0]?.id ?? 'star-lamp'

  const earn = (next: MarketState, amount: number) => {
    if (next === market) return
    saveMarket(next)
    setArc(prev => ({ n: (prev?.n ?? 0) + 1, amount }))
    sfx('flip')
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
  const checkDelivery = (pick: { seed: SeedId; count: number } | { souvenir: number }): OrderCheck => {
    const result = checkOrder(market, garden, trips, order, pick)
    if (result === 'ok') earn(deliverOrder(market, garden, trips, order, pick), order.reward)
    return result
  }
  const stock = SEEDS.filter(seed => left[seed.id] > 0)
  const shortcuts: { tab: ShopTab; title: string; sub: string; art: ReactNode }[] = [
    { tab: 'buddy', title: '동료 꾸미기 상점', sub: items.length ? `꾸미기 ${items.length}가지 · 이번 주 특가` : '꾸미기를 모두 모았어요', art: <DecorArt id={decorArtId} /> },
    // eslint-disable-next-line @next/next/no-img-element
    { tab: 'home', title: '집 가구 상점', sub: `가구 ${FURNITURE.filter(item => !home.owned.includes(item.id)).length}가지`, art: <img src={homeItemArt(nextFurniture.id)} alt="" aria-hidden="true" draggable={false} /> },
    // eslint-disable-next-line @next/next/no-img-element
    { tab: 'garden', title: '정원 씨앗 가게', sub: `씨앗 ${SEEDS.length}가지 · 금화 ${CHEAPEST_SEED}부터`, art: <img src="/kids/decor-flower-pot.webp" alt="" aria-hidden="true" draggable={false} /> },
  ]

  return <section className="play-market" aria-labelledby="play-market-title">
    <header className="play-market-head">
      <OwlKeeper thanks={arc?.n} />
      <div>
        <h3 id="play-market-title" className="break-keep">부엉이 장터</h3>
        <p key={arc?.n ?? 0} className="play-market-greet break-keep" data-thanks={arc ? true : undefined} aria-live="polite">{arc ? `고마워요! 금화 ${arc.amount}개 드릴게요.` : owlGreeting(hour)}</p>
      </div>
      <p className="play-market-wallet" aria-live="polite"><CoinMark size={26} /><b>{balance}</b><span className="sr-only">금화</span></p>
      {arc && <span key={arc.n} className="play-market-arc" aria-hidden="true"><CoinMark size={20} /><b>+{arc.amount}</b></span>}
    </header>

    <OwlOrderCard key={order.day} order={order} market={market} left={left} souvenirs={souvenirs} souvenirName={souvenirName} onCheck={checkDelivery} />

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
          <button type="button" className="play-market-btn" aria-pressed={market.wish === featured.id} onClick={() => saveMarket(setWish(market, featured.id))}>
            <Pin size={18} aria-hidden="true" /><span className="break-keep">{market.wish === featured.id ? '찜 풀기' : '찜'}</span>
          </button>
        </div>
      </div> : <p className="play-market-note break-keep">오늘 가판대 물건을 모두 모았어요.</p>}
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

    {stock.length || souvenirs.length ? <div className="play-market-sell">
      <h4 className="break-keep">팔기 · 선물하기</h4>
      <ul className="play-market-list">
        {stock.map(seed => <li key={seed.id} className="play-market-row">
          <span className="play-market-flower-pop" data-cheer={cheer?.seed === seed.id || undefined}><FlowerIcon seed={seed.id} size={30} /></span>
          <span className="play-market-row-name break-keep">{seed.flower} {left[seed.id]}송이</span>
          <button type="button" className="play-market-btn" onClick={() => earn(sellFlower(market, garden, seed.id), flowerSellPrice(seed.id))} aria-label={`${seed.flower} 한 송이 팔기 — 금화 ${flowerSellPrice(seed.id)}개`}>
            <span className="break-keep">팔기</span><span className="play-market-price"><CoinMark size={14} />{flowerSellPrice(seed.id)}</span>
          </button>
          {companionName && <button type="button" className="play-market-btn" onClick={() => gift(seed.id)} aria-label={`${companionName}에게 ${seed.flower} 선물하기`}>
            <Heart size={18} aria-hidden="true" /><span className="break-keep">선물</span>
          </button>}
        </li>)}
        {souvenirs.map(n => <li key={`s${n}`} className="play-market-row">
          <span className="play-market-row-name break-keep">{souvenirName(n)}</span>
          <button type="button" className="play-market-btn" onClick={() => earn(sellSouvenir(market, trips, n), SOUVENIR_PRICE)} aria-label={`${souvenirName(n)} 팔기 — 금화 ${SOUVENIR_PRICE}개`}>
            <span className="break-keep">팔기</span><span className="play-market-price"><CoinMark size={14} />{SOUVENIR_PRICE}</span>
          </button>
        </li>)}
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

    <div className="play-market-goals">
      <div className="play-market-wish">
        <h4 className="break-keep">찜한 물건</h4>
        {wishItem && wish ? <>
          <div className="play-market-wish-item">
            <span className="play-market-wish-art"><DecorArt id={wishItem.id} /></span>
            <p className="break-keep"><b>{NAME(wishItem.id)}</b> <span className="play-market-price"><CoinMark size={14} />{wish.price}</span></p>
          </div>
          <div className="play-market-bar" role="progressbar" aria-valuemin={0} aria-valuemax={wish.price} aria-valuenow={Math.min(wish.have, wish.price)} aria-label={`${NAME(wishItem.id)} 모으기`}>
            <i style={{ transform: `scaleX(${wish.ratio})` }} />
          </div>
          {wish.ready
            ? onSale.has(wishItem.id)
              ? <button type="button" className="play-market-btn" onClick={() => goTab('buddy')}><span className="break-keep">이번 주 특가 — 동료 상점에서 사기</span></button>
              : <button type="button" className="play-market-btn play-market-btn-main" onClick={() => purchase(wishItem.id, wishItem.price)}><ShoppingBag size={18} aria-hidden="true" /><span className="break-keep">지금 사기</span></button>
            : <p className="play-market-note break-keep">금화 {wish.left}개 더 모으면 돼요.</p>}
        </> : <p className="play-market-note break-keep">갖고 싶은 것을 하나 찜해요.</p>}
        {items.length > 0 && <ul className="play-market-chips" aria-label="찜할 물건 고르기 — 하나만">
          {items.map(item => <li key={item.id}>
            <button type="button" className="play-market-btn" aria-pressed={market.wish === item.id} onClick={() => saveMarket(setWish(market, item.id))}>
              {market.wish === item.id && <Pin size={16} aria-hidden="true" />}<span className="break-keep">{NAME(item.id)}</span>
            </button>
          </li>)}
        </ul>}
      </div>

      <div className="play-market-dream">
        <h4 className="break-keep">꿈의 목표</h4>
        {suggested && <p className="play-market-suggest break-keep"><b>부엉이 추천</b> 조금만 더 모으면 살 수 있어요.</p>}
        {dream ? <div className="play-market-dream-body">
          <DreamRing ratio={dreamRatio} label={`${dream.name} 모으기 ${Math.round(dreamRatio * 100)}퍼센트`} />
          <div>
            <p className="break-keep"><b>{dream.name}</b> <span className="play-market-price"><CoinMark size={14} />{dream.price}</span></p>
            <div className="play-market-save" role="progressbar" aria-valuemin={0} aria-valuemax={dream.price} aria-valuenow={Math.min(balance, dream.price)} aria-label={`${dream.name} 저금통`}>
              <span className="play-market-bar" aria-hidden="true"><i style={{ transform: `scaleX(${dreamRatio})` }} /></span>
              <span className="play-market-save-text break-keep" data-ready={dreamRatio >= 1 || undefined}>{dreamRatio >= 1 ? '살 수 있어요' : `${Math.min(balance, dream.price)} / ${dream.price}`}</span>
            </div>
            <p className="play-market-note break-keep">{dreamDays === 0 ? '벌써 다 모았어요!' : dreamDays === null ? '놀이를 하면 금화가 모여요.' : `하루 금화 ${perDay}개쯤이면 약 ${dreamDays}일`}</p>
            {suggested && <button type="button" className="play-market-btn play-market-btn-main" onClick={() => saveMarket(setDream(market, suggested.id, dreamKnown))}>
              <span className="break-keep">이걸로 정하기</span>
            </button>}
          </div>
        </div> : <p className="play-market-note break-keep">제일 갖고 싶은 큰 물건을 하나 골라요.</p>}
        {dreams.length > 0 && <ul className="play-market-chips">
          {dreams.map(item => <li key={item.id}>
            <button type="button" className="play-market-btn" aria-pressed={market.dream === item.id} onClick={() => saveMarket(setDream(market, item.id, dreamKnown))}>
              <span className="break-keep">{item.name}</span><span className="play-market-price"><CoinMark size={14} />{item.price}</span>
            </button>
          </li>)}
        </ul>}
      </div>
    </div>

    <div className="play-market-ledger">
      <h4 className="break-keep">금화 장부</h4>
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
