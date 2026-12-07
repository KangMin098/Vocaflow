// apps/web/src/components/kids/KidsFigure.tsx
import { Figure } from '@/components/play-kid/Figure'
import type { KidsWord } from './contracts'

/** Training/assessment artwork changes presentation, never the word or answer. */
function WordFigure({ word, size = 145, quiz = false }: { word: KidsWord; size?: number; quiz?: boolean }) {
  if (word.picture) return <span className="kids-word-picture" aria-hidden="true" style={{ width: size, height: size, backgroundImage: `url(${word.picture.src})`, backgroundSize: `${word.picture.columns * 100}% ${word.picture.rows * 100}%`, backgroundPosition: `${word.picture.x / (word.picture.columns - 1) * 100}% ${word.picture.y / (word.picture.rows - 1) * 100}%` }} />
  if (!quiz) return <Figure word={word} size={size} />
  if (word.kind === 'color') return <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true"><path d="M25 18Q50 7 76 20L88 61Q77 90 48 88Q14 86 12 58Z" fill={String(word.value)} stroke="#183e60" strokeWidth="3" /></svg>
  if (word.kind === 'number') {
    const count = Number(word.value)
    return <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">{Array.from({ length: count }, (_, index) => <rect key={index} x={14 + (index % 2) * 42} y={8 + Math.floor(index / 2) * 18} width={26} height={12} rx={4} fill="#227f88" stroke="#183e60" strokeWidth={1.5} />)}</svg>
  }
  return <span className="kids-quiz-figure"><Figure word={word} size={size} /></span>
}

export function KidsFigure(props: { word: KidsWord; size?: number; quiz?: boolean }) {
  return <span className="kids-word-art" data-kids-word-kind={props.word.kind}><WordFigure {...props} /></span>
}
