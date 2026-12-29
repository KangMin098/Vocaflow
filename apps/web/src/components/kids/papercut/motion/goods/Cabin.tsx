// apps/web/src/components/kids/papercut/motion/goods/Cabin.tsx
// 홈의 배 안 「선실」 한 화면. 부모가 가진 굿즈 · 놓인 자리 · 차림을 넘기고, 바뀐 것을 받아 저장한다. 한마디(글 · 녹음)도 부모가 준다. 없으면 말풍선이 뜨지 않는다.
'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Group, Who } from '../grow/cast'
import { PixiStage, type SceneContext } from '../PixiStage'
import { goodOf, type Good, type Outfit } from '../rig/goods'
import { buildCabin, type CabinHandle } from './cabin-scene'
import type { Shelf } from './room'

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
/** 화면 읽기에 들려줄 영어 이름 */
export const goodLabel = (g: Good): string => (g.friend ? `${cap(g.friend)} ${g.kind === 'scene' ? 'big figure' : g.kind}` : `${cap(g.id.split('-')[1])} ${g.kind}`)
export function Cabin({ tier, who, owned, room, outfit, lineOf, onSay, onRoom, onOutfit, onSound, listening, reduced = false, paused, onReady, onFallback }: {
  tier: Group; who?: Who
  /** 가진 굿즈의 이름(얻은 차례) */ owned: readonly string[]
  room: Shelf; outfit: Outfit;
  /** 누른 굿즈의 말: 피규어는 그 레벨의 문형 한마디, 나머지는 그 친구의 낱말 하나 */ lineOf?: (g: Good) => string | null
  /** 그 말의 녹음을 들려준다(없는 소리는 부모가 넘기지 않는다) */ onSay?: (g: Good, line: string | null) => void
  onRoom?: (at: Shelf) => void; onOutfit?: (o: Outfit) => void; onSound?: (n: 'lift' | 'tap' | 'chime') => void
  listening?: () => boolean; reduced?: boolean; paused?: boolean; onReady?: () => void; onFallback?: (reason: string) => void
}) {
  const scene = useRef<CabinHandle | null>(null), [line, setLine] = useState<string | null>(null), live = useRef({ lineOf, onSay, onRoom, onOutfit, onSound, listening }); live.current = { lineOf, onSay, onRoom, onOutfit, onSound, listening }
  const first = useRef({ owned, room, outfit }); first.current = { owned, room, outfit }; const list = owned.join()
  const build = useCallback(async (ctx: SceneContext) => (scene.current = await buildCabin(ctx, {
    tier, who, owned: list ? list.split(',') : [], at: first.current.room, outfit: first.current.outfit, listening: () => live.current.listening?.() ?? false,
    onRoom: a => live.current.onRoom?.(a), onOutfit: o => live.current.onOutfit?.(o), onSound: n => live.current.onSound?.(n), onSay: g => { const l = live.current.lineOf?.(g) ?? null; setLine(l); live.current.onSay?.(g, l) },
  })), [tier, who, list])
  const at = (e: React.PointerEvent<HTMLElement>): [number, number] => { const b = e.currentTarget.getBoundingClientRect(); return [((e.clientX - b.left) * e.currentTarget.clientWidth) / b.width, ((e.clientY - b.top) * e.currentTarget.clientHeight) / b.height] }
  const after = () => { if (!scene.current?.shown()) setLine(null) }
  useEffect(() => { const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && scene.current?.shown()) { scene.current.show(null); setLine(null) } }; window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc) }, [])
  return <div data-cabin="" style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#5b3a30' }}>
    <PixiStage key={`${tier}-${who}-${list}`} name="cabin" style={{ position: 'absolute', inset: 0 }} reduced={reduced} paused={paused} build={build} onReady={onReady} onFallback={onFallback} />
    <div data-cabin-touch="" style={{ position: 'absolute', inset: 0, touchAction: 'none', WebkitTapHighlightColor: 'transparent' }} onPointerDown={e => { e.currentTarget.setPointerCapture?.(e.pointerId); scene.current?.down(...at(e)) }} onPointerMove={e => scene.current?.move(...at(e))} onPointerUp={() => { scene.current?.up(); after() }} onPointerCancel={() => { scene.current?.up(); after() }} />
    <div style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }}>{owned.map(id => { const g = goodOf(id); return g && <button key={id} type="button" aria-label={goodLabel(g)} onClick={() => scene.current?.show(id)} /> })}</div>
    {line && <p lang="en" aria-live="polite" style={{ position: 'absolute', left: '50%', bottom: '7%', transform: 'translateX(-50%)', margin: 0, padding: '10px 34px 16px', borderRadius: 26, background: '#fff8e6', color: '#3b3247', font: "700 44px/1.2 var(--pc-font-read, 'Andika', sans-serif)", boxShadow: '0 6px 0 rgba(75,42,60,.28)', whiteSpace: 'nowrap', pointerEvents: 'none' }}>{line}</p>}
  </div>
}
