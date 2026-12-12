// apps/web/src/components/kids/PlaySeasonTrack.tsx
'use client'
// 계절·명절 이벤트(성장 허브 「이벤트」 탭): 시즌 안에서 주마다 새 보상 길(5단 + 보너스 단)이 열리고,
// 지난 주에 닿았지만 못 받은 단은 시즌 안에서 언제든 받는다(소멸·벌칙 없음 · 뽑기·구매·유료 가속 없음).
// 1·2단은 그 주 실제 놀이 횟수, 3·4·5단은 그 주에 논 날 수로 열린다(lib/play-content/seasons.ts) — 여러 날에 나눠 오게 한다.
// 모은 시즌 도장은 도장 교환소에서 시즌 한정 칭호·액자·꾸미기로 바꾸고, 모은 수가 닿으면 시즌 끝 큰 선물을 받는다.
// 시즌 영어 미션(듣고 그림 고르기)은 연습이라 성장·금화에 넣지 않는다. 시각은 now 로 주입한다(없으면 처음 그릴 때 한 번 읽는다).
import { Award, Check, Headphones, Lock, RotateCcw, Stamp, Store, Trophy, Volume2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { DECORATIONS, decorationStates, type DecorationId, type DecorPlace } from '@/lib/play-content/decorations'
import type { PlayGrowth } from '@/lib/play-content/growth'
import {
  activeEvents, cleanShopLog, cleanWeekLog, eventDaysLeft, nextTierGap, nextWeekLog, practiceChoices, rewardLabel, SEASON_WORDS, seasonView, STAMP_NAME, STAMP_VALUE, stampShop, tierPhases,
  type SeasonEvent, type SeasonWeekView, type ShopOffer, type StampShop, type TrackReward, type TrackTierState, type WeekLog,
} from '@/lib/play-content/seasons'
import { josa } from '@/lib/play-content/josa'
import { sfx } from '@/lib/play-content/sfx'
import { PLAY_WORDS } from '@/lib/play-content/words'
import type { KidsWord } from './contracts'
import { KidsFigure } from './KidsFigure'
import { CoinMark, DecorArt, useGranted, useTrackClaims } from './PlayCompanions'
import { useKidsAudio } from './useKidsAudio'
import './play-season-track.css'

const DECOR_BY_ID = Object.fromEntries(DECORATIONS.map(item => [item.id, item])) as Record<DecorationId, (typeof DECORATIONS)[number]>
const decorName = (id: DecorationId) => DECOR_BY_ID[id]?.name ?? id
/** 받은 꾸미기를 어디서 쓰는지(동료 탭 안내와 같은 말) */
const USE_WHERE: Record<DecorPlace, string> = { wear: '동료 꾸미기에서 입혀 보세요', home: '동료의 집에 놓아 보세요', garden: '나의 정원에 놓아 보세요' }

/** 이 기기에 남기는 주별 실제 기록(지난 주 미수령 단을 시즌 안에서 지키는 데만 쓴다) */
function useWeekLog(childId: string | undefined, growth: PlayGrowth, now: Date): WeekLog {
  const [raw, setRaw] = useState('{}')
  useEffect(() => {
    if (!childId) return
    const key = `everyen-play-event-weeks:${childId}`
    let saved: WeekLog = {}
    try { saved = cleanWeekLog(JSON.parse(localStorage.getItem(key) ?? '{}')) } catch { /* 깨진 값 */ }
    const next = nextWeekLog(saved, growth, now)
    const text = JSON.stringify(next)
    if (next !== saved) { try { localStorage.setItem(key, text) } catch { /* 저장소 없음 */ } }
    setRaw(text)
  }, [childId, growth, now])
  return useMemo(() => { try { return cleanWeekLog(JSON.parse(raw)) } catch { return {} } }, [raw])
}

/** 도장 교환 기록(everyen-play-stamp-shop:<아이>) — 바꾼 것은 지워지지 않는다. 허브 서버 동기화가 같은 키를 맞춘다 */
const shopListeners = new Set<() => void>()
const shopCache = new Map<string, { raw: string | null; list: string[] }>()
const NO_SHOP: string[] = []
function readShop(childId: string | undefined): string[] {
  if (!childId) return NO_SHOP
  const key = `everyen-play-stamp-shop:${childId}`
  let raw: string | null = null
  try { raw = localStorage.getItem(key) } catch { /* 저장소 없음 */ }
  const hit = shopCache.get(key)
  if (hit && hit.raw === raw) return hit.list
  let list: string[] = []
  try { list = cleanShopLog(JSON.parse(raw ?? '[]')) } catch { /* 깨진 값 */ }
  shopCache.set(key, { raw, list })
  return list
}
function useStampShopLog(childId: string | undefined): [string[], (key: string) => void] {
  const list = useSyncExternalStore(listener => {
    shopListeners.add(listener)
    window.addEventListener('storage', listener)
    return () => { shopListeners.delete(listener); window.removeEventListener('storage', listener) }
  }, () => readShop(childId), () => NO_SHOP)
  const add = (key: string) => {
    if (!childId) return
    const now = readShop(childId)
    const next = cleanShopLog([...now, key])
    if (next.length === now.length) return
    try { localStorage.setItem(`everyen-play-stamp-shop:${childId}`, JSON.stringify(next)) } catch { /* 저장소 없음 */ }
    for (const listener of shopListeners) listener()
  }
  return [list, add]
}

/** 계절 입자(눈·꽃잎·단풍·물방울·별빛) — 자리·속도는 정해진 값(무작위 없음). 움직임 줄이기에서는 멈추고 은은한 페이드만 */
const PARTICLES = Array.from({ length: 16 }, (_, index) => ({
  x: (index * 37 + 11) % 100,
  y: (index * 53 + 17) % 230,
  delay: -((index * 1.7) % 14),
  duration: 11 + ((index * 7) % 8),
  size: 7 + ((index * 5) % 7),
  drift: (index % 2 ? 1 : -1) * (14 + ((index * 11) % 30)),
  spin: ((index % 3) - 1) * 220,
}))
function SeasonSky({ count = PARTICLES.length }: { count?: number }) {
  return <div className="play-st-sky" aria-hidden="true">
    {PARTICLES.slice(0, count).map((particle, index) => <i key={index} style={{
      '--x': `${particle.x}%`, '--y': `${particle.y}px`, '--delay': `${particle.delay}s`, '--dur': `${particle.duration}s`,
      '--size': `${particle.size}px`, '--drift': `${particle.drift}px`, '--spin': `${particle.spin}deg`,
    } as CSSProperties} />)}
  </div>
}

function RewardArt({ event, reward }: { event: SeasonEvent; reward: TrackReward }) {
  if (reward.kind === 'coins') return <CoinMark size={30} />
  if (reward.kind === 'decor') return <DecorArt id={reward.id} />
  return <span className="play-st-stamp" data-event={event.id} data-big={reward.big || undefined}>
    <Stamp size={reward.big ? 26 : 20} aria-hidden="true" />
    {reward.big && <em>×{STAMP_VALUE.big}</em>}
  </span>
}

/** 계절·명절 이벤트: 주간 보상 길 + 도장 교환소 + 시즌 영어 미션 */
export function SeasonQuest({ growth, childId, now }: { growth: PlayGrowth; childId?: string; now?: Date }) {
  const [owned, grantEvent] = useGranted(childId, 'events')
  const [gifts] = useGranted(childId, 'gifts')
  const [bought] = useGranted(childId, 'bought')
  const [track, claimTier] = useTrackClaims(childId)
  const [shopLog, addShop] = useStampShopLog(childId)
  const [today] = useState(() => now ?? new Date())
  const log = useWeekLog(childId, growth, today)
  const [picked, setPicked] = useState<Partial<Record<string, number>>>({})
  const [justGot, setJustGot] = useState<string | null>(null)
  const [shopNote, setShopNote] = useState<string | null>(null)
  const unlocked = useMemo(() => decorationStates(growth, [...gifts, ...owned, ...bought]).filter(state => state.unlocked).map(state => state.decoration.id), [growth, gifts, owned, bought])
  const events = activeEvents(growth, owned, today)
  if (!childId || events.length === 0) return null
  const take = (key: string, reward: TrackReward) => {
    claimTier(key, reward.kind === 'decor' ? reward.id : null)
    setJustGot(key)
    setShopNote(null)
    sfx(reward.kind === 'stamp' ? 'stamp' : 'gift')
  }
  const exchange = (offer: ShopOffer) => {
    // 꾸미기는 기존 이벤트 보관함으로 열어 동료 꾸미기·집·정원에서 그대로 쓴다
    if (offer.decor) grantEvent(offer.decor)
    addShop(offer.key)
    setJustGot(null)
    const item = offer.decor ? DECOR_BY_ID[offer.decor] : null
    setShopNote(offer.slot === 'grand'
      ? `시즌 끝 큰 선물을 받았어요! 칭호 「${offer.name}」${item ? ` · ${item.name} — ${USE_WHERE[item.place]}` : ''}`
      : item ? `${item.name}${josa(item.name, '을', '를')} 받았어요 — ${USE_WHERE[item.place]}`
        : offer.slot === 'frame' ? `${offer.name}${josa(offer.name, '으로', '로')} 이벤트 카드를 꾸몄어요` : `${offer.name.replace('칭호 ', '')} 칭호를 달았어요`)
    sfx('gift')
  }
  return <section className="play-season play-st" aria-labelledby="play-season-title">
    <h3 id="play-season-title" className="break-keep">이벤트 모험</h3>
    <ul className="play-st-events">
      {events.map(({ event }) => {
        const view = seasonView(event, growth, track, owned, log, today)
        if (!view) return null
        const { calendar, weeks, stamps } = view
        const shop = stampShop(event, calendar.year, stamps, shopLog, unlocked, decorName)
        const selected = weeks.find(week => week.week === (picked[event.id] ?? calendar.week)) ?? weeks[calendar.week - 1]
        const pastWaiting = weeks.filter(week => !week.current && week.open && week.waiting > 0)
        const left = eventDaysLeft(event, today)
        const pick = (week: number) => setPicked(current => ({ ...current, [event.id]: week }))
        return <li key={event.id} className="play-st-event" data-event={event.id} data-frame={shop.frame || undefined}>
          <SeasonSky count={10} />
          <div className="play-st-head">
            <SeasonSky count={12} />
            <span className="play-st-head-art" aria-hidden="true"><DecorArt id={event.item} /></span>
            <div className="play-st-head-text">
              <b className="break-keep">{event.name}</b>
              {shop.title && <span className="play-st-title-ribbon break-keep"><Award size={16} aria-hidden="true" /> {shop.title}</span>}
              <small className="break-keep">{calendar.week}주째 · 모두 {calendar.weeks}주 · 주마다 새 보상이 열려요</small>
              <span className="play-st-badges">
                {left > 0 && <span className="play-st-badge break-keep" data-tone="time">{left === 1 ? '오늘이 마지막 날이에요' : `${left}일 남았어요`}</span>}
                <span className="play-st-badge break-keep" data-tone="stamp"><Stamp size={14} aria-hidden="true" /> 모은 {STAMP_NAME[event.id]} 도장 {stamps}개</span>
              </span>
            </div>
          </div>
          {pastWaiting.length > 0 && selected.week !== pastWaiting[0].week && <button type="button" className="play-st-waiting break-keep" onClick={() => pick(pastWaiting[0].week)}>
            지난 주에 받을 보상이 {pastWaiting.reduce((sum, week) => sum + week.waiting, 0)}개 기다려요 · {pastWaiting[0].week}주 보기
          </button>}
          <div className="play-st-weeks" role="group" aria-label={`${event.name} 주 고르기`}>
            {weeks.map(week => <button key={week.week} type="button" aria-pressed={week.week === selected.week} data-current={week.current || undefined} data-waiting={week.waiting > 0 || undefined} onClick={() => pick(week.week)}
              aria-label={`${week.current ? '이번 주' : `${week.week}주`}${!week.open ? ', 다음 주에 열려요' : week.waiting > 0 ? `, 받을 보상 ${week.waiting}개` : ''}`}>
              <b>{week.current ? '이번 주' : `${week.week}주`}</b>
              <small aria-hidden="true">{weekChipNote(week)}</small>
            </button>)}
          </div>
          <div className="play-st-body">
            <WeekPanel event={event} week={selected} justGot={justGot} onTake={take} />
            <StampShopPanel event={event} shop={shop} onExchange={exchange} />
          </div>
          <SeasonWords event={event} />
        </li>
      })}
    </ul>
    {justGot && <p className="play-st-note break-keep" role="status">보상을 받았어요! 받은 것은 사라지지 않아요</p>}
    {shopNote && <p className="play-st-note break-keep" role="status">{shopNote}</p>}
  </section>
}

/** 주 칩 아래 줄: 다음 주 · 받을 수 · 다 받음 · 이번 주 진행 · 지난 주에 받은 수 */
function weekChipNote(week: SeasonWeekView): string {
  if (!week.open) return '다음 주'
  if (week.waiting > 0) return `받기 ${week.waiting}`
  const got = week.tiers.filter(tier => tier.claimed).length + (week.bonus.claimed ? 1 : 0)
  if (got === week.tiers.length + 1) return '다 받음'
  if (week.current) return got > 0 ? `${got}개 받음` : '진행 중'
  return got > 0 ? `${got}개 받음` : '지나간 주'
}

const unitWord = (unit: TrackTierState['unit'], at: number) => (unit === 'days' ? `${at}일` : `${at}번`)

function WeekPanel({ event, week, justGot, onTake }: { event: SeasonEvent; week: SeasonWeekView; justGot: string | null; onTake: (key: string, reward: TrackReward) => void }) {
  const counts = { plays: week.plays ?? 0, days: week.days ?? 0 }
  const phases = tierPhases(week.tiers)
  const past = week.open && !week.current
  const reached = week.tiers.filter(tier => tier.reached).length
  const dayTiers = week.tiers.filter(tier => tier.unit === 'days')
  const dayGoal = dayTiers.length > 0 ? dayTiers[dayTiers.length - 1].at : 0
  const gap = nextTierGap(week.tiers, counts)
  const gapText = !gap ? '끝 단까지 다 닿았어요!'
    : gap.unit === 'days' ? `${gap.left === 1 ? '하루' : `${gap.left}일`} 더 놀러 오면 ${gap.tier}단` : `${gap.left}번 더 놀면 ${gap.tier}단`
  const title = week.current ? '이번 주 보상 길' : week.open ? `${week.week}주 보상 길` : `${week.week}주 보상 길 미리 보기`
  const status = !week.open ? '다음 주 월요일에 열려요. 그 주에 논 날과 놀이 횟수로 단이 열려요'
    : week.plays === null ? '이 주의 놀이 기록이 이 기기에 없어요'
      : week.current ? `이번 주 ${counts.days}일 · ${counts.plays}번 놀았어요 · ${gapText}` : `그 주에 ${counts.days}일 · ${counts.plays}번 놀았어요 · 닿은 단은 지금 받을 수 있어요`
  const missionsLeft = week.missions.filter(mission => !mission.complete).length
  return <div className="play-st-week" data-open={week.open || undefined}>
    <p className="play-st-week-title break-keep"><b>{title}</b><span>{status}</span></p>
    {week.open && <div className="play-st-meter">
      <div className="play-st-bar" role="progressbar" aria-valuemin={0} aria-valuemax={week.tiers.length} aria-valuenow={reached} aria-label={`${title} ${week.tiers.length}단 중 ${reached}단 닿음`}>
        <i style={{ width: `${(reached / week.tiers.length) * 100}%` }} />
      </div>
      {dayGoal > 0 && <span className="play-st-days break-keep" role="img" aria-label={`논 날 ${Math.min(counts.days, dayGoal)}/${dayGoal}일`}>
        <span aria-hidden="true">논 날</span>
        {Array.from({ length: dayGoal }, (_, index) => <i key={index} aria-hidden="true" data-on={index < counts.days || undefined} />)}
      </span>}
    </div>}
    <ol className="play-st-tiers">
      {week.tiers.map((tier, index) => {
        const phase = week.open ? phases[index] : 'locked'
        const label = rewardLabel(event, tier.reward, decorName)
        const ready = week.open && tier.reached && !tier.claimed
        const left = tier.at - (tier.unit === 'days' ? counts.days : counts.plays)
        return <li key={tier.tier} data-phase={phase} data-kind={tier.reward.kind} data-unit={tier.unit}>
          <span className="play-st-node" aria-hidden="true"><RewardArt event={event} reward={tier.reward} /></span>
          <span className="play-st-tier-text">
            <b className="play-st-name break-keep">{label}</b>
            <small className="play-st-at break-keep">{unitWord(tier.unit, tier.at)} 놀기</small>
          </span>
          {tier.claimed
            ? <span className="play-st-got" data-pop={justGot === tier.key || undefined}><Check size={16} aria-hidden="true" /> 받음</span>
            : ready
              ? <button type="button" className="play-st-take" onClick={() => onTake(tier.key, tier.reward)} aria-label={`${week.current ? '이번 주' : `${week.week}주`} ${tier.tier}단 ${label} 받기`}>받기</button>
              : <span className="play-st-wait break-keep" data-next={phase === 'next' && week.current ? true : undefined}>
                {phase === 'next' && week.current ? `${unitWord(tier.unit, left)} 더` : past ? '지나간 단' : <><Lock size={14} aria-hidden="true" /><span className="play-st-sr">잠김</span></>}
              </span>}
        </li>
      })}
    </ol>
    <div className="play-st-bonus" data-ready={(week.open && week.bonus.reached && !week.bonus.claimed) || undefined} data-claimed={week.bonus.claimed || undefined}>
      <span className="play-st-node" aria-hidden="true"><RewardArt event={event} reward={week.bonus.reward} /></span>
      <span className="play-st-bonus-text break-keep">
        <b>보너스 단 · {rewardLabel(event, week.bonus.reward, decorName)}</b>
        <small>{!week.open ? '그 주 미션 셋을 다 하면 열려요' : week.bonus.reached ? '미션 셋을 다 했어요' : week.current ? `미션 셋을 다 하면 열려요 · ${missionsLeft}개 남음` : '그 주 미션 셋을 다 하지 못했어요'}</small>
      </span>
      {week.bonus.claimed
        ? <span className="play-st-got" data-pop={justGot === week.bonus.key || undefined}><Check size={16} aria-hidden="true" /> 받음</span>
        : week.open && week.bonus.reached
          ? <button type="button" className="play-st-take" onClick={() => onTake(week.bonus.key, week.bonus.reward)} aria-label={`${week.current ? '이번 주' : `${week.week}주`} 보너스 단 ${rewardLabel(event, week.bonus.reward, decorName)} 받기`}>받기</button>
          : <span className="play-st-wait"><Lock size={14} aria-hidden="true" /><span className="play-st-sr">잠김</span></span>}
    </div>
    {week.current && <ul className="play-st-missions" aria-label={`${event.name} 이번 주 미션`}>
      {week.missions.map(mission => <li key={mission.id} data-done={mission.complete || undefined}>
        <span className="play-st-check" aria-hidden="true">{mission.complete && <Check size={16} />}</span>
        <span className="break-keep">{mission.label}</span>
        <small className="break-keep">{mission.complete ? '완료' : `${mission.done}/${mission.goal}`}</small>
      </li>)}
    </ul>}
  </div>
}

const SLOT_NOTE: Record<'title' | 'frame', string> = { title: '이벤트 이름 아래에 칭호 띠가 생겨요', frame: '이 이벤트 카드에 시즌 액자 테두리를 둘러요' }

function OfferArt({ event, offer }: { event: SeasonEvent; offer: ShopOffer }) {
  if (offer.decor) return <DecorArt id={offer.decor} />
  if (offer.slot === 'title') return <span className="play-st-shop-icon" data-slot="title"><Award size={28} aria-hidden="true" /></span>
  if (offer.slot === 'frame') return <span className="play-st-frame-swatch" data-event={event.id} />
  return <span className="play-st-shop-icon" data-slot="grand"><Trophy size={30} aria-hidden="true" /></span>
}

/** 도장 교환소: 시즌 도장을 정해진 가격으로 바꾼다(두 번 눌러 확인 — 실수로 쓰지 않게). 시즌 끝 큰 선물은 모은 수로 받는다 */
function StampShopPanel({ event, shop, onExchange }: { event: SeasonEvent; shop: StampShop; onExchange: (offer: ShopOffer) => void }) {
  const [confirm, setConfirm] = useState<string | null>(null)
  const stamp = STAMP_NAME[event.id]
  const titleId = `play-st-shop-${event.id}`
  const { grand } = shop
  const grandItem = grand.decor ? DECOR_BY_ID[grand.decor] : null
  return <section className="play-st-shop" aria-labelledby={titleId}>
    <p className="play-st-shop-head break-keep" id={titleId}>
      <Store size={20} aria-hidden="true" /><b>{stamp} 도장 교환소</b>
      <small>쓸 수 있는 도장 <strong>{shop.balance}개</strong> · 모은 도장 {shop.collected}개 · 큰 도장은 {STAMP_VALUE.big}개로 세요</small>
    </p>
    <ul className="play-st-shop-items">
      {shop.offers.map(offer => {
        const item = offer.decor ? DECOR_BY_ID[offer.decor] : null
        const soldOut = offer.slot === 'decor' && !offer.decor
        const note = item ? USE_WHERE[item.place] : soldOut ? '꾸미기 후보를 이미 다 가졌어요' : SLOT_NOTE[offer.slot as 'title' | 'frame']
        return <li key={offer.slot} data-slot={offer.slot} data-owned={offer.owned || undefined} data-ready={offer.ready || undefined}>
          <span className="play-st-shop-art" aria-hidden="true"><OfferArt event={event} offer={offer} /></span>
          <span className="play-st-shop-text">
            <b className="break-keep">{offer.name}</b>
            <small className="break-keep">{note}</small>
            <span className="play-st-price break-keep"><Stamp size={14} aria-hidden="true" /> 도장 {offer.price}개</span>
          </span>
          <span className="play-st-shop-act">
            {offer.owned
              ? <span className="play-st-got"><Check size={16} aria-hidden="true" /> 바꿨어요</span>
              : soldOut
                ? <span className="play-st-wait break-keep">다 가졌어요</span>
                : offer.ready
                  ? confirm === offer.key
                    ? <>
                      <button type="button" className="play-st-take" onClick={() => { setConfirm(null); onExchange(offer) }} aria-label={`도장 ${offer.price}개를 써서 ${offer.name} 바꾸기`}>바꾸기</button>
                      <button type="button" className="play-st-cancel" onClick={() => setConfirm(null)}>그만</button>
                    </>
                    : <button type="button" className="play-st-swap break-keep" onClick={() => setConfirm(offer.key)} aria-label={`${offer.name} 도장 ${offer.price}개로 바꾸기`}>도장 {offer.price}개로 바꾸기</button>
                  : <span className="play-st-wait break-keep">{offer.need}개 더 모으면</span>}
          </span>
          {confirm === offer.key && !offer.owned && <small className="play-st-confirm break-keep" role="status">도장 {offer.price}개를 써요. 바꾼 것은 사라지지 않아요</small>}
        </li>
      })}
    </ul>
    <div className="play-st-grand" data-ready={grand.ready || undefined} data-owned={grand.owned || undefined}>
      <span className="play-st-shop-art" aria-hidden="true"><OfferArt event={event} offer={grand} /></span>
      <span className="play-st-shop-text">
        <b className="break-keep">시즌 끝 큰 선물</b>
        <span className="play-st-grand-prize break-keep">칭호 「{grand.name}」{grandItem ? ` + ${grandItem.name}` : ''}</span>
        <small className="break-keep">{stamp} 도장을 {grand.price}개 모으면 받아요 · 바꿔 써도 모은 수는 줄지 않아요</small>
        <span className="play-st-bar" role="progressbar" aria-valuemin={0} aria-valuemax={grand.price} aria-valuenow={Math.min(shop.collected, grand.price)} aria-label={`시즌 끝 큰 선물 ${Math.min(shop.collected, grand.price)}/${grand.price}개`}>
          <i style={{ width: `${Math.min(1, shop.collected / Math.max(1, grand.price)) * 100}%` }} />
        </span>
      </span>
      <span className="play-st-shop-act">
        {grand.owned
          ? <span className="play-st-got"><Check size={16} aria-hidden="true" /> 받음</span>
          : grand.ready
            ? <button type="button" className="play-st-take" onClick={() => onExchange(grand)} aria-label={`시즌 끝 큰 선물 ${grand.name} 받기`}>받기</button>
            : <span className="play-st-wait break-keep">{grand.need}개 더</span>}
      </span>
    </div>
  </section>
}

/** 시즌 영어 미션: 시즌 낱말 3개를 하나씩 듣고 그림을 고른다(연습 — 기록·금화에 넣지 않는다) */
function SeasonWords({ event }: { event: SeasonEvent }) {
  const words = useMemo(() => SEASON_WORDS[event.id].map(word => PLAY_WORDS[word]).filter((word): word is KidsWord => Boolean(word?.picture)), [event.id])
  const audio = useKidsAudio()
  const [step, setStep] = useState<number | null>(null)
  const [miss, setMiss] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])
  if (words.length < 3) return null
  const target = step !== null && step < words.length ? words[step] : null
  const titleId = `play-st-words-${event.id}`
  const start = () => { setStep(0); setMiss(null); void audio.play(words[0].audio) }
  const pick = (word: KidsWord) => {
    if (!target || step === null) return
    if (word.word !== target.word) { setMiss(word.word); sfx('retry'); return }
    sfx('correct')
    setMiss(null)
    const next = step + 1
    setStep(next)
    if (next < words.length) {
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => { void audio.play(words[next].audio) }, 650)
    }
  }
  return <section className="play-st-words" aria-labelledby={titleId}>
    <p className="play-st-words-head break-keep" id={titleId}><Headphones size={20} aria-hidden="true" /><b>시즌 영어 미션</b><small>낱말 3개를 듣고 그림을 골라요 · 연습이라 기록에 넣지 않아요</small></p>
    {step === null && <button type="button" className="play-st-primary break-keep" onClick={start}><Volume2 size={20} aria-hidden="true" /> 듣고 시작하기</button>}
    {target && step !== null && <>
      <p className="play-st-words-step break-keep" role="status">{step + 1} / {words.length} · {miss ? '다시 들어 볼까요? 다른 그림이에요' : '소리를 듣고 맞는 그림을 골라요'}</p>
      <div className="play-st-words-tools">
        <button type="button" className="play-st-replay break-keep" onClick={() => { void audio.play(target.audio) }}><Volume2 size={20} aria-hidden="true" /> 다시 듣기</button>
        {audio.failed && <span className="play-st-words-fail break-keep">소리가 나지 않았어요. 다시 듣기를 눌러 주세요</span>}
      </div>
      <div className="play-st-choices" role="group" aria-label="그림 고르기">
        {practiceChoices(words, step).map(word => <button key={word.word} type="button" data-miss={miss === word.word || undefined} onClick={() => pick(word)} aria-label={word.ko}>
          <KidsFigure word={word} size={92} />
        </button>)}
      </div>
    </>}
    {step !== null && step >= words.length && <div className="play-st-words-done" role="status">
      <p className="break-keep"><Check size={18} aria-hidden="true" /> 다 들었어요! 오늘 만난 시즌 낱말</p>
      <ul>{words.map(word => <li key={word.word}><KidsFigure word={word} size={56} /><b lang="en">{word.word}</b><small className="break-keep">{word.ko}</small></li>)}</ul>
      <button type="button" className="play-st-replay break-keep" onClick={start}><RotateCcw size={18} aria-hidden="true" /> 한 번 더</button>
    </div>}
  </section>
}
