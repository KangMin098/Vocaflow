// apps/web/src/app/dev/play-world/world.tsx
// 견본 장면 하나를 두 표현으로: ① 실시간 3D(three, 캔버스 하나, 탁자 위 카메라) ② 2.5D(배경 + 조각 + 깊이).
// 두 표현 모두 판정은 scene-core(nearestSlot → drop → judge) 하나로 — 표현이 다른 것은 「놓은 점」의 좌표계뿐이다.
// 개발 화면이라 문장은 영어 글만(소리 없음).
'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

import { canPlace, drop, initialState, judge, nearestSlot, type Scene, type State } from '@/lib/play-world/scene-core.mjs'

const BASE = '/kids/world/scenes/island1.my-room/'

type Resolved = { pos: [number, number, number]; pick: [number, number]; screen: [number, number]; depth: number }
type Piece = { rect: { x: number; y: number; w: number; h: number }; anchor: [number, number]; depth: number; png: string }
type Bundle = {
  scene: Scene
  room: { glb: string; tris: number; bytes: number }
  glb: Record<string, string>
  fixed: Record<string, [number, number, number]>
  start: Record<string, [number, number, number]>
  floor_z: number
  resolved: Record<string, Record<string, Resolved>>
  truth: { say: string; ok: boolean }[]
  camera: { az: number; el: number; fov_deg: number; size: [number, number] }
  background: string
  pieces: Record<string, Piece>
  start_screen: Record<string, { screen: [number, number]; depth: number }>
  pick_radius: { world_m: number; screen_px: number }
}

/** Blender(Z 위) → glTF/three(Y 위) */
const toThree = (p: [number, number, number]) => new THREE.Vector3(p[0], p[2], -p[1])

type Log = { mode: '3D' | '2.5D'; thing: string; slot: string | null; said: string | null }

export function PlayWorldDev() {
  const [bundle, setBundle] = useState<Bundle | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [mode, setMode] = useState<'3d' | '25d'>('3d')
  const [state, setState] = useState<State>({})
  const [said, setSaid] = useState<string | null>(null)
  const [log, setLog] = useState<Log[]>([])

  useEffect(() => {
    fetch(BASE + 'scene.bundle.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((b: Bundle) => {
        setBundle(b)
        setState(initialState(b.scene))
      })
      .catch((e: Error) => setError(`scene.bundle.json 을 못 읽었다(먼저 node world-src/blender.mjs scene): ${e.message}`))
  }, [])

  const onDrop = useCallback(
    (m: '3D' | '2.5D', thing: string, slot: string | null) => {
      if (!bundle) return
      const r = drop(bundle.scene, state, thing, slot)
      setState(r.state)
      setSaid(r.said)
      setLog((l) => [{ mode: m, thing, slot: r.moved ? slot : null, said: r.said }, ...l].slice(0, 12))
    },
    [bundle, state],
  )

  if (error) return <p className="text-[14px] text-[var(--t1)]">{error}</p>
  if (!bundle) return <p className="text-[14px] text-[var(--t2)]">Loading scene…</p>
  const scene = bundle.scene

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-[18px] text-[var(--t1)]">island1.my-room · gate 0</h1>
        <div role="tablist" aria-label="representation" className="flex gap-2">
          {(['3d', '25d'] as const).map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={`min-h-[44px] rounded-md border px-4 text-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${mode === m ? 'border-[var(--t1)] text-[var(--t1)]' : 'border-[var(--line,#ccc)] text-[var(--t2)]'}`}
            >
              {m === '3d' ? 'Realtime 3D' : '2.5D pieces'}
            </button>
          ))}
        </div>
        <button
          onClick={() => {
            setState(initialState(scene))
            setSaid(null)
          }}
          className="min-h-[44px] rounded-md border px-4 text-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          Reset
        </button>
      </header>

      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <section aria-label="scene">
          {mode === '3d' ? (
            <World3D bundle={bundle} state={state} onDrop={(t, s) => onDrop('3D', t, s)} />
          ) : (
            <World25D bundle={bundle} state={state} onDrop={(t, s) => onDrop('2.5D', t, s)} />
          )}
          <p aria-live="polite" className="mt-3 min-h-[28px] font-display text-[20px] text-[var(--t1)]">
            {said ?? ' '}
          </p>
        </section>
        <aside className="flex flex-col gap-4 text-[14px]">
          <Tasks scene={scene} state={state} />
          <KeyboardMove scene={scene} state={state} onMove={(t, s) => onDrop(mode === '3d' ? '3D' : '2.5D', t, s)} />
          <section>
            <h2 className="mb-1 text-[13px] text-[var(--t2)]">Drops</h2>
            <ol className="flex flex-col gap-1 text-[13px]">
              {log.map((l, i) => (
                <li key={i}>
                  {l.mode} · {l.thing} → {l.slot ?? 'back'} {l.said ? `· ${l.said}` : ''}
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  )
}

function Tasks({ scene, state }: { scene: Scene; state: State }) {
  return (
    <section>
      <h2 className="mb-1 text-[13px] text-[var(--t2)]">Listen and do (text only)</h2>
      <ol className="flex flex-col gap-1">
        {scene.tasks.map((t, i) => {
          const ok = judge(t, state)
          return (
            <li key={i} className="flex items-center gap-2">
              <span aria-label={ok ? 'done' : 'not yet'} className={`inline-block h-3 w-3 rounded-full border ${ok ? 'bg-[var(--t1)] border-[var(--t1)]' : 'border-[var(--t2)]'}`} />
              <span>
                {t.say}
                {t.mode === 'make' ? ' (make)' : ''}
              </span>
              <span className="text-[12px] text-[var(--t2)]">{ok ? 'true' : ''}</span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function KeyboardMove({ scene, state, onMove }: { scene: Scene; state: State; onMove: (t: string, s: string | null) => void }) {
  const movable = scene.things.filter((t) => !t.fixed).map((t) => t.id)
  const [thing, setThing] = useState(movable[0])
  const slots = Object.keys(scene.slots).filter((s) => canPlace(scene, state, thing, s))
  const [slot, setSlot] = useState('')
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        onMove(thing, slot || null)
      }}
    >
      <label className="flex flex-col text-[12px]">
        Thing
        <select value={thing} onChange={(e) => setThing(e.target.value)} className="min-h-[44px] rounded border px-2 text-[14px]">
          {movable.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col text-[12px]">
        Slot
        <select value={slot} onChange={(e) => setSlot(e.target.value)} className="min-h-[44px] rounded border px-2 text-[14px]">
          <option value="">—</option>
          {slots.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <button className="min-h-[44px] rounded-md border px-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">Move</button>
    </form>
  )
}

// ---------------- 실시간 3D ----------------

type Stats = { frameMs: number; fps: number; calls: number; triangles: number; bytes: number; geometries: number; textures: number }

function placeOf(b: Bundle, thing: string, at: string): [number, number, number] {
  if (b.resolved[at]?.[thing]) return b.resolved[at][thing].pos
  return b.start[thing]
}

function World3D({ bundle, state, onDrop }: { bundle: Bundle; state: State; onDrop: (thing: string, slot: string | null) => void }) {
  const host = useRef<HTMLDivElement>(null)
  const api = useRef<{ sync: (s: State) => void } | null>(null)
  const stateRef = useRef(state)
  const dropRef = useRef(onDrop)
  const [stats, setStats] = useState<Stats | null>(null)
  stateRef.current = state
  dropRef.current = onDrop

  useEffect(() => {
    const el = host.current
    if (!el) return
    let disposed = false
    const W = el.clientWidth
    const H = Math.round((W * 2) / 3)
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
    renderer.setSize(W, H)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.NoToneMapping
    renderer.info.autoReset = false
    el.appendChild(renderer.domElement)
    renderer.domElement.style.touchAction = 'none'

    const sceneG = new THREE.Scene()
    sceneG.background = new THREE.Color('#F4E6D6')
    sceneG.add(new THREE.HemisphereLight('#fff4e6', '#c9b49c', 1.6))
    const sun = new THREE.DirectionalLight('#ffe2b8', 1.4)
    sun.position.set(-1.2, 2.2, 1.6)
    sceneG.add(sun)

    const cam = bundle.camera
    const camera = new THREE.PerspectiveCamera(cam.fov_deg, W / H, 0.01, 20)
    const az = (cam.az * Math.PI) / 180
    const elv = (cam.el * Math.PI) / 180
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(elv), Math.sin(elv), Math.cos(az) * Math.cos(elv)) // three: 앞 = +Z
    const target = new THREE.Vector3(0, 0.1, 0)
    const dist = 0.62 / Math.tan((cam.fov_deg * Math.PI) / 360)
    camera.position.copy(target.clone().add(dir.multiplyScalar(dist)))
    camera.lookAt(target)

    const loader = new GLTFLoader()
    loader.setMeshoptDecoder(MeshoptDecoder)
    const objs: Record<string, THREE.Object3D> = {}
    let mixer: THREE.AnimationMixer | null = null
    let clips: THREE.AnimationClip[] = []
    let current: THREE.AnimationAction | null = null
    const play = (name: string) => {
      if (!mixer) return
      const c = clips.find((x) => x.name === name)
      if (!c) return
      const a = mixer.clipAction(c)
      if (current === a) return
      a.reset()
      a.setLoop(name === 'idle' ? THREE.LoopRepeat : THREE.LoopOnce, Infinity)
      a.clampWhenFinished = true
      current?.fadeOut(0.15)
      a.fadeIn(0.15).play()
      current = a
    }

    const scene = bundle.scene
    const movable = scene.things.filter((t) => !t.fixed).map((t) => t.id)
    const sync = (s: State) => {
      for (const id of movable) {
        const o = objs[id]
        if (o) o.position.copy(toThree(placeOf(bundle, id, s[id])))
      }
      const hands = Object.entries(s).some(([, at]) => scene.slots[at]?.rel === 'with')
      play(hands ? (scene.slots['pip.hands']?.clip ?? 'receive') : 'idle')
    }
    api.current = { sync }
    // 측정 걷기(world-src/measure/walk.mjs)가 진짜 포인터 끌기를 하도록 세계 점 → 화면 점. 개발 화면 전용.
    const probe = {
      ready: false,
      screenOf: (p: [number, number, number]) => {
        const v = toThree(p).project(camera)
        const r = renderer.domElement.getBoundingClientRect()
        return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height]
      },
    }
    ;(window as unknown as { __playWorld3d?: typeof probe }).__playWorld3d = probe

    const url = (p: string) => new URL(p, window.location.origin + BASE).toString()
    const load = (key: string, path: string) =>
      new Promise<void>((res, rej) =>
        loader.load(
          url(path),
          (g) => {
            if (disposed) return res()
            objs[key] = g.scene
            g.scene.userData.id = key
            sceneG.add(g.scene)
            if (key === 'pip') {
              mixer = new THREE.AnimationMixer(g.scene)
              clips = g.animations
            }
            res()
          },
          undefined,
          rej,
        ),
      )
    Promise.all([load('room', bundle.room.glb), ...Object.entries(bundle.glb).map(([k, p]) => load(k, p))]).then(() => {
      if (disposed) return
      for (const [id, p] of Object.entries(bundle.fixed)) objs[id]?.position.copy(toThree(p))
      sync(stateRef.current)
      probe.ready = true
    })

    // 끌기: 움직이는 물건을 집어 바닥 평면 위로 옮기고, 놓으면 바닥 xy 로 가장 가까운 자리
    const ray = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -bundle.floor_z)
    let held: { id: string; lift: number } | null = null
    const setNdc = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect()
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
    }
    const owner = (o: THREE.Object3D | null): string | null => {
      while (o) {
        if (o.userData.id && movable.includes(o.userData.id)) return o.userData.id
        o = o.parent
      }
      return null
    }
    const down = (e: PointerEvent) => {
      setNdc(e)
      const hits = ray.intersectObjects(movable.map((m) => objs[m]).filter(Boolean), true)
      const id = hits.length ? owner(hits[0].object) : null
      if (!id) return
      held = { id, lift: 0.03 }
      renderer.domElement.setPointerCapture(e.pointerId)
      // 받는 자리에서 떼면 핍은 다시 서 있기
      play('idle')
    }
    const move = (e: PointerEvent) => {
      if (!held) return
      setNdc(e)
      const p = new THREE.Vector3()
      if (ray.ray.intersectPlane(floor, p)) objs[held.id].position.set(p.x, bundle.floor_z + held.lift, p.z)
    }
    const up = () => {
      if (!held) return
      const id = held.id
      held = null
      const o = objs[id]
      const pick: [number, number] = [o.position.x, -o.position.z]
      const pts: Record<string, [number, number]> = {}
      for (const [slot, by] of Object.entries(bundle.resolved)) if (by[id]) pts[slot] = by[id].pick
      const slot = nearestSlot(scene, stateRef.current, id, pts, pick, bundle.pick_radius.world_m)
      dropRef.current(id, slot)
      // 상태가 그대로면(자리 없음) 원래 자리로 돌려 놓는다
      requestAnimationFrame(() => sync(stateRef.current))
    }
    renderer.domElement.addEventListener('pointerdown', down)
    renderer.domElement.addEventListener('pointermove', move)
    renderer.domElement.addEventListener('pointerup', up)

    // 재기: 60프레임 평균 프레임 시간 · 그리기 호출 · 삼각형 · 내려받은 바이트
    const clock = new THREE.Clock()
    const times: number[] = []
    let last = performance.now()
    let n = 0
    const tick = () => {
      if (disposed) return
      const now = performance.now()
      times.push(now - last)
      if (times.length > 60) times.shift()
      last = now
      mixer?.update(clock.getDelta())
      renderer.info.reset()
      renderer.render(sceneG, camera)
      if (++n % 30 === 0) {
        const avg = times.reduce((a, b) => a + b, 0) / times.length
        const bytes = performance
          .getEntriesByType('resource')
          .filter((r) => r.name.includes('/kids/world/'))
          .reduce((a, r) => a + ((r as PerformanceResourceTiming).transferSize || (r as PerformanceResourceTiming).encodedBodySize || 0), 0)
        setStats({
          frameMs: +avg.toFixed(2),
          fps: +(1000 / avg).toFixed(1),
          calls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          bytes,
          geometries: renderer.info.memory.geometries,
          textures: renderer.info.memory.textures,
        })
      }
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)

    return () => {
      disposed = true
      renderer.domElement.removeEventListener('pointerdown', down)
      renderer.domElement.removeEventListener('pointermove', move)
      renderer.domElement.removeEventListener('pointerup', up)
      renderer.dispose()
      el.removeChild(renderer.domElement)
      api.current = null
    }
  }, [bundle])

  useEffect(() => {
    api.current?.sync(state)
  }, [state])

  return (
    <div>
      <div ref={host} className="w-full overflow-hidden rounded-md" data-testid="world-3d" />
      <Measure stats={stats} />
    </div>
  )
}

function Measure({ stats }: { stats: Stats | null }) {
  return (
    <p className="mt-2 text-[12px] text-[var(--t2)]" data-testid="measure">
      PC Chrome numbers — NOT pad numbers.{' '}
      {stats
        ? `frame ${stats.frameMs} ms (${stats.fps} fps) · draw calls ${stats.calls} · triangles ${stats.triangles} · geometries ${stats.geometries} · textures ${stats.textures} · downloaded ${(stats.bytes / 1024).toFixed(0)} KB`
        : 'measuring…'}
    </p>
  )
}

// ---------------- 2.5D ----------------

function World25D({ bundle, state, onDrop }: { bundle: Bundle; state: State; onDrop: (thing: string, slot: string | null) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number; x: number; y: number } | null>(null)
  const [W, H] = bundle.camera.size
  const scene = bundle.scene
  const movable = useMemo(() => scene.things.filter((t) => !t.fixed).map((t) => t.id), [scene])

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setScale(el.clientWidth / W))
    ro.observe(el)
    return () => ro.disconnect()
  }, [W])

  const hands = Object.values(state).some((at) => scene.slots[at]?.rel === 'with')
  type Draw = { key: string; png: string; x: number; y: number; z: number; movable?: string }
  const draws: Draw[] = []
  for (const key of ['bed', 'box', 'box.front']) {
    const p = bundle.pieces[key]
    draws.push({ key, png: p.png, x: p.rect.x, y: p.rect.y, z: p.depth })
  }
  const pipKey = hands ? 'pip.receive' : 'pip'
  const pp = bundle.pieces[pipKey]
  draws.push({ key: pipKey, png: pp.png, x: pp.rect.x, y: pp.rect.y, z: bundle.pieces.pip.depth })
  for (const id of movable) {
    const p = bundle.pieces[id]
    const at = state[id]
    const r = bundle.resolved[at]?.[id]
    const target = r ? r.screen : bundle.start_screen[id].screen
    const z = r ? r.depth : bundle.start_screen[id].depth
    let x = p.rect.x + (target[0] - p.anchor[0])
    let y = p.rect.y + (target[1] - p.anchor[1])
    if (drag?.id === id) {
      x = drag.x - drag.dx
      y = drag.y - drag.dy
    }
    draws.push({ key: id, png: p.png, x, y, z: drag?.id === id ? 99 : z, movable: id })
  }
  draws.sort((a, b) => a.z - b.z)

  const toLocal = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect()
    return [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale] as [number, number]
  }

  return (
    <div
      ref={box}
      data-testid="world-25d"
      className="relative w-full select-none overflow-hidden rounded-md"
      style={{ aspectRatio: `${W} / ${H}`, background: '#F4E6D6', touchAction: 'none' }}
      onPointerMove={(e) => {
        if (!drag) return
        const [x, y] = toLocal(e)
        setDrag({ ...drag, x, y })
      }}
      onPointerUp={() => {
        if (!drag) return
        const id = drag.id
        const p = bundle.pieces[id]
        // 놓은 조각의 기준점(바닥 가운데)이 화면 어디에 있나
        const ax = drag.x - drag.dx + p.anchor[0] - p.rect.x
        const ay = drag.y - drag.dy + p.anchor[1] - p.rect.y
        const pts: Record<string, [number, number]> = {}
        for (const [slot, by] of Object.entries(bundle.resolved)) if (by[id]) pts[slot] = by[id].screen
        setDrag(null)
        onDrop(id, nearestSlot(scene, state, id, pts, [ax, ay], bundle.pick_radius.screen_px))
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={BASE + bundle.background} alt="" className="absolute left-0 top-0 w-full" draggable={false} />
      {draws.map((d) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={d.key}
          src={BASE + d.png}
          alt={d.movable ?? ''}
          draggable={false}
          className={`absolute ${d.movable ? 'cursor-grab' : 'pointer-events-none'}`}
          style={{ left: d.x * scale, top: d.y * scale, width: bundle.pieces[d.key].rect.w * scale, zIndex: Math.round((d.z + 100) * 100) }}
          onPointerDown={(e) => {
            if (!d.movable) return
            ;(e.currentTarget.parentElement as HTMLElement).setPointerCapture?.(e.pointerId)
            const [x, y] = toLocal(e)
            setDrag({ id: d.movable, dx: x - d.x, dy: y - d.y, x, y })
          }}
        />
      ))}
    </div>
  )
}
