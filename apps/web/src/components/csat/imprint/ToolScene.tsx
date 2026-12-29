// apps/web/src/components/csat/imprint/ToolScene.tsx
'use client'
// 네 도구의 입체 장면(Blender 낱장 48장을 한 장으로 묶은 그림) — 필름 · 손동작 · 유형 관문 · 각인판이 같이 쓴다.
//   · 영상이 아니라 낱장이라 학습자가 손으로 앞뒤로 돌려 볼 수 있고, 어느 걸음에서도 정확히 멈춘다.
//   · 그림을 받기 전이나 못 받으면 뿌리 아이콘(RootGlyph)이 그 자리를 지킨다 — 글자와 조작은 그림에 기대지 않는다.
//   · 모션 줄이기 = 중간 장을 넘기지 않고 끝 장을 바로 보인다.
import { useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import type { RootId } from '@/lib/csat/imprint/roots'
import { frameOfStep, stepOfFrame, TOOL_COLS, TOOL_FRAMES, TOOL_NAME, toolBuildLabel, toolSteps, type ToolBuild } from '@/lib/csat/imprint/tool-scene'

import { RootGlyph } from './root-glyph'
import t from './tool-scene.module.css'

const FRAME_MS = 55
const src = (root: RootId, kind: 'l' | 's' | 'build') => `/csat/tools/${root}-${kind}.webp`

/** 그림을 다 받았나 — 못 받으면 계속 false */
function useLoaded(url: string): boolean {
  const [done, setDone] = useState<string | null>(null)
  useEffect(() => {
    const im = new Image()
    im.onload = () => setDone(url)
    im.src = url
    return () => { im.onload = null }
  }, [url])
  return done === url
}

/** 목표 장까지 앞으로도 뒤로도 — 화면이 바빠 늦어지면 그만큼 건너뛴다(걸리는 시간은 같다) */
function useFrame(target: number, calm: boolean, run: boolean): [number, (f: number) => void] {
  const [frame, setFrame] = useState(0)
  useEffect(() => {
    const from = Date.now()
    if (!run || frame === target) return
    if (calm) { setFrame(target); return }
    const id = window.setTimeout(() => {
      const n = Math.max(1, Math.round((Date.now() - from) / FRAME_MS))
      setFrame((f) => f + Math.sign(target - f) * Math.min(n, Math.abs(target - f)))
    }, FRAME_MS)
    return () => window.clearTimeout(id)
  }, [frame, target, calm, run])
  return [frame, setFrame]
}

const cellStyle = (i: number, cols: number, rows: number) => ({
  backgroundSize: `${cols * 100}% ${rows * 100}%`,
  backgroundPosition: `${((i % cols) / (cols - 1)) * 100}% ${(Math.floor(i / cols) / (rows - 1)) * 100}%`,
})

function Sheet({ root, kind, frame, loaded }: { root: RootId; kind: 'l' | 's'; frame: number; loaded: boolean }) {
  return loaded ? (
    <span className={t.sheet} style={{ backgroundImage: `url(${src(root, kind)})`, ...cellStyle(frame, TOOL_COLS, TOOL_FRAMES / TOOL_COLS) }} />
  ) : (
    <span className={t.wait}><RootGlyph root={root} /></span>
  )
}

/** 작은 장면(장식) — `step` 이 바뀌면 그 걸음까지 스스로 움직인다. 곁의 글자가 뜻을 말하므로 읽기 프로그램에는 숨긴다 */
export function ToolMini({ root, step }: { root: RootId; step: number }) {
  const calm = useReducedMotion() ?? false
  const loaded = useLoaded(src(root, 's'))
  const [frame] = useFrame(frameOfStep(step), calm, loaded)
  return <span className={t.mini} aria-hidden="true" data-testid={`tool-mini-${root}`} data-step={step} data-frame={frame} data-loaded={loaded}><Sheet root={root} kind="s" frame={frame} loaded={loaded} /></span>
}

/**
 * 큰 장면 + 걸음 셋 + 손으로 돌리기 — 손동작 칸에서 쓴다.
 * `open` 전에는 멈춰 있고 걸음 글자도 보이지 않는다(먼저 문장에서 손을 움직인다). 열리면 끝까지 한 번 움직이고, 그 뒤 학습자가 돌려 본다.
 */
export function ToolStage({ root, open }: { root: RootId; open: boolean }) {
  const calm = useReducedMotion() ?? false
  const loaded = useLoaded(src(root, 'l'))
  const [want, setWant] = useState(0)
  const [frame, setFrame] = useFrame(want, calm, loaded)
  const was = useRef(false)
  useEffect(() => {
    if (open && !was.current) setWant(TOOL_FRAMES - 1)
    was.current = open
  }, [open])
  const steps = toolSteps(root)
  const now = stepOfFrame(frame)
  const jump = (n: number) => { setFrame(frameOfStep(n)); setWant(frameOfStep(n + 1)) }
  return (
    <figure className={t.stage} data-testid="tool-stage" data-root={root} data-open={open} data-frame={frame} data-step={now}>
      <span className={t.big} role="img" aria-label={`${TOOL_NAME[root]} 그림`}><Sheet root={root} kind="l" frame={frame} loaded={loaded} /></span>
      {open && steps.length ? (
        <>
          <ol className={t.steps} aria-label={`${TOOL_NAME[root]}의 걸음`}>
            {steps.map((say, i) => (
              <li key={say}>
                <button type="button" className={`${t.step} break-keep`} aria-current={now === i + 1 ? 'step' : undefined} onClick={() => jump(i)} data-testid={`tool-step-${i + 1}`}>
                  <b>{i + 1}</b><span>{say}</span>
                </button>
              </li>
            ))}
          </ol>
          {loaded ? (
            <label className={t.scrub}>
              <span>손으로 돌려 보기</span>
              <input
                type="range" min={0} max={TOOL_FRAMES - 1} value={frame}
                aria-valuetext={now ? `${now}걸음 — ${steps[now - 1]}` : '처음'}
                onChange={(e) => { const f = Number(e.target.value); setFrame(f); setWant(f) }}
                data-testid="tool-scrub"
              />
            </label>
          ) : null}
        </>
      ) : (
        <figcaption className={`${t.hint} break-keep`}>{TOOL_NAME[root]}. 문장에서 손을 움직이면 이 도구도 같이 움직여요.</figcaption>
      )}
    </figure>
  )
}

/** 내 기록으로 조립되는 도구 — 이루지 않은 부품은 흰 밑그림으로 남는다 */
export function ToolBuildView({ root, build }: { root: RootId; build: ToolBuild }) {
  const loaded = useLoaded(src(root, 'build'))
  return (
    <span className={t.build} role="img" aria-label={toolBuildLabel(root, build)} data-testid={`tool-build-${root}`} data-cell={build.cell}>
      {loaded ? <span key={build.cell} className={t.sheet} data-pop={build.cell > 0} style={{ backgroundImage: `url(${src(root, 'build')})`, ...cellStyle(build.cell, 4, 2) }} /> : <span className={t.wait}><RootGlyph root={root} /></span>}
    </span>
  )
}
