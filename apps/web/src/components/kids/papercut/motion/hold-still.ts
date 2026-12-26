// apps/web/src/components/kids/papercut/motion/hold-still.ts
// 기다리는 장면의 첫 그림 — 장면은 멈춘 채 세우고(PixiStage paused), 첫 그림만 한 장 떠서 제자리에 깔아 둔다. 다시 돌기 시작해 두 프레임을 그리면 걷는다.
// 까닭: 그리기 층이 장면마다 캔버스를 갖든(지금) 하나를 나눠 쓰든(stage-engine 안) 똑같이 보이게. 하나를 나눠 쓸 때 기다리는 장면이 캔버스를 가져가면 덮고 있던 전환이 얼어붙는다.
import type { SceneContext } from './PixiStage'

/** 지금 자세를 한 장 떠서 장면 자리에 깐다. 걷는 함수를 돌려준다. 못 뜨면 아무것도 깔지 않는다(장면은 그대로 나온다) */
export function placeHoldStill(ctx: Pick<SceneContext, 'PIXI' | 'app' | 'root' | 'size'> & { host?: HTMLElement }): () => void {
  try {
    const place = ctx.host ?? ctx.app.canvas.parentElement
    if (!place) return () => undefined
    const { w, h } = ctx.size()
    const shot = ctx.app.renderer.extract.canvas({ target: ctx.root, frame: new ctx.PIXI.Rectangle(0, 0, w, h), resolution: ctx.app.renderer.resolution }) as HTMLCanvasElement
    shot.setAttribute('aria-hidden', 'true'); shot.dataset.holdStill = ''
    shot.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none'
    place.appendChild(shot)
    return () => shot.remove()
  } catch { return () => undefined }
}
