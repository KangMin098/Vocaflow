// apps/web/src/lib/play-factory/__tests__/premeet-split.test.ts
import { describe, expect, it } from 'vitest'

import { bridgeLimitPct, capitalizedNameWords, checkPremeetSplit, countedMetWords, dailyTaughtCount, isFragmentOrSound, metNeedsBridge, nameInPages, premeetBridge, readPremeetSplit, splitPremeet, MET_BRIDGE_PCT, PICTURABLE_MET, PREMEET_TAUGHT_MAX } from '../premeet-split'
import picturableAi from '../bridge-picturable-ai-20261216.json'

const cand = (word: string, page = 1) => ({ word, page })
const twelve = 'ant bee cat dog egg fox goat hen ink jam kite lamp'.split(' ').map((w, i) => cand(w, i + 1))

describe('splitPremeet', () => {
  it('가르치는 낱말은 최대 8, 나머지 새 낱말은 만나는 낱말', () => {
    const { premeet } = splitPremeet(twelve, twelve.map((c) => c.word))
    expect(PREMEET_TAUGHT_MAX).toBe(8)
    expect(premeet.words.map((w) => w.word)).toEqual(['ant', 'bee', 'cat', 'dog', 'egg', 'fox', 'goat', 'hen'])
    expect(premeet.met).toEqual(['ink', 'jam', 'kite', 'lamp'])
    expect(premeet.words[2]).toEqual({ word: 'cat', layer: 'story', page: 3 })
  })
  it('고른 차례를 지키고, 책의 새 낱말이 아닌 것과 이름은 버린다', () => {
    const { premeet, dropped } = splitPremeet([...twelve, cand('Gappu')], ['Kite', 'zebra', 'ant', 'gappu'], ['Gappu'])
    expect(premeet.words.map((w) => w.word)).toEqual(['kite', 'ant'])
    expect(dropped).toEqual(['zebra'])
    expect(premeet.met).not.toContain('gappu')
    expect(premeet.met).toHaveLength(10)
    expect(premeet.names).toEqual(['Gappu'])
  })
  it('다리 판정은 세는 만나는 낱말(그림 불가) 비율 — 단계 모르면 10% 초과', () => {
    // ink jam lamp 는 그림 가능 목록 밖, kite 는 가르치는 낱말
    expect(splitPremeet(twelve, [], [], 40, null, { picturable: new Set() }).bridge).toBe(true) // 12/40 = 30%
    expect(splitPremeet(twelve, twelve.map((c) => c.word), [], 40, null, { picturable: new Set() }).bridge).toBe(false) // 4/40 = 10%
    expect(splitPremeet(twelve, twelve.map((c) => c.word), [], 39, null, { picturable: new Set() }).bridge).toBe(true)
    expect(splitPremeet(twelve, twelve.map((c) => c.word), [], 39, 2, { picturable: new Set() }).bridge).toBe(false) // 2단계 15%
    expect(splitPremeet(twelve, twelve.map((c) => c.word), [], 39, null, { picturable: new Set(['ink', 'jam']) }).bridge).toBe(false) // 2/39
  })
})

describe('metNeedsBridge · bridgeLimitPct', () => {
  it('본문 길이를 모르면 11개 초과', () => {
    expect(metNeedsBridge(11, null)).toBe(false)
    expect(metNeedsBridge(12, undefined)).toBe(true)
    expect(metNeedsBridge(0, 1)).toBe(false)
  })
  it('③ 단계 기준: 1단계 10 · 2~3단계 15 · 모름·그 밖은 엄격한 10', () => {
    expect([1, 2, 3, null, undefined, 0, 4].map(bridgeLimitPct)).toEqual([10, 15, 15, 10, 10, 10, 10])
    expect(MET_BRIDGE_PCT).toBe(10)
    expect(metNeedsBridge(10, 100, 1)).toBe(false)
    expect(metNeedsBridge(11, 100, 1)).toBe(true)
    expect(metNeedsBridge(15, 100, 3)).toBe(false)
    expect(metNeedsBridge(16, 100, 2)).toBe(true)
    expect(metNeedsBridge(11, 100, null)).toBe(true)
  })
})

describe('countedMetWords — 세지 않는 만나는 낱말', () => {
  it('① 기능어(FUNCTION_WORDS + 보충 + 줄임말)는 뺀다', () => {
    const r = countedMetWords(['the', 'said', "don't", 'was', 'think'], { picturable: new Set() })
    expect(r.excluded.function).toEqual(['the', 'said', "don't", 'was'])
    expect(r.counted).toEqual(['think'])
  })
  it('① 토막·소리말은 뺀다(한두 글자 · 같은 글자 셋 · 소리말 · 사전 밖)', () => {
    expect(['h', 'ing', 'brrr', 'whooosh', 'yum', 'flim'].map((w) => isFragmentOrSound(w, (x) => x !== 'flim'))).toEqual([true, true, true, true, true, true])
    expect(isFragmentOrSound('crunch')).toBe(false)
    expect(isFragmentOrSound('flim')).toBe(false) // 사전 판정을 주지 않으면 목록·규칙만
    expect(isFragmentOrSound('gry')).toBe(true) // 토큰화 토막 목록
    expect(countedMetWords(['brrr', 'crunch'], { picturable: new Set() }).excluded.fragment).toEqual(['brrr'])
  })
  it('① 이름은 뺀다(guide.names 의 낱말 토큰)', () => {
    const r = countedMetWords(['ammachi', 'mr', 'sloth', 'happy'], { names: ['Ammachi', 'Mr Sloth'], picturable: new Set() })
    expect(r.excluded.name).toEqual(['ammachi', 'mr', 'sloth'])
    expect(r.counted).toEqual(['happy'])
  })
  it('② 그림 가능 낱말은 뺀다 — 기본 목록은 두 AI 교집합', () => {
    const r = countedMetWords(['giraffe', 'idea', 'whale'])
    expect(r.excluded.picturable).toEqual(['giraffe', 'whale'])
    expect(r.counted).toEqual(['idea'])
    const ai = picturableAi as { picturable: string[]; agreement: { cohen_kappa: number }; ai_review: { ai_model: string }[] }
    expect(PICTURABLE_MET.size).toBe(ai.picturable.length)
    expect(ai.agreement.cohen_kappa).toBeGreaterThanOrEqual(0.8)
    expect(ai.ai_review.map((a) => a.ai_model).join(' ')).toMatch(/claude.*codex/)
  })
  it('① 이름 보충: 문장 중간 대문자 전용 낱말 · 사전을 주면 사전 밖 대문자 전용 낱말', () => {
    const pages = ['One day Ammachi met Sooraj.', 'Dhimi ran. The Cube is big.', 'Look at the cube.']
    expect([...capitalizedNameWords(pages)].sort()).toEqual(['ammachi', 'sooraj'])
    const inDict = (w: string) => ['look', 'cube', 'one', 'the', 'ran'].includes(w)
    expect([...capitalizedNameWords(pages, inDict)].sort()).toEqual(['ammachi', 'dhimi', 'sooraj'])
  })
  it('① 이름 보충은 계약 §33 첫머리 규칙 — … 뒤는 첫머리 · 대시·닫는 따옴표 뒤는 가운데 · 모두 대문자는 증거 아님', () => {
    const inDict = (w: string) => ['then', 'it', 'was', 'big', 'he', 'said', 'run', 'look'].includes(w)
    // … 뒤 Lulu 는 첫머리 → 사전 없이는 이름 근거 아님 · 대시 뒤 Sooraj · 닫는 따옴표 뒤 Arjun 은 가운데
    expect([...capitalizedNameWords(['Then… Lulu ran.', 'It was big — Sooraj saw.', '“Run,” Arjun said.'])].sort()).toEqual(['arjun', 'sooraj'])
    // 모두 대문자 LOOK 은 대문자 증거도 소문자 증거도 아님
    expect([...capitalizedNameWords(['Then ZOG came. LOOK at Zog.'])]).toEqual(['zog'])
    expect([...capitalizedNameWords(['Then LULU came.'], inDict)]).toEqual([])
  })
  it('premeetBridge 는 세는 낱말·비율·넘친 수를 적는다', () => {
    const b = premeetBridge(['the', 'giraffe', 'idea', 'think', 'brrr'], 10, 1)
    expect(b).toEqual({ needed: true, words: ['idea', 'think'], tokens: 10, stage: 1, limit_pct: 10, pct: 20, over: 1, basis: 'bridge-proposal-20261216' })
    expect(premeetBridge(['idea'], 100, 2).needed).toBe(false)
  })
})

describe('readPremeetSplit · checkPremeetSplit', () => {
  it('met 칸 없는 옛 꾸러미도 읽고, 8 넘는 가르치는 낱말은 만나는 낱말로 내린다', () => {
    expect(readPremeetSplit({})).toEqual({ words: [], names: [], met: [] })
    const words = twelve.slice(0, 10).map((c) => ({ word: c.word, layer: 'story', page: c.page }))
    const r = readPremeetSplit({ premeet: { words, names: [], met: ['Lamp', 'ant', 7] } })
    expect(r.words).toHaveLength(8)
    expect(r.met).toEqual(['ink', 'jam', 'lamp'])
  })
  it('형식 검사', () => {
    expect(checkPremeetSplit({})).toEqual([])
    expect(checkPremeetSplit({ premeet: { words: twelve.map((c) => ({ word: c.word })) } })).toHaveLength(1)
    expect(checkPremeetSplit({ premeet: { words: [{ word: 'ant' }], met: ['Ant'] } })).toEqual(['만나는 낱말: 가르치는 낱말과 겹친다'])
    expect(checkPremeetSplit({ premeet: { words: [{ word: 'ant' }], met: ['bee'] } })).toEqual([])
  })
  it('쪽 글을 주면 premeet.names 의 각 이름이 그 꼴로 쪽 글에 있는지 본다 · 안 주면 보지 않는다', () => {
    const e = { premeet: { words: [{ word: 'ant' }], names: ['Anansi', 'Kweku', 'anansi', 'Ana'] } }
    const pages = ['Anansi’s pot was big.', 'Then Kweku ran.']
    expect(checkPremeetSplit(e)).toEqual([])
    expect(checkPremeetSplit(e, pages)).toEqual(['이름: 쪽 글에 그 꼴로 없다 — anansi', '이름: 쪽 글에 그 꼴로 없다 — Ana'])
    expect(checkPremeetSplit({ premeet: { words: [], names: ["Anansi's"] } }, pages)).toEqual([])
    expect(checkPremeetSplit({ premeet: { words: [] } }, pages)).toEqual([])
    expect(nameInPages('Mr. Rao', ['Then Mr. Rao came.'])).toBe(true)
    expect(nameInPages('Rao', ['Raoul came.'])).toBe(false)
  })
})

describe('dailyTaughtCount', () => {
  it('하루 상한은 가르치는 낱말만 센다(만나는 낱말·아는 낱말·중복 제외)', () => {
    const a = { premeet: { words: [{ word: 'ant' }, { word: 'bee' }], met: ['cat', 'dog', 'egg'] } }
    const b = { premeet: { words: [{ word: 'bee' }, { word: 'fox' }], met: ['goat'] } }
    expect(dailyTaughtCount([a, b])).toBe(3)
    expect(dailyTaughtCount([a, b], new Set(['ant']))).toBe(2)
  })
})

describe('checkBookMaterials — 미리 만날 낱말 검사 연결', () => {
  it('premeet 이 없으면 통과, 가르치는 낱말 9개·겹치는 met 은 문제로 낸다', async () => {
    const { checkBookMaterials } = await import('../book-bundle')
    expect(checkBookMaterials({}, 4)).toEqual([])
    const words = Array.from({ length: 9 }, (_, i) => ({ word: `w${i}`, layer: 'story' as const, page: 1 }))
    expect(checkBookMaterials({ premeet: { words, names: [] } }, 4).some((m) => m.startsWith('가르치는 낱말'))).toBe(true)
    const over = { premeet: { words: [{ word: 'kite', layer: 'story' as const, page: 1 }], names: [], met: ['kite'] } }
    expect(checkBookMaterials(over as never, 4)).toContain('만나는 낱말: 가르치는 낱말과 겹친다')
  })
})
