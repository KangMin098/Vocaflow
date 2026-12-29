// apps/web/src/components/kids/__tests__/child-surface-no-korean.test.tsx
// @vitest-environment happy-dom
// R9: 아이가 혼자 보는 화면에는 한국어 글이 보이지 않는다(보호자 화면만 한국어).
// 두 겹으로 본다.
//  ① 정적 검사(앱 전체): components/kids 의 모든 .tsx JSX 에서 보이는 글(글 마디 · 자식 자리 문자열 · placeholder · title)의 한국어를 찾는다.
//     보호자 화면은 명시 허용 목록(파일 또는 파일#함수)에, 아직 고치지 않은 아이 화면은 「남은 아이 화면」 목록에 이름으로 둔다.
//     두 목록 밖의 파일(새 파일 포함)에 한국어가 보이면 실패한다 — 고친 화면이 다시 한국어를 갖거나, 새 아이 화면이 한국어로 시작하지 못하게.
//  ② R9 로 고친 화면(동료 장난감·재주·기억 놀이 · 정원 · 탐험 · 패드 앱 여는/끊김/새 버전 화면)은 더 엄격하게:
//     파일의 한국어 글은 데이터 속성(ko)·보호자 함수 안에만 있어야 하고, 실제로 그려 본 화면의 보이는 글과 aria-label·title·alt 에 한국어가 없다.
// 한계: ① 은 JSX 밖 상수에서 오는 글을 못 본다 — 그 몫은 ② 의 렌더 검사가 고친 화면에 한해 맡는다.
import React, { act } from 'react'
import path from 'node:path'
import { existsSync } from 'node:fs'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { componentFiles, HANGUL, koreanLiteralsIn, visibleKoreanIn } from './child-text-scan'

vi.mock('@/lib/play-content/speak', async importOriginal => ({ ...(await importOriginal<typeof import('@/lib/play-content/speak')>()), speakEnglish: vi.fn() }))
vi.mock('@/lib/play-content/sfx', () => ({ sfx: () => {}, sfxContext: () => null, sfxLevel: () => 'off', speechPlaying: () => false }))

import { PetCommandPlay, PetRecallPlay, PetToyPlay } from '../PetPlay'
import { PlayGarden } from '../PlayGarden'
import { PlayAppOffline, PlayAppSplash, PlayAppUpdate } from '../app/PlayApp'
import { KidsAvatar, KidsHoldExit, KidsJourney, KidsRewardStars, KidsRoomPreview } from '../KidsJourney'
import { KIDS_COURSES } from '@/app/kids/_data/catalog'
import { PlayMuseum } from '../PlayMuseum'
import { PlayMarket } from '../PlayMarket'
import { PlayHome } from '../PlayHome'
import { HubWalletProvider } from '../HubWalletContext'
import { buildMuseum, goalLine, MISC_WING_EN, MUSEUM_HALLS, museumGoal, TOPIC_WINGS } from '@/lib/play-content/museum'
import { coinLedger, MARKET_GOODS, owlGreeting, type LedgerInput } from '@/lib/play-content/market'
import { DECORATIONS } from '@/lib/play-content/decorations'
import { SEEDS } from '@/lib/play-content/garden'
import { FURNITURE } from '@/lib/play-content/home'
import { COMPANIONS } from '@/lib/play-content/companions'
import { PLACES } from '@/lib/play-content/expedition'
import { heroName } from '../papercut/motion/cast/hero-name'
import type { PlayGrowth } from '@/lib/play-content/growth'

const REPO = path.resolve(__dirname, '../../../../../..')
const KIDS = path.resolve(__dirname, '..')
const rel = (file: string) => path.relative(KIDS, file).split(path.sep).join('/')

/** 보호자 화면(한국어 허용): 파일 전체 또는 파일#최상위 함수 */
const GUARDIAN = new Set([
  'KidsGuardian.tsx', 'PlayAccessibilitySettings.tsx', 'PlayCurriculumPreview.tsx', 'PlayDeviceSetup.tsx',
  'PlayAiMadeNote.tsx', 'PlayGuardianAccount.tsx', 'PlayGuardianDecodeCheck.tsx', 'PlayGuardianExpansion.tsx', 'PlayGuardianExport.tsx', 'PlayGuardianHeroNotes.tsx', 'PlayGuardianNotifications.tsx', 'PlayGuardianReauth.tsx',
  'PlayGuardianScope.tsx', 'PlayGuardianWorksheets.tsx', 'PlayLearningPlan.tsx', 'PlayListenOnlySetting.tsx', 'PlayWeeklyReport.tsx',
  'app/ParentalGate.tsx', 'guide/AdultBand.tsx', 'guide/GuardianExploreCard.tsx', 'guide/GuardianGuideToday.tsx', 'guide/GuideWeekReport.tsx',
  'KidsApp.tsx#AdultDialog', 'KidsJourney.tsx#KidsParentGate', 'PlayOffline.tsx#PlayOfflinePreparationPanel', 'PlayOffline.tsx#OfflineUnlock', 'PlayOffline.tsx#OfflineGuardianTools', 'PlayLocalRecordings.tsx#PlayLocalRecordingPanel', 'PlayLocalRecordings.tsx#PlayHeardButton', 'PlayPraiseVoice.tsx#PlayPraiseRecorder',
  'app/PlayApp.tsx#PlayAppLogin', 'app/PlayApp.tsx#GuardianCorner', 'app/PlayApp.tsx#WeeklyNudgeToggle',
  // 57차: 개발 전용 속도 재기(/dev/play-speed · 어른이 기기에서 재는 화면 · 운영 404)
  'papercut/motion/world/speed/SpeedRun.tsx',
  // M7 17: 처음 시작 정하기의 보호자 고르기 · 보호자 화면의 시작 섬 낮추기(아이 찾기 화면 StartFinderPlay 는 허용하지 않는다)
  'PlayStartFinder.tsx#PlayStartGuardianChoice', 'PlayGuardianStartLower.tsx',
  // 검수 08: 동료의 집 안 보호자 사진첩(보호자 확장 화면 PlayGuardianExpansion 에서만 그린다)
  'PlayHome.tsx#PlayHomeGuardianAlbum',
])
/** 아직 한국어가 보이는 아이 화면(R9 다음 차례) — 고치면 여기서 뺀다. 새 파일은 여기에 넣지 않는다 */
const CHILD_PENDING = new Set([
  'PlayCompanions.tsx', 'PlayDuoGame.tsx', 'PlayFreeChoice.tsx', 'PlayFriendsBook.tsx', 'PlayGhostRun.tsx',
  'PlayGraduationRoute.tsx', 'PlayInterestPicker.tsx', 'PlayMission.tsx', 'PlayMonthlyCollection.tsx',
  'PlayOpenCinema.tsx', 'PlayOpenRoom.tsx', 'PlaySpaces.tsx', 'guide/GuideDictation.tsx',
])
/** R9 로 고친 아이 화면 — 남은 아이 화면 목록에 다시 넣을 수 없다 */
const R9_FIXED = ['PetPlay.tsx', 'PlayGarden.tsx', 'guide/StemJourney.tsx', 'guide/StemEvidence.tsx', 'app/PlayApp.tsx']
/** 64차: 데이터(lib/play-content)의 한국어가 아이 화면에 새던 화면 — 남은 목록에 다시 넣을 수 없다 */
const DATA_FIXED = ['PlayMuseum.tsx', 'PlayMarket.tsx', 'PlayHome.tsx']

describe('R9 정적 검사 — 아이 화면 JSX 에 보이는 한국어', () => {
  const files = componentFiles(KIDS)

  it('허용·남은 목록의 파일이 실제로 있고, 고친 화면은 남은 목록에 없다', () => {
    for (const entry of [...GUARDIAN, ...CHILD_PENDING]) expect(existsSync(path.join(KIDS, entry.split('#')[0])), entry).toBe(true)
    for (const fixed of [...R9_FIXED, ...DATA_FIXED]) expect(CHILD_PENDING.has(fixed), fixed).toBe(false)
  })

  it('보호자 허용 목록 · 남은 아이 화면 밖의 모든 화면 파일에 보이는 한국어가 없다', () => {
    expect(files.length).toBeGreaterThan(100)
    const offenders = files.flatMap(file => visibleKoreanIn(file, REPO).map(hit => ({ ...hit, key: rel(file) })))
      .filter(hit => !GUARDIAN.has(hit.key) && !GUARDIAN.has(`${hit.key}#${hit.owner}`) && !CHILD_PENDING.has(hit.key))
      .map(hit => `${hit.key}:${hit.line} (${hit.owner}) ${hit.text}`)
    expect(offenders).toEqual([])
  })

  it('검사기가 실제로 한국어를 찾는다(보호자 로그인 화면 · 숨김 칸은 빼고)', () => {
    const app = visibleKoreanIn(path.join(KIDS, 'app/PlayApp.tsx'), REPO)
    expect(app.some(hit => hit.owner === 'PlayAppLogin')).toBe(true)
    expect(app.every(hit => ['PlayAppLogin', 'GuardianCorner', 'WeeklyNudgeToggle'].includes(hit.owner))).toBe(true)
  })

  it('R9 로 고친 화면 파일: 한국어 글은 데이터의 ko 속성 · 보호자 함수 · 개발자 오류 문구에만 있다', () => {
    // SIGN_IN_ERROR = 보호자 로그인 실패 문구 · usePlayApp = 개발자 오류 문구
    const guardianOwners = new Set(['PlayAppLogin', 'GuardianCorner', 'WeeklyNudgeToggle', 'SIGN_IN_ERROR', 'usePlayApp'])
    const stray = R9_FIXED.flatMap(file => koreanLiteralsIn(path.join(KIDS, file))
      .filter(item => item.prop !== 'ko' && !guardianOwners.has(item.owner))
      .map(item => `${file}:${item.line} (${item.owner}) ${item.text}`))
    expect(stray).toEqual([])
  })
})

// ── ② 렌더 검사 ───────────────────────────────────────────────
const HIDDEN = '.kids-sr, .sr-only, [hidden], script, style, template'
function textNodes(node: Node, out: Text[] = []): Text[] { if (node.nodeType === 3) out.push(node as Text); node.childNodes.forEach(child => textNodes(child, out)); return out }
/** 보이는 글 + 화면 읽기 이름(aria-label) + title · alt · placeholder 의 한국어 */
function koreanOn(root: Element): string[] {
  const found = textNodes(root).filter(node => node.parentElement && !node.parentElement.closest(HIDDEN) && HANGUL.test(node.data)).map(node => `text: ${node.data.trim()}`)
  for (const el of [root, ...root.querySelectorAll('*')]) {
    for (const name of ['aria-label', 'title', 'alt', 'placeholder', 'aria-description']) {
      const value = el.getAttribute(name)
      if (value && HANGUL.test(value)) found.push(`${el.tagName.toLowerCase()}[${name}]: ${value}`)
    }
  }
  return found
}

let host: HTMLDivElement, root: Root
beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); localStorage.clear() })

const s = (n: number) => ({ total: n, today: 0, week: n })
const growth: PlayGrowth = { skills: { listen: s(41), speak: s(12), read: s(0), write: s(0) }, words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0, playDays: 10, learnedWords: ['bag', 'bed', 'box'], knownWords: ['bed', 'box'] }

describe('R9 렌더 검사 — 고친 아이 화면에 한국어가 없다', () => {
  it('동료 장난감 놀이 넷(공·털실·오리·별)', async () => {
    for (const toy of ['ball', 'yarn', 'duck', 'wand'] as const) {
      await act(async () => root.render(<PetToyPlay key={toy} toy={toy} petArt="/kids/sera-1.webp" petName="Sera" color="#5ed6aa" onClose={() => {}} keyboard />))
      expect(koreanOn(host), toy).toEqual([])
    }
  })

  it('영어 재주(부르기 · 듣고 맞히기)', async () => {
    await act(async () => root.render(<PetCommandPlay companionId="sera" petName="Sera" onAct={() => {}} speakTotal={40} />))
    expect(host.querySelector('.play-command')).not.toBeNull()
    expect(koreanOn(host)).toEqual([])
    const listen = [...host.querySelectorAll('button')].find(button => button.textContent?.startsWith('Listen and pick'))!
    await act(async () => listen.click())
    expect(koreanOn(host)).toEqual([])
  })

  it('기억 놀이: 그림 셋 중 고르기 — 고르기 전·틀린 뒤·맞힌 뒤', async () => {
    await act(async () => root.render(<PetRecallPlay growth={growth} petName="Sera" petArt="/kids/sera-1.webp" companionId="sera" onAct={() => {}} />))
    expect(host.querySelector('.play-recall')?.getAttribute('data-show')).toBe('picture')
    expect(koreanOn(host)).toEqual([])
    const choices = [...host.querySelectorAll<HTMLButtonElement>('.play-recall-choices button')]
    await act(async () => choices.find(button => button.dataset.word !== 'bag')!.click())
    expect(koreanOn(host)).toEqual([])
    await act(async () => choices.find(button => button.dataset.word === 'bag')!.click())
    expect(koreanOn(host)).toEqual([])
  })

  it('정원: 첫 화면 · 거두기 듣고 고르기 · 팻말 물 주기', async () => {
    localStorage.setItem('everyen-play-garden:kid-r9', JSON.stringify({
      plots: [{ seed: 'tulip', plantedAt: 0, quality: 2 }, { seed: 'sunflower', plantedAt: 9, sign: 'bag', signDays: [] }, null, null, null, null],
      vase: ['tulip'], vaseStars: [3], paid: 24, refunded: 0, decor: [], seenPlots: 9, book: { 'orange-tulip': 1 },
    }))
    await act(async () => root.render(<PlayGarden growth={growth} childId="kid-r9" day={20434} />))
    expect(host.querySelector('.play-garden')).not.toBeNull()
    expect(koreanOn(host)).toEqual([])
    await act(async () => host.querySelector<HTMLButtonElement>('.play-garden-plots > li[data-plot="0"] .play-garden-plot-art')!.click())
    expect(host.querySelector('.play-garden-check')).not.toBeNull()
    expect(koreanOn(host)).toEqual([])
    await act(async () => host.querySelector<HTMLButtonElement>('.play-garden-check-choices button')!.click())
    expect(koreanOn(host)).toEqual([])
    await act(async () => host.querySelector<HTMLButtonElement>('.play-garden-check .play-garden-cancel')?.click())
    await act(async () => host.querySelector<HTMLButtonElement>('.play-garden-plots > li[data-plot="1"] .play-garden-water')!.click())
    expect(host.querySelector('.play-garden-signquiz')).not.toBeNull()
    expect(koreanOn(host)).toEqual([])
    await act(async () => host.querySelector<HTMLButtonElement>('.play-garden-signquiz .play-garden-check-choices button')!.click())
    expect(koreanOn(host)).toEqual([])
  })

  it('섬 길: 활동 길 · 별 · 얼굴 · 나가기 단추 · 방 미리보기(보호자 확인 창은 한국어 허용)', async () => {
    const course = KIDS_COURSES[0]
    await act(async () => root.render(<><KidsJourney course={course} cursor={1} known play={() => {}} /><KidsRewardStars earned={3} /><KidsAvatar profile={{ id: 'kid', name: 'Mina', avatar: 'leaf' }} /><KidsAvatar /><KidsHoldExit onOpen={() => {}} /></>))
    expect(host.querySelectorAll('.kids-journey-stop').length).toBe(course.activities.length)
    expect(koreanOn(host)).toEqual([])
    await act(async () => root.render(<KidsRoomPreview complete onClose={() => {}} />))
    expect(host.querySelector('.kids-room-dialog')).not.toBeNull()
    expect(koreanOn(host)).toEqual([])
  })

  it('패드 앱: 여는 중 · 연결 끊김 · 새 버전', async () => {
    await act(async () => root.render(<><PlayAppSplash /><PlayAppOffline onRetry={() => {}} /><PlayAppUpdate storeUrl="https://example.com/app" /></>))
    expect(host.querySelectorAll('main')).toHaveLength(3)
    expect(koreanOn(host)).toEqual([])
  })
})

// ── ③ 데이터 검사(64차): lib/play-content 값 중 아이 화면(박물관·장터·집)이 그리는 영어 칸 + 그 화면의 렌더 ──
describe('R9 데이터 검사 — 아이 화면이 그리는 자료 값에 한국어가 없다', () => {
  it('박물관 전시실 이름·명판·목표 줄 · 장터 상품·꽃·기념품·장부·인사 · 가구 · 동료 이름 · 주인공 이름', () => {
    const pair = (key: string, value: string): [string, string] => [key, value]
    const values: [string, string][] = [
      ...MUSEUM_HALLS.map(hall => pair(`hall ${hall.id}`, hall.en)),
      ...TOPIC_WINGS.map(wing => pair(`wing ${wing.id}`, wing.en)),
      pair('wing-misc', MISC_WING_EN),
      ...DECORATIONS.map(item => pair(`decor ${item.id}`, item.en)),
      ...SEEDS.map(seed => pair(`seed ${seed.id}`, seed.english)),
      ...FURNITURE.map(item => pair(`furniture ${item.id}`, item.en)),
      ...MARKET_GOODS.map(good => pair(`good ${good.id}`, `${good.en} ${good.english}`)),
      ...COMPANIONS.map(companion => pair(`companion ${companion.id}`, companion.en)),
      ...PLACES.flatMap(place => place.souvenirs.map(item => pair(`souvenir ${item.id}`, item.en))),
      ...Array.from({ length: 24 }, (_, hour) => pair(`greeting ${hour}`, owlGreeting(hour))),
      pair('hero pip', heroName('pip')),
    ]
    const full = buildMuseum(growth, MUSEUM_HALLS.flatMap(hall => [...hall.words]), [])
    for (const hall of full.halls) if (hall.plaque) values.push(pair(`plaque ${hall.id}`, hall.plaque))
    expect(full.halls.some(hall => hall.plaque)).toBe(true)
    for (const known of [0, 2, 5, 40, 120]) {
      const museum = buildMuseum({ ...growth, knownWords: undefined, learnedWords: undefined, words: { ...growth.words, known } }, null, [])
      const goal = museumGoal(museum, museum.halls[0].id, [])
      if (goal) values.push(pair(`goal ${known}`, goalLine(goal, true)), pair(`goal words ${known}`, goalLine(goal, false)))
    }
    const donate = museumGoal(full, full.halls[0].id, ['bear'])
    if (donate) values.push(pair('goal donate', goalLine(donate, false)))
    const input = { weekStart: 0, playsTotal: 9, playsWeek: 3, daysTotal: 5, daysWeek: 2, wordsTotal: 4, marketTotal: 3, orderTotal: 2, eventTotal: 1, gardenEarned: 1, care: [{ day: 1, price: 2 }], decorTotal: 1, homeTotal: 1, gardenTotal: 1, goodsTotal: 1 } as unknown as LedgerInput
    const ledger = coinLedger(input, { play: 1, word: 1, day: 1 })
    for (const line of [...ledger.income, ...ledger.spend]) values.push(pair(`ledger ${line.key}`, line.en))
    expect(values.length).toBeGreaterThan(100)
    expect(values.filter(([, value]) => !value || HANGUL.test(value))).toEqual([])
  })

  it('박물관: 기증 의식 · 전시실 칩마다 · 진열품 살펴보기 · 수 방식', async () => {
    const animals = [...MUSEUM_HALLS[0].words]
    await act(async () => root.render(<PlayMuseum growth={growth} childId="kid-museum" knownWords={[...animals, 'zebra', 'purple', 'quokka']} />))
    expect(host.querySelector('.play-museum-ritual')).not.toBeNull()
    expect(koreanOn(host)).toEqual([])
    for (let guard = 0; guard < 20 && host.querySelector('.play-museum-ritual-gift button'); guard++) {
      await act(async () => host.querySelector<HTMLButtonElement>('.play-museum-ritual-gift button')!.click())
      const slot = host.querySelector<HTMLButtonElement>('.play-museum-ritual-stand:not([data-filled]) .play-museum-ritual-slot')
      if (!slot) break
      await act(async () => slot.click())
      expect(koreanOn(host)).toEqual([])
    }
    await act(async () => root.render(<PlayMuseum key="again" growth={growth} childId="kid-museum" knownWords={[...animals, 'zebra', 'purple', 'quokka']} />))
    expect(koreanOn(host)).toEqual([])
    const tabs = [...host.querySelectorAll<HTMLButtonElement>('.play-museum-tabs [role=tab]')]
    expect(tabs.length).toBeGreaterThan(2)
    for (const tab of tabs) { await act(async () => tab.click()); expect(koreanOn(host), tab.dataset.hall).toEqual([]) }
    await act(async () => tabs[0].click())
    const look = host.querySelector<HTMLButtonElement>('.play-museum-case[data-filled] button')
    if (look) { await act(async () => look.click()); expect(koreanOn(host)).toEqual([]) }
    await act(async () => root.render(<PlayMuseum key="count" growth={{ ...growth, knownWords: undefined, learnedWords: undefined, words: { ...growth.words, known: 30 } }} childId="kid-count" />))
    expect(koreanOn(host)).toEqual([])
  })

  it('장터 · 집(지갑 안)', async () => {
    const rich: PlayGrowth = { ...growth, skills: { listen: s(400), speak: s(200), read: s(200), write: s(200) }, words: { known: 160, met: 160, next: 200, previous: 100 }, playDays: 40 }
    await act(async () => root.render(<HubWalletProvider shown><PlayMarket growth={rich} childId="kid-market-r9" companionName={COMPANIONS[0].en} /></HubWalletProvider>))
    expect(host.querySelector('.play-market-greet')).not.toBeNull()
    for (const details of host.querySelectorAll('details')) details.open = true
    expect(koreanOn(host)).toEqual([])
    await act(async () => root.render(<HubWalletProvider shown><PlayHome growth={rich} childId="kid-home-r9" companion={null} /></HubWalletProvider>))
    expect(koreanOn(host)).toEqual([])
  })
})
