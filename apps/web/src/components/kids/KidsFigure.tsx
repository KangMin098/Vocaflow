// apps/web/src/components/kids/KidsFigure.tsx
import { Figure } from '@/components/play-kid/Figure'
import type { KidsWord } from './contracts'
import { withArt } from '@/lib/play-content/words'
import { flatArt } from '@/lib/play-content/flat-art'
import { reviewedPhonicsWordPicture, type DisplayPicture, type PictureCue } from '@/lib/play-content/reviewed-phonics-pictures'
import { WordPictureCue } from './WordPictureCue'
import './word-picture-cue.css'

/** Training/assessment artwork changes presentation, never the word or answer. */
function WordFigure({ word, size = 145, quiz = false }: { word: Omit<KidsWord, 'picture'> & { picture?: DisplayPicture; pictureCue?: PictureCue; comparisonPicture?: DisplayPicture }; size?: number; quiz?: boolean }) {
  if (word.picture) return <span className="kids-word-picture" aria-hidden="true" style={{ position: 'relative', width: size, height: size, backgroundImage: `url(${flatArt(word.picture.src)})`, backgroundSize: `${word.picture.columns * 100}% ${word.picture.rows * 100}%`, backgroundPosition: `${word.picture.columns > 1 ? word.picture.x / (word.picture.columns - 1) * 100 : 0}% ${word.picture.rows > 1 ? word.picture.y / (word.picture.rows - 1) * 100 : 0}%` }}>{word.pictureCue && <WordPictureCue cue={word.pictureCue} comparison={word.comparisonPicture} />}</span>
  if (!quiz) return <Figure word={word} size={size} />
  if (word.kind === 'color') return <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true"><path d="M25 18Q50 7 76 20L88 61Q77 90 48 88Q14 86 12 58Z" fill={String(word.value)} stroke="#183e60" strokeWidth="3" /></svg>
  if (word.kind === 'number') {
    const count = Number(word.value)
    return <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">{Array.from({ length: count }, (_, index) => <rect key={index} x={14 + (index % 2) * 42} y={8 + Math.floor(index / 2) * 18} width={26} height={12} rx={4} fill="#227f88" stroke="#183e60" strokeWidth={1.5} />)}</svg>
  }
  return <span className="kids-quiz-figure"><Figure word={word} size={size} /></span>
}

export function KidsFigure(props: { word: KidsWord; size?: number; quiz?: boolean }) {
  // 학습 장면은 검토된 점토 그림을 빌려 쓴다(표시만 — 낱말·정답 불변). 평가 그림(quiz)은 기존 규칙 그대로.
  const word = reviewedPhonicsWordPicture(props.quiz ? props.word : withArt(props.word))
  // 수 낱말은 점 묶음만으로는 「하나」가 점 하나로 보여 결함처럼 읽힌다 — 숫자를 함께 보인다.
  const digit = !props.quiz && word.kind === 'number' && !word.picture && Number.isInteger(Number(word.value)) ? String(word.value) : null
  return <span className="kids-word-art" data-kids-word-kind={word.kind}><WordFigure {...props} word={word} />{digit && <b className="kids-number-digit" aria-hidden="true">{digit}</b>}</span>
}
