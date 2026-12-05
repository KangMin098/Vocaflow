// apps/web/src/components/explainer-video/PreschoolScenes.tsx
// ③ 미취학 — 장면 부품. 소리 놀이 동작판(components/play-kid)의 그림(Figure)과 한 줄 규칙(lineTokens)을 그대로 쓰고,
// 상태·음성·난수 대신 진행도 p 로 판을 그린다. 「소리」는 스피커와 퍼지는 물결로만 보인다(음성 없음).

import { Volume2 } from 'lucide-react'
import type { ReactNode } from 'react'

import { Figure } from '@/components/play-kid/Figure'
import { DRAWABLES, type KidWord } from '@/lib/play-kid/drawables'
import { lineTokens, type ReadLine } from '@/lib/play-kid/rounds'

import { BandRungs, appear, clamp, seg } from './band-scene-parts'
import type { SceneProps } from './scene-types'

const KO: Record<string, string> = { sun: '해', star: '별', moon: '달', box: '상자', red: '빨강', three: '셋' }

function kid(word: string): KidWord {
  const d = DRAWABLES.find((x) => x.word === word)!
  return { ...d, ko: KO[word] ?? word }
}

const PICKS = ['sun', 'star', 'moon', 'box'].map(kid)
const LINE: ReadLine = { words: [kid('three'), kid('red'), kid('star')], number: kid('three'), color: kid('red'), shape: kid('star') }

/** 고른 칸 — 테두리 굵기 + 체크 표시로(색만이 아님) */
function Choice({ on, children }: { on: boolean; children: ReactNode }) {
  return (
    <div
      className={`relative flex flex-col items-center justify-center rounded-2xl border-2 bg-[var(--bg)] p-2 ${
        on ? 'border-[4px] border-[#2E7D5A]' : 'border-[var(--bd)]'
      }`}
    >
      {children}
      {on && (
        <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#2E7D5A] text-[13px] font-[700] text-white">
          ✓
        </span>
      )}
    </div>
  )
}

function Waves({ p, reduced }: { p: number; reduced: boolean }) {
  return (
    <span className="relative flex h-16 w-16 items-center justify-center rounded-full border-2 border-[var(--p)] bg-[var(--bg)]">
      <Volume2 size={28} className="text-[var(--p)]" aria-hidden />
      {[0, 1, 2].map((i) => {
        const t = reduced ? 0.6 : (p * 2.5 + i / 3) % 1
        return (
          <span
            key={i}
            className="absolute inset-0 rounded-full border-2 border-[var(--p)]"
            style={{ opacity: (1 - t) * 0.6, transform: `scale(${1 + t * 0.9})` }}
          />
        )
      })}
    </span>
  )
}

export function PreschoolScene({ sceneId, p, input, reduced }: SceneProps) {
  if (sceneId === 'rung') return <BandRungs slug="preschool" p={p} input={input} reduced={reduced} />

  if (sceneId === 'hear') {
    return (
      <div className="flex h-full w-full items-center justify-center gap-8 p-6" aria-hidden="true">
        <Waves p={p} reduced={reduced} />
        <div className="flex flex-col items-center gap-2" style={appear(seg(p, 0.45, 0.8), reduced)}>
          <Figure word={PICKS[0]!} size={110} />
          <span lang="en" className="font-serif text-[22px] text-[var(--t1)]">
            sun
          </span>
        </div>
      </div>
    )
  }

  if (sceneId === 'point') {
    const chosen = p > 0.62
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-5 p-4 sm:p-6" aria-hidden="true">
        <Waves p={p} reduced={reduced} />
        <div className="grid grid-cols-4 gap-3">
          {PICKS.map((w, i) => (
            <div key={w.word} style={appear(seg(p, 0.05 + i * 0.08, 0.25 + i * 0.08), reduced)}>
              <Choice on={chosen && i === 0}>
                <Figure word={w} size={64} />
              </Choice>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (sceneId === 'pair') {
    const target = PICKS[1]!
    const choices = [PICKS[2]!, target, PICKS[0]!]
    const chosen = p > 0.62
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-5 p-4 sm:p-6" aria-hidden="true">
        <div className="flex flex-col items-center gap-1">
          <Figure word={target} size={96} />
          <span className="break-keep text-[13px] text-[var(--t2)]">{target.ko}</span>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {choices.map((w, i) => (
            <div key={w.word} style={appear(seg(p, 0.1 + i * 0.1, 0.3 + i * 0.1), reduced)}>
              <Choice on={chosen && w.word === target.word}>
                <span lang="en" className="px-3 py-2 font-serif text-[24px] text-[var(--t1)]">
                  {w.word}
                </span>
              </Choice>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (sceneId === 'line') {
    const tokens = lineTokens(LINE)
    const at = Math.min(tokens.length - 1, Math.floor(clamp(p * 1.15) * tokens.length))
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-6 p-4 sm:p-6" aria-hidden="true">
        <div className="flex gap-2">
          {[0, 1, 2].map((i) => (
            <Figure key={i} word={LINE.shape!} tint={String(LINE.color!.value)} size={64} />
          ))}
        </div>
        <p lang="en" className="flex flex-wrap justify-center gap-3 font-serif text-[30px] text-[var(--t1)]">
          {tokens.map((t, i) => (
            <span
              key={`${t}-${i}`}
              className={`rounded-xl px-2 ${i === at ? 'bg-[#F2E6B0] underline decoration-2 underline-offset-8' : i < at ? 'text-[var(--t2)]' : ''}`}
            >
              {t}
            </span>
          ))}
        </p>
      </div>
    )
  }

  // along — 함께 읽기(보호자 + 아이 · 그림책) → 혼자 읽기
  const solo = seg(p, 0.55, 0.85)
  return (
    <div className="flex h-full w-full items-center justify-center gap-4 p-4 sm:gap-8 sm:p-6" aria-hidden="true">
      <div className="flex flex-col items-center gap-2" style={{ opacity: 1 - solo * 0.55 }}>
        <svg width={150} height={110} viewBox="0 0 150 110">
          <circle cx={28} cy={28} r={16} fill="var(--bg2)" stroke="var(--t2)" strokeWidth={2} />
          <circle cx={122} cy={40} r={11} fill="var(--bg2)" stroke="var(--t2)" strokeWidth={2} />
          <path d="M40 70 L75 62 L110 70 L110 104 L75 96 L40 104 Z" fill="var(--bg)" stroke="var(--t1)" strokeWidth={2} />
          <line x1={75} y1={62} x2={75} y2={96} stroke="var(--t1)" strokeWidth={2} />
          <circle cx={58} cy={80} r={8} fill="#E6C23A" stroke="var(--t1)" strokeWidth={1.5} />
          {[0, 1, 2].map((i) => (
            <rect key={i} x={82} y={72 + i * 7} width={22 * clamp(p * 2.4 - i * 0.6)} height={3} rx={1.5} fill="var(--p)" />
          ))}
        </svg>
        <span className="break-keep font-display text-[13px] font-[700] text-[var(--t1)]">함께 읽기</span>
      </div>
      <span className="font-display text-[22px] text-[var(--t3)]" style={{ opacity: solo }}>
        →
      </span>
      <div className="flex flex-col items-center gap-2" style={appear(solo, reduced)}>
        <svg width={110} height={110} viewBox="0 0 110 110">
          <circle cx={55} cy={30} r={13} fill="var(--bg2)" stroke="var(--t2)" strokeWidth={2} />
          <path d="M20 70 L55 62 L90 70 L90 104 L55 96 L20 104 Z" fill="var(--bg)" stroke="var(--p)" strokeWidth={3} />
          <line x1={55} y1={62} x2={55} y2={96} stroke="var(--p)" strokeWidth={2} />
        </svg>
        <span className="break-keep font-display text-[13px] font-[700] text-[var(--p)]">혼자 읽기</span>
      </div>
    </div>
  )
}
