// apps/web/src/components/kids/activities/ListenFindScene.tsx
'use client'
import { Check, Search } from 'lucide-react'
import { KidsFigure } from '../KidsFigure'
import type { KidsWord } from '../contracts'

/** All objects are published choices; scenery contains no extra answer pictures. */
export function ListenFindScene({ choices, selected, solved, hint, onChoose }: { choices: KidsWord[]; selected: string | null; solved: boolean; hint: string | null; onChoose: (word: string) => void }) {
  return <div className="play-search-world" role="group" aria-label="소리를 듣고 장면에서 그림 찾기" data-count={choices.length} data-color-task={choices.some(word => word.kind === 'color')}>
    <Search className="play-search-sign" size={34} aria-hidden="true" />
    {choices.map((word, index) => <button key={word.word} className={`kids-answer play-search-object ${hint === word.word ? 'kids-hint' : ''}`} data-place={index} data-found={solved && selected === word.word} data-tried={!solved && selected === word.word} aria-label={word.ko} aria-pressed={solved && selected === word.word} disabled={solved} onClick={() => onChoose(word.word)}>
      <span className="kids-card-art" aria-hidden="true"><KidsFigure word={word} size={110} /></span>
      {solved && selected === word.word && <Check className="play-search-found" size={32} aria-hidden="true" />}
    </button>)}
  </div>
}
