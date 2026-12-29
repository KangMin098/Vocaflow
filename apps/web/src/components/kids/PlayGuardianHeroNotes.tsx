// apps/web/src/components/kids/PlayGuardianHeroNotes.tsx
// 보호자 화면 — 주인공 이야기 두 칸(콘텐츠 36차 PLAY_GUARDIAN_COPY_R36 · PLAY_CHARACTER_GROWTH_DESIGN §13).
//  ① 「캐릭터가 왜 바뀌나요?」 — 섬 3 · 섬 5 를 마친 뒤 이 기기에서 아이마다 한 번(닫으면 다시 안 뜸). 도움말(펼치기)로는 늘 읽을 수 있다.
//  ② 「이번 주에 한 것」 — 지금 주인공과 이번 주에 아이가 지은 말 한 줄. 지은 말이 없으면 그 줄을 숨긴다.
// 63차: 켜지면 R40 글감 — 섬 3 · 5 뒤 한 번 「주인공이 왜 자라나요?」 · 이야기 소개 · 지금 섬 한 줄 · 「친구는 어떻게 만나나요?」.
// 62차 PLAY_FRIENDS 가 켜지면(friends 를 받으면) 무리별 고르기 대신 한 주인공(Kit · Jun · Ari · Mo)의 이름 · 지금 모습 · 다음에 자라는 때와 만난 말벗을 보인다.
//   꺼져 있으면(friends 없음) 지금 그대로다.
// 점수 · 권 수 · 횟수 · 비교 · 성별 말을 두지 않는다. 주인공 값은 아이 화면과 같은 곳(기기 everyen-play-heroes · 서버 hero_picks, 늦게 고친 쪽)에서 읽는다.
'use client'
import { useEffect, useState } from 'react'
import { CURRICULUM_UNITS } from '@/lib/play-content/curriculum-plan'
import { deviceMemory, heroOf, readHeroes, reconcileHeroes, type HeroStore } from '@/lib/play-device/hero-picks'
import { INTRO_NAME, type Group } from './papercut/motion/grow/cast'
import { groupAt, leadOf } from './papercut/motion/grow/growth'
import { growthOf } from './papercut/motion/grow/progress'
import { heroNameOf, heroNow, lookAt } from '@/lib/play-world/friends/hero-looks'
import type { WordFriendsView } from '@/lib/play-world/friends/friends'
import './play-guardian-hero-notes.css'

const NOTE_PREFIX = 'everyen-play-guardian-hero-note:'
const WEEK_MS = 7 * 24 * 60 * 60 * 1000
/** 지은 말 한 줄의 보호자 화면 상한(넘으면 …) */
export const MADE_LINE_LIMIT = 120

type Memory = Pick<Storage, 'getItem' | 'setItem'> | null

/** 마친 섬 수 — 마친 유닛 + 지금 유닛 앞의 유닛(아이 화면 placedDone 과 같은 셈 · 레벨을 골라 앞에 선 아이도 같은 무리) */
export function guardianIslandsDone(done: readonly string[], currentUnitId?: string | null): number {
  const at = currentUnitId ? CURRICULUM_UNITS.findIndex(u => u.id === currentUnitId) : -1
  const placed = at < 0 ? [...done] : [...CURRICULUM_UNITS.slice(0, at).map(u => u.id), ...done]
  return growthOf(new Set(placed), CURRICULUM_UNITS).islandsDone
}

/** 띄울 안내: 섬 3 을 마쳤으면 무리 2 · 섬 5 를 마쳤으면 무리 3. 이미 본(닫은) 무리면 없음. 둘 다 지났으면 나중 것 하나만 */
export function heroNoteDue(islandsDone: number, seen: readonly Group[]): Group | null {
  const g = groupAt(islandsDone)
  return g === 1 || seen.includes(g) ? null : g
}
export function readNoteSeen(storage: Memory, childId: string): Group[] {
  try { const raw = JSON.parse(storage?.getItem(NOTE_PREFIX + childId) ?? '[]'); return Array.isArray(raw) ? raw.filter((g): g is Group => g === 2 || g === 3) : [] } catch { return [] }
}
/** 닫으면 그 무리와 앞 무리를 함께 본 것으로(섬 5 뒤에 섬 3 안내를 다시 띄우지 않는다) */
export function writeNoteSeen(storage: Memory, childId: string, group: Group): void {
  const next = [...new Set([...readNoteSeen(storage, childId), ...([2, 3] as const).filter(g => g <= group)])]
  try { storage?.setItem(NOTE_PREFIX + childId, JSON.stringify(next)) } catch { /* 저장 거부 — 이번 열림 동안만 닫힘 */ }
}

/** 이번 주에 지은 말 — 고친 때(at)가 지난 7일 안일 때만. 고친 것 없이 그대로 · 120자 넘으면 자름 */
export function madeLineOf(store: HeroStore, now: Date): string | null {
  const say = store.say?.trim()
  if (!say || !store.at) return null
  const age = now.getTime() - Date.parse(store.at)
  if (!(age >= 0 && age <= WEEK_MS)) return null
  return say.length > MADE_LINE_LIMIT ? `${say.slice(0, MADE_LINE_LIMIT).trimEnd()}…` : say
}

/** 62차 PLAY_FRIENDS: 모습의 이름과 다음에 자라는 때(마친 섬 수에서 셈) */
const LOOK_KO = { 1: '귀여운 모습', 2: '씩씩한 모습', 3: '멋진 모습' } as const
export function heroGrowNote(islandsDone: number): { look: string; next: string } {
  const look = LOOK_KO[lookAt(islandsDone)]
  if (islandsDone < 3) return { look, next: '섬 3을 마치면 씩씩한 모습으로 자라요' }
  if (islandsDone < 5) return { look, next: '섬 5를 마치면 멋진 모습으로 자라요' }
  return { look, next: '세 모습을 모두 지나 왔어요' }
}

// 63차 — 글감 정본 docs/vocaflow-2.0/PLAY_GUARDIAN_COPY_R40.json(story · why_hero_grows · how_friends_meet)
/** 주인공 이름 뒤 조사: 한국어로 읽을 때 받침(Kit 킷 · Jun 준)이 있으면 앞 것 */
const HAS_BATCHIM: Readonly<Record<string, boolean>> = { Kit: true, Jun: true, Ari: false, Mo: false }
export const josa = (name: string, withB: string, without: string): string => name + (HAS_BATCHIM[name] ?? false ? withB : without)
export function storySummary(hero: string): string[] {
  return [
    `말이 사라진 바다에서 ${josa(hero, '은', '는')} 섬 여섯을 건너며 색 · 글자 · 소리 · 이름 · 문장 · 이야기를 되찾습니다.`,
    '섬마다 등대지기가 한 명 있어, 아이가 배운 만큼 밝아지는 작은 등불로 함께 등대를 켭니다.',
    '말을 가져간 「고요」는 무찌를 적이 아닙니다. 아무도 이야기를 들려주지 않아 제 이름을 잊은 가장 오래된 친구입니다.',
    '마지막 섬에서 아이가 직접 다시 말하고 다시 쓴 이야기를 들려주면, 고요는 제 이름을 떠올리고 모아 둔 말을 바다에 돌려줍니다. 겨루기와 싸움은 없습니다.',
  ]
}
export const ISLAND_LINE: Readonly<Record<number, string>> = {
  1: '잿빛 섬 — 색 낱말을 배울 때마다 섬에 색이 돌아오고 첫 친구 Pip 을 만납니다. 글 없이 그림으로만 보여 줍니다.',
  2: '빈 표지판 섬 — 사라진 글자를 제자리에 꽂아 길을 잃은 친구들을 돕습니다. 이 섬도 그림으로만 보여 줍니다.',
  3: '소리 없는 섬 — 소리를 되찾아 주자 친구들이 처음으로 말을 합니다. 이 섬부터 영어 대사가 나오며, 아이가 그때까지 배운 낱말만 씁니다.',
  4: '이름을 잊은 섬 — 모두가 서로의 이름을 잊었습니다. 이름을 읽고 불러 주며 Bix 와 친구들을 되찾습니다.',
  5: '외치는 섬 — 낱말 하나씩만 외치던 친구들이, 아이가 문장으로 말해 주자 손을 잡고 힘을 모읍니다.',
  6: '이야기의 성 — 이야기 읽기와 다시 말하기 · 다시 쓰기를 배우며 지나온 여행을 아이의 이야기로 엮습니다.',
}
/** 지금 걷는 섬(마친 섬 + 1, 6 까지) */
export const islandNow = (islandsDone: number): number => Math.min(6, Math.max(1, islandsDone + 1))
export function whyGrows(hero: string, due: 2 | 3): string[] {
  return [
    `${josa(hero, '이', '가')} ${due === 2 ? '씩씩한' : '멋진'} 모습으로 자랐습니다. 섬 3 과 섬 5 를 마칠 때 한 번씩, 이야기 속에서 자랍니다.`,
    '섬을 건널수록 이야기가 길어지고 아이가 하는 말도 낱말에서 문장, 문장에서 이야기로 커지기 때문에, 주인공도 그만큼 자란 모습으로 함께 갑니다.',
    '자란 모습은 되돌아가지 않고, 쉬었다 와도 그대로입니다. 지금까지 읽은 이야기도 모두 남아 있습니다.',
  ]
}
export const FRIENDS_MEET = [
  '섬마다 레벨이 다섯 있고, 한 레벨을 마치면 그 레벨에서 배운 낱말과 어울리는 친구 한 명을 만납니다. 여섯 섬에서 모두 서른 친구를 만납니다.',
  '만난 친구는 그 낱말들을 며칠에 걸쳐 다시 만나 오래 기억하게 되면 자란 모습이 됩니다. 하루에 몰아서 하는 것보다 며칠 간격으로 다시 보는 것이 이 기준에 닿습니다.',
  '친구는 사라지거나 떠나지 않습니다. 쉬었다 와도 자란 모습은 그대로입니다.',
] as const
const Lines = ({ lines }: { lines: readonly string[] }) => <>{lines.map(l => <p key={l} className="break-keep">{l}</p>)}</>

function WhyBody({ next }: { next: string }) {
  return <>
    <p className="break-keep">다음 섬부터는 이야기를 이끄는 친구가 <b lang="en">{next}</b>(으)로 바뀝니다.</p>
    <p className="break-keep">섬을 건널수록 이야기가 길어지고 하는 일도 달라져서, 그 이야기에 어울리는 친구와 함께 읽도록 했습니다.</p>
    <p className="break-keep">지금까지 읽은 이야기는 그대로 남아 있어 언제든 다시 읽을 수 있습니다.</p>
  </>
}

export function PlayGuardianHeroNotes({ childId, completedUnitIds, currentUnitId, heroServer, now, friends }: {
  childId: string; completedUnitIds: readonly string[]; currentUnitId?: string | null; heroServer?: unknown; now?: Date
  /** 62차 PLAY_FRIENDS 가 켜졌을 때만(홈과 같은 만난 말벗). 없으면 지금 그대로 */ friends?: WordFriendsView | null
}) {
  const [view, setView] = useState<{ store: HeroStore; due: Group | null; at: Date } | null>(null)
  useEffect(() => {
    const at = now ?? new Date(), memory = deviceMemory()
    const store = reconcileHeroes(readHeroes(memory, childId), heroServer, at.toISOString()).use
    setView({ store, due: heroNoteDue(guardianIslandsDone(completedUnitIds, currentUnitId), readNoteSeen(memory, childId)), at })
  }, [childId, completedUnitIds, currentUnitId, heroServer, now])
  if (!view) return null
  const islandsDone = guardianIslandsDone(completedUnitIds, currentUnitId)
  const group = groupAt(islandsDone)
  const hero = INTRO_NAME[leadOf({ islandsDone, levelsDone: 0, picks: view.store.picks, ...(view.store.me ? { me: view.store.me } : {}) })]
  // 도움말의 「다음 친구」: 지금 무리 2 · 3 이면 그 무리의 주인공, 아직 무리 1 이면 섬 3 뒤에 만날 첫 친구
  const helpNext = INTRO_NAME[heroOf(view.store, group === 1 ? 2 : group)]
  const made = madeLineOf(view.store, view.at)
  function close() {
    if (!view?.due) return
    writeNoteSeen(deviceMemory(), childId, view.due)
    setView({ ...view, due: null })
  }
  if (friends) {
    const grow = heroGrowNote(islandsDone), met = friends.friends
    const name = heroNameOf(heroNow(view.store.picks, islandsDone))
    return <>
    {view.due && <section className="play-hero-note" role="region" aria-labelledby="play-hero-note-title" data-why-grows="">
      <h3 id="play-hero-note-title" className="break-keep">주인공이 왜 자라나요?</h3>
      <Lines lines={whyGrows(name, view.due as 2 | 3)} />
      <button type="button" className="play-hero-note-ok" onClick={close}>알겠어요</button>
    </section>}
    <section className="play-hero-week" aria-labelledby="play-hero-week-title" data-friends="">
      <h3 id="play-hero-week-title" className="break-keep">이번 주에 한 것</h3>
      <dl>
        <div><dt className="break-keep">우리 아이의 주인공</dt><dd lang="en">{name}</dd></div>
        <div data-hero-look=""><dt className="break-keep">지금 모습</dt><dd className="break-keep">{grow.look}</dd></div>
        <div data-hero-next=""><dt className="break-keep">다음에 자라는 때</dt><dd className="break-keep">{grow.next}</dd></div>
        <div data-friends-met=""><dt className="break-keep">만난 말벗</dt><dd className="break-keep">{met.length ? <>{met.length}명 · <span lang="en">{met.map(f => f.name).join(', ')}</span></> : '첫 레벨을 마치면 첫 말벗을 만나요'}</dd></div>
        {made && <div data-made-line=""><dt className="break-keep">이번 주에 지은 말</dt><dd lang="en">“{made}”</dd></div>}
      </dl>
      {made && <p className="play-hero-week-hint break-keep">아이에게 이 말을 영어로 한 번 다시 들려 달라고 해 보세요.</p>}
      <p className="break-keep" data-island-line="">{ISLAND_LINE[islandNow(islandsDone)]}</p>
      <details className="play-hero-help" data-story="">
        <summary className="break-keep">이야기 소개 — 말이 사라진 바다</summary>
        <Lines lines={storySummary(name)} />
      </details>
      <details className="play-hero-help" data-friends-help="">
        <summary className="break-keep">친구는 어떻게 만나나요?</summary>
        <Lines lines={FRIENDS_MEET} />
      </details>
      <details className="play-hero-help" data-grows-help="">
        <summary className="break-keep">주인공이 왜 자라나요?</summary>
        <Lines lines={whyGrows(name, islandsDone >= 5 ? 3 : 2).slice(1)} />
      </details>
    </section>
    </>
  }
  return <>
    {view.due && <section className="play-hero-note" role="region" aria-labelledby="play-hero-note-title">
      <h3 id="play-hero-note-title" className="break-keep">캐릭터가 왜 바뀌나요?</h3>
      <WhyBody next={INTRO_NAME[heroOf(view.store, view.due)]} />
      <button type="button" className="play-hero-note-ok" onClick={close}>알겠어요</button>
    </section>}
    <section className="play-hero-week" aria-labelledby="play-hero-week-title">
      <h3 id="play-hero-week-title" className="break-keep">이번 주에 한 것</h3>
      <dl>
        <div><dt className="break-keep">지금 주인공</dt><dd lang="en">{hero}</dd></div>
        {made && <div data-made-line=""><dt className="break-keep">이번 주에 지은 말</dt><dd lang="en">“{made}”</dd></div>}
      </dl>
      {made && <p className="play-hero-week-hint break-keep">아이에게 이 말을 영어로 한 번 다시 들려 달라고 해 보세요.</p>}
      <details className="play-hero-help">
        <summary className="break-keep">캐릭터가 왜 바뀌나요?</summary>
        <WhyBody next={helpNext} />
      </details>
    </section>
  </>
}
