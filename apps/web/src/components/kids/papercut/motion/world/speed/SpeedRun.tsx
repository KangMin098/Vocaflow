// apps/web/src/components/kids/papercut/motion/world/speed/SpeedRun.tsx
// 어른이 여는 재기 화면(아이 화면 아님). 화면마다 5초씩 띄워 실제로 그린 장 수를 세고 표로 보여 준다. 숫자는 이 기기의 것이고 어디로도 보내지 않는다.
'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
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
import { CUT_SAY, padCuts, readBack, SAY, summary, verdict, type Row } from './count'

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
export const SCENES: readonly Scene[] = [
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
export function SpeedRun() {
  const [at, setAt] = useState(-1), [rows, setRows] = useState<Row[]>([]), [about, setAbout] = useState(''), [copied, setCopied] = useState(false), [given, setGiven] = useState(''), [trial, setTrial] = useState<PadCuts | null>(null), ready = useRef<() => void>(() => {}), before = useRef(growthNow())
  useEffect(() => { setAbout(`화면 ${window.innerWidth}×${window.innerHeight}, 배율 ${window.devicePixelRatio}, 그림 장치 ${gpu()}`) }, [])
  useEffect(() => {
    if (at < 0) return
    if (at >= SCENES.length) { setGrowth(before.current); setAir({ time: undefined, weather: undefined }); return }
    let raf = 0, stop = false; const s = SCENES[at], t0 = performance.now(), next = (r: Omit<Row, 'name'>) => { if (stop) return; stop = true; setRows(q => [...q, { name: s.name, ...r }]); setAt(at + 1) }
    // 손을 대지 않으면 10초 뒤 30장으로 낮추는 규칙이 있어, 재는 동안은 누른 것으로 친다
    const poke = () => window.dispatchEvent(new Event('pointerdown')), late = window.setTimeout(() => next({ fps: null, slow: null, ready: null, shed: '' }), GIVE_UP)
    ready.current = () => { ready.current = () => {}; poke(); window.clearTimeout(late); const took = performance.now() - t0; window.setTimeout(() => {
      const all = Object.values(window.__pcMotion ?? {}), from = all.map(x => x.frames), gaps: number[] = [], a = performance.now(); let last = a
      const loop = (t: number) => { if (stop) return; if (t > last) { gaps.push(t - last); last = t } if (t - a < SPAN) raf = requestAnimationFrame(loop); else { gaps.sort((x, y) => x - y); const drawn = all.map((x, i) => x.frames - from[i]), top = drawn.indexOf(Math.max(...drawn)); next({ fps: drawn[top] ? (drawn[top] / (t - a)) * 1000 : null, slow: gaps[Math.floor(gaps.length * 0.95)] ?? null, ready: took, shed: (all[top]?.shed ?? []).join(', '), wide: all[top]?.wide?.() ?? null }) } }
      raf = requestAnimationFrame(loop)
    }, SETTLE) }
    return () => { stop = true; cancelAnimationFrame(raf); window.clearTimeout(late) }
  }, [at])
  // 앞 화면이 다 걷힌 뒤 다음 화면의 자람 · 때를 놓는다
  const s = at >= 0 && at < SCENES.length ? SCENES[at] : null, set = useRef(-1)
  if (s && set.current !== at) { set.current = at; window.__pcMotion = {}; setGrowth({ islandsDone: s.done, levelsDone: s.done * 5 }); setAir({ time: s.air?.time ?? 'day', weather: s.air?.weather ?? 'clear' }) }
  useEffect(() => () => tryCuts(null), [])
  const start = (cuts: PadCuts | null = null) => { tryCuts(cuts); setTrial(cuts); before.current = growthNow(); set.current = -1; setRows([]); setCopied(false); setAt(0) }, text = summary(rows, about), pasted = given || (rows.length ? text : ''), read = readBack(pasted), plan = padCuts(pasted)
  if (s) return (
    <div style={{ position: 'fixed', inset: 0, background: '#cfe6ee', zIndex: 50 }}>
      <div key={at} style={{ position: 'absolute', inset: 0 }}>{s.view({ onReady: () => ready.current(), onEnd: () => {} })}</div>
      <p style={{ position: 'absolute', left: 12, top: 12, margin: 0, padding: '8px 14px', borderRadius: 10, background: 'rgba(255,255,255,.92)', color: '#22303a', font: '600 16px/1.4 system-ui' }}>{at + 1} / {SCENES.length} · {s.name}</p>
    </div>
  )
  return (
    <main style={{ minHeight: '100vh', background: '#f4f7f8', color: '#22303a', font: '16px/1.6 system-ui', padding: '24px 20px 48px', boxSizing: 'border-box' }}>
      <div style={{ maxWidth: 760, margin: '0 auto' }}>
        <h1 style={{ font: '700 26px/1.3 system-ui', margin: '0 0 8px' }}>{SAY.title}</h1>
        <p style={{ margin: '0 0 16px' }}>{rows.length ? SAY.done : SAY.before(SCENES.length)}</p>
        <button type="button" onClick={() => start()} style={{ minHeight: 52, padding: '0 24px', border: 0, borderRadius: 12, background: '#0f5f6b', color: '#fff', font: '700 18px system-ui', cursor: 'pointer' }}>{rows.length ? SAY.again : SAY.start}</button>
        {trial ? <p style={{ margin: '12px 0 0', fontWeight: 700 }}>{SAY.trying}</p> : null}
        {rows.length ? <>
          <div style={{ overflowX: 'auto', margin: '20px 0 12px' }}><table style={{ width: '100%', borderCollapse: 'collapse', background: '#fff', borderRadius: 12 }}>
            <thead><tr>{SAY.heads.map((h, i) => <th key={i} style={{ textAlign: i ? 'right' : 'left', padding: '10px 12px', borderBottom: '2px solid #d5dfe3', fontSize: 14, whiteSpace: 'nowrap' }}>{h}</th>)}</tr></thead>
            <tbody>{rows.map(r => { const v = verdict(r.fps); return <tr key={r.name}>{[r.name, r.fps == null ? SAY.none : r.fps.toFixed(0), r.slow == null ? '' : `${r.slow.toFixed(0)}ms`, r.ready == null ? '' : SAY.seconds(r.ready), r.wide == null || r.wide < 0 ? '' : SAY.layers(r.wide), v.label].map((c, i) => <td key={i} style={{ textAlign: i ? 'right' : 'left', padding: '10px 12px', borderBottom: '1px solid #e6ecef', whiteSpace: i ? 'nowrap' : undefined, fontVariantNumeric: 'tabular-nums', ...(i === 5 ? { color: v.color, fontWeight: 700 } : {}) }}>{c}</td>)}</tr> })}</tbody>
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
