// @vitest-environment happy-dom
import React, { act, useEffect } from 'react'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { KidsActivity, KidsCourse } from '@/components/kids/contracts'
import { buildIslandOne } from '@/lib/play-content/island-one'
import { buildLetterIsland } from '@/lib/play-content/letter-island'
import { WORD_ART } from '../../../game-art/word-art.generated'
import { UNGRADED, handledWords, meaningScene, planScenes, soundScene, spellUnits } from '../word-scenes'

const stub = vi.hoisted(() => ({ ready: true, props: null as null | { onReady: () => void; onEnd: () => void; line: { text: string } } }))
vi.mock('@/components/kids/useKidsAudio', () => ({ useKidsAudio: () => ({ play: vi.fn((_: string, o?: { onEnd?: () => void }) => { o?.onEnd?.(); return Promise.resolve() }), stop: vi.fn() }) }))
const pixi = vi.hoisted(() => ({ load: (): Promise<unknown> => new Promise(() => undefined) }))
vi.mock('pixi.js', async importOriginal => { const real = await importOriginal<typeof import('pixi.js')>(); return { ...real, Assets: { load: () => pixi.load() } } })
const tracked = vi.hoisted(() => ({ list: [] as { action: string; activity: string }[] }))
vi.mock('@/lib/analytics/client', () => ({ track: (e: { props: { action: string; activity: string } }) => { tracked.list.push(e.props) } }))
vi.mock('next/dynamic',() => ({ default: () => function Scene(p: { onReady: () => void; onEnd: () => void; line: { text: string } }) { stub.props = p; useEffect(() => { if (stub.ready) p.onReady() }, []); return <i data-stub="" /> } }))
import { ANIMALS } from '../../animals/animals-scene'
import { BODY_WORDS } from '../../body/body-scene'
import { COLOR_WORDS } from '../../color/parts'
import { FRIENDS } from '../../rig/friend-rig'
import { deskFor, nextSceneAt, sceneAssets, SCENE_BUILD_AFTER_MS, SCENE_GRACE_MS, SCENE_WAIT_MS, useWordScenes } from '../useWordScenes'

const one = buildIslandOne(), two = buildLetterIsland(), all = [...one.courses, ...two.courses]
describe('낱말 → 장면 계획', () => {
  it('하루 둘까지, 잇달아 넣지 않고, 마지막 활동 뒤에는 없다', () => { for (const c of all) { const at = [...planScenes(c, WORD_ART).keys()].sort((a, b) => a - b); expect(at.length).toBeLessThanOrEqual(2); if (at.length === 2) expect(at[1] - at[0]).toBeGreaterThan(1); for (const i of at) expect(i).toBeLessThan(c.activities.length - 1) } })
  it('방금 끝낸 활동에서 아이가 다룬 낱말이고, 소리는 그 활동의 녹음이다. 하루에 같은 낱말은 한 번', () => { for (const c of all) { const p = planScenes(c, WORD_ART); expect(new Set([...p.values()].map(s => s.word)).size).toBe(p.size); for (const [i, s] of p) { const w = handledWords(c.activities[i]).find(x => x.word.toLowerCase() === s.word); expect(w, `${c.id} ${s.word}`).toBeTruthy(); expect(s.audio).toBe(w!.audio) } } })
  it('따라 쓰기 · 책 읽기 뒤에는 잡지 않는다 · 맞고 틀림이 없는 활동 뒤에는 잡는다(28차 게시판 14)', () => {
    const kinds = new Set<string>()
    for (const c of all) for (const i of planScenes(c, WORD_ART).keys()) { expect(UNGRADED.has(c.activities[i].kind), `${c.id} ${c.activities[i].kind}`).toBe(false); kinds.add(c.activities[i].kind) }
    expect(['picture-card', 'chant', 'picture-match', 'word-bingo', 'repeat'].some(k => kinds.has(k))).toBe(true)
  })
  it('계획된 장면의 그림이 모두 있다', () => { const seen = new Set<string>(); for (const c of all) for (const s of planScenes(c, WORD_ART).values()) for (const src of sceneAssets(s, WORD_ART).images) seen.add(src); expect(seen.size).toBeGreaterThan(20); for (const src of seen) expect(existsSync(join(process.cwd(), 'public', src)), src).toBe(true) })
  it('고슴도치는 섬 2 의 글자 책상에만 있고 그 그림이 있다', () => { expect(deskFor({ unitId: 'sky-things' })).not.toHaveProperty('friend'); const f = (deskFor({ unitId: 'i2-l10-u1' }) as { friend: { name: keyof typeof FRIENDS; atlas: string } }).friend; expect(FRIENDS[f.name]).toBeTruthy(); expect(existsSync(join(process.cwd(), 'public', f.atlas))).toBe(true) })
  it('뜻 장면이 있는 섬 1 의 낱말은 모두 한 번은 나온다(뜻이 옅은 물건 기계는 뺀다)', () => { const can = new Set<string>(), got = new Set<string>(); for (const c of one.courses) { for (const a of c.activities.slice(0, -1)) if (!UNGRADED.has(a.kind)) for (const w of handledWords(a)) if ((meaningScene(w.word, WORD_ART)?.scene ?? 'item') !== 'item') can.add(w.word.toLowerCase()); for (const s of planScenes(c, WORD_ART).values()) got.add(s.word) } expect([...can].filter(w => !got.has(w))).toEqual([]) })
  it('첫날 첫 활동 뒤에 해가 뜬다', () => { const c = one.courses.find(x => x.unitId === 'sky-things' && x.dayInUnit === 1)!; expect(planScenes(c, WORD_ART).get(0)).toMatchObject({ scene: 'weather', word: 'sun' }) })
  it('같은 유닛의 이웃한 날에 어제와 똑같은 두 낱말 짝이 거의 없다(29차 150일 걷기: 23일 → 8일)', () => {
    const order = one.islands[0].levels.flatMap(l => l.unitIds).flatMap(u => one.units.find(x => x.id === u)!.courseIds.map(id => one.courses.find(c => c.id === id)!))
    const pair = (c: KidsCourse) => [...planScenes(c, WORD_ART).values()].map(s => s.word).sort().join()
    let same = 0
    for (let i = 1; i < order.length; i++) if (order[i].unitId === order[i - 1].unitId && pair(order[i]).includes(',') && pair(order[i]) === pair(order[i - 1])) same++
    expect(same).toBeLessThanOrEqual(8)
  })
  it('같은 코스면 늘 같은 계획',() => { for (const c of all.slice(0, 30)) expect([...planScenes(c, WORD_ART)]).toEqual([...planScenes(c, WORD_ART)]) })
  it('살아 있는 것·색은 기계에서 나오지 않는다. 그림이 없으면 장면도 없다', () => { for (const w of ['white', 'hair', 'queen']) expect(meaningScene(w, WORD_ART)).toBeNull(); for (const w of ['happy', 'sad']) expect(meaningScene(w, {})).toEqual({ scene: 'feel', word: w }); for (const w of ['big', 'small']) expect(meaningScene(w, {})).toEqual({ scene: 'size', word: w }); for (const w of ['egg', 'milk', 'water', 'rice']) expect(meaningScene(w, {})).toEqual({ scene: 'food', word: w }); for (const w of ['six', 'seven', 'eight', 'nine', 'ten']) expect(meaningScene(w, {})).toEqual({ scene: 'number', word: w }); for (const [w, scene] of [['bus', 'ride'], ['banana', 'snack'], ['elephant', 'beast'], ['door', 'door']]) expect(meaningScene(w, {})).toEqual({ scene, word: w }); for (const w of ['bed', 'tree', 'sleep']) expect(meaningScene(w, {})).toEqual({ scene: 'home', word: w }); for (const w of ['run', 'sit', 'eat']) expect(meaningScene(w, {})).toEqual({ scene: 'do', word: w }); for (const w of ['mom', 'dad', 'baby', 'brother', 'sister', 'family']) { expect(meaningScene(w, WORD_ART)).toEqual({ scene: 'family', word: w }); expect(meaningScene(w, {})).toBeNull() } for (const w of COLOR_WORDS) expect(meaningScene(w, WORD_ART)).toEqual({ scene: 'color', word: w }); for (const w of BODY_WORDS) expect(meaningScene(w, WORD_ART)).toEqual({ scene: 'body', word: w }); expect(meaningScene('ear', {})).toBeNull(); for (const w of ANIMALS) { expect(meaningScene(w, WORD_ART)).toEqual({ scene: 'animal', word: w }); expect(meaningScene(w, {})).toBeNull() } expect(meaningScene('sun', {})).toBeNull(); expect(meaningScene('rain', {})).not.toBeNull() })
  it('한 조각이 한 소리인 낱말만 나눈다', () => {
    expect([['cat', 'c a t'], ['ship', 'sh i p'], ['duck', 'd u ck'], ['bell', 'b e ll'], ['stop', 's t o p'], ['bed', 'b e d']].map(([w]) => spellUnits(w)?.join(' '))).toEqual(['c a t', 'sh i p', 'd u ck', 'b e ll', 's t o p', 'b e d'])
    for (const w of ['cake', 'moon', 'car', 'cow', 'day', 'cold', 'up', 'eye', 'rain', 'two', 'star', 'book']) expect(spellUnits(w), w).toBeNull()
  })
  it('글자 바꾸기는 조각 하나만 다를 때', () => { const w = (word: string) => ({ word, audio: `/${word}.wav` }) as never, act0 = (from: string, target: string) => ({ id: 'a', kind: 'word-change', from: w(from), target: w(target), index: 0, choices: [], answer: '', instruction: '', instructionAudio: '' }) as KidsActivity, end = { ...act0('a', 'b'), kind: 'book', pages: [] } as unknown as KidsActivity
    expect(planScenes({ activities: [act0('cat', 'hat'), end] }, WORD_ART).get(0)).toMatchObject({ scene: 'swap', word: 'hat', units: ['h', 'a', 't'], from: { units: ['c', 'a', 't'] } }); expect(planScenes({ activities: [act0('cat', 'bed'), end] }, WORD_ART).get(0)?.scene).not.toBe('swap') })
})
describe('띄우고 걷기 — 길을 막지 않는다', () => {
  const course = one.courses.find(x => x.unitId === 'sky-things' && x.dayInUnit === 1)! as KidsCourse
  let root: Root, host: HTMLElement, h: ReturnType<typeof useWordScenes>
  const Probe = ({ on, quiet = false }: { on: boolean; quiet?: boolean }) => { h = useWordScenes(course, on, 0, quiet); return <>{h.layer}</> }
  beforeEach(() => { (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true; pixi.load = () => new Promise(() => undefined); stub.ready = true; stub.props = null; tracked.list = []; host = document.body.appendChild(document.createElement('div')); root = createRoot(host) })
  afterEach(async () => { vi.useRealTimers(); await act(async () => root.unmount()); host.remove() })
  const mount = async (on: boolean) => { await act(async () => root.render(<Probe on={on} />)); for (let i = 0; i < 10; i++) await act(async () => { await new Promise(r => setTimeout(r, 10)) }) }
  it('다 보면 풀리고, 걷을 때까지 화면에 남는다', async () => {
    await mount(true); let over = false; await act(async () => { void h.show(0).then(() => { over = true }) })
    expect(host.querySelector('[data-word-scene=weather][data-word=sun][data-ready]')).not.toBeNull(); expect(stub.props?.line.text).toBe('sun'); expect(over).toBe(false)
    await act(async () => { stub.props!.onEnd(); await new Promise(r => setTimeout(r, 560)) }); expect(over).toBe(true); expect(host.querySelector('[data-word-scene]')).not.toBeNull()
    await act(async () => h.clear()); expect(host.querySelector('[data-word-scene]')).toBeNull()
  })
  it('꺼짐 · 계획에 없는 활동은 바로 풀린다', async () => { await mount(false); await h.show(0); expect(host.innerHTML).toBe(''); await mount(true); await h.show(1); expect(host.innerHTML).toBe('') })
  it('그림이 늦으면 보여 주지 않고 넘어간다', async () => { stub.ready = false; await mount(true); let over = false; await act(async () => { void h.show(0).then(() => { over = true }) }); await act(async () => { await new Promise(r => setTimeout(r, SCENE_WAIT_MS + 60)) }); expect(over).toBe(true); expect(host.innerHTML).toBe('') })
  describe('나왔는지 · 건너뛴 까닭을 남긴다(29차)', () => {
    const kind = course.activities[0].kind
    const mountQuiet = async () => { await act(async () => root.render(<Probe on quiet />)); for (let i = 0; i < 10; i++) await act(async () => { await new Promise(r => setTimeout(r, 10)) }) }
    it('나오면 scene_shown 한 번', async () => { await mount(true); await act(async () => { void h.show(0) }); await act(async () => { stub.props!.onEnd(); await new Promise(r => setTimeout(r, 560)) }); expect(tracked.list).toEqual([{ action: 'scene_shown', activity: kind }]) })
    it('늦으면 scene_late', async () => { stub.ready = false; await mount(true); await act(async () => { void h.show(0) }); await act(async () => { await new Promise(r => setTimeout(r, SCENE_WAIT_MS + 60)) }); expect(tracked.list).toEqual([{ action: 'scene_late', activity: kind }]) })
    it('틀려서 건너뛰면 scene_wrong · 계획에 없는 자리는 남기지 않는다', async () => { await mount(true); h.skip(0); h.skip(1); expect(tracked.list).toEqual([{ action: 'scene_wrong', activity: kind }]) })
    it('이야기 날에는 띄우지 않고 scene_story', async () => { await mountQuiet(); await h.show(0); expect(host.innerHTML).toBe(''); h.skip(0); expect(tracked.list).toEqual([{ action: 'scene_story', activity: kind }, { action: 'scene_story', activity: kind }]) })
    it('꺼져 있으면 아무것도 남기지 않는다', async () => { await mount(false); await h.show(0); h.skip(0); expect(tracked.list).toEqual([]) })
    it('남기는 값은 이벤트 검사를 통과한다', async () => { const { kidsPropsValid } = await import('@/lib/analytics/events'); for (const action of ['scene_shown', 'scene_late', 'scene_art', 'scene_wrong', 'scene_story']) expect(kidsPropsValid('kids_action', { action, activity: kind })).toBe(true) })
  })
  it('활동하는 동안 다음 장면을 보이지 않게 세워 두고, 부르면 기다림 없이 튼다', async () => {
    pixi.load = () => Promise.resolve(); await mount(true); expect(host.querySelector('[data-word-next]')).toBeNull(); await act(async () => { await new Promise(r => setTimeout(r, SCENE_BUILD_AFTER_MS + 40)) })
    expect(host.querySelector('[data-word-next=sun]')).not.toBeNull(); expect(host.querySelector('[data-word-scene]')).toBeNull(); expect((stub.props as unknown as { hold: boolean }).hold).toBe(true); expect(tracked.list).toEqual([])
    await act(async () => { void h.show(0) }); expect(host.querySelector('[data-word-scene=weather][data-ready]')).not.toBeNull(); expect((stub.props as unknown as { hold: boolean }).hold).toBe(false); expect(tracked.list.map(x => x.action)).toEqual(['scene_shown'])
  })
  it('세워 둔 장면은 틀리면 걷고, 미리 세우다 못 그리면 조용히 걷는다', async () => {
    pixi.load = () => Promise.resolve(); await mount(true); const wait = () => act(async () => { await new Promise(r => setTimeout(r, SCENE_BUILD_AFTER_MS + 40)) }); await wait(); await act(async () => h.skip(0)); expect(host.innerHTML).toBe('')
    await act(async () => root.unmount()); root = createRoot(host); tracked.list = []; await mount(true); await wait(); await act(async () => stub.props!.onEnd()); expect(host.innerHTML).toBe(''); expect(tracked.list).toEqual([]); await wait(); expect(host.innerHTML).toBe('')
  })
  it('보는 중에 나가도 풀린다',async () => { await mount(true); let over = false; await act(async () => { void h.show(0).then(() => { over = true }) }); await act(async () => root.unmount()); await act(async () => undefined); expect(over).toBe(true); root = createRoot(host) })
  it('다음 장면은 앞선 활동에서부터 데운다: 지금 자리부터 가장 가까운 장면', () => { const c = all.find(q => planScenes(q, WORD_ART).size === 2)!, plan = planScenes(c, WORD_ART), [a, b] = [...plan.keys()].sort((x, y) => x - y); expect(nextSceneAt(plan, 0)).toBe(a); expect(nextSceneAt(plan, a)).toBe(a); expect(nextSceneAt(plan, a + 1)).toBe(b); expect(nextSceneAt(plan, b + 1)).toBeNull() })
  it('그림이 다 준비됐는데 무대가 늦으면 조금 더 기다리고, 그래도 안 되면 넘어간다', async () => { pixi.load = () => Promise.resolve(); stub.ready = false; await mount(true); let over = false; await act(async () => { void h.show(0).then(() => { over = true }) }); await act(async () => { await new Promise(r => setTimeout(r, SCENE_WAIT_MS + 60)) }); expect(over).toBe(false); await act(async () => { await new Promise(r => setTimeout(r, SCENE_GRACE_MS)) }); expect(over).toBe(true); expect(tracked.list.map(x => x.action)).toEqual(['scene_late']) })
  it('그림을 받지 못했으면 기다리지 않고 scene_art', async () => { pixi.load = () => Promise.reject(new Error('x')); stub.ready = false; await mount(true); await act(async () => { void h.show(0) }); await act(async () => { await new Promise(r => setTimeout(r, SCENE_WAIT_MS + 60)) }); expect(tracked.list.map(x => x.action)).toEqual(['scene_art']) })
})

describe('섬 3 의 소리 장면', () => {
  const pic = (n: string) => ({ src: `/kids/media/word-island/${n}.webp`, x: 0, y: 0, columns: 1, rows: 1 }), w = (word: string) => ({ word, ko: word, audio: `/a/${word}.wav`, picture: pic(word) }) as never
  const was = (word: string) => ({ scene: 'slot', word, template: 'puppet', picture: pic(word), audio: `/a/${word}.wav` }) as never
  it('글자를 바꾼 활동 뒤에는 바뀌는 글자 하나가 보이고, 한 조각이 넘게 다르면 새로 이어 붙인다', () => {
    const swap = soundScene({ kind: 'word-change', from: w('ship'), target: w('shop') } as never, was('shop')); expect(swap).toMatchObject({ scene: 'swap', word: 'shop', units: ['sh', 'o', 'p'], from: { units: ['sh', 'i', 'p'] }, audio: '/a/shop.wav' })
    expect(soundScene({ kind: 'word-change', from: w('cat'), target: w('shop') } as never, was('shop'))).toMatchObject({ scene: 'build', units: ['sh', 'o', 'p'] })
  })
  it('규칙대로 읽히지 않는 낱말, 그림이 없는 낱말, 소리를 다루지 않은 활동은 그대로 둔다', () => {
    for (const a of [{ kind: 'letter-tiles', target: w('story') }, { kind: 'letter-tiles', target: { word: 'ship', ko: 'x', audio: 'y' } }, { kind: 'spell-pick', target: w('ship') }]) { const old = was((a.target as { word: string }).word); expect(soundScene(a as never, old)).toBe(old) }
  })
})
