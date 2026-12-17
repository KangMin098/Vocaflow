// apps/web/src/components/kids/guide/GuideDictation.tsx
'use client'
// 단계 E — 책 끝에서 고르면 하는 받아쓰는 활동 셋. 쪽 낭독을 듣고 조각을 눌러 놓는다(끌기 없음 — 누르기만).
// 처음 한 번은 저절로 들려주고, 다시 듣기는 몇 번이든 되지만 허용 횟수를 넘기면 도움으로 센다(서버가 같은 규칙으로 판정).
// 맞고 틀림은 서버가 책 본문으로 다시 판정한다. 틀려도 꾸짖지 않고 들은 문장을 함께 보여 준다.
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Ear, PenLine, Puzzle, Rows3, CircleCheck, Undo2, Volume2 } from 'lucide-react'
import { dictationTask, wordsOf, type GuideDictationKind } from '@/lib/play-content/guide-dictation'
import type { PlayClip } from './guide-types'
import './guide-dictation.css'

export interface GuideDictationProps {
  pages: { text: string; audio: string | null }[]
  page: number
  seed: string
  play: PlayClip
  onAnswer: (kind: GuideDictationKind, response: string[], replays: number) => Promise<{ correct: boolean } | null>
  onDone: () => void
  /** 아이 화면 한국어 글을 보일지(섬 4부터, koreanChildText). 아니면 아이콘·aria 로만. */
  korean?: boolean
}

const CHOICES: { kind: GuideDictationKind; label: string; Icon: typeof PenLine }[] = [
  { kind: 'fill-blank', label: '듣고 빈칸 채우기', Icon: Puzzle },
  { kind: 'write-word', label: '듣고 낱말 쓰기', Icon: PenLine },
  { kind: 'build-sentence', label: '듣고 문장 만들기', Icon: Rows3 },
]

export function GuideDictation({ pages, page, seed, play, onAnswer, onDone, korean = false }: GuideDictationProps) {
  const [kind, setKind] = useState<GuideDictationKind | null>(null)
  const task = useMemo(() => (kind ? dictationTask(kind, pages, page, seed) : null), [kind, pages, page, seed])
  const audio = pages[page]?.audio ?? null
  const [placed, setPlaced] = useState<number[]>([])
  const [replays, setReplays] = useState(0)
  const [result, setResult] = useState<'right' | 'heard' | null>(null)
  const sent = useRef(false)

  useEffect(() => { if (task && audio) play(audio) }, [task]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!kind) {
    return <section className="guide-dictation" aria-label="받아쓰기 고르기">
      <p className="guide-dictation-ask break-keep" aria-label="한 문장을 다시 듣고 받아써 볼까?"><Ear size={28} aria-hidden />{korean && ' 한 문장을 다시 듣고 받아써 볼까?'}</p>
      <div className="guide-dictation-choices">
        {CHOICES.map(({ kind: k, label, Icon }) => <button key={k} type="button" className="guide-dictation-choice break-keep" onClick={() => setKind(k)} aria-label={label}><Icon size={32} aria-hidden />{korean && label}</button>)}
      </div>
      <button type="button" className="guide-skip" onClick={onDone} aria-label="이번엔 그냥 갈래">{korean ? '이번엔 그냥 갈래' : <ArrowRight size={32} aria-hidden />}</button>
    </section>
  }
  if (!task) { queueMicrotask(onDone); return null }

  const slots = task.kind === 'write-word' ? wordsOf(pages[page].text).find((_, i) => task.shown[i] === null)!.length : task.kind === 'fill-blank' ? 1 : task.shown.length
  const full = placed.length === slots
  const picked = placed.map(i => task.tiles[i])
  const submit = async (next: number[]) => {
    if (sent.current) return
    sent.current = true
    const answer = await onAnswer(task.kind, next.map(i => task.tiles[i]), replays).catch(() => null)
    setResult(answer?.correct ? 'right' : 'heard')
  }
  const put = (index: number) => {
    if (full || result || placed.includes(index)) return
    const next = [...placed, index]
    setPlaced(next)
    if (next.length === slots) void submit(next)
  }
  const blankView = task.kind === 'write-word'
    ? <span className="guide-dictation-letters">{Array.from({ length: slots }, (_, i) => <span key={i} className="guide-dictation-slot" data-filled={i < picked.length || undefined}>{picked[i] ?? ''}</span>)}</span>
    : <span className="guide-dictation-slot guide-dictation-slot-word" data-filled={picked.length > 0 || undefined}>{picked[0] ?? ''}</span>

  return <section className="guide-dictation" aria-label={CHOICES.find(c => c.kind === task.kind)!.label} data-kind={task.kind}>
    <div className="guide-dictation-tools">
      <button type="button" className="guide-dictation-tool" aria-label="다시 듣기" disabled={!audio} onClick={() => { if (audio) { setReplays(n => n + 1); play(audio) } }}><Volume2 size={30} aria-hidden />{korean && ' 다시 듣기'}</button>
      <button type="button" className="guide-dictation-tool" aria-label="하나 지우기" disabled={!placed.length || !!result || sent.current} onClick={() => setPlaced(list => list.slice(0, -1))}><Undo2 size={30} aria-hidden /></button>
    </div>
    <p className="guide-dictation-line" lang="en" aria-live="polite">
      {task.kind === 'build-sentence'
        ? task.shown.map((_, i) => <span key={i} className="guide-dictation-slot guide-dictation-slot-word" data-filled={i < picked.length || undefined}>{picked[i] ?? ''}</span>)
        : task.shown.map((word, i) => <span key={i}>{word ?? blankView}{' '}</span>)}
    </p>
    {!result && <div className="guide-dictation-tiles" lang="en">
      {task.tiles.map((tile, i) => <button key={i} type="button" className="guide-dictation-tile" disabled={placed.includes(i) || full} onClick={() => put(i)}>{tile}</button>)}
    </div>}
    {result && <div className="guide-dictation-after" role="status">
      {korean ? <p className="break-keep">{result === 'right' ? '귀가 잘 들었네!' : '들은 문장은 이거였어. 같이 한 번 더 들어 보자.'}</p>
        : <p className="guide-dictation-mark" data-result={result} aria-label={result === 'right' ? '귀가 잘 들었네' : '들은 문장'}>{result === 'right' ? <CircleCheck size={40} aria-hidden /> : <Ear size={40} aria-hidden />}</p>}
      <p className="guide-dictation-heard" lang="en">{pages[page].text}</p>
      <button type="button" className="guide-next" onClick={onDone} aria-label="다음">{korean ? '다음' : <ArrowRight size={36} aria-hidden />}</button>
    </div>}
  </section>
}
