// apps/web/src/components/kids/PlayWordFriends.tsx
// 61차 말벗(PLAY_WORD_FRIENDS_WORLD_DESIGN 「지금 하는 범위」) — PLAY_FRIENDS === '1' 일 때만 놓인다.
//  - FriendMeet: 레벨을 마쳐 새로 만난 말벗 한 명(홈을 열 때 한 번) · FriendsShelf: 홈에 사는 만난 말벗들(두 모습)
//  - KeeperScene: 승급 평가 앞 · 뒤의 등대지기 장면. 평가의 문항 · 채점 · 통과 기준 · 도움 규칙은 건드리지 않는다
// 그림 · 움직임은 임시다(섬 1 친구 원화 · 등대 불빛 그림을 돌려 쓴다). D2 · Codex 가 data-slot 자리에 새 그림 · 움직임을 넣는다.
// 아이 화면에는 한국어가 없다(단추 이름 · 읽어 주는 이름은 영어). 점수 · 횟수 · 읽은 양을 보이지 않는다.
'use client'
import dynamic from 'next/dynamic'
import { useEffect, useState, type ReactNode } from 'react'
import { deviceMemory } from '@/lib/play-device/hero-picks'
import { reducedMotion } from './papercut/PapercutRoot'
import type { Who } from './papercut/motion/grow/cast'
import { leadNow } from './papercut/motion/grow/growth'
import type { BuddyArt } from './papercut/motion/rig/buddy-rig'
import { FriendGoodsCorner } from './PlayFriendGoods'
import { readBooks } from '@/lib/play-world/friends/books'
import { friendSheetUrls } from '@/lib/play-world/motion/flip-assets'
import { FriendWarp, gestureOf, HeroFlip } from './PlayMotionFlip'
import { friendToMeet, keepGrown, markFriendSeen, seenFriends, type FriendView, type WordFriendsView } from '@/lib/play-world/friends/friends'

/** 임시 등대지기 그림(사람 얼굴 · 글자 없음) — D2 의 keeper 그림이 오면 이 한 줄만 바꾼다 */
export const KEEPER_IMAGE = '/kids/papercut/world/light.webp'

const cover = { position: 'fixed', inset: 0, zIndex: 70, display: 'grid', placeItems: 'center', gap: 24, alignContent: 'center', background: '#a9d9f5', padding: 16 } as const
const button = { minWidth: 120, minHeight: 56, fontSize: 22 } as const

/** 63차 3: 말벗의 그림 — Storage 에 올린 그 말벗의 판(a 처음 · b 자란)이 있으면 그것, 없으면 명단의 자리 그림 */
export const friendImage = (f: Pick<FriendView, 'name' | 'image' | 'look'>): string => friendSheetUrls(f.name)[f.look - 1] ?? f.image

/** 홈을 열 때 아직 보지 않은 새 말벗을 하나 띄운다. 닫으면 지금까지 만난 말벗을 모두 본 것으로 둔다(이 기기) */
/** 62차: 홈의 아이(FriendsShelf 가 이 기기의 자란 표를 읽을 때 쓴다) */
let shelfChild: string | null = null
export function useFriendMeet(childId: string | null, view: WordFriendsView | undefined) {
  shelfChild = childId
  const [meet, setMeet] = useState<FriendView | null>(null)
  useEffect(() => { setMeet(childId && view ? friendToMeet(keepGrown(view, deviceMemory(), childId), seenFriends(deviceMemory(), childId)) : null) }, [childId, view])
  return { meet, onEnd: () => { if (childId && view) for (const f of view.friends) markFriendSeen(deviceMemory(), childId, f.level); setMeet(null) } }
}

/** 62차: D2 의 「친구를 만나는 장면」(motion/cast/OneMoment FriendMoment). 풀숲에서 친구가 스스로 나와 인사한다 */
const FriendMoment = dynamic(() => import('./papercut/motion/cast/OneMoment').then(m => m.FriendMoment), { ssr: false })

/** 임시 친구 틀 — 명단의 정사각 그림(256px · 투명 바탕) 한 장을 통째로 세운다. D2 · Codex 의 친구 그림과 점(buddy-dots)이 오면 그것으로 바꾼다 */
export function placeholderBuddy(image: string, size = 256): BuddyArt {
  const n = 8
  return { sheet: image, size: [size, size], pins: { sole: [size / 2, size * 0.97], crown: [size / 2, size * 0.04] }, grid: [n, n], cells: '1'.repeat(n * n) }
}

/** 새 말벗을 만나는 장면(레벨을 마친 뒤 홈을 열 때 한 번). 건너뛰기 · 다음 단추는 장면 안에 있다. 그림이 서지 못하면 곧바로 닫힌다 */
export function FriendMeet({ friend, hero, onEnd }: { friend: FriendView; /** 지금 모습의 주인공. 없으면 장면이 읽는 지금의 앞장(leadNow) */ hero?: Who; onEnd: () => void }) {
  const [reduced] = useState(() => reducedMotion()), [who] = useState(() => hero ?? leadNow())
  return <div role="dialog" aria-modal="true" aria-label={`New friend ${friend.name}`} data-friend-meet={friend.level} data-look={friend.look} data-slot="friend-meet" style={{ position: 'fixed', inset: 0, zIndex: 70, background: '#a9d9f5' }}>
    <FriendMoment hero={who} friend={placeholderBuddy(friend.image) /* 63차 걷기: Storage 판은 여러 칸이라 8×8 틀에 넣으면 한 귀퉁이만 보인다 — 틀이 올 때까지 명단의 한 장 */} reduced={reduced} onEnd={onEnd} />
  </div>
}

/** 홈의 한 칸: 만난 말벗들. 자란 말벗(look 2)은 data-look 으로 구분한다(임시 그림은 두 모습이 같아 크기와 테두리로만 다르다) */
export function FriendsShelf({ view: given, onChangeHero, childId }: { view: WordFriendsView; onChangeHero?: () => void; /** 없으면 홈의 아이(useFriendMeet) */ childId?: string | null }) {
  // 62차: 한번 자란 말벗은 자란 모습 그대로(이 기기의 자란 표 · 명단 never_back)
  // 63차: 친구는 책을 마친 뒤에만 함께한다(책 표 · 이 기기). 아직이면 덧층(FriendGoodsCorner)의 책 표지로 보인다
  const [view, setView] = useState(given), [joined, setJoined] = useState<number[]>([]), [epoch, setEpoch] = useState(0), who = childId ?? shelfChild, [reduced] = useState(() => reducedMotion()), [hero] = useState(() => leadNow())
  useEffect(() => { setView(who ? keepGrown(given, deviceMemory(), who) : given) }, [given, who])
  useEffect(() => { setJoined(who ? readBooks(deviceMemory(), who).done : []) }, [who, epoch])
  const living = view.friends.filter(f => joined.includes(f.level))
  return <section aria-label="My friends" data-slot="friends-shelf" style={{ margin: '0 0 16px', display: 'grid', gap: 12 }}>
    <HeroFlip who={hero} mood="idle" size={120} reduced={reduced} />
    {living.length > 0 && <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexWrap: 'wrap', gap: 12 }}>
      {living.map(f => <li key={f.id} data-friend={f.level} data-look={f.look}>
        <span style={{ display: 'inline-block', borderRadius: 16, outline: f.look === 2 ? '4px solid #e9b949' : 'none' }}><FriendWarp image={friendImage(f)} name={f.name} gesture={gestureOf(f.level)} size={f.look === 2 ? 96 : 72} reduced={reduced} /></span>
      </li>)}
    </ul>}
    {who && <FriendGoodsCorner view={view} childId={who} onJoined={() => setEpoch(e => e + 1)} />}
    {onChangeHero && <button type="button" className="kids-button" style={{ ...button, justifySelf: 'start' }} aria-label="Change hero" onClick={onChangeHero}>Change hero</button>}
  </section>
}

/** 승급 평가를 등대지기 장면으로 감싼다: 앞 장면(시작 단추) → 평가(그대로) → 낸 뒤 장면(계속 단추). 평가에 넘기는 값은 하나도 바꾸지 않는다 */
export function KeeperScene({ children, submitted }: { children: ReactNode; /** 평가를 낸 뒤 참 */ submitted: boolean }) {
  const [started, setStarted] = useState(false), [after, setAfter] = useState(false), [reduced] = useState(() => reducedMotion()), [hero] = useState(() => leadNow())
  useEffect(() => { if (submitted) setAfter(true) }, [submitted])
  if (!started) return <div role="dialog" aria-modal="true" aria-label="Lighthouse keeper" data-keeper="before" data-slot="keeper-before" style={cover}>
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}><img src={KEEPER_IMAGE} alt="" width={280} height={280} style={{ width: 'min(55vw, 280px)', height: 'auto' }} /><HeroFlip who={hero} mood="greet" size={110} reduced={reduced} /></div>
    <button type="button" className="kids-button" style={button} onClick={() => setStarted(true)}>Start</button>
  </div>
  return <>
    {children}
    {after && <div role="dialog" aria-modal="true" aria-label="Lighthouse keeper" data-keeper="after" data-slot="keeper-after" style={cover}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}><img src={KEEPER_IMAGE} alt="" width={280} height={280} style={{ width: 'min(55vw, 280px)', height: 'auto' }} /><HeroFlip who={hero} mood="cheer" size={110} reduced={reduced} /></div>
      <button type="button" className="kids-button" style={button} onClick={() => setAfter(false)}>OK</button>
    </div>}
  </>
}
