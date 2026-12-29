// apps/web/src/components/kids/papercut/motion/cast/HowTo.tsx
// 글 없는 시범의 겉. 활동을 처음 만날 때 한 번 틀고(언제 트는지는 부모가 정한다), 누르면 곧바로 넘어간다. 세거나 저장하지 않는다.
//   <HowTo kind={activity.kind} onDone={…} />   투명한 층이라 부모가 크기와 자리를 준다(가로 16 : 세로 9 가 꼭 맞다)
'use client'
import { useCallback, useRef, type CSSProperties } from 'react'
import type { Who } from '../grow/cast'
import { PixiStage, type SceneContext } from '../PixiStage'
import { buildHow, howOf } from './how-scene'

export function HowTo({ kind, who, reduced = false, paused, onDone, onReady, className, style }: { /** 활동의 이름(KidsActivity.kind) */ kind: string; who?: Who; reduced?: boolean; paused?: boolean; /** 다 보았거나 누름. 한 번만 */ onDone: () => void; onReady?: () => void; className?: string; style?: CSSProperties }) {
  const how = howOf(kind), done = useRef(onDone), over = useRef(false); done.current = onDone
  const end = useCallback(() => { if (over.current) return; over.current = true; done.current() }, [])
  const build = useCallback((ctx: SceneContext) => buildHow(ctx, { how, who, onDone: () => window.setTimeout(end, reduced ? 900 : 120) }), [end, how, reduced, who])
  return <div className={className} data-how={how} role="presentation" onClick={end} style={{ position: 'relative', touchAction: 'manipulation', ...style }}><PixiStage name="how-to" build={build} reduced={reduced} paused={paused} onReady={onReady} onFallback={end} /></div>
}
