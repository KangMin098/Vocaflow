// apps/web/src/components/kids/PlayFriendsBook.tsx
'use client'
// 섬 친구 도감 — 레벨 승급을 통과하면 그 레벨의 섬 친구를 만난다(얻은 친구는 승급 영수증에서 계산, 저장하지 않음).
// 아직 만나지 않은 친구는 실루엣, 원화·레벨이 아직 없는 섬은 빈 알 자리로만 보인다.
import { useState } from 'react'
import { Lock, PawPrint } from 'lucide-react'
import { earnedFriendIds, FRIEND_ISLANDS, FRIENDS_PER_ISLAND, ISLAND_FRIENDS } from '@/app/kids/_data/island-friends'
import type { PlayAssessmentReceipt } from '@/app/kids/_data/expansion'
import './play-friends.css'

const ISLAND_NAMES: Record<(typeof FRIEND_ISLANDS)[number], string> = { 'sound-island': '소리 섬', 'letter-island': '글자 섬', 'phonics-island': '파닉스 섬', 'word-island': '낱말 섬', 'sentence-island': '문장 섬', 'story-island': '이야기 섬' }

export function PlayFriendsBook({ assessments }: { assessments: readonly PlayAssessmentReceipt[] }) {
  const earned = earnedFriendIds(assessments)
  const [missingArt, setMissingArt] = useState<ReadonlySet<string>>(new Set())
  const [focus, setFocus] = useState<string | null>(null)
  const selected = ISLAND_FRIENDS.find(friend => friend.id === focus && earned.has(friend.id))
  return <div className="play-friends">
    <p className="play-friends-count" aria-live="polite"><PawPrint size={30} aria-hidden="true" /><b>{earned.size}</b><span>/ {FRIEND_ISLANDS.length * FRIENDS_PER_ISLAND}</span><span className="kids-sr">명의 섬 친구를 만났어요</span></p>
    <span className="play-friends-meter" aria-hidden="true"><i style={{ width: `${(earned.size / (FRIEND_ISLANDS.length * FRIENDS_PER_ISLAND)) * 100}%` }} /></span>
    {FRIEND_ISLANDS.map(island => {
      const friends = ISLAND_FRIENDS.filter(friend => friend.islandId === island)
      return <section key={island} className="play-friends-island" aria-label={ISLAND_NAMES[island]} data-ready={friends.length > 0} data-island={island}>
        <h3>{ISLAND_NAMES[island]}{friends.length === 0 && <span className="play-friends-soon"><Lock size={16} aria-hidden="true" />곧 열려요</span>}</h3>
        <ol>{Array.from({ length: FRIENDS_PER_ISLAND }, (_, index) => {
          const friend = friends[index]
          if (!friend) return <li key={index} className="play-friend-egg" aria-label={`${ISLAND_NAMES[island]} 친구 ${index + 1}, 아직 준비 중`} />
          const met = earned.has(friend.id)
          const art = !missingArt.has(friend.id)
          return <li key={friend.id}>
            <button type="button" className="play-friend" data-met={met} aria-label={met ? `${friend.name} 만나기` : `레벨 ${index + 1} 소리 찾기를 마치면 만나요`} aria-pressed={met ? focus === friend.id : undefined} disabled={!met} onClick={() => setFocus(friend.id)}>
              {art ? <>
                {/* Original in-house island friend illustration. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={friend.image} alt="" draggable={false} onError={() => setMissingArt(previous => new Set([...previous, friend.id]))} />
              </> : <PawPrint size={56} aria-hidden="true" />}
              {met ? <span className="play-friend-name">{friend.name}</span> : <><span className="play-friend-mystery" aria-hidden="true">?</span><span className="play-friend-level" aria-hidden="true">Lv {index + 1}</span></>}
            </button>
          </li>
        })}</ol>
      </section>
    })}
    {selected && <p key={selected.id} className="play-friend-about" role="status">{/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={selected.image} alt="" width={84} height={84} /><span><b>{selected.name}</b> {selected.about}</span></p>}
  </div>
}
