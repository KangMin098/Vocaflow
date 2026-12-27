// apps/web/src/components/kids/PlayOpenSeaAfterRead.tsx
'use client'
// 57차 — 열린 바다 「읽은 뒤 한 가지」. 책을 다 읽고 닫으면 한 번: ① 그림 물음 하나(보기 = 그 책의 쪽 그림, 서버가 섞은 차례)
// ② 다시 말하기 틀(문장 머리를 한 줄씩 — 도움 낱말을 누르면 빈칸에 놓아 볼 수 있다). 채점·맞음/틀림·녹음·발음 점수·기록이 없다.
// 어느 그림이 물음의 쪽인지 이 화면은 모른다(서버가 보내지 않는다). 누른 것은 이 화면 안에서만 쥐고 닫으면 사라진다.
import { useState } from 'react'
import { ArrowRight, Check, X } from 'lucide-react'
import type { OpenSeaAfterRead } from '@/lib/play-content/open-sea-harbor'

const BLANK = '___'

export function PlayOpenSeaAfterRead({ item, onClose }: { item: OpenSeaAfterRead; onClose: () => void }) {
  const [step, setStep] = useState<'look' | 'tell'>('look')
  const [looked, setLooked] = useState<string | null>(null)
  const [line, setLine] = useState(0)
  const [filled, setFilled] = useState<string[]>([])
  const lines = item.retell.lines
  const last = line >= lines.length - 1
  const parts = (lines[line] ?? '').split(BLANK)
  const blanks = parts.length - 1
  const next = () => {
    if (step === 'look') { setStep('tell'); setLine(0); setFilled([]); return }
    if (last) { onClose(); return }
    setLine(line + 1); setFilled([])
  }
  const place = (word: string) => setFilled(previous => previous.length < blanks ? [...previous, word] : [...previous.slice(1), word])
  return <section className="kids-open-sea-after" data-after-step={step} aria-label="읽은 뒤 한 가지"
    style={{ display: 'grid', gap: 20, justifyItems: 'center', maxWidth: 880, margin: '0 auto', padding: 16 }}>
    <div style={{ display: 'flex', justifyContent: 'flex-end', width: '100%' }}>
      <button type="button" className="kids-button pc-touch" aria-label="그만하기" onClick={onClose}><X size={32} aria-hidden="true" /></button>
    </div>
    {step === 'look' && <>
      <p lang="en" className="break-keep" style={{ margin: 0, fontSize: 32, fontWeight: 700, textAlign: 'center', color: 'var(--kids-ink, #1f2d3d)' }}>{item.question}</p>
      <div role="group" aria-label="그림 보기" style={{ display: 'flex', flexWrap: 'wrap', gap: 16, justifyContent: 'center' }}>
        {item.pictures.map((src, i) => <button key={src} type="button" className="pc-touch" data-picture={i} aria-label={`그림 ${i + 1}`} aria-pressed={looked === src} onClick={() => setLooked(src)}
          style={{ width: 240, minHeight: 44, padding: 0, border: 0, borderRadius: 16, overflow: 'hidden', background: 'transparent', cursor: 'pointer', outline: looked === src ? '6px solid var(--kids-ink, #1f2d3d)' : undefined, outlineOffset: 3 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- 책 그림은 외부 저장소 주소 그대로 */}
          <img src={src} alt="" loading="lazy" style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', display: 'block' }} />
        </button>)}
      </div>
    </>}
    {step === 'tell' && <>
      <p lang="en" className="break-keep" data-retell-line={line} style={{ margin: 0, fontSize: 32, fontWeight: 700, lineHeight: 1.6, textAlign: 'center', color: 'var(--kids-ink, #1f2d3d)' }}>
        {parts.map((text, i) => <span key={i}>{text}{i < blanks && <span data-blank={i} style={{ display: 'inline-block', minWidth: 96, margin: '0 6px', borderBottom: '4px solid currentColor', textAlign: 'center' }}>
          {filled[i] ?? <span className="kids-sr">빈칸</span>}
        </span>}</span>)}
      </p>
      {blanks > 0 && item.retell.hints.length > 0 && <div role="group" aria-label="도움 낱말" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
        {item.retell.hints.map(word => <button key={word} type="button" lang="en" className="kids-button pc-touch" onClick={() => place(word)} style={{ fontSize: 26, minHeight: 56, padding: '0 18px' }}>{word}</button>)}
      </div>}
    </>}
    <button type="button" className="kids-button pc-touch" aria-label={step === 'tell' && last ? '다 했어요' : '다음'} onClick={next}>
      {step === 'tell' && last ? <Check size={36} aria-hidden="true" /> : <ArrowRight size={36} aria-hidden="true" />}
    </button>
  </section>
}
