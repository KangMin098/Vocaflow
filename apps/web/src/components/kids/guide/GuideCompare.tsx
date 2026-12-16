// apps/web/src/components/kids/guide/GuideCompare.tsx
'use client'
// A4 나란히 보기 + 그 섬의 말 한마디(PLAY_GUIDE_LEARNER_DESIGN §4.2).
// 어림이 맞든 다르든 같은 크기의 축하 — 빨강·가위표·「틀렸다」 없음. 말 한마디는 건너뛸 수 있고 점수가 없다.
import { useState } from 'react'
import { ArrowRight, Lightbulb, Search, SkipForward } from 'lucide-react'
import { koreanChildText } from '@/lib/play-content/scope'
import { PlayBurst } from '../PlayBurst'
import { SpeakCheck } from '../activities/SpeakCheck'
import type { GuideCompareProps } from './guide-types'
import './guide-moments.css'

const NUMBER_WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']

/** 섬마다 말 한마디 — 미리 정한 문장만(실시간 생성 없음). */
export function sayOneLine(island: number, checked: string): { en: string; target: string } {
  if (island <= 1) {
    const n = Math.max(1, Math.min(3, Number.parseInt(checked, 10) || 3))
    const words = NUMBER_WORDS.slice(0, n)
    return { en: words.join(', '), target: words[words.length - 1] }
  }
  if (island === 2) return { en: 'Red, blue, red, blue …', target: 'red' }
  return { en: 'It is long.', target: 'long' }
}

export function GuideCompare({ estimate, checked, island, onSay, onDone }: GuideCompareProps) {
  const [step, setStep] = useState<'compare' | 'say'>('compare')
  const say = sayOneLine(island, checked)
  const korean = koreanChildText(island)
  const finish = (result: 'heard' | 'tried' | 'skipped') => { onSay(result); onDone() }
  if (step === 'compare') return <section className="guide-compare" aria-live="polite">
    <div className="guide-compare-cheer"><PlayBurst pieces={14} /></div>
    <div className="guide-compare-pair">
      <div className="guide-compare-cell" data-cell="estimate" aria-label={`미리 ${estimate ?? '없음'}`}>{korean ? <span className="guide-compare-label break-keep">미리</span> : <Lightbulb className="guide-compare-label" size={32} aria-hidden />}<b>{estimate ?? '—'}</b></div>
      <ArrowRight aria-hidden className="guide-compare-arrow" />
      <div className="guide-compare-cell" data-cell="checked" aria-label={`알아보니 ${checked}`}>{korean ? <span className="guide-compare-label break-keep">알아보니</span> : <Search className="guide-compare-label" size={32} aria-hidden />}<b>{checked}</b></div>
    </div>
    <p className={korean ? 'guide-compare-line break-keep' : 'kids-sr'}>{/* 어림은 채점하지 않는다 — 같든 다르든 같은 말 */ '어떻게 알아봤는지 봤지!'}</p>
    <button type="button" className="kids-button guide-next" onClick={() => setStep('say')} aria-label="다음"><ArrowRight size={32} aria-hidden /></button>
  </section>
  return <section className="guide-say" aria-label="같이 말해 보기">
    <p className="guide-say-en" lang="en">{say.en}</p>
    <SpeakCheck word={say.target} replay={() => {}} onHeard={heard => finish(heard ? 'heard' : 'tried')} />
    <div className="guide-say-actions">
      <button type="button" className="kids-button guide-next" onClick={() => finish('tried')} aria-label="말해 봤어요"><ArrowRight size={32} aria-hidden /></button>
      <button type="button" className="kids-button guide-skip" onClick={() => finish('skipped')} aria-label="건너뛰기"><SkipForward size={28} aria-hidden /></button>
    </div>
  </section>
}
