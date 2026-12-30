// apps/web/src/components/kids/papercut/motion/world/speed/SpeedRun.tsx
// 어른이 여는 재기 화면(아이 화면 아님). 화면마다 5초씩 띄워 실제로 그린 장 수를 세고 표로 보여 준다. 숫자는 이 기기의 것이고 어디로도 보내지 않는다.
'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { FiveFriends } from './FiveFriends'
import { StoryScene } from '../../story/StoryScene'
import { Cabin } from '../../goods/Cabin'
import { SentenceTrainGame } from '../../train/SentenceTrainGame'
import { BeastWordScene } from '../../thing/ThingMoment'
import { newHeroesOn, setNewHeroes } from '../../rig/layered-art'
import { setFriendBlink } from '../../rig/sheet-buddy'
import { MeetMoment } from '../../cast/MeetMoment'
import { GrowMoment } from '../../cast/OneMoment'
import { selfAt } from '../../grow/cast'
import { BodyWordScene } from '../../body/BodyMoment'
import { growthNow, setGrowth } from '../../grow/growth'
import { OpenHarbor } from '../../harbor/OpenHarbor'
import { THEMES } from '../../harbor/plan'
import { SYMBOLS } from '../../symbol/plan'
import { SymbolGrow } from '../../symbol/SymbolMoment'
import { setAir, type Air } from '../air'
import { HomeWorld } from '../HomeWorld'
import { IslandPassage, UnitFlag } from '../IslandOpening'
import { TurnTransition, type TurnRef } from '../../day/TurnTransition'
import { ItemMachine } from '../../machine/MachineMoment'
import { PlaceWalk, type PlaceWalkRef } from '../../place/PlaceWalk'
import { cutsFor, tryCuts, type PadCuts } from '../../cuts'
import { CUT_SAY, headline, judge, padCuts, readBack, SAY, summary, verdict, type Row } from './count'

const P = '/kids/papercut', isl = (i: number) => `${P}/map-island-${i}.webp`
const SEA = { bg: `${P}/world/sea-bg.webp`, waves: [`${P}/world/sea-wave-1.webp`, `${P}/world/sea-wave-2.webp`] as const, clouds: [`${P}/map-cloud-a.webp`, `${P}/map-cloud-b.webp`, `${P}/map-cloud-c.webp`] as const, boat: `${P}/map-boat.webp`, pip: `${P}/body/body-atlas.webp`, mound: `${P}/prop-bookmound.webp`, flag: `${P}/flag-a.webp`, pipSheet: `${P}/pip-sheet-walk.webp`, pipSit: `${P}/castle/pip-sit.webp`, pipCheer: `${P}/pip-pose-cheer.webp` }
const LAND = { sky: `${P}/weather/sky-bg.webp`, field: `${P}/weather/field.webp` }, FLAGS = [`${P}/flag-a.webp`, `${P}/flag-b.webp`, `${P}/flag-c.webp`] as const
const sym = (n: 4 | 6) => ({ atlas: `${P}/symbol/${SYMBOLS[n].name}-atlas.webp`, pip: SEA.pip, machine: `${P}/machine/machine-atlas.webp`, ...LAND })
type Go = { onReady: () => void; onEnd: () => void }
type Scene = { name: string; done: number; air?: Partial<Air>; view: (go: Go) => ReactNode }
const home = (done: number, time?: Air['time'], weather?: Air['weather']) => function HomeView({ onReady }: Go) { return <HomeWorld growth={{ islandsDone: done, levelsDone: done * 5 }} time={time} weather={weather} people onReady={onReady} /> }
// 항구: 배 열 척이 다 떠 있게 주제마다 책 한 권씩. 표지는 앱에 있는 그림
const DOCK = THEMES.map((t, i) => ({ id: t.id, label: t.label, picture: isl((i % 6) + 1), levels: [0, 1, 2, 3].map(l => [{ id: `${t.id}-${l}`, title: t.label, cover: isl(((i + l) % 6) + 1) }]) }))
const meet = (group: 1 | 2 | 3, before: readonly ('pip' | 'bix')[]) => function MeetView(g: Go) { return <MeetMoment group={group} before={before} onPick={() => {}} {...g} /> }
// 자리 찾기: 다리를 건너는 동안이 가장 많이 움직인다. 이음: 덮고 걷기를 이어서 되풀이한다
function WalkView({ onReady }: Go) { const ref = useRef<PlaceWalkRef>(null); return <PlaceWalk ref={ref} start={1} onReady={() => { onReady(); void (async () => { for (let i = 0; i < 4; i++) await ref.current?.cross() })() }} /> }
function TurnView({ onReady }: Go) { const ref = useRef<TurnRef>(null), on = useRef(true); useEffect(() => () => { on.current = false }, []); return <TurnTransition ref={ref} onReady={() => { onReady(); void (async () => { while (on.current && ref.current) { await ref.current.run(() => {}); await new Promise(r => setTimeout(r, 40)) } })() }} /> }
const MACHINE = { atlas: `${P}/machine/machine-atlas.webp`, bg: `${P}/machine/machine-bg.webp`, pipSheet: `${P}/pip-sheet-walk.webp`, pipSit: `${P}/castle/pip-sit.webp`, pipCheer: `${P}/pip-pose-cheer.webp` }
const THING = { pip: `${P}/body/body-atlas.webp`, home: `${P}/home/home-atlas.webp`, ...LAND }
// 하루 학습 끝에 하는 놀이 하나. 소리는 내지 않는다(없는 녹음은 놀이가 스스로 건너뛴다)
const LINE = { text: 'I see a big red bus.', audio: '', pieces: ['I', 'see', 'a big', 'red bus.'], shown: [2, 0, 3, 1] }
function TrainView({ onReady }: Go) { useEffect(() => { let on = true; const t = window.setInterval(() => { if (on && [...document.images].every(i => i.complete)) { on = false; window.clearInterval(t); onReady() } }, 60); return () => { on = false; window.clearInterval(t) } }, [onReady]); return <SentenceTrainGame lesson={[LINE, LINE, LINE]} /> }
const MINE = ['pip', 'tug', 'mip', 'tav', 'dov'].flatMap(f => ['sticker', 'badge', 'keyring', 'stand', 'doll'].map(k => `${f}-${k}`)).concat('pip-figure', 'tug-figure', 'pip-scene', 'kit-poster'), ROOM = { 'pip-figure': 's0-0', 'pip-scene': 's0-1', 'kit-poster': 'w0', 'mip-doll': 's0-2', 'dov-stand': 's0-4', 'tug-doll': 's1-1', 'pip-sticker': 's1-4', 'tug-figure': 's0-5' }, NONE = { bag: [] }
/** 주소를 열면 곧바로 재는 다섯 */
export const QUICK: readonly Scene[] = [
  { name: '홈 · 주인공과 친구 다섯', done: 0, view: g => <FiveFriends onReady={g.onReady} /> },
  { name: '하루 학습 · 문장 기차', done: 0, view: g => <TrainView {...g} /> },
  { name: '뜻 장면 · 새 그림 사자', done: 1, view: g => <BeastWordScene word="lion" assets={{ ...THING, beast: `${P}/thing/beast-atlas.webp` }} {...g} /> },
  { name: '이야기 · 섬 1 마침', done: 0, view: g => <StoryScene scene={{ id: 'i1-close' }} {...g} /> },
  { name: '선실 · 굿즈를 놓은 방', done: 0, view: ({ onReady }) => <Cabin tier={1} owned={MINE} room={ROOM as never} outfit={NONE as never} onReady={onReady} /> },
]
export const SCENES: readonly Scene[] = [
  ...QUICK,
  { name: '홈 · 첫째 무리', done: 1, view: home(1) },
  { name: '홈 · 둘째 무리', done: 3, view: home(3) },
  { name: '홈 · 셋째 무리, 낮', done: 5, view: home(5, 'day') },
  { name: '홈 · 셋째 무리, 밤', done: 5, view: home(5, 'night') },
  { name: '홈 · 셋째 무리, 비', done: 5, view: home(5, 'day', 'rain') },
  { name: '홈 · 셋째 무리, 눈', done: 5, view: home(5, 'day', 'snow') },
  { name: '섬 사이 · 섬 4에서', done: 4, view: g => <IslandPassage assets={SEA} kind="leave" from={isl(4)} to={isl(5)} {...g} /> },
  { name: '섬 사이 · 섬 6, 밤', done: 5, air: { time: 'night' }, view: g => <IslandPassage assets={SEA} kind="arrive" from={isl(6)} to={isl(6)} {...g} /> },
  { name: '깃발 꽂기 · 섬 4', done: 3, view: g => <UnitFlag assets={SEA} island={isl(4)} flag={{ islandNo: 4, unitInLevel: 3, flags: FLAGS }} {...g} /> },
  { name: '유닛 마침 · 섬 4', done: 3, view: g => <SymbolGrow assets={sym(4)} island={4} n={18} {...g} /> },
  { name: '유닛 마침 · 섬 6', done: 5, view: g => <SymbolGrow assets={sym(6)} island={6} n={18} {...g} /> },
  { name: '뜻 장면 · 섬 1', done: 0, view: g => <BodyWordScene word="foot" assets={{ atlas: SEA.pip, ...LAND, butterfly: `${P}/prop-butterfly.webp`, footprint: `${P}/prop-footprint.webp` }} {...g} /> },
  { name: '뜻 장면 · 섬 6', done: 5, view: g => <BodyWordScene word="foot" assets={{ atlas: SEA.pip, ...LAND, butterfly: `${P}/prop-butterfly.webp`, footprint: `${P}/prop-footprint.webp` }} {...g} /> },
  { name: '뜻 장면 · 기계', done: 3, view: g => <ItemMachine assets={MACHINE} item={`${P}/prop-footprint.webp`} auto {...g} /> },
  { name: '활동 사이 · 섬 1', done: 0, view: g => <TurnView {...g} /> },
  { name: '활동 사이 · 섬 6', done: 5, view: g => <TurnView {...g} /> },
  { name: '자리 찾기', done: 0, view: g => <WalkView {...g} /> },
  { name: '첫 만남', done: 0, view: meet(1, []) },
  { name: '주인공이 자란다 · 섬 3', done: 3, view: g => <GrowMoment from="pip" to={selfAt('pip', 2)} {...g} /> },
  { name: '주인공이 자란다 · 섬 5', done: 5, view: g => <GrowMoment from={selfAt('pip', 2)} to={selfAt('pip', 3)} {...g} /> },
  { name: '항구 · 낮', done: 6, view: ({ onReady }) => <OpenHarbor themes={DOCK} onBook={() => {}} onReady={onReady} /> },
  { name: '항구 · 밤', done: 6, air: { time: 'night' }, view: ({ onReady }) => <OpenHarbor themes={DOCK} onBook={() => {}} onReady={onReady} /> },
]
const SETTLE = 700, SPAN = 5000, GIVE_UP = 25000

function gpu(): string {
  try { const g = document.createElement('canvas').getContext('webgl'), x = g?.getExtension('WEBGL_debug_renderer_info'); const n = g && x ? String(g.getParameter(x.UNMASKED_RENDERER_WEBGL)) : '알 수 없음'; g?.getExtension('WEBGL_lose_context')?.loseContext(); return n } catch { return '알 수 없음' }
}
/** short = 처음 다섯만 재는 쪽(따로 묶어 올린 페이지에는 나머지 화면의 그림이 없다) */
export function SpeedRun({ short = false }: { short?: boolean } = {}) {
  const [at, setAt] = useState(-1), [list, setList] = useState<readonly Scene[]>(QUICK), [first, setFirst] = useState<number | null>(null), [heap, setHeap] = useState<number | null>(null), was = useRef(false), [rows, setRows] = useState<Row[]>([]), [about, setAbout] = useState(''), [copied, setCopied] = useState(false), [given, setGiven] = useState(''), [trial, setTrial] = useState<PadCuts | null>(null), ready = useRef<() => void>(() => {}), before = useRef(growthNow())
  useEffect(() => { setAbout(`화면 ${window.innerWidth}×${window.innerHeight}, 배율 ${window.devicePixelRatio}, 그림 장치 ${gpu()}`) }, [])
  useEffect(() => {
    if (at < 0) return
    if (at >= list.length) { setGrowth(before.current); setAir({ time: undefined, weather: undefined }); setNewHeroes(was.current); setFriendBlink(false); const m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory; setHeap(m ? m.usedJSHeapSize / 1048576 : null); return }
    let raf = 0, stop = false; const s = list[at], t0 = performance.now(), next = (r: Omit<Row, 'name'>) => { if (stop) return; stop = true; setRows(q => [...q, { name: s.name, ...r }]); setAt(at + 1) }
    // 손을 대지 않으면 10초 뒤 30장으로 낮추는 규칙이 있어, 재는 동안은 누른 것으로 친다
    const poke = () => window.dispatchEvent(new Event('pointerdown')), late = window.setTimeout(() => next({ fps: null, slow: null, ready: null, shed: '' }), GIVE_UP)
    ready.current = () => { ready.current = () => {}; poke(); setFirst(v => v ?? performance.now()); window.clearTimeout(late); const took = performance.now() - t0; window.setTimeout(() => {
      const all = Object.values(window.__pcMotion ?? {}), art = all.map(x => x.art?.() ?? -1), from = all.map(x => x.frames), gaps: number[] = [], a = performance.now(); let last = a
      const loop = (t: number) => { if (stop) return; if (t > last) { gaps.push(t - last); last = t } if (t - a < SPAN) raf = requestAnimationFrame(loop); else { gaps.sort((x, y) => x - y); const drawn = all.map((x, i) => x.frames - from[i]), top = drawn.length ? drawn.indexOf(Math.max(...drawn)) : -1, plain = !all.length && gaps.length ? (gaps.length / (t - a)) * 1000 : null /* 그림판 없이 화면 글과 그림만으로 된 놀이: 화면이 바뀐 수를 센다 */; next({ fps: drawn[top] ? (drawn[top] / (t - a)) * 1000 : plain, slow: gaps[Math.floor(gaps.length * 0.95)] ?? null, ready: took, shed: (all[top]?.shed ?? []).join(', '), wide: all[top]?.wide?.() ?? null, art: Math.max(art[top] ?? -1, all[top]?.art?.() ?? -1) }) } }
      raf = requestAnimationFrame(loop)
    }, SETTLE) }
    return () => { stop = true; cancelAnimationFrame(raf); window.clearTimeout(late) }
  }, [at, list])
  // 앞 화면이 다 걷힌 뒤 다음 화면의 자람 · 때를 놓는다
  const s = at >= 0 && at < list.length ? list[at] : null, set = useRef(-1)
  if (s && set.current !== at) { set.current = at; setNewHeroes(true); setFriendBlink(true); window.__pcMotion = {}; setGrowth({ islandsDone: s.done, levelsDone: s.done * 5 }); setAir({ time: s.air?.time ?? 'day', weather: s.air?.weather ?? 'clear' }) }
  useEffect(() => () => tryCuts(null), [])
  const start = (cuts: PadCuts | null = null, all = false) => { tryCuts(cuts); setTrial(cuts); setList(all ? SCENES : QUICK); if (at < 0 || at >= list.length) was.current = newHeroesOn(); before.current = growthNow(); set.current = -1; setRows([]); setCopied(false); setAt(0) }, text = summary(rows, rows.length ? `${about}, 첫 장면까지 ${first == null ? '?' : (first / 1000).toFixed(1)}초, 판정 ${judge(rows, first).label}` : about), pasted = given || (rows.length ? text : ''), read = readBack(pasted), plan = padCuts(pasted)
  // 주소를 열면 곧바로 다섯 화면을 잰다. 손댈 것이 없다
  const go = useRef(start); go.current = start; useEffect(() => { const t = window.setTimeout(() => go.current(), 0); return () => window.clearTimeout(t) }, [])
  const top = headline(rows, first, heap)
  if (s) return (
    <div style={{ position: 'fixed', inset: 0, background: '#cfe6ee', zIndex: 50 }}>
      <div key={at} style={{ position: 'absolute', inset: 0 }}>{s.view({ onReady: () => ready.current(), onEnd: () => {} })}</div>
      <p style={{ position: 'absolute', left: 12, top: 12, margin: 0, padding: '8px 14px', borderRadius: 10, background: 'rgba(255,255,255,.92)', color: '#22303a', font: '600 16px/1.4 system-ui' }}>{at + 1} / {list.length} · {s.name}</p>
    </div>
  )
  return (
    <main style={{ minHeight: '100vh', background: '#f4f7f8', color: '#22303a', font: '16px/1.6 system-ui', padding: '24px 20px 48px', boxSizing: 'border-box' }}>
      <div style={{ maxWidth: 760, margin: '0 auto' }}>
        <h1 style={{ font: '700 26px/1.3 system-ui', margin: '0 0 8px' }}>{SAY.title}</h1>
        <p style={{ margin: '0 0 16px' }}>{rows.length ? SAY.done : SAY.before(QUICK.length)}</p>
        <button type="button" onClick={() => start()} style={{ minHeight: 52, padding: '0 24px', border: 0, borderRadius: 12, background: '#0f5f6b', color: '#fff', font: '700 18px system-ui', cursor: 'pointer' }}>{rows.length ? SAY.again : SAY.start}</button>
        {short ? null : <button type="button" onClick={() => start(null, true)} style={{ minHeight: 52, marginLeft: 12, padding: '0 20px', border: '2px solid #0f5f6b', borderRadius: 12, background: '#fff', color: '#0f5f6b', font: '700 16px system-ui', cursor: 'pointer' }}>{SAY.every(SCENES.length)}</button>}
        {rows.length ? (j => <p data-judge style={{ margin: '20px 0 0', padding: '14px 18px', borderRadius: 14, background: j.color, color: '#fff', font: '700 22px/1.4 system-ui' }}>{j.label} <span style={{ fontSize: 16, fontWeight: 600 }}>· {j.why}</span></p>)(judge(rows, first)) : null}
        {rows.length ? <dl data-headline style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, margin: '20px 0 0' }}>
          {([[SAY.first, top.first == null ? SAY.none : SAY.seconds(top.first), SAY.firstNote], [SAY.frames, top.fps == null ? SAY.none : top.fps.toFixed(0), SAY.framesNote(Math.round(top.usual ?? 0))], [SAY.art, top.art == null ? SAY.none : `${top.art.toFixed(0)}MB`, SAY.artNote], [SAY.heap, top.heap == null ? '—' : `${top.heap.toFixed(0)}MB`, top.heap == null ? SAY.noHeap : '']] as const).map(([k, v, note]) => <div key={k} style={{ padding: '14px 16px', borderRadius: 14, background: '#fff' }}><dt style={{ fontSize: 14, fontWeight: 700 }}>{k}</dt><dd style={{ margin: '4px 0 0', font: '700 34px/1.1 system-ui', fontVariantNumeric: 'tabular-nums' }}>{v}</dd><dd style={{ margin: '6px 0 0', fontSize: 13, color: '#4b5c66' }}>{note}</dd></div>)}
        </dl> : null}
        {trial ? <p style={{ margin: '12px 0 0', fontWeight: 700 }}>{SAY.trying}</p> : null}
        {rows.length ? <>
          <div style={{ overflowX: 'auto', margin: '20px 0 12px' }}><table style={{ width: '100%', borderCollapse: 'collapse', background: '#fff', borderRadius: 12 }}>
            <thead><tr>{SAY.heads.map((h, i) => <th key={i} style={{ textAlign: i ? 'right' : 'left', padding: '10px 12px', borderBottom: '2px solid #d5dfe3', fontSize: 14, whiteSpace: 'nowrap' }}>{h}</th>)}</tr></thead>
            <tbody>{rows.map(r => { const v = verdict(r.fps); return <tr key={r.name}>{[r.name, r.fps == null ? SAY.none : r.fps.toFixed(0), r.slow == null ? '' : `${r.slow.toFixed(0)}ms`, r.ready == null ? '' : SAY.seconds(r.ready), r.wide == null || r.wide < 0 ? '' : SAY.layers(r.wide), r.art == null || r.art < 0 ? '' : `${r.art.toFixed(0)}MB`, v.label].map((c, i) => <td key={i} style={{ textAlign: i ? 'right' : 'left', padding: '10px 12px', borderBottom: '1px solid #e6ecef', whiteSpace: i ? 'nowrap' : undefined, fontVariantNumeric: 'tabular-nums', ...(i === 6 ? { color: v.color, fontWeight: 700 } : {}) }}>{c}</td>)}</tr> })}</tbody>
          </table></div>
          <p style={{ margin: '0 0 12px', fontSize: 14 }}>{SAY.note}</p>
          <button type="button" onClick={() => { void navigator.clipboard?.writeText(text).then(() => setCopied(true)).catch(() => {}) }} style={{ minHeight: 48, padding: '0 20px', border: '2px solid #0f5f6b', borderRadius: 12, background: '#fff', color: '#0f5f6b', font: '700 16px system-ui', cursor: 'pointer' }}>{copied ? SAY.copied : SAY.copy}</button>
        </> : null}
        <label style={{ display: 'block', margin: '28px 0 0', fontSize: 14 }}>{SAY.paste}
          <textarea value={given || (rows.length ? text : '')} onChange={e => setGiven(e.target.value)} rows={6} style={{ display: 'block', width: '100%', boxSizing: 'border-box', marginTop: 8, padding: 12, border: '1px solid #b9c7cd', borderRadius: 12, font: '14px/1.5 ui-monospace, monospace' }} />
        </label>
        {read.rows.length ? <>
          <div style={{ overflowX: 'auto', margin: '12px 0' }}><table style={{ width: '100%', borderCollapse: 'collapse', background: '#fff', borderRadius: 12 }}>
            <thead><tr>{[SAY.heads[0], SAY.heads[1], SAY.cut].map((h, i) => <th key={h} style={{ textAlign: i === 1 ? 'right' : 'left', padding: '8px 12px', borderBottom: '2px solid #d5dfe3', fontSize: 14 }}>{h}</th>)}</tr></thead>
            <tbody>{read.rows.map(r => <tr key={r.name}>{[r.name, String(Math.round(r.fps)), cutsFor(r.fps).map(c => CUT_SAY[c]).join(', ') || SAY.nothing].map((c, i) => <td key={i} style={{ textAlign: i === 1 ? 'right' : 'left', padding: '8px 12px', borderBottom: '1px solid #e6ecef', fontSize: 14, fontVariantNumeric: 'tabular-nums' }}>{c}</td>)}</tr>)}</tbody>
          </table></div>
          <p style={{ margin: '0 0 6px', fontSize: 14, fontWeight: 700 }}>{SAY.put}</p>
          <pre style={{ margin: '0 0 12px', padding: 12, borderRadius: 12, background: '#22303a', color: '#e8f1f4', font: '13px/1.5 ui-monospace, monospace', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{JSON.stringify(plan)}</pre>
          <button type="button" onClick={() => start(plan)} style={{ minHeight: 48, padding: '0 20px', border: '2px solid #0f5f6b', borderRadius: 12, background: '#fff', color: '#0f5f6b', font: '700 16px system-ui', cursor: 'pointer' }}>{SAY.retry}</button>
        </> : null}
        <p style={{ margin: '20px 0 0', fontSize: 14, color: '#4b5c66' }}>{about}</p>
      </div>
    </main>
  )
}
