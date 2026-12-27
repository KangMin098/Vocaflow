// scripts/play-world-b/preview.tsx
import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import { Workshop } from '../../apps/web/src/components/kids/papercut/motion/sentence-train/Workshop'
import { station } from '../../apps/web/src/components/kids/papercut/motion/sentence-train/scene'
import { stationAsk, trainRound } from '../../apps/web/src/components/kids/papercut/motion/sentence-train/round'

import { chainAsk, chainRound } from '../../apps/web/src/components/kids/papercut/motion/chain-reaction/chain'
import { marbleRun } from '../../apps/web/src/components/kids/papercut/motion/chain-reaction/scene'
const fixed = new URLSearchParams(location.search).has('test')
const initial = fixed ? 0 : Math.floor(Math.random() * 1000000)
function Preview() {
  const [id, advance] = useState(initial)
  const [mode, choose] = useState(fixed ? location.hash.slice(1) || 'train' : '')
  if (!mode) return <nav aria-label="Reading practice">
    <h1>Reading workshop</h1>
    <button onClick={() => choose('train')}>Sentence train</button>
    <button onClick={() => choose('single')}>One marble</button>
    <button onClick={() => choose('chain')}>First, next, last</button>
  </nav>
  const machine = mode !== 'train'
  const seed = 150 + id
  const target = mode === 'single' ? ['blue','green','red'][id % 3] :
    ['green|red|blue','red|blue|green','blue|green|red','blue|red|green','red|green|blue','green|blue|red'][id % 6]
  const relation = (['under','in','on'] as const)[id % 3]
  return <Workshop key={id} machine={machine} build={machine ? marbleRun : station}
    round={machine ? chainRound(chainAsk(target,seed),seed) : trainRound(stationAsk(relation), seed)}
    reduced={matchMedia('(prefers-reduced-motion: reduce)').matches}
    onLeave={() => { advance(id + 1); choose('') }} onNext={() => advance(id + 1)} />
}
createRoot(document.body.appendChild(document.createElement('main'))).render(<Preview />)
