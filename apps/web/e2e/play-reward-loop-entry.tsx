// apps/web/e2e/play-reward-loop-entry.tsx
// UI FIXTURE ONLY: 고정 성장 기록(PlayGrowth)으로 실제 PlayGrowthTree 를 그린다. 계정·DB 쓰기 없음.
// 두 장면:
//  - 기본(/): 보상 루프 확인용 — 빈 기기(금화 510에서 가구·씨앗을 사 본다). 낱말은 learned 60 · known 52(흐려진 8).
//  - 기능 상태(/?fixture=features): 심사 화면 확인용 — 낱말 목록(흐려진 낱말·빛이 바랜 전시물), 정원 밭(꽃 별 1~3),
//    집 가구와 손님 스티커, 탐험 엽서·먼 곳(무지개 정원)·진행 중 여행, 동료 재주(말하기 112번), 4주 기록(시즌 문턱·주간 카드), 시즌 시작 스냅샷(공연 무대 첫 무대)을
//    각 화면 lib 의 실제 저장 형식(`everyen-play-<이름>:<아이>`)으로 기기에 심어 둔다.
import { createRoot } from 'react-dom/client'
import { PlayGrowthTree } from '../src/components/kids/PlayGrowthTree'
import { seoulDay, seoulWeekStart, type GrowthWeek, type PlayGrowth } from '../src/lib/play-content/growth'
import { EMPTY_GARDEN, MAX_PLOTS, type GardenState, type Plot } from '../src/lib/play-content/garden'
import { HOME_LAYOUT, type HomeState } from '../src/lib/play-content/home'
import type { TripState } from '../src/lib/play-content/expedition'
import { museumDonatedKey } from '../src/lib/play-content/museum'
import { SEASON_EVENTS, seasonCalendar, seasonStartKey, type SeasonStart } from '../src/lib/play-content/seasons'

const skill = (total: number) => ({ total, today: 2, week: 10 })
// 금화 = 놀이 400 + 낱말 60 + 논 날 25×2 = 510 (금화·해금은 learned 기준 — 흐려진 낱말이 있어도 줄지 않는다)
const base: PlayGrowth = {
  skills: { listen: skill(100), speak: skill(100), read: skill(100), write: skill(100) },
  words: { known: 52, learned: 60, fading: 8, met: 120, next: 100, previous: 60 },
  listening: { week: 62, lastWeek: 55 },
  daysThisWeek: 4,
  playDays: 25,
}

const features = new URLSearchParams(window.location.search).get('fixture') === 'features'
const childId = features ? 'e2e-feature-child' : 'e2e-reward-child'

// 기능 상태 장면: 한 번이라도 기억한 낱말 20개(목록) 중 4개는 지금 흐려졌다(동물관 horse·mouse 는 빛이 바랜 전시물, 동료의 「Remember ___?」)
const LEARNED = ['baby', 'bird', 'blue', 'bread', 'cake', 'cat', 'dad', 'dog', 'fish', 'green', 'happy', 'horse', 'milk', 'mom', 'mouse', 'pink', 'red', 'rice', 'sad', 'yellow']
const FADED = new Set(['horse', 'mouse', 'milk', 'sad'])
// 주 기록은 실제 화면처럼 이번 주(서울 기준 월요일)에 맞춘다 — 픽스처 화면에서만 기기 시계를 한 번 읽는다
const weekStart = seoulWeekStart(seoulDay(new Date()))
const weeks: GrowthWeek[] = [
  { start: weekStart - 21, skills: { listen: 6, speak: 5, read: 7, write: 3 }, listening: 48 },
  { start: weekStart - 14, skills: { listen: 8, speak: 6, read: 7, write: 5 }, listening: 52 },
  { start: weekStart - 7, skills: { listen: 9, speak: 7, read: 8, write: 6 }, listening: 55 },
  { start: weekStart, skills: { listen: 10, speak: 10, read: 10, write: 10 }, listening: 62 },
]
const featureGrowth: PlayGrowth = {
  ...base,
  // 말하기 112번 = 동료 재주 5개(Wave hello! 까지), 다음 재주 Dance! 까지 48번
  skills: { ...base.skills, speak: skill(112) },
  reading: { week: 78, lastWeek: 70 },
  weeks,
  learnedWords: LEARNED,
  knownWords: LEARNED.filter(word => !FADED.has(word)),
}

/** 정원: 논 날 25 → 12칸. 다 핀 꽃 별 3 · 2 · 1, 새싹 둘, 막 심은 씨앗 하나 — paid = 심은 씨앗값 합 */
function seededGarden(): GardenState {
  const planted: Plot[] = [
    { seed: 'daisy', plantedAt: 22, quality: 2 }, // 다 핌 · 별 3
    { seed: 'lavender', plantedAt: 19, quality: 1 }, // 다 핌 · 별 2
    { seed: 'tulip', plantedAt: 22 }, // 다 핌 · 별 1
    { seed: 'sunflower', plantedAt: 22, quality: 1 }, // 새싹
    { seed: 'rose', plantedAt: 20, quality: 2 }, // 새싹
    { seed: 'starbell', plantedAt: 24 }, // 씨앗
  ]
  const plots: (Plot | null)[] = Array.from({ length: MAX_PLOTS }, (_, index) => planted[index] ?? null)
  return { ...EMPTY_GARDEN, plots, paid: 6 + 18 + 10 + 14 + 24 + 36, seenPlots: 12 }
}

/** 집: 산 가구 셋(바닥 뒤 · 앞 줄에 놓음) — 손님 주문은 가진 가구에서 나온다 */
function seededHome(): HomeState {
  const room: HomeState['placed']['room'] = Array.from({ length: 16 }, () => null)
  room[5] = 'bookshelf'
  room[11] = 'heart-chair'
  room[14] = 'monstera'
  return { owned: ['bookshelf', 'heart-chair', 'monstera'], placed: { room }, layout: HOME_LAYOUT }
}

/** 탐험: 엽서 셋(두 곳) + 먼 곳 무지개 정원(기억 낱말 60)으로 가는 중(5걸음 중 2) */
function seededTrip(): TripState {
  return {
    trip: { place: 'rainbow-garden', companionId: 'lumi', stage: 3, startDays: 24, startPlays: 410, startSkills: { listen: 99, speak: 111, read: 100, write: 100 } },
    album: [
      { place: 'word-forest', companionId: 'lumi', souvenir: '새 둥지', souvenirId: 'bird-nest', skill: 'listen', en: 'I see a big tree.', ko: '큰 나무가 보여.', n: 1, stage: 2, plays: { listen: 3, read: 2 } },
      { place: 'sound-beach', companionId: 'lumi', souvenir: '소라 나팔', souvenirId: 'conch-horn', skill: 'speak', en: 'I like the sea.', ko: '나는 바다가 좋아.', n: 2, stage: 2, plays: { speak: 3, listen: 1, write: 1 } },
      { place: 'word-forest', companionId: 'lumi', souvenir: '낱말 나뭇잎', souvenirId: 'word-leaf', skill: 'read', en: 'I hear a bird.', ko: '새 소리가 들려.', n: 3, stage: 3, plays: { read: 4, write: 1 } },
    ],
    opened: ['sound-beach', 'song-village', 'letter-mountain', 'story-castle', 'star-sky', 'rainbow-garden'],
  }
}

function seedFeatures() {
  const set = (name: string, value: unknown) => localStorage.setItem(`everyen-play-${name}:${childId}`, typeof value === 'string' ? value : JSON.stringify(value))
  set('companion', 'lumi')
  localStorage.setItem(`everyen-play-tricks:${childId}:lumi`, '5') // 배운 재주 5개는 이미 본 것으로(축하 연출 없이 카드만)
  set('garden', seededGarden())
  set('home', seededHome())
  // 손님 스티커(`묶음:방:손님:가구[+가구]:색`) — 지난 묶음 셋. 오늘(논 날 25 → 묶음 8) 손님 주문은 화면이 정한다
  set('home-visitors', ['5:room:momo:bookshelf:none', '6:room:kiko:heart-chair:none', '7:room:nova:bookshelf+monstera:none'])
  set('trip', seededTrip())
  // 박물관: 기억한 낱말은 이미 기증 의식을 본 것으로(전시실이 바로 보이게)
  localStorage.setItem(museumDonatedKey(childId), JSON.stringify(LEARNED))
  // 이번 주 목표 축하는 이미 본 것으로(화면 사진에 띠가 겹치지 않게)
  set('week-goal', { week: weekStart, met: true })
  // 이벤트: 지금 열린 시즌마다 시즌 시작 스냅샷 — 그때 이미 기억하던 낱말 16개(마지막 4개 red·rice·sad·yellow 는 이번 시즌에 새로 기억)
  // → 공연 무대 「새로 기억한 낱말 4개」로 첫 무대가 열린 장면. 남은 주로 문턱이 정해지도록 지금 주에 만든 것으로 둔다(픽스처만 기기 시계를 읽는다)
  const before = LEARNED.slice(0, LEARNED.length - 4)
  const starts: Record<string, SeasonStart> = {}
  for (const event of SEASON_EVENTS) {
    const calendar = seasonCalendar(event, new Date())
    if (calendar) starts[seasonStartKey(event.id, calendar.year)] = { learned: before.length, plays: 0, week: calendar.week, avg: 0, words: [...before].sort() }
  }
  set('event-weeks', starts)
}

if (features) { try { seedFeatures() } catch { /* 저장소 없음 */ } }
createRoot(document.getElementById('root')!).render(<main className="kids-root kids-world" data-fixture-only="no-db" data-fixture={features ? 'features' : 'reward-loop'}><PlayGrowthTree growth={features ? featureGrowth : base} childId={childId} levelOrder={3} /></main>)
