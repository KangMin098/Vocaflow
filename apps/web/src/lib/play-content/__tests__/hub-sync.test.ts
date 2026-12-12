// apps/web/src/lib/play-content/__tests__/hub-sync.test.ts
import { describe, expect, it } from 'vitest'
import { HUB_SYNC_META, hubKey, mergeHubState, mergeValue, sameState, snapshot, storageKey, validHubState } from '../hub-sync'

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
