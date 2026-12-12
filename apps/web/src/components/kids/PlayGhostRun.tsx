// apps/web/src/components/kids/PlayGhostRun.tsx
'use client'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Crown, Gift, RotateCcw, Star, TrendingUp, Volume2 } from 'lucide-react'
import { giftWord, nextGiftRound, recordGiftWord } from '@/lib/play-content/gift'
import { countToday } from '@/lib/play-content/daily'
import { withArt } from '@/lib/play-content/words'
import type { KidsWord } from './contracts'
import { KidsFigure } from './KidsFigure'
import { readBest, readGhost, recordBest, writeGhost, type GhostRun } from '@/lib/play-content/ghost-run'
import { PlayBurst } from './PlayBurst'
import { sfx } from '@/lib/play-content/sfx'

/** 놀이 끝: 이번 줄(진한 별)과 지난번 줄(흐린 별)을 나란히. 순위·점수·시간이 아니라 나와의 비교만. */
/** 결과 한마디: 이번 판의 내 비율만 본다(남과 비교 없음). */
export function praiseOf(run: GhostRun) {
  if (run.total > 0 && run.got === run.total) return '완벽해요!'
  return run.got * 2 >= run.total && run.got > 0 ? '잘했어요!' : '좋은 시작이야!'
}

/** 깜짝 선물 상자: 눌러 열면 그림 낱말 카드 한 장과 그 소리(보고 듣기만). */
export function PlayGift({ mode, play }: { mode: string; play?: (src: string) => void }) {
  const [word, setWord] = useState<KidsWord | null>(null), [round, setRound] = useState(0), [fresh, setFresh] = useState(false)
  if (word) return <button className="play-gift-card" aria-label={`${round}번째 선물 낱말 ${word.ko} 다시 듣기`} onClick={() => play?.(word.audio)}><KidsFigure word={withArt(word)} size={96} /><span className="play-gift-count break-keep" aria-hidden="true">{round}번째 선물{fresh && <b className="play-gift-new">NEW</b>}</span><span className="play-gift-word" lang="en">{word.word}</span><span className="play-gift-ko break-keep">{word.ko}</span>{play && <Volume2 size={24} aria-hidden="true" />}</button>
  return <button className="play-gift-box" aria-label="깜짝 선물 열기" onClick={() => { const at = nextGiftRound(), next = giftWord(mode, at); if (next) { setRound(at + 1); setFresh(recordGiftWord(next.word)); setWord(next); play?.(next.audio) } }}><Gift size={44} aria-hidden="true" /><span className="break-keep" aria-hidden="true">선물 열기</span></button>
}

export function PlayGhostRun({ mode, run, done, onAgain, play, next }: { mode: string; run: GhostRun; done: string; onAgain?: () => void; play?: (src: string) => void; next?: { name: string; open: () => void } | null }) {
  // 지난번 값은 처음 그릴 때 한 번만 읽고, 이번 값은 한 번만 쓴다(다시 그려도 자기 결과를 지난번으로 읽지 않게).
  const [last] = useState<GhostRun | null>(() => readGhost(mode))
  // 최고 기록도 처음 한 번만 판정한다(쓰기는 아래 효과에서 한 번).
  const [newBest] = useState(() => { const best = readBest(mode); return run.got > 0 && (!best || run.got / run.total > best.got / best.total) })
  const written = useRef(false)
  const [today, setToday] = useState(0)
  useEffect(() => { if (written.current) return; written.current = true; writeGhost(mode, run); recordBest(mode, run); setToday(countToday(Date.now())) }, [mode, run])
  // 별이 하나씩 박힐 때 띵, 숫자는 0부터 올라간다(재미 — 값은 그대로).
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const timers = Array.from({ length: run.got }, (_, index) => window.setTimeout(() => { sfx('star'); setShown(index + 1) }, 420 + index * 140))
    return () => timers.forEach(timer => window.clearTimeout(timer))
  }, [run.got])
  const perfect = run.total > 0 && run.got === run.total
  const row = (value: GhostRun, kind: 'now' | 'last') => <div className="play-ghost-line" data-line={kind}>
    <span className="play-ghost-tag break-keep">{kind === 'now' ? '이번' : '지난번'}</span>
    <span className="play-ghost-row" data-row={kind}>{Array.from({ length: value.total }, (_, index) => <Star key={index} size={kind === 'now' ? 40 : 28} data-on={index < value.got || undefined} style={{ animationDelay: `${index * 90}ms` }} />)}</span>
    <span className="play-ghost-num">{kind === 'now' ? shown : value.got}/{value.total}</span>
  </div>
  const better = !!last && run.got > last.got
  return <div className="play-ghost" role="status">
    <div className="play-ghost-card" data-best={newBest || undefined} data-perfect={perfect || undefined}>
      {run.got > 0 && <PlayBurst big={newBest || better || perfect} pieces={perfect ? 22 : 14} />}
      {perfect && <span className="play-ghost-perfect break-keep" aria-hidden="true">퍼펙트!</span>}
      {newBest && <span className="play-ghost-crown break-keep" aria-hidden="true"><Crown size={22} />최고 기록!</span>}
      <img className="play-ghost-pip" src="/kids/pip-pose-cheer.webp" alt="" width={132} height={132} />
      <p className="play-ghost-title break-keep">{done}</p>
      <p className="play-ghost-praise break-keep" aria-hidden="true">{praiseOf(run)}</p>
      {today > 1 && <span className="play-ghost-today break-keep" aria-hidden="true">오늘 {today}판째!</span>}
      <div className="play-ghost-board" aria-hidden="true">
        {row(run, 'now')}
        {last && row(last, 'last')}
      </div>
      {better && <p className="play-ghost-better break-keep" aria-hidden="true"><TrendingUp size={22} />지난번보다 늘었어요!</p>}
      {run.got > 0 && <PlayGift mode={mode} play={play} />}
      {onAgain && <button className="kids-button play-ghost-again" aria-label="같은 놀이 한 번 더 하기" onClick={() => { sfx('again'); onAgain() }}><RotateCcw size={30} aria-hidden="true" /><span className="break-keep" aria-hidden="true">한 번 더!</span></button>}
      {next && <button className="kids-button play-ghost-next" aria-label={`다음 놀이 ${next.name} 하기`} onClick={next.open}><span className="break-keep" aria-hidden="true">다음: {next.name}</span><ArrowRight size={28} aria-hidden="true" /></button>}
    </div>
    <span className="kids-sr">{done} {praiseOf(run)} 한 번에 맞힌 것 {run.got}개{last ? `, 지난번 ${last.got}개${better ? ' — 지난번보다 늘었어요!' : ''}` : ''}{newBest ? ' 내 최고 기록이에요!' : ''}. 화살표로 놀이터로 돌아가요.</span>
  </div>
}
