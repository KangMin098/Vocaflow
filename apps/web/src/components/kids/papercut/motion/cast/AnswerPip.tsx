// apps/web/src/components/kids/papercut/motion/cast/AnswerPip.tsx
// 물음 옆에 선 주인공 — 아이의 답에 몸으로 답한다. 맞음 · 다시 해 보기 · 도움 받음 셋. 투명한 층이라 부모가 크기와 자리를 준다.
// 채점을 보여 주지 않는다: 점수 · 별 · ○× 가 없다. 누구인지는 자람(growth)에서 온다.
'use client'
import { useCallback, useEffect, useRef } from 'react'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { ambientScale } from '../core'
import { BODY_SHEET, castSheet, type Who } from '../grow/cast'
import { leadNow } from '../grow/growth'
import { ANSWER_S, react, type Answer } from '../grow/react'
import { rest } from '../grow/stances'
import { PixiStage, type SceneContext } from '../PixiStage'
import { pipRig } from '../rig/pip-rig'

export function AnswerPip({ answer, turn = 0, who, reduced = false, paused, listening, onDone, onReady, className, style }: {
  /** 지금 답. 없으면 서서 쉰다 */ answer?: Answer | null
  /** 답할 때마다 다른 수(같은 답을 두 번 할 때 다시 움직이게) */ turn?: number
  /** 없으면 지금의 「나」 */ who?: Who
  reduced?: boolean; paused?: boolean; listening?: () => boolean; onDone?: () => void; onReady?: () => void; className?: string; style?: React.CSSProperties
}) {
  const now = useRef<{ kind: Answer; k: number } | null>(null), done = useRef(onDone); done.current = onDone
  useEffect(() => { now.current = answer ? { kind: answer, k: 0 } : null }, [answer, turn])
  const build = useCallback(async ({ PIXI, root, size }: SceneContext) => {
    const me = who ?? leadNow(); await PIXI.Assets.load([BODY_SHEET, ...(me === 'pip' ? [] : [castSheet(me)])])
    const kit = makeBodyKit(PIXI, PIXI.Assets.get(BODY_SHEET)), P = pipRig(PIXI, BODY_RIG, kit.sprite, 100, me), box = new PIXI.Container(), shade = new PIXI.Graphics().ellipse(0, 0, 26, 4).fill({ color: 0x2c4a1c, alpha: 0.24 }); box.addChild(shade, P.view); root.addChild(box)
    let t = 0
    const fit = (w: number, h: number) => { const z = Math.min((h * 0.72) / 100, w / 112); box.scale.set(z); box.position.set(w / 2, h * 0.95) }
    const draw = () => { const a = now.current, o = a ? react(P, a.kind, a.k, t, reduced) : { ...rest(P, t, reduced), sx: 1, sy: 1 }, k = 100 / BODY_RIG.height; P.view.position.set(o.x * k, o.y * k); P.view.scale.set(k * o.sx, k * o.sy); shade.scale.set(1 - 0.3 * Math.min(1, Math.max(0, -o.y / 300))) }
    const s = size(); fit(s.w, s.h); draw()
    return { urls: [], resize: fit, ambient: ['breath'], probe: () => ({ ambientScale: ambientScale(listening?.() ?? false, reduced), particles: 0 }), tick(dt: number) { t += dt * (reduced ? 0 : 1); const a = now.current; if (a && a.k < 1) { a.k = Math.min(1, a.k + dt / ANSWER_S[a.kind]); if (a.k >= 1) { draw(); if (!reduced) now.current = null; done.current?.(); return } } draw() } }
  }, [who, reduced]) // eslint-disable-line react-hooks/exhaustive-deps -- listening 은 부를 때 읽는다
  return <div className={className} style={{ position: 'relative', ...style }} aria-hidden="true"><PixiStage name="answer-pip" build={build} reduced={reduced} paused={paused} onReady={onReady} /></div>
}
