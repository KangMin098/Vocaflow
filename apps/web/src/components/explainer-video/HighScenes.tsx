// apps/web/src/components/explainer-video/HighScenes.tsx
// ⑥ 고등 — 장면 부품. 시험 지문 · 문제 · 근거 문장 · 다섯 선택지의 단순한 그림(글자 대신 줄 막대)으로
// 「끝까지 읽기 → 묻는 것 붙들기 → 근거 문장 찾기 → 선택지 가리기 → 어긋난 곳 대 보기」를 진행도 p 로 그린다.
// 근거 문장은 색만이 아니라 밑줄·왼쪽 띠로, 지운 선택지는 취소선으로 구분한다.

import { BandRungs, appear, clamp, seg } from './band-scene-parts'
import type { SceneProps } from './scene-types'

/** 지문 줄 길이(%) — 모양만 */
const LINES = [96, 92, 98, 88, 94, 97, 90, 72]
const EVIDENCE = 5
const MARKS = ['①', '②', '③', '④', '⑤']
const CHOICES = [70, 84, 62, 78, 66]
const ANSWER = 3
/** 지운 선택지가 어긋나는 지문 줄 */
const MISMATCH: Record<number, number> = { 0: 1, 1: 3, 2: 6, 4: 2 }

export function HighScene({ sceneId, p, input, reduced }: SceneProps) {
  if (sceneId === 'rung') return <BandRungs slug="high" p={p} input={input} reduced={reduced} />

  const readTo = sceneId === 'passage' ? clamp(p * 1.15) * LINES.length : LINES.length
  const showQ = sceneId !== 'passage'
  const evidenceOn = sceneId === 'evidence' ? seg(p, 0.45, 0.75) : sceneId === 'choose' || sceneId === 'trace' ? 1 : 0
  const scanAt = sceneId === 'evidence' ? Math.min(EVIDENCE, Math.floor(clamp(p * 1.6) * (EVIDENCE + 1))) : -1
  const struck = (i: number) => {
    if (i === ANSWER) return false
    if (sceneId === 'trace') return true
    if (sceneId !== 'choose') return false
    const order = [0, 2, 4, 1].indexOf(i)
    return p > 0.2 + order * 0.17
  }
  const traceIdx = sceneId === 'trace' ? [0, 1, 2, 4][Math.min(3, Math.floor(clamp(p * 1.1) * 4))]! : -1

  return (
    <div className="grid h-full w-full grid-cols-[3fr_2fr] gap-4 p-4 sm:p-6" aria-hidden="true">
      <div className="flex flex-col justify-center gap-[9px] rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] p-3">
        {LINES.map((w, i) => {
          const read = clamp(readTo - i)
          const isEv = i === EVIDENCE
          const isTrace = traceIdx >= 0 && MISMATCH[traceIdx] === i
          return (
            <span key={i} className="relative block h-[8px]">
              <span className="absolute inset-y-0 left-0 rounded-full bg-[var(--bg2)]" style={{ width: `${w}%` }} />
              <span
                className={`absolute inset-y-0 left-0 rounded-full ${
                  isEv && evidenceOn > 0 ? 'bg-[var(--p)]' : isTrace ? 'bg-[var(--warning)]' : i === scanAt ? 'bg-[var(--ju)]' : 'bg-[var(--t3)]'
                }`}
                style={{ width: `${w * (sceneId === 'passage' ? read : 1)}%`, opacity: sceneId === 'passage' ? 0.7 : isEv && evidenceOn > 0 ? 0.4 + 0.6 * evidenceOn : isTrace ? 0.9 : 0.35 }}
              />
              {isEv && evidenceOn > 0 && (
                <>
                  <span className="absolute -left-2 -top-1 h-[16px] w-[3px] rounded-full bg-[var(--p)]" style={{ opacity: evidenceOn }} />
                  <span className="absolute -bottom-[5px] left-0 h-[2px] bg-[var(--t1)]" style={{ width: `${w * evidenceOn}%` }} />
                </>
              )}
            </span>
          )
        })}
      </div>
      <div className="flex flex-col justify-center gap-2" style={appear(showQ ? (sceneId === 'question' ? seg(p, 0, 0.4) : 1) : 0, reduced)}>
        <div
          className={`rounded-[var(--r-md)] border-2 p-2 ${sceneId === 'question' && p > 0.5 ? 'border-[var(--p)]' : 'border-[var(--bd)]'}`}
        >
          <span className="block h-[7px] w-[90%] rounded-full bg-[var(--t2)] opacity-60" />
          <span className="mt-[6px] block h-[7px] w-[55%] rounded-full bg-[var(--t2)] opacity-60" />
        </div>
        {MARKS.map((m, i) => {
          const off = struck(i)
          const keep = sceneId === 'choose' && p > 0.9 && i === ANSWER
          return (
            <div
              key={m}
              className={`flex items-center gap-2 rounded-[var(--r-sm)] border px-2 py-1 ${
                keep || (sceneId === 'trace' && i === ANSWER) ? 'border-2 border-[var(--p)]' : i === traceIdx ? 'border-[var(--warning)]' : 'border-[var(--bd)]'
              }`}
              style={{ opacity: off && i !== traceIdx ? 0.35 : 1 }}
            >
              <span className="font-mono text-[13px] text-[var(--t1)]">{m}</span>
              <span className="relative block h-[6px] flex-1">
                <span className="absolute inset-y-0 left-0 rounded-full bg-[var(--t3)] opacity-50" style={{ width: `${CHOICES[i]}%` }} />
                {off && <span className="absolute left-0 top-[2px] h-[2px] w-full bg-[var(--t1)]" />}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
