// apps/web/src/components/kids/papercut/motion/cast/AnswerPip.tsx
// 물음 영역 밖의 작은 자리에서만 몸짓을 보인다.
'use client'
import { useCallback, useEffect, useRef } from 'react'
import { ambientScale } from '../core'
import { lessonActors, type LessonMode, type Reaction } from '../day/lesson-actors'
import type { Who } from '../grow/cast'
import { leadNow, growthNow } from '../grow/growth'
import { ANSWER_S, type Answer } from '../grow/react'
import { PixiStage, type SceneContext } from '../PixiStage'
import { BUDDY_ORDER } from '../rig/sheet-buddy'

export function AnswerPip({ answer, turn = 0, who, reduced = false, paused, listening, mode, onDone, onReady, className, style }: {
  answer?: Answer | null; turn?: number; who?: Who; mode?: LessonMode
  reduced?: boolean; paused?: boolean; listening?: () => boolean; onDone?: () => void; onReady?: () => void; className?: string; style?: React.CSSProperties
}) {
  const now = useRef<Reaction | null>(null), done = useRef(onDone), sound = useRef(listening)
  const serial = useRef(0), task = useRef(mode), elapsed = useRef(0)
  done.current = onDone
  sound.current = listening
  useEffect(() => { task.current = mode; elapsed.current = 0 }, [mode, turn])
  useEffect(() => {
    now.current = answer ? {kind: answer, k: 0, variant: serial.current} : null
    if (answer === 'right') serial.current = (serial.current + 1) % 8
  }, [answer, turn])
  const build = useCallback(async (ctx: SceneContext) => {
    const actors = await lessonActors(ctx, who ?? leadNow(), BUDDY_ORDER[Math.min(29, growthNow().levelsDone - 1)])
    const size = ctx.size()
    actors.fit(size.w, size.h)
    const draw = (dt: number) => actors.draw(dt, elapsed.current, now.current, task.current, !!sound.current?.())
    draw(0)
    return { urls: actors.urls, resize: actors.fit, ambient: ['breath'], probe: () => ({ ambientScale: ambientScale(sound.current?.() ?? false, reduced), particles: 0 }),
      tick(dt: number) {
        if (!reduced) elapsed.current += dt
        const a = now.current
        if (a && a.k < 1) {
          a.k = Math.min(1, a.k + dt / ANSWER_S[a.kind])
          if (a.k >= 1) {
            if (!reduced) now.current = null
            draw(dt)
            done.current?.()
            return
          }
        }
        draw(dt)
      } }
  }, [who, reduced])
  return <div className={className} style={{ position: 'relative', ...style }} aria-hidden="true"><PixiStage name="answer-pip" build={build} reduced={reduced} paused={paused} onReady={onReady} /></div>
}
