// apps/web/src/lib/play-content/__tests__/hub-sync.test.ts
import { describe, expect, it } from 'vitest'
import { GROWTH_FLOOR_WORDS_MAX, HUB_SYNC_MARK, HUB_SYNC_META, hasMark, hubKey, markState, mergeHubState, mergeValue, readMarks, sameState, snapshot, storageKey, validHubState, withoutMark } from '../hub-sync'
import { EMPTY_GARDEN, harvest, plant, water, type GardenState, type SeedId } from '../garden'
import { appendCare, careToSave, careTotalSpent, cleanCareStore, EMPTY_CARE, type CareStore } from '../pet-care'

const child = '10000000-0000-4000-8000-000000000001'
const other = '20000000-0000-4000-8000-000000000002'

describe('hub-sync keys', () => {
  it('maps only this child\'s hub keys and round-trips them', () => {
    expect(hubKey(`everyen-play-paid:${child}`, child)).toBe('everyen-play-paid:*')
    expect(hubKey(`everyen-play-petname:${child}:dragon`, child)).toBe('everyen-play-petname:*:dragon')
    expect(storageKey('everyen-play-petname:*:dragon', child)).toBe(`everyen-play-petname:${child}:dragon`)
    expect(storageKey(hubKey(`everyen-play-tree-feed:${child}`, child)!, child)).toBe(`everyen-play-tree-feed:${child}`)
  })
  it('skips other children, device-only and foreign keys', () => {
    expect(hubKey(`everyen-play-paid:${other}`, child)).toBeNull()
    expect(hubKey(`everyen-play-growth-tab:${child}`, child)).toBeNull()
    expect(hubKey(HUB_SYNC_META(child), child)).toBeNull()
    expect(hubKey('everyen-play-best:wordblitz', child)).toBeNull()
    expect(hubKey(`vocaflow-kids-session-v1:${child}`, child)).toBeNull()
    expect(hubKey(`everyen-play-paid:${child}:a:b`, child)).toBeNull()
  })
  it('rejects server keys that would escape the namespace', () => {
    for (const bad of ['everyen-play-paid', 'other:*', 'everyen-play-paid:x', 'everyen-play-PAID:*', 'everyen-play-paid:*:../x', 'everyen-play-sync-meta:*', 'everyen-play-growth-tab:*']) expect(storageKey(bad, child)).toBeNull()
    expect(storageKey('everyen-play-paid:*', 'not-a-uuid')).toBeNull()
  })
  it('snapshots in sorted key order', () => {
    const store: Record<string, string> = { [`everyen-play-home:${child}`]: '{}', [`everyen-play-care:${child}`]: '[]', [`everyen-play-home:${other}`]: '{"x":1}' }
    expect(Object.keys(snapshot(Object.keys(store), key => store[key], child))).toEqual(['everyen-play-care:*', 'everyen-play-home:*'])
  })
})

describe('hub-sync merge', () => {
  it('unions arrays with server order first, de-duplicating', () => {
    expect(mergeValue('["a","b"]', '["b","c"]')).toBe('["a","b","c"]')
    expect(mergeValue('[{"d":1}]', '[{"d":1},{"d":2}]')).toBe('[{"d":1},{"d":2}]')
  })
  it('keeps the larger number and shallow-merges objects with this device winning a clash', () => {
    expect(mergeValue('7', '3')).toBe('7')
    expect(mergeValue('{"hat":160,"box":300}', '{"hat":160,"cake":20}')).toBe('{"hat":160,"box":300,"cake":20}')
    expect(mergeValue('"dragon"', '"kiko"')).toBe('"kiko"')
    expect(mergeValue('dragon', 'kiko')).toBe('kiko')
  })
  it('spends coins once per purchase even when two pads both bought things', () => {
    const merged = mergeHubState({ 'everyen-play-paid:*': '{"hat":160}' }, { 'everyen-play-paid:*': '{"cake":20}' }, {})
    expect(JSON.parse(merged['everyen-play-paid:*'])).toEqual({ hat: 160, cake: 20 })
  })
  it('three-way: a key untouched on this pad takes the other pad\'s value', () => {
    const base = { 'everyen-play-companion:*': 'dragon' }
    expect(mergeHubState({ 'everyen-play-companion:*': 'kiko' }, { 'everyen-play-companion:*': 'dragon' }, base)['everyen-play-companion:*']).toBe('kiko')
    expect(mergeHubState({ 'everyen-play-companion:*': 'dragon' }, { 'everyen-play-companion:*': 'nova' }, base)['everyen-play-companion:*']).toBe('nova')
  })
  it('first open on a fresh pad simply receives the server state', () => {
    const server = { 'everyen-play-home:*': '{"bed":[1,2]}', 'everyen-play-care:*': '[1]' }
    expect(mergeHubState(server, {}, {})).toEqual(server)
  })
  it('is deterministic and compares by value', () => {
    const a = mergeHubState({ b: '1', a: '2' }, {}), b = mergeHubState({ a: '2', b: '1' }, {})
    expect(Object.keys(a)).toEqual(['a', 'b'])
    expect(sameState(a, b)).toBe(true)
    expect(sameState(a, { a: '2' })).toBe(false)
  })
})

describe('hub-sync validation', () => {
  it('accepts well-formed state and refuses bad shapes or oversize', () => {
    expect(validHubState({ 'everyen-play-paid:*': '{}' })).toBe(true)
    expect(validHubState({})).toBe(true)
    for (const bad of [null, [], 'x', { 'everyen-play-paid:*': 1 }, { 'bad-key': 'x' }, { 'everyen-play-paid:*': 'x'.repeat(90_001) }]) expect(validHubState(bad)).toBe(false)
  })
})

describe('hub-sync nested three-way merge', () => {
  it('keeps both pads\' edits to different fields of one object', () => {
    const base = '{"plots":[null,null],"vases":0,"decor":[]}'
    const server = '{"plots":["daisy",null],"vases":0,"decor":[]}'
    const local = '{"plots":[null,null],"vases":0,"decor":["flag"]}'
    expect(JSON.parse(mergeValue(server, local, base))).toEqual({ plots: ['daisy', null], vases: 0, decor: ['flag'] })
  })
  it('positional arrays merge slot by slot — each pad\'s own plot survives', () => {
    const base = '{"plots":[null,null]}'
    expect(JSON.parse(mergeValue('{"plots":["daisy",null]}', '{"plots":[null,"rose"]}', base))).toEqual({ plots: ['daisy', 'rose'] })
  })
  it('a plot harvested on another pad is not revived by this pad\'s stale copy', () => {
    const base = '{"plots":["daisy",null],"earned":10}'
    const server = '{"plots":[null,null],"earned":16}'
    const local = '{"plots":["daisy","rose"],"earned":10}'
    expect(JSON.parse(mergeValue(server, local, base))).toEqual({ plots: [null, 'rose'], earned: 16 })
  })
  it('keeps identical log entries made on two pads (same snack twice is two purchases)', () => {
    const base = '[{"d":5,"i":"cookie"}]'
    const server = '[{"d":5,"i":"cookie"},{"d":6,"i":"cake"}]'
    const local = '[{"d":5,"i":"cookie"},{"d":6,"i":"cake"},{"d":6,"i":"cake"}]'
    expect(JSON.parse(mergeValue(server, local, base))).toHaveLength(4)
    expect(JSON.parse(mergeValue('[{"d":6,"i":"cake"}]', '[{"d":6,"i":"cake"},{"d":6,"i":"cake"}]'))).toHaveLength(2)
  })
  it('adds both pads\' growth to spent/earned counters but keeps max for seen levels', () => {
    expect(JSON.parse(mergeValue('{"paid":30,"stage":3}', '{"paid":25,"stage":3}', '{"paid":20,"stage":2}'))).toEqual({ paid: 35, stage: 3 })
    expect(JSON.parse(mergeValue('{"refunded":4}', '{"refunded":6}', '{"refunded":2}'))).toEqual({ refunded: 8 })
  })
  it('still unions without a base and keeps non-JSON strings from this pad', () => {
    expect(mergeValue('{"a":[1]}', '{"a":[2]}')).toBe('{"a":[1,2]}')
    expect(mergeValue('dragon', 'kiko', 'dragon')).toBe('kiko')
  })
})

/* 독립 심사 재현(probe/merge.mts) 회귀 — 정원·돌봄은 키 이름으로 전용 규칙을 탄다. 원칙: 쓴 금화 = 남은 기록이 증명하는 지출 */
const GARDEN = 'everyen-play-garden:*'
const CARE = 'everyen-play-care:*'
const empty12 = () => Array<unknown>(12).fill(null)
const gardenBase = { plots: empty12(), vase: [] as string[], paid: 0, refunded: 0, earned: 0, harvests: 0, decor: [null, null, null, null] }
const plotsWith = (cells: Record<number, unknown>) => empty12().map((plot, i) => (i in cells ? cells[i] : plot))
const mergeGardenJson = (server: unknown, local: unknown, base?: unknown) =>
  JSON.parse(mergeValue(JSON.stringify(server), JSON.stringify(local), base === undefined ? undefined : JSON.stringify(base), GARDEN))
const SEED_PRICE: Record<string, number> = { daisy: 6, tulip: 10 }
/** 밭에 남은 씨앗값 합 — 정원 순지출(paid − refunded)과 같아야 한다 */
const seedValue = (plots: unknown[]) => plots.reduce<number>((sum, plot) => sum + (plot && typeof plot === 'object' ? SEED_PRICE[(plot as { seed: string }).seed] ?? 0 : 0), 0)

describe('hub-sync 정원 — 같은 칸 충돌(A) · 거둠 대 물(B)', () => {
  it('A: 두 기기가 같은 빈 밭에 심으면 두 송이가 모두 남고(이 기기 것은 빈 밭으로) 쓴 금화 = 남은 밭 값', () => {
    const a = { ...gardenBase, plots: plotsWith({ 0: { seed: 'daisy', plantedAt: 10 } }), paid: 6 }
    const b = { ...gardenBase, plots: plotsWith({ 0: { seed: 'tulip', plantedAt: 10 } }), paid: 10 }
    const merged = mergeGardenJson(a, b, gardenBase)
    expect(merged.plots[0]).toEqual({ seed: 'daisy', plantedAt: 10 })
    expect(merged.plots[1]).toEqual({ seed: 'tulip', plantedAt: 10 })
    expect(merged.paid).toBe(16)
    expect(merged.paid - merged.refunded).toBe(seedValue(merged.plots))
    // 서버 키 없이(도구·시험) 불러도 정원 모양을 알아본다
    expect(JSON.parse(mergeValue(JSON.stringify(a), JSON.stringify(b), JSON.stringify(gardenBase))).plots[1]).toEqual({ seed: 'tulip', plantedAt: 10 })
  })

  it('A: 값이 같은 다른 씨앗을 같은 칸에 심어도(늘어난 paid 가 같아도) 둘 다 값을 냈으니 두 송이 · 두 값', () => {
    const a = { ...gardenBase, plots: plotsWith({ 2: { seed: 'daisy', plantedAt: 10 } }), paid: 6 }
    const b = { ...gardenBase, plots: plotsWith({ 2: { seed: 'daisy', plantedAt: 11 } }), paid: 6 }
    const merged = mergeGardenJson(a, b, gardenBase)
    expect(merged.plots.filter(Boolean)).toHaveLength(2)
    expect(merged.paid).toBe(12)
    expect(merged.paid - merged.refunded).toBe(seedValue(merged.plots))
  })

  it('A: 같은 칸에 똑같은 꽃(같은 씨앗·같은 날)이 양쪽에 있으면 이미 맞춘 같은 심기 — 한 송이로 둔다', () => {
    const plot = { seed: 'daisy', plantedAt: 10 }
    const a = { ...gardenBase, plots: plotsWith({ 2: plot }), paid: 6 }
    const b = { ...gardenBase, plots: plotsWith({ 2: { ...plot, wateredDay: 10 } }), paid: 6, decor: ['flag', null, null, null] }
    const merged = mergeGardenJson(a, b, gardenBase)
    expect(merged.plots.filter(Boolean)).toEqual([{ seed: 'daisy', plantedAt: 10, wateredDay: 10 }])
    expect(merged.paid).toBe(6)
  })

  it('A: 옮길 빈 밭이 없으면 그 씨앗값을 돌려받은 금화(refunded)로 되돌린다', () => {
    const full = plotsWith(Object.fromEntries([1, 2, 3, 4, 5].map(i => [i, { seed: 'daisy', plantedAt: 1 }])))
    const base = { ...gardenBase, plots: full, paid: 30 }
    const a = { ...base, plots: full.map((plot, i) => (i === 0 ? { seed: 'daisy', plantedAt: 10 } : plot)), paid: 36 }
    const b = { ...base, plots: full.map((plot, i) => (i === 0 ? { seed: 'tulip', plantedAt: 10 } : plot)), paid: 40 }
    const merged = mergeGardenJson(a, b, base)
    expect(merged.plots[0]).toEqual({ seed: 'daisy', plantedAt: 10 })
    // 6칸 밭이 다 찼다 — 열린 것이 확실하지 않은 7번째 칸으로 옮기지 않는다
    expect(merged.plots.slice(6).every((plot: unknown) => plot === null)).toBe(true)
    expect(merged.paid).toBe(46)
    expect(merged.refunded).toBe(10)
    expect(merged.paid - merged.refunded).toBe(seedValue(merged.plots))
  })

  it('A: 아이가 본 밭(seenPlots 9)까지는 열린 칸으로 보고 옮긴다', () => {
    const full = plotsWith(Object.fromEntries([1, 2, 3, 4, 5].map(i => [i, { seed: 'daisy', plantedAt: 1 }])))
    const base = { ...gardenBase, plots: full, paid: 30, seenPlots: 9 }
    const a = { ...base, plots: full.map((plot, i) => (i === 0 ? { seed: 'daisy', plantedAt: 10 } : plot)), paid: 36 }
    const b = { ...base, plots: full.map((plot, i) => (i === 0 ? { seed: 'tulip', plantedAt: 10 } : plot)), paid: 40 }
    const merged = mergeGardenJson(a, b, base)
    expect(merged.plots[6]).toEqual({ seed: 'tulip', plantedAt: 10 })
    expect(merged.refunded).toBe(0)
  })

  it('교배로 두 기기에서 똑같이 돋은 새 색 새싹(값 없음)은 한 송이', () => {
    const sprout = { seed: 'tulip', plantedAt: 4, hue: 'orange-tulip' }
    const a = { ...gardenBase, plots: plotsWith({ 3: sprout }), earned: 2 }
    const b = { ...gardenBase, plots: plotsWith({ 3: sprout }), earned: 5 }
    const merged = mergeGardenJson(a, b, gardenBase)
    expect(merged.plots.filter(Boolean)).toEqual([sprout])
    expect(merged.refunded).toBe(0)
  })

  it('B: 한 기기는 거두고 다른 기기는 낡은 화면에서 물을 줘도 밭이 되살아나지 않는다(거둔 쪽이 이긴다)', () => {
    const grown = { seed: 'daisy', plantedAt: 1 }
    const base = { ...gardenBase, plots: plotsWith({ 0: grown }), paid: 6 }
    const harvested = { ...base, plots: empty12(), vase: ['daisy'], refunded: 5, earned: 3, harvests: 1 }
    const watered = { ...base, plots: plotsWith({ 0: { ...grown, wateredDay: 99, quality: 1 } }) }
    for (const [server, local] of [[harvested, watered], [watered, harvested]]) {
      const merged = mergeGardenJson(server, local, base)
      expect(merged.plots[0]).toBeNull()
      expect(merged.vase).toEqual(['daisy'])
      expect(merged.refunded).toBe(5)
    }
  })

  it('B: 거두고 새로 심은 밭은 다른 기기의 옛 꽃 물 주기에 덮이지 않는다', () => {
    const grown = { seed: 'daisy', plantedAt: 1 }
    const base = { ...gardenBase, plots: plotsWith({ 0: grown }), paid: 6 }
    const replanted = { ...base, plots: plotsWith({ 0: { seed: 'tulip', plantedAt: 9 } }), vase: ['daisy'], paid: 16, refunded: 5, harvests: 1 }
    const watered = { ...base, plots: plotsWith({ 0: { ...grown, wateredDay: 8 } }) }
    expect(mergeGardenJson(watered, replanted, base).plots[0]).toEqual({ seed: 'tulip', plantedAt: 9 })
    expect(mergeGardenJson(replanted, watered, base).plots[0]).toEqual({ seed: 'tulip', plantedAt: 9 })
  })

  it('같은 꽃을 두 기기에서 돌보면 물 준 날·품질은 큰 쪽', () => {
    const grown = { seed: 'daisy', plantedAt: 1 }
    const base = { ...gardenBase, plots: plotsWith({ 0: grown }), paid: 6 }
    const a = { ...base, plots: plotsWith({ 0: { ...grown, wateredDay: 5, quality: 1 } }) }
    const b = { ...base, plots: plotsWith({ 0: { ...grown, wateredDay: 7, quality: 2 } }) }
    expect(mergeGardenJson(a, b, base).plots[0]).toEqual({ seed: 'daisy', plantedAt: 1, wateredDay: 7, quality: 2 })
  })

  it('mergeHubState 가 정원 키에 전용 규칙을 쓴다', () => {
    const a = { ...gardenBase, plots: plotsWith({ 0: { seed: 'daisy', plantedAt: 10 } }), paid: 6 }
    const b = { ...gardenBase, plots: plotsWith({ 0: { seed: 'tulip', plantedAt: 10 } }), paid: 10 }
    const merged = JSON.parse(mergeHubState({ [GARDEN]: JSON.stringify(a) }, { [GARDEN]: JSON.stringify(b) }, { [GARDEN]: JSON.stringify(gardenBase) })[GARDEN])
    expect(merged.plots.filter(Boolean)).toHaveLength(2)
  })
})

describe('hub-sync 돌봄 — 옛 배열 · 접힌 객체(C · D)', () => {
  const PRICE: Record<string, number> = { cookie: 5, cake: 20, ball: 10 }
  const rec = (n: number, item = 'cookie', day = 1) => ({ item, day, n })
  type Rec = ReturnType<typeof rec>
  /** 저장값의 쓴 금화 합(접힌 금화 + 남은 기록) — pet-care careTotalSpent 와 같은 식 */
  const spent = (value: unknown): number => {
    const store = Array.isArray(value) ? { log: value as Rec[], foldedCoins: 0 } : value as { log: Rec[]; foldedCoins: number }
    return store.foldedCoins + store.log.reduce((sum, record) => sum + PRICE[record.item], 0)
  }
  const logOf = (value: unknown) => (Array.isArray(value) ? value : (value as { log: unknown[] }).log) as Rec[]
  const mergeCareJson = (server: unknown, local: unknown, base?: unknown) =>
    JSON.parse(mergeValue(JSON.stringify(server), JSON.stringify(local), base === undefined ? undefined : JSON.stringify(base), CARE))

  it('C: 서버는 옛 배열, 이 기기는 접힌 객체여도 서버 쪽 새 기록이 남고 쓴 금화는 두 쪽 지출의 합', () => {
    const baseCare = Array.from({ length: 199 }, (_, n) => rec(n))
    const serverCare = [...baseCare, rec(199, 'cake')]
    const localLog = [...baseCare, rec(199), rec(200)]
    const localCare = { log: localLog.slice(1), cut: 1, foldedCoins: 5, toys: [] }
    const merged = mergeCareJson(serverCare, localCare, baseCare)
    expect(logOf(merged).some(record => record.item === 'cake')).toBe(true)
    expect(spent(merged)).toBe(spent(baseCare) + 20 + 10)
    expect(logOf(merged).length).toBeLessThanOrEqual(200)
    // 순서를 바꿔도(서버가 접힌 객체) 같은 지출
    expect(spent(mergeCareJson(localCare, serverCare, baseCare))).toBe(spent(baseCare) + 30)
    // 키 없이 불러도 돌봄 모양을 알아본다(재현 스크립트 그대로)
    expect(mergeValue(JSON.stringify(serverCare), JSON.stringify(localCare), JSON.stringify(baseCare))).toContain('cake')
  })

  it('D: 다른 기기가 경계를 크게 올려 접어도, 이 기기가 낮은 차례 번호로 더한 기록은 버려지지 않는다', () => {
    const baseCare = Array.from({ length: 199 }, (_, n) => rec(n))
    // 서버(다른 기기): 300개를 더해 접었다 — 경계 299, 그 아래는 금화로만 남음
    const serverAll = [...baseCare, ...Array.from({ length: 300 }, (_, i) => rec(199 + i, 'ball', 2))]
    const serverCare = { log: serverAll.slice(299), cut: 299, foldedCoins: spent(serverAll.slice(0, 299)), toys: ['ball'] }
    // 이 기기: 199 번으로 케이크 하나(경계 아래 번호)
    const localCare = [...baseCare, rec(199, 'cake', 3)]
    const merged = mergeCareJson(serverCare, localCare, baseCare)
    expect(logOf(merged).some(record => record.item === 'cake' && record.day === 3)).toBe(true)
    expect(logOf(merged).every(record => record.n >= (merged as { cut: number }).cut)).toBe(true)
    expect(spent(merged)).toBe(spent(serverCare) + 20)
    expect((merged as { toys: string[] }).toys).toContain('ball')
  })

  it('맞춘 때 이후 두 기기 기록이 같은 차례 번호여도 둘 다 남는다(번호를 새로 매긴다)', () => {
    const baseCare = [rec(0), rec(1)]
    const merged = mergeCareJson([...baseCare, rec(2, 'cake', 2)], [...baseCare, rec(2, 'ball', 2)], baseCare)
    expect(Array.isArray(merged)).toBe(true)
    expect(logOf(merged).map(record => [record.item, record.n])).toEqual([['cookie', 0], ['cookie', 1], ['cake', 2], ['ball', 3]])
    expect(spent(merged)).toBe(10 + 20 + 10)
  })

  it('떠날 때 먼저 올린 같은 기록(서버 = 이 기기의 옛 상태)은 두 번 세지 않는다', () => {
    const baseCare = [rec(0)]
    const leftEarlier = [...baseCare, rec(1, 'cake', 2)]
    const nowLocal = [...leftEarlier, rec(2, 'ball', 2)]
    const merged = mergeCareJson(leftEarlier, nowLocal, baseCare)
    expect(spent(merged)).toBe(spent(nowLocal))
    expect(logOf(merged)).toHaveLength(3)
  })

  it('맞춘 적이 없으면 서버 기록 + 이 기기에만 있는 기록, 접은 금화는 큰 쪽', () => {
    const server = { log: [rec(5), rec(6, 'cake')], cut: 5, foldedCoins: 25, toys: [] }
    const local = [rec(0), rec(1), rec(2), rec(3), rec(4), rec(5), rec(6, 'cake'), rec(7, 'ball')]
    const merged = mergeCareJson(server, local)
    expect(spent(merged)).toBe(25 + 5 + 20 + 10)
    expect(logOf(merged).map(record => record.item)).toEqual(['cookie', 'cake', 'ball'])
  })

  it('한쪽만 바뀌었으면 그 쪽 값 그대로', () => {
    const baseCare = [rec(0)]
    const changed = JSON.stringify([...baseCare, rec(1, 'cake')])
    expect(mergeValue(JSON.stringify(baseCare), changed, JSON.stringify(baseCare), CARE)).toBe(changed)
  })
})

/* ── 독립 심사 Round 8 재현(F3 · D3 · 5 · 8) + 금화 불변식 ─────────────────────────────── */
const g = (state: GardenState) => JSON.stringify(state)
const readGarden = (raw: string) => JSON.parse(raw) as GardenState
const RICH = 10_000

describe('Round 8 F3 — 응답을 잃은 올림 뒤 다른 기기가 올려도 지출을 두 번 세지 않는다', () => {
  // 맞춘 때: 빈 정원. A 패드 데이지 하나(6) — 떠날 때 keepalive(응답 잃음). 그 사이 B 패드 데이지 하나(6)를 올렸다.
  // 보통 규칙으로 합치는 쌓이는 금화 키(SNACK)도 함께 — A 는 6, B 는 4 를 썼다.
  const SNACK = 'everyen-play-snack-test:*'
  const base = { [GARDEN]: g(EMPTY_GARDEN), [SNACK]: '{"spent":0}' }
  const stateA = { [GARDEN]: g(plant(EMPTY_GARDEN, 0, 'daisy', 3, RICH)), [SNACK]: '{"spent":6}' }
  const stateB = { [GARDEN]: g(plant(EMPTY_GARDEN, 1, 'daisy', 3, RICH)), [SNACK]: '{"spent":4}' }
  const sentA = markState(mergeHubState(base, stateA, base), 'padaaaa1', 'nonce001')
  const server4 = sentA // A 의 keepalive 가 착지(revision 4)
  const server5 = markState(mergeHubState(server4, stateB, base), 'padbbbb2', 'nonce002') // B 가 그 위에 합쳐 올림(revision 5)

  it('B 의 합치기는 두 심기를 모두 센다(지출 12)', () => {
    expect(readGarden(server5[GARDEN]).paid).toBe(12)
    expect(readGarden(server5[GARDEN]).plots.filter(Boolean)).toHaveLength(2)
    expect(JSON.parse(server5[SNACK]).spent).toBe(10)
  })
  it('A 가 다시 열면 표지로 착지를 알고 그 올림을 기준으로 합친다 — 최종 지출 합 12(옛 기준이면 18)', () => {
    expect(hasMark(server5, 'padaaaa1', 'nonce001')).toBe(true)
    const fixed = mergeHubState(server5, stateA, sentA)
    expect(readGarden(fixed[GARDEN]).paid).toBe(12)
    expect(readGarden(fixed[GARDEN]).paid - readGarden(fixed[GARDEN]).refunded).toBe(12)
    expect(JSON.parse(fixed[SNACK]).spent).toBe(10)
    // 재현: 착지를 모르고 옛 기준으로 합치면 A 의 지출이 두 번 들어간다(보통 규칙 키 6 + 10 = 16).
    // 정원은 밭별 사건 셈이라 같은 칸의 같은 심기를 한 번으로 알아 옛 기준이어도 12 를 지킨다
    const stale = mergeHubState(server5, stateA, base)
    expect(JSON.parse(stale[SNACK]).spent).toBe(16)
    expect(readGarden(stale[GARDEN]).paid).toBe(12)
  })
  it('표지: 기기마다 마지막 nonce 하나 · 이 기기 저장 키로는 읽지 않는다 · 서버 검사는 통과한다', () => {
    const again = markState(server5, 'padaaaa1', 'nonce003')
    expect(readMarks(again)).toEqual({ padbbbb2: 'nonce002', padaaaa1: 'nonce003' })
    expect(hasMark(again, 'padaaaa1', 'nonce001')).toBe(false)
    expect(withoutMark(again)).not.toHaveProperty(HUB_SYNC_MARK)
    expect(hubKey(`everyen-play-sync-mark:${child}`, child)).toBeNull()
    expect(validHubState(again)).toBe(true)
    let many: Record<string, string> = {}
    for (let i = 0; i < 40; i += 1) many = markState(many, `pad${String(i).padStart(5, '0')}`, `nonce${i}x`)
    expect(Object.keys(readMarks(many))).toHaveLength(24)
    expect(hasMark(many, 'pad00039', 'nonce39x')).toBe(true)
  })
})

describe('Round 8 D3 — 두 기기가 같은 꽃의 서로 다른 밭을 거두면 두 환불이 다 남는다', () => {
  const ripe = { seed: 'daisy' as SeedId, plantedAt: 0 }
  const base: GardenState = { ...EMPTY_GARDEN, plots: EMPTY_GARDEN.plots.map((plot, i) => (i < 2 ? { ...ripe } : plot)), paid: 12 }
  const padA = harvest(base, 0, 5)
  const padB = harvest(base, 1, 5)

  it('환불 10 금화 · 꽃병 2송이 · 두 기기(합치는 순서) 모두 같은 결과', () => {
    expect(padA.refunded).toBe(5)
    expect(padB.refunded).toBe(5)
    const onB = readGarden(mergeValue(g(padA), g(padB), g(base), GARDEN)) // B 기기: 서버 = A
    const onA = readGarden(mergeValue(g(padB), g(padA), g(base), GARDEN)) // A 기기: 서버 = B
    for (const merged of [onA, onB]) {
      expect(merged.refunded).toBe(10)
      expect(merged.vase).toEqual(['daisy', 'daisy'])
      expect(merged.harvests).toBe(2)
      expect(merged.plots.slice(0, 2)).toEqual([null, null])
      expect(merged.paid).toBe(12)
    }
    expect(onA).toEqual(onB)
  })
  it('같은 밭의 같은 꽃을 두 기기에서 거둔 것은 한 번(환불 5 · 꽃 1송이) — 별이 다르면 높은 꽃이 남고 작은 몫만 뺀다', () => {
    const merged = readGarden(mergeValue(g(harvest(base, 0, 5)), g(harvest(base, 0, 5)), g(base), GARDEN))
    expect(merged.refunded).toBe(5)
    expect(merged.vase).toEqual(['daisy'])
    const watered = { ...base, plots: base.plots.map((plot, i) => (i === 0 ? { ...ripe, quality: 3 } : plot)) }
    const high = harvest(watered, 0, 5), low = harvest(base, 0, 5)
    for (const [s, l] of [[high, low], [low, high]]) {
      const out = readGarden(mergeValue(g(s), g(l), g(base), GARDEN))
      expect(out.vase).toEqual(['daisy'])
      expect(out.vaseStars).toEqual([3])
      expect(out.refunded + (out.earned ?? 0)).toBe(Math.max(high.refunded + (high.earned ?? 0), low.refunded + (low.earned ?? 0)))
    }
  })
  it('밭 칸의 모르는 배열 필드(맞힌 날 목록)는 합집합', () => {
    const plot = { seed: 'daisy', plantedAt: 1, signDays: ['2026-12-10'] }
    const at = (cell: unknown) => ({ ...gardenBase, plots: plotsWith({ 0: cell }), paid: 6 })
    const merged = mergeGardenJson(at({ ...plot, signDays: ['2026-12-10', '2026-12-11'] }), at({ ...plot, signDays: ['2026-12-10', '2026-12-12', '2026-12-11'] }), at(plot))
    expect(merged.plots[0].signDays).toEqual(['2026-12-10', '2026-12-11', '2026-12-12'])
  })
})

describe('Round 8 (5) — 같은 날 같은 돌봄 물건을 두 기기에서 사도 두 번으로 남는다', () => {
  const base = appendCare(EMPTY_CARE, { item: 'cookie', day: 1 })
  const raw = (store: CareStore) => JSON.stringify(careToSave(store))
  it('구매 id 가 달라 둘 다 남고, 같은 구매(같은 id)는 한 번', () => {
    const a = appendCare(base, { item: 'cookie', day: 5 }), b = appendCare(base, { item: 'cookie', day: 5 })
    const merged = cleanCareStore(JSON.parse(mergeValue(raw(a), raw(b), raw(base), CARE)))
    expect(merged.log.filter(record => record.day === 5)).toHaveLength(2)
    expect(careTotalSpent(merged)).toBe(15)
    // 떠날 때 먼저 올린 같은 구매(서버 = 이 기기의 옛 상태) — 차례 번호가 달라져도 id 로 한 번
    const later = appendCare(a, { item: 'ball', day: 5 })
    const echoed = cleanCareStore(JSON.parse(mergeValue(raw(a), raw(later), raw(base), CARE)))
    expect(careTotalSpent(echoed)).toBe(careTotalSpent(later))
  })
})

describe('Round 8 (8) — 성장 바닥 · 금화 연출 최고치는 늘기만 한다', () => {
  const FLOOR = 'everyen-play-growth-floor:*'
  it('learned 는 큰 값, words 는 합집합(상한), 한쪽이 낮은 옛 값이어도 서버 값을 덮지 않는다', () => {
    const server = JSON.stringify({ v: 1, learned: 12, words: ['apple', 'bear'] })
    const local = JSON.stringify({ v: 1, learned: 9, words: ['bear', 'cat'] })
    expect(JSON.parse(mergeHubState({ [FLOOR]: server }, { [FLOOR]: local }, { [FLOOR]: server })[FLOOR])).toEqual({ v: 1, learned: 12, words: ['apple', 'bear', 'cat'] })
    const big = JSON.stringify({ v: 1, learned: 3000, words: Array.from({ length: GROWTH_FLOOR_WORDS_MAX - 10 }, (_, i) => `w${i}`) })
    const more = JSON.stringify({ v: 1, learned: 5, words: Array.from({ length: 30 }, (_, i) => `x${i}`) })
    const merged = JSON.parse(mergeValue(big, more, undefined, FLOOR))
    expect(merged.words).toHaveLength(GROWTH_FLOOR_WORDS_MAX)
    expect(merged.words.at(-1)).toBe('x29')
    expect(merged.learned).toBe(3000)
  })
  it('coins-seen 은 큰 값(이 기기가 낮게 써도 되돌아가지 않는다)', () => {
    const KEY = 'everyen-play-coins-seen:*'
    expect(mergeHubState({ [KEY]: '50' }, { [KEY]: '30' }, { [KEY]: '50' })[KEY]).toBe('50')
    expect(mergeHubState({ [KEY]: '50' }, { [KEY]: '70' }, { [KEY]: '50' })[KEY]).toBe('70')
  })
})

describe('불변식 — 어떤 합치기에서도 금화가 기록 없이 줄지 않는다', () => {
  type Op = (state: GardenState) => GardenState
  const ripe = { seed: 'daisy' as SeedId, plantedAt: 0 }
  const base: GardenState = {
    ...EMPTY_GARDEN, paid: 6 * 3 + 10,
    plots: EMPTY_GARDEN.plots.map((plot, i) => (i < 3 ? { ...ripe } : i === 3 ? { seed: 'tulip' as SeedId, plantedAt: 0 } : plot)),
  }
  const ops: Record<string, Op> = {
    h0: s => harvest(s, 0, 9), h1: s => harvest(s, 1, 9), h2: s => harvest(s, 2, 9), h3: s => harvest(s, 3, 9),
    p4d: s => plant(s, 4, 'daisy', 9, RICH), p5t: s => plant(s, 5, 'tulip', 9, RICH), p0r: s => plant(s, 0, 'rose', 9, RICH),
    w4: s => water(s, 4, 10, true, 9),
  }
  const names = Object.keys(ops)
  const runs: string[][] = [[]]
  for (const a of names) { runs.push([a]); for (const b of names) if (b !== a) runs.push([a, b]) }
  const income = (s: GardenState) => s.refunded + (s.earned ?? 0)
  const apply = (run: string[]) => run.reduce((state, name) => ops[name](state), base)

  it('정원: 합친 수입은 어느 기기보다 작지 않고, 합친 지출은 두 기기 지출 기록의 합을 넘지 않는다(두 순서 모두)', () => {
    let checked = 0
    for (const runA of runs) for (const runB of runs.filter((_, i) => i % 3 === 0)) {
      const a = apply(runA), b = apply(runB)
      for (const [s, l] of [[a, b], [b, a]]) {
        const merged = readGarden(mergeValue(g(s), g(l), g(base), GARDEN))
        expect(income(merged)).toBeGreaterThanOrEqual(Math.max(income(a), income(b)))
        expect(merged.paid).toBeLessThanOrEqual(a.paid + b.paid - base.paid)
        // 잔액(수입 − 지출)은 한 기기 잔액에서 다른 기기의 기록된 지출만큼만 줄 수 있다
        for (const [own, other] of [[a, b], [b, a]]) expect(income(merged) - merged.paid).toBeGreaterThanOrEqual(income(own) - own.paid - (other.paid - base.paid))
        expect(merged.vase.length).toBeGreaterThanOrEqual(Math.max(a.vase.length, b.vase.length))
        checked += 1
      }
    }
    expect(checked).toBeGreaterThan(200)
  })
  it('돌봄: 합친 지출 = 맞춘 때 + 두 기기 새 지출(같은 날 같은 물건도 따로)', () => {
    const items = ['cookie', 'cake', 'ball', 'milk'] as const
    const start = [0, 1, 2].reduce<CareStore>((store, i) => appendCare(store, { item: items[i], day: 1 }), EMPTY_CARE)
    const raw = (store: CareStore) => JSON.stringify(careToSave(store))
    for (let x = 0; x < 4; x += 1) for (let y = 0; y < 4; y += 1) {
      let a = start, b = start
      for (let i = 0; i < x; i += 1) a = appendCare(a, { item: items[i], day: 2 })
      for (let i = 0; i < y; i += 1) b = appendCare(b, { item: items[i], day: 2 })
      for (const [s, l] of [[a, b], [b, a]]) {
        const merged = careTotalSpent(cleanCareStore(JSON.parse(mergeValue(raw(s), raw(l), raw(start), CARE))))
        expect(merged).toBe(careTotalSpent(a) + careTotalSpent(b) - careTotalSpent(start))
      }
    }
  })
})
