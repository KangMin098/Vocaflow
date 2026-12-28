// scripts/play-world-b/blend/kitchen-preview.tsx
import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import { Kitchen } from '../../../apps/web/src/components/kids/papercut/motion/blend-b/Kitchen'
import { Workshop } from '../../../apps/web/src/components/kids/papercut/motion/blend-b/Workshop'
import { spelling, lessonPairs } from '../../../apps/web/src/components/kids/papercut/motion/blend-b/session'
import '../../../apps/web/src/components/kids/papercut/motion/blend-b/stage.css'

const pairs = [
  lessonPairs['i3-l14-u4-day-3'],
  lessonPairs['i3-l11-u1-day-3'],
  lessonPairs['i3-l12-u1-day-3'],
  lessonPairs['i3-l12-u3-day-3'],
  lessonPairs['i3-l14-u1-day-3'],
  lessonPairs['i3-l15-u1-day-3'],
]
type Prop = (typeof pairs)[number][number]
function Preview() {
  const [picked, choose] = useState<{ word: Prop; round: number }>()
  const [index, setIndex] = useState(0)
  const [reduced, toggle] = useState(matchMedia('(prefers-reduced-motion:reduce)').matches)
  function step(n: number) {
    choose(undefined)
    setIndex((index + n + pairs.length) % pairs.length)
  }
  return (
    <div className="blendB bWorld">
      <div className="bLight" />
      <div className="bLeaves" />
      <div className="bDock" aria-live="polite">
        {picked ? (
          <strong>
            {spelling[picked.word].map((s) => (
              <span key={s}>{s}</span>
            ))}
          </strong>
        ) : (
          <b>Tap to play</b>
        )}
      </div>
      <div className="bFloor">
        {pairs[index].map((word) => {
          const active = picked?.word === word
          const key = active ? picked.round : 0
          return (
            <button
              className="bChoice"
              key={word}
              aria-label={word}
              onClick={() => choose((p) => ({ word, round: (p?.round ?? 0) + 1 }))}
            >
              {word === 'book' || word === 'cook' ? (
                <Kitchen key={key} word={word} active={active} reduced={reduced} />
              ) : (
                <Workshop key={key} word={word} active={active} reduced={reduced} />
              )}
            </button>
          )
        })}
      </div>
      <div className="bActions">
        <button onClick={() => step(-1)}>Back</button>
        <button aria-pressed={reduced} onClick={() => toggle(!reduced)}>
          {reduced ? 'Play motion' : 'Still view'}
        </button>
        <button onClick={() => step(1)}>Next</button>
      </div>
    </div>
  )
}
createRoot(document.querySelector('main')!).render(<Preview />)
