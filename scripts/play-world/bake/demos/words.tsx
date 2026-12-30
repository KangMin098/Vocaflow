// 등록표의 뜻 장면을 앱이 쓰는 바로 그 길(useWordScenes)로 하나씩 띄운다. window.next(낱말) 을 부르고 장면이 서면 window.__shown, 끝나면 window.__end 가 1 이 된다.
import React, { useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import type { KidsCourse, KidsWord } from '@/components/kids/contracts'
import { useWordScenes } from '@/components/kids/papercut/motion/day/useWordScenes'
import { setGrowth } from '@/components/kids/papercut/motion/grow/growth'
import registry from '@/components/kids/papercut/motion/registry.json'
import { picUrl, wordUrl } from '@/components/kids/papercut/motion/world/ground'
import { buildIslandOne } from '@/lib/play-content/island-one'
import { buildPhonicsIsland } from '@/lib/play-content/phonics-island'
import { reviewedPhonicsWordPicture } from '@/lib/play-content/reviewed-phonics-pictures'
import { buildSentenceIsland } from '@/lib/play-content/sentence-island.draft'
import { buildStoryIsland } from '@/lib/play-content/story-island.draft'
import { buildLetterIsland } from '@/lib/play-content/letter-island'
import { buildWordIsland } from '@/lib/play-content/word-island.draft'
import '@/components/kids/papercut/motion/castle/gate-bridge.css'
const w = window as any, all = new Map<string, KidsWord>(), pics: Record<string, string> = {}
for (const make of [buildIslandOne, buildLetterIsland, buildPhonicsIsland, buildWordIsland, buildSentenceIsland, buildStoryIsland]) try {
  const walk = (v: any): void => { if (!v || typeof v !== 'object') return; if (Array.isArray(v)) { v.forEach(walk); return } if (typeof v.word === 'string' && v.picture?.src) { const k = v.word.toLowerCase(); const was = all.get(k); if (!was || was.picture!.src.includes('/phonics-island/words')) all.set(k, v) } Object.values(v).forEach(walk) }
  walk(make())
} catch (e) { console.error(make.name, String(e)) }
const list = registry.entries.filter(e => e.kind === 'meaning') as { id: string; word: string; island: number; scene: string; template?: string; picture?: string; ms: number }[]
/** 새 그림이 없는 낱말: 장면이 부모가 준 옛 그림을 그대로 쓴다 */
w.table = list.map(e => { const k = all.get(e.word), src = e.scene !== 'slot' ? null : e.picture === 'word' ? (k ? (k.picture!.src.includes('/phonics-island/') ? reviewedPhonicsWordPicture(k as never).picture?.src ?? k.picture!.src : k.picture!.src) : null) : e.picture ?? null; return { id: e.id, word: e.word, island: e.island, scene: e.scene, template: e.template, ms: e.ms, old: src && !wordUrl(e.word) && picUrl(src) === src ? src : null, none: e.scene === 'slot' && !src } })
const blank = { id: 'x', kind: 'trace', instruction: '', instructionAudio: '' }
function One({ word, island }: { word: string; island: number }) {
  const used = all.get(word), target = { ...(used ?? { word }), word, audio: '/none.mp3' }
  const [course] = React.useState(() => ({ id: `z-${word}`, unitId: `i${island}-l1-u1`, activities: [{ id: 'a', kind: 'read-match', words: [target], instruction: '', instructionAudio: '' }, blank] }) as unknown as KidsCourse)
  const s = useWordScenes(course, true, 0); const show = s.show
  useEffect(() => { let on = true; const go = async () => { await new Promise(r => setTimeout(r, 250)); if (!on) return; const t = performance.now(); await show(0); if (on) { w.__end = Math.round(performance.now() - t) } }; void go(); return () => { on = false } }, [show])
  return <>{s.layer}</>
}
const root = createRoot(document.getElementById('root')!); let n = 0
w.next = (word: string, island: number) => { w.__end = 0; setGrowth({ islandsDone: island - 1, levelsDone: (island - 1) * 5 }); root.render(<One key={n++} word={word} island={island} />) }
w.pics = pics; w.ready = 1
