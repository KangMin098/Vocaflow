// apps/web/src/components/kids/activities/ListenColorScene.tsx
'use client'
import { Check, Paintbrush } from 'lucide-react'
import { KidsFigure } from '../KidsFigure'
import type { KidsActivity } from '../contracts'

type ColorActivity = Extract<KidsActivity, { kind: 'listen-color' }>

/** Paint decorates the picture paper; reviewed object artwork keeps its identity. */
export function ListenColorScene({ activity, selected, solved, hint, onChoose }: { activity: ColorActivity; selected: string | null; solved: boolean; hint: string | null; onChoose: (id: string) => void }) {
  const paint = activity.palette.find(item => item.id === selected)
  return <div className="play-paint-studio">
    <div className="play-paint-easel">
      <div className="play-paint-paper" role="img" aria-label={`${activity.target.ko} 그림과 고른 물감`} data-painted={!!paint} data-paint-id={paint?.id ?? ''}>
        <svg className="play-paper-strokes" viewBox="0 0 360 220" aria-hidden="true"><g fill="none" stroke={paint?.color ?? '#d4dfd8'} strokeWidth="25" strokeLinecap="round" opacity={paint ? 1 : 0.45}>
          <path d="M25 40Q65 18 110 37" /><path d="M260 180Q303 202 337 177" /><path d="M28 168L56 191" />
        </g></svg>
        <KidsFigure word={activity.target} size={140} />
        {solved && <Check className="play-paper-complete" size={34} aria-hidden="true" />}
      </div>
      <Paintbrush className="play-studio-brush" size={54} aria-hidden="true" style={{ color: paint?.color ?? '#56766e' }} />
    </div>
    <div className="play-paint-tray" role="group" aria-label="물감 고르기">
      {activity.palette.map((item, index) => <button key={item.id} className={`kids-answer play-paint-pot ${hint === item.id ? 'kids-hint' : ''}`} aria-label={`${item.ko} 물감`} aria-pressed={selected === item.id} disabled={solved} onClick={() => onChoose(item.id)}>
        <span className="play-pot-color" style={{ backgroundColor: item.color }} aria-hidden="true"><Paintbrush size={36} /></span>
        <span className="play-paint-mark" aria-hidden="true">{Array.from({ length: index + 1 }, (_, mark) => <i key={mark} />)}</span>
        {selected === item.id && <Paintbrush className="play-pot-selected" size={24} aria-hidden="true" />}
      </button>)}
    </div>
  </div>
}
