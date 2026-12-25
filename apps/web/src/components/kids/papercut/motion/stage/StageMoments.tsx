// apps/web/src/components/kids/papercut/motion/stage/StageMoments.tsx
// SentenceTrain: 완성한 문장이 기차가 되어 떠난다 · BookPopup: 책을 펼치고 덮는 순간 · WorldTransition: 책장 넘김·굴림길·접힘.
'use client'
import { forwardRef, useCallback, useImperativeHandle, useRef, useState } from 'react'
import { guardedCover } from '../guard'
import { MomentShell, type MomentCommon, type ShellIO } from '../MomentShell'
import { PixiStage, type SceneContext } from '../PixiStage'
import type { CoverKind } from './covers'
import { buildBookScene, buildTrainScene, type StageAssets } from './stage-scenes'
import { buildWorldTransition, type StageArtUrls, type WorldTransitionHandle } from './world-transition'
import './stage.css'

/** 문장의 낱말이 한 칸씩 실린다. 낱말은 그림이 아니라 글자(DOM)다. line = 그 문장의 검증된 녹음 */
export function SentenceTrain({ assets, words, ...rest }: Omit<MomentCommon, 'onUsed'> & { assets: StageAssets; words: readonly string[] }) {
  const labels = useRef<(HTMLSpanElement | null)[]>([]), key = words.join(' ')
  const place = useCallback((i: number, x: number, y: number, s: number) => { const el = labels.current[i]; if (el) el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${s})` }, [])
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildTrainScene(ctx, io, { assets, words: key.split(' ').length, place }), [assets, key, place])
  return <MomentShell name="train" build={build} first="train-comes" afterLine="train-goes" captions={false} overlay={<p className="st-train" lang="en">{words.map((w, i) => <span key={i} ref={el => { labels.current[i] = el }}>{w}</span>)}</p>} {...rest} />
}
/** open: 닫힌 책 → 첫 그림이 서고 → 화면 가득(영상이 이어지는 자리) · close: 거꾸로 */
export function BookPopup({ assets, picture, way, cover, ...rest }: Omit<MomentCommon, 'line'> & { assets: StageAssets; picture: string; way: 'open' | 'close'; cover?: number }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildBookScene(ctx, io, { assets, picture, start: way === 'open' ? 'closed' : 'inside', cover }), [assets, picture, way, cover])
  return <MomentShell name={`book-${way}`} build={build} first={`book-${way}`} {...rest} />
}
export type WorldTransitionRef = { run: (kind: CoverKind, onCovered: () => void | Promise<void>) => Promise<void> }
export const WorldTransition = forwardRef<WorldTransitionRef, { art: StageArtUrls; reduced?: boolean; onReady?: () => void }>(function WorldTransition({ art, reduced = false, onReady }, ref) {
  const scene = useRef<WorldTransitionHandle | null>(null), busy = useRef(false), [on, setOn] = useState(false)
  const build = useCallback(async (ctx: SceneContext) => (scene.current = await buildWorldTransition(ctx, art)), [art])
  useImperativeHandle(ref, () => ({
    async run(kind, onCovered) {
      const s = scene.current
      if (!s || busy.current) { await onCovered(); return }
      busy.current = true; setOn(true)
      try { await guardedCover(f => s.run(kind, f), onCovered) } finally { busy.current = false; setOn(false) }
    },
  }), [])
  return <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 42, visibility: on ? 'visible' : 'hidden', pointerEvents: on ? 'auto' : 'none' }}><PixiStage name="world-transition" build={build} reduced={reduced} paused={!on} onReady={onReady} /></div>
})
