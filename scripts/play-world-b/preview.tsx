// scripts/play-world-b/preview.tsx
import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import { Workshop } from '../../apps/web/src/components/kids/papercut/motion/sentence-train/Workshop'
import { station } from '../../apps/web/src/components/kids/papercut/motion/sentence-train/scene'
import { drawTrain, stationAsk, trainRound } from '../../apps/web/src/components/kids/papercut/motion/sentence-train/round'

import { chainAsk, chainRound, drawChain } from '../../apps/web/src/components/kids/papercut/motion/chain-reaction/chain'
import { marbleRun } from '../../apps/web/src/components/kids/papercut/motion/chain-reaction/scene'
const fixed = new URLSearchParams(location.search).has('test')
type Mode = 'train' | 'single' | 'chain'
function deal(mode: Mode, reading: boolean) {
  if (mode === 'train') {
    const skill = reading ? 'position' : 'order'
    return fixed ? trainRound(stationAsk(reading ? 'in' : 'on',skill),150) : drawTrain(skill,Math.random)
  }
  return fixed ? chainRound(chainAsk(mode === 'single' ? 'white' : 'green|brown|white',151),151)
    : drawChain(mode === 'single',Math.random)
}
function ticket(mode: Mode, reading = false, id = 0) {
  return { mode, reading, id, round:deal(mode,reading) }
}
function Preview() {
  const [game,set] = useState(() => fixed ? ticket(location.hash === '#chain' ? 'chain' : location.hash === '#single' ? 'single' : 'train') : null)
  if (!game) return <nav aria-label="Reading practice">
    <h1>Reading workshop</h1>
    <button onClick={() => set(ticket('train'))}>Sentence train</button>
    <button onClick={() => set(ticket('single'))}>One marble</button>
    <button onClick={() => set(ticket('chain'))}>First &amp; end</button>
  </nav>
  const { mode, reading, id, round } = game
  const machine = mode !== 'train'
  return <Workshop key={id} machine={machine} build={machine ? marbleRun : station} round={round}
    reduced={matchMedia('(prefers-reduced-motion: reduce)').matches}
    onLeave={() => set(null)} onNext={() => set(ticket(mode,!reading,id + 1))} />
}
createRoot(document.body.appendChild(document.createElement('main'))).render(<Preview />)
