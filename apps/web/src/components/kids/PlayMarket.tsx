// apps/web/src/components/kids/PlayMarket.tsx
'use client'
// 장터: 꽃·기념품을 팔아 금화를 벌고, 동료에게 꽃을 선물하고, 갖고 싶은 것을 찜해 모으고, 부엉이 주인의 오늘의 가판대를 본다.
// 규칙은 lib/play-content/market.ts(순수 함수). 판 금화는 지갑의 수입 marketEarned 로 더해진다(PlayCompanions useOtherSpent 에서 뺀다).
import { Heart, Pin } from 'lucide-react'
import { useState, useSyncExternalStore } from 'react'
import { DECORATIONS, type DecorationId } from '@/lib/play-content/decorations'
import type { PlayGrowth } from '@/lib/play-content/growth'
import { COIN_RULES, decorSpent, economyProjection, LEARNER_PROFILES, shopItems } from '@/lib/play-content/coins'
import { FURNITURE, homeSpent } from '@/lib/play-content/home'
import { CARE_ITEMS, cleanCare, type CareRecord } from '@/lib/play-content/pet-care'
import { cleanTrackClaims, trackCoins } from '@/lib/play-content/seasons'
import { flowerSellPrice, gardenSpent, SEEDS, type SeedId } from '@/lib/play-content/garden'
import { cleanTrip, EMPTY_TRIP, SOUVENIR_PRICE, type TripState } from '@/lib/play-content/expedition'
import { coinLedger, daysToGoal, dreamCandidates, ledgerSide, ledgerSum, marketEarned, owlGreeting, recommendDream, setDream, weekStartOf, type CoinLedger, type DreamItem } from '@/lib/play-content/market'
import { dailyPick, flowersLeft, giftFlower, giftMoodToday, sellFlower, sellSouvenir, setWish, souvenirsLeft, wishProgress, type MarketState } from '@/lib/play-content/market'
import { dayNumber } from '@/lib/play-content/pet-care'
import { sfx } from '@/lib/play-content/sfx'
import { CoinMark, useGarden, useGranted, useHome, useMarket, useWallet } from './PlayCompanions'
import './play-market.css'

const NAME = Object.fromEntries(DECORATIONS.map(item => [item.id, item.name])) as Record<DecorationId, string>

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

/* 돌봄·특가·보상 길 기록은 읽기만 한다(쓰기는 PlayCompanions 소유) — 장부 계산용 */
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
function cleanPaid(value: unknown): Partial<Record<DecorationId, number>> {
  if (!value || typeof value !== 'object') return NO_PAID
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).filter(([, v]) => typeof v === 'number' && Number.isFinite(v) && v >= 0)) as Partial<Record<DecorationId, number>>
}
function cleanClaims(value: unknown): string[] {
  return Array.isArray(value) ? cleanTrackClaims(value) : NO_CLAIMS
}
function useStored<T>(key: string | null, clean: (value: unknown) => T, empty: T): T {
  return useSyncExternalStore(subscribeStorage, () => readJson(key, clean, empty), () => empty)
}

/** 장부 한 편 — 들어온 금화(초록) 또는 쓴 금화(주황). 막대는 이 편·이 기준 안에서만 길이를 비교한다 */
function LedgerSide({ ledger, tone }: { ledger: CoinLedger; tone: 'in' | 'out' }) {
  const title = tone === 'in' ? '들어온 금화' : '쓴 금화'
  const sign = tone === 'in' ? '+' : '-'
  const groups = [
    { scope: 'week' as const, label: '이번 주 (월요일부터)' },
    { scope: 'total' as const, label: '지금까지 모두' },
  ].map(group => ({ ...group, lines: ledgerSide(ledger, tone, group.scope) })).filter(group => group.lines.length > 0)
  return <section className="play-market-ledger-side" data-tone={tone} aria-label={title}>
    <h5 className="break-keep">{title}</h5>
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

/** 장터 패널: growth 로 지갑·상점을 계산하고, childId 로 저장소를 고르고, companionName 에게 꽃을 선물한다 */
export function PlayMarket({ growth, childId, companionName }: { growth: PlayGrowth; childId?: string; companionName?: string }) {
  const [market, saveMarket] = useMarket(childId)
  const [garden] = useGarden(childId)
  const trips = useTrips(childId)
  const balance = useWallet(growth, childId)
  const [gifts] = useGranted(childId)
  const [events] = useGranted(childId, 'events')
  const [bought] = useGranted(childId, 'bought')
  const [today] = useState(() => dayNumber(new Date()))
  const [arc, setArc] = useState<{ n: number; amount: number } | null>(null)
  const [cheer, setCheer] = useState<{ n: number; seed: SeedId } | null>(null)
  const [hour] = useState(() => new Date().getHours())
  const [home] = useHome(childId)
  const care = useStored(childId ? `everyen-play-care:${childId}` : null, cleanCare, NO_CARE)
  const paid = useStored(childId ? `everyen-play-paid:${childId}` : null, cleanPaid, NO_PAID)
  const claims = useStored(childId ? `everyen-play-events:${childId}` : null, cleanClaims, NO_CLAIMS)
  if (!childId) return null

  const left = flowersLeft(market, garden)
  const souvenirs = souvenirsLeft(market, trips)
  const albumByN = new Map(trips.album.map(card => [card.n, card]))
  const items = shopItems(growth, [...gifts, ...events], bought)
  const featured = dailyPick(items, today)
  const wishItem = market.wish ? items.find(item => item.id === market.wish) ?? null : null
  const wish = wishItem ? wishProgress(wishItem.price, balance) : null
  const ledger = coinLedger({
    playsWeek: growth.skills.listen.week + growth.skills.speak.week + growth.skills.read.week + growth.skills.write.week,
    daysWeek: growth.daysThisWeek,
    wordsTotal: growth.words.known,
    marketTotal: marketEarned(market, garden),
    eventTotal: trackCoins(claims),
    care: care.map(record => ({ day: record.day, price: CARE_ITEMS.find(item => item.id === record.item)?.price ?? 0 })),
    weekStart: weekStartOf(today),
    decorTotal: decorSpent(bought, paid),
    homeTotal: homeSpent(home),
    gardenTotal: gardenSpent(garden),
  }, COIN_RULES)
  const dreamPool: DreamItem[] = [
    ...FURNITURE.filter(item => !home.owned.includes(item.id)).map(item => ({ id: item.id, name: item.name, price: item.price, kind: 'furniture' as const })),
    ...items.map(item => ({ id: item.id, name: NAME[item.id], price: item.price, kind: 'decor' as const })),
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
  const stock = SEEDS.filter(seed => left[seed.id] > 0)

  return <section className="play-market" aria-labelledby="play-market-title">
    <header className="play-market-head">
      <OwlKeeper thanks={arc?.n} />
      <div>
        <h3 id="play-market-title" className="break-keep">부엉이 장터</h3>
        <p key={arc?.n ?? 0} className="play-market-greet break-keep" data-thanks={arc ? true : undefined} aria-live="polite">{arc ? `고마워요! 금화 ${arc.amount}개 드릴게요.` : owlGreeting(hour)}</p>
        <p className="play-market-wallet break-keep" aria-live="polite"><CoinMark size={20} /><b>{balance}</b><span className="sr-only">금화</span></p>
      </div>
      {arc && <span key={arc.n} className="play-market-arc" aria-hidden="true"><CoinMark size={20} /><b>+{arc.amount}</b></span>}
    </header>

    {featured && <div className="play-market-stall">
      <p className="break-keep"><b>오늘의 가판대</b> 부엉이가 골라 둔 물건이에요</p>
      <div className="play-market-row">
        <span className="break-keep">{NAME[featured.id]}</span>
        <span className="play-market-price"><CoinMark size={14} />{featured.price}</span>
        <button type="button" className="play-market-btn" aria-pressed={market.wish === featured.id} onClick={() => saveMarket(setWish(market, featured.id))}>
          <Pin size={18} aria-hidden="true" /><span className="break-keep">{market.wish === featured.id ? '찜 풀기' : '찜하기'}</span>
        </button>
      </div>
    </div>}

    <div className="play-market-wish">
      <h4 className="break-keep">찜한 물건 하나</h4>
      {wishItem && wish ? <>
        <p className="break-keep">{NAME[wishItem.id]} <span className="play-market-price"><CoinMark size={14} />{wish.price}</span></p>
        <div className="play-market-bar" role="progressbar" aria-valuemin={0} aria-valuemax={wish.price} aria-valuenow={Math.min(wish.have, wish.price)} aria-label={`${NAME[wishItem.id]} 모으기`}>
          <i style={{ transform: `scaleX(${wish.ratio})` }} />
        </div>
        <p className="play-market-note break-keep">{wish.ready ? '다 모았어요! 상점에서 살 수 있어요.' : `금화 ${wish.left}개 얼마 남았어요.`}</p>
      </> : <p className="play-market-note break-keep">상점 물건을 하나 찜하면 얼마나 모았는지 보여 줘요.</p>}
      {items.length > 0 && <p className="play-market-note break-keep">찜은 하나만 할 수 있어요. 다른 것을 고르면 바뀌어요.</p>}
      {items.length > 0 && <ul className="play-market-chips" aria-label="찜할 물건 고르기">
        {items.map(item => <li key={item.id}>
          <button type="button" className="play-market-btn" aria-pressed={market.wish === item.id} onClick={() => saveMarket(setWish(market, item.id))}>
            {market.wish === item.id && <Pin size={16} aria-hidden="true" />}<span className="break-keep">{NAME[item.id]}</span>
          </button>
        </li>)}
      </ul>}
    </div>

    <div className="play-market-dream">
      <h4 className="break-keep">꿈의 목표</h4>
      {suggested && <p className="play-market-suggest break-keep"><b>부엉이 추천</b> 조금만 더 모으면 살 수 있는 물건이에요.</p>}
      {dream ? <div className="play-market-dream-body">
        <DreamRing ratio={dreamRatio} label={`${dream.name} 모으기 ${Math.round(dreamRatio * 100)}퍼센트`} />
        <div>
          <p className="break-keep"><b>{dream.name}</b> <span className="play-market-price"><CoinMark size={14} />{dream.price}</span></p>
          <div className="play-market-save" role="progressbar" aria-valuemin={0} aria-valuemax={dream.price} aria-valuenow={Math.min(balance, dream.price)} aria-label={`${dream.name} 저금통`}>
            <span className="play-market-bar" aria-hidden="true"><i style={{ transform: `scaleX(${dreamRatio})` }} /></span>
            <span className="play-market-save-text break-keep" data-ready={dreamRatio >= 1 || undefined}>{dreamRatio >= 1 ? '살 수 있어요' : `${Math.min(balance, dream.price)} / ${dream.price}`}</span>
          </div>
          <p className="play-market-note break-keep">{dreamDays === 0 ? '벌써 다 모았어요! 사러 가 볼까요?' : dreamDays === null ? '놀이를 하면 금화가 모여요.' : `이 속도면 약 ${dreamDays}일`}</p>
          <p className="play-market-note break-keep">보통 하루 놀이로 금화 {perDay}개쯤 모여요.</p>
          {suggested && <button type="button" className="play-market-btn play-market-btn-main" onClick={() => saveMarket(setDream(market, suggested.id, dreamKnown))}>
            <span className="break-keep">이걸로 정하기</span>
          </button>}
        </div>
      </div> : <p className="play-market-note break-keep">제일 갖고 싶은 큰 물건을 하나 골라 봐요.</p>}
      {dreams.length > 0 && <ul className="play-market-chips">
        {dreams.map(item => <li key={item.id}>
          <button type="button" className="play-market-btn" aria-pressed={market.dream === item.id} onClick={() => saveMarket(setDream(market, item.id, dreamKnown))}>
            <span className="break-keep">{item.name}</span><span className="play-market-price"><CoinMark size={14} />{item.price}</span>
          </button>
        </li>)}
      </ul>}
    </div>

    <div className="play-market-ledger">
      <h4 className="break-keep">금화 장부</h4>
      <div className="play-market-ledger-sides">
        <LedgerSide ledger={ledger} tone="in" />
        <LedgerSide ledger={ledger} tone="out" />
      </div>
      <p className="play-market-note break-keep">막대는 같은 칸 안에서만 길이를 비교해요. 언제 생겼는지 기록이 없는 것은 「지금까지 모두」에 있어요.</p>
    </div>

    {!stock.length && !souvenirs.length ? <div className="play-market-make">
      <h4 className="break-keep">팔 것 만들기</h4>
      <p className="play-market-note break-keep">정원에서 꽃을 거두거나 탐험에서 기념품을 가져오면 여기서 팔 수 있어요. 엽서는 앨범에 그대로 남아요.</p>
    </div> : <>
    <div className="play-market-sell">
      <h4 className="break-keep">꽃 팔기 · 선물하기</h4>
      {stock.length ? <ul className="play-market-list">
        {stock.map(seed => <li key={seed.id} className="play-market-row">
          <i className="play-market-flower" style={{ background: seed.color }} data-cheer={cheer?.seed === seed.id || undefined} aria-hidden="true" />
          <span className="break-keep">{seed.flower} {left[seed.id]}송이</span>
          <button type="button" className="play-market-btn" onClick={() => earn(sellFlower(market, garden, seed.id), flowerSellPrice(seed.id))} aria-label={`${seed.flower} 한 송이 팔기 — 금화 ${flowerSellPrice(seed.id)}개`}>
            <span className="break-keep">팔기</span><span className="play-market-price"><CoinMark size={14} />{flowerSellPrice(seed.id)}</span>
          </button>
          {companionName && <button type="button" className="play-market-btn" onClick={() => gift(seed.id)} aria-label={`${companionName}에게 ${seed.flower} 선물하기`}>
            <Heart size={18} aria-hidden="true" /><span className="break-keep">선물</span>
          </button>}
        </li>)}
      </ul> : <p className="play-market-hint break-keep"><b>다음에 할 일</b> 정원에서 꽃 기르기 — 씨앗을 심고 꽃을 거두면 여기서 팔거나 선물할 수 있어요.</p>}
      {companionName && <p className="play-market-note break-keep" aria-live="polite">
        {cheer ? `${companionName}이(가) 꽃을 받고 기뻐해요.` : `${companionName}에게 꽃을 주면 기분이 좋아져요.`} 오늘 받은 꽃 {mood}송이
      </p>}
    </div>

    <div className="play-market-sell">
      <h4 className="break-keep">기념품 팔기</h4>
      {souvenirs.length ? <ul className="play-market-list">
        {souvenirs.map(n => <li key={n} className="play-market-row">
          <span className="break-keep">{albumByN.get(n)?.souvenir ?? '기념품'}</span>
          <button type="button" className="play-market-btn" onClick={() => earn(sellSouvenir(market, trips, n), SOUVENIR_PRICE)} aria-label={`${albumByN.get(n)?.souvenir ?? '기념품'} 팔기 — 금화 ${SOUVENIR_PRICE}개`}>
            <span className="break-keep">팔기</span><span className="play-market-price"><CoinMark size={14} />{SOUVENIR_PRICE}</span>
          </button>
        </li>)}
      </ul> : <p className="play-market-hint break-keep"><b>다음에 할 일</b> 탐험 떠나기 — 돌아오면 기념품을 팔 수 있어요. 엽서는 앨범에 그대로 남아요.</p>}
    </div>
    </>}
  </section>
}
