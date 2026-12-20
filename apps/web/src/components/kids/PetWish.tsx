// apps/web/src/components/kids/PetWish.tsx
'use client'
// 「오늘의 부탁」 — 하루 한 번 동료가 영어로 원하는 것을 말한다. 처음에는 「듣기」 버튼만 보이고 영어 글자는 숨긴다(듣기 과제).
// 한 번 들으면 고를 카드가 열리고, 아이가 고르면(틀려도) 영어 글자를 보여 준다. 맞는 간식·장난감을 「이거예요!」로 고르면
// 동료가 특별 반응(전용 모션·고마움 한 마디·하트)을 한다. 금화를 쓰지 않고, 틀려도 잃는 것 없이 다시 듣는다.
// 성장·숙달·기분·금화에 산입하지 않는다. 들었는지·들어줬는지만 everyen-play-wish:<아이> 에 남긴다(hub-sync 가 기기 사이를 맞춘다).
// 규칙: lib/play-content/pet-wish.ts
import { Check, Ear, Gift, Heart, Volume2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { CARE_ITEMS, type CareId } from '@/lib/play-content/pet-care'
import type { CompanionId } from '@/lib/play-content/companions'
import { cleanWishLog, hasWishMark, isWished, markWish, wishChoices, wishFor, type PetWish, type WishMark } from '@/lib/play-content/pet-wish'
import { sfx } from '@/lib/play-content/sfx'
import { speakEnglish } from '@/lib/play-content/speak'
import './play-pet-play.css'

/** 들어줬을 때 반응(모션·하트) 길이 */
export const WISH_JOY_MS = 2_000

const wishKey = (childId: string) => `everyen-play-wish:${childId}`

function readLog(childId: string): string[] {
  try { return cleanWishLog(JSON.parse(localStorage.getItem(wishKey(childId)) ?? '[]')) } catch { return [] }
}

export interface PetWishState {
  wish: PetWish | null
  choices: CareId[]
  /** 저장값을 읽었는지 */
  loaded: boolean
  heard: boolean
  done: boolean
  /** 들어준 직후 반응 차례(없으면 null) */
  joy: number | null
  markHeard: () => void
  /** 부탁한 것을 받았다 — 이미 들어줬으면 아무것도 하지 않고 false */
  grant: () => boolean
}

/** 오늘 이 동료의 부탁 상태. day 는 일 번호(부르는 쪽이 정한다) */
export function usePetWish(childId: string | undefined, companionId: CompanionId | null, day: number): PetWishState {
  const [log, setLog] = useState<string[]>([])
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    setLoaded(false)
    if (!childId) return
    setLog(readLog(childId))
    setLoaded(true)
  }, [childId])
  const [joy, setJoy] = useState<number | null>(null)
  useEffect(() => {
    if (joy === null) return
    const timer = setTimeout(() => setJoy(null), WISH_JOY_MS)
    return () => clearTimeout(timer)
  }, [joy])
  const wish = companionId ? wishFor(day, companionId) : null
  const done = !!companionId && hasWishMark(log, day, companionId, 'done')
  const heard = !!companionId && hasWishMark(log, day, companionId, 'heard')
  const save = (mark: WishMark) => {
    if (!childId || !companionId) return
    // 다른 기기에서 맞춰 온 값이 있을 수 있어 저장소의 최신 값 위에 더한다
    const next = markWish(readLog(childId), day, companionId, mark)
    try { localStorage.setItem(wishKey(childId), JSON.stringify(next)) } catch { /* 저장소 없음 — 화면 상태만 */ }
    setLog(next)
  }
  return {
    wish,
    choices: companionId ? wishChoices(day, companionId) : [],
    loaded,
    heard,
    done,
    joy,
    markHeard: () => { if (!heard) save('heard') },
    grant: () => {
      if (!wish || done) return false
      save('done')
      setJoy(prev => (prev ?? 0) + 1)
      speakEnglish(wish.thanks.en)
      sfx('correct')
      return true
    },
  }
}

/** 받침에 맞춘 조사(이/가) — 한글이 아니면 받침 없음으로 본다 */
function subject(word: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00
  return `${word}${code >= 0 && code <= 11171 && code % 28 ? '이' : '가'}`
}

/** 보이는 글은 영어, 화면 읽기는 한국어 — 섬 1~3 아이 화면 언어 규칙(가로 패드) */
const EnKo = ({ en, ko }: { en: React.ReactNode; ko: React.ReactNode }) => <><span lang="en" aria-hidden="true">{en}</span><span className="kids-sr">{ko}</span></>

/** 오늘의 부탁 카드 — 먼저 듣고(영어 글자 숨김), 고른 뒤에 글자를 본다 */
export function PetWishCard({ state, petName, petArt, color }: { state: PetWishState; petName: string; petArt: string; color: string }) {
  const { wish, choices, heard, done, joy } = state
  const [missed, setMissed] = useState<CareId[]>([])
  if (!wish) return null
  // 영어 글자는 고른 뒤(틀렸거나 들어줬을 때)에만 — 먼저 보이면 듣지 않고 읽어서 고른다
  const shown = done || missed.length > 0
  const listen = (slow: boolean) => { speakEnglish(wish.en, slow ? 0.7 : 0.85); state.markHeard() }
  const pick = (id: CareId) => {
    if (done || !heard) return
    if (isWished(wish, id)) { setMissed([]); state.grant() }
    else { setMissed(prev => prev.includes(id) ? prev : [...prev, id]); sfx('retry') }
  }
  const nameOf = (id: CareId) => CARE_ITEMS.find(item => item.id === id)!.name
  return <section className="play-wish" aria-labelledby="play-wish-title" data-done={done || undefined} data-heard={heard || undefined} style={{ '--cp-color': color } as React.CSSProperties}>
    <h4 id="play-wish-title" className="break-keep"><Gift size={20} aria-hidden="true" /> <EnKo en="Today’s wish" ko="오늘의 부탁" /></h4>
    <div className="play-wish-talk">
      <span className="play-wish-pet" data-joy={joy ?? undefined} aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={`img-${joy ?? 0}`} src={petArt} alt="" draggable={false} />
        {joy !== null && <span key={`hearts-${joy}`} className="play-wish-hearts">{Array.from({ length: 6 }, (_, index) => <Heart key={index} size={18} style={{ '--wh-a': `${index * 60}deg`, '--wh-d': `${index * 60}ms` } as React.CSSProperties} />)}</span>}
      </span>
      <p className="play-wish-bubble" role="status" aria-live="polite">
        {joy !== null
          ? <span key={`thanks-${joy}`} className="play-wish-line"><b lang="en">{wish.thanks.en}</b><small className="kids-sr">{wish.thanks.ko}</small></span>
          : shown
            ? <span className="play-wish-line"><b lang="en">{wish.en}</b>{done && <small className="kids-sr">{wish.ko}</small>}</span>
            : <span className="play-wish-line play-wish-hidden"><span className="play-wish-wave" aria-hidden="true"><i /><i /><i /><i /></span><small className="break-keep">{heard ? <EnKo en="What did your buddy want?" ko="무엇을 원했는지 떠올리며 골라요" /> : <EnKo en="Your buddy is asking in English" ko={`${subject(petName)} 영어로 부탁하고 있어요`} />}</small></span>}
      </p>
      <button type="button" className="play-wish-replay break-keep" data-first={!heard || undefined} onClick={() => listen(false)} aria-label={heard ? `${petName}의 부탁 다시 듣기` : `${petName}의 부탁 듣기`}>
        {heard ? <Volume2 size={20} aria-hidden="true" /> : <Ear size={22} aria-hidden="true" />}<span lang="en" aria-hidden="true">{heard ? 'Again' : 'Listen'}</span>
      </button>
    </div>
    {done
      ? <p className="play-wish-done break-keep"><Check size={18} aria-hidden="true" /> <EnKo en="Wish done! Another one tomorrow." ko={`오늘 부탁을 들어줬어요! 내일 ${subject(petName)} 또 부탁할 거예요.`} /></p>
      : <>
          <p className="play-wish-how break-keep" aria-live="polite">{missed.length > 0
            ? <button type="button" className="play-wish-again break-keep" onClick={() => listen(true)}><Volume2 size={18} aria-hidden="true" /><EnKo en="Listen again" ko="다시 들어 봐요" /></button>
            : heard
              ? <EnKo en="Listen and pick. It’s free — no coins." ko={`${subject(petName)} 무엇을 원하는지 듣고 골라요. 고르기만 하면 돼요 — 금화는 쓰지 않아요.`} />
              : <EnKo en="Tap Listen first. It’s free — no coins." ko={`「듣기」를 눌러 ${petName}의 부탁을 먼저 들어 봐요. 금화는 쓰지 않아요.`} />}</p>
          <ul className="play-wish-choices">
            {choices.map(id => <li key={id}>
              <button type="button" disabled={!heard} data-missed={missed.includes(id) || undefined} onClick={() => pick(id)} aria-label={heard ? `${nameOf(id)} — 이거예요!` : `${nameOf(id)} — 먼저 부탁을 들어요`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/kids/care-${id}.webp`} alt="" aria-hidden="true" draggable={false} />
                <b className="break-keep" lang="en" aria-hidden="true">This one!</b>
              </button>
            </li>)}
          </ul>
        </>}
  </section>
}
