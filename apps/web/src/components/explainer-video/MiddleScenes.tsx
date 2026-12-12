// apps/web/src/components/explainer-video/MiddleScenes.tsx
// ⑤ 중등 — 장면 부품. 구문독해 동작판(components/reading-lab/ReadingLabBoard)의 끊기 규칙(suggestBreaks · chunksOf ·
// chunkRole · compareBreaks)과 표시(같은 자리 · 보기에만 · 나만)를 그대로 쓰고, 누르기 대신 진행도 p 로 「/」가 선다.
// 비교 표시는 색만이 아니라 굵기·점선·취소선으로도 가른다(원 동작판과 같음).

import { ROLE_LABEL, chunkRole, chunksOf, compareBreaks, suggestBreaks, wordsOf } from '@/lib/reading-lab/chunk'

import { BandRungs, clamp, seg } from './band-scene-parts'
import type { SceneProps } from './scene-types'

const SENTENCE = 'The girl who lives next door walks to school with her dog in the morning.'
const WORDS = wordsOf(SENTENCE)
const SUGGESTED = suggestBreaks(WORDS)
/** 학습자가 세운 자리(시연) — 보기 자리 중 마지막 하나를 빼고, 보기에 없는 자리 하나를 더한다 */
const MINE = [...SUGGESTED.slice(0, -1), 6].filter((b, i, a) => a.indexOf(b) === i).sort((a, b) => a - b)
const CMP = compareBreaks(MINE, SUGGESTED)

type Mark = 'none' | 'mine' | 'same' | 'onlySuggested' | 'onlyMine'

function Slash({ kind }: { kind: Mark }) {
  switch (kind) {
    case 'mine':
      return <span className="text-xl font-semibold text-[var(--p)]">/</span>
    case 'same':
      return <span className="text-xl font-semibold text-[var(--success)]">/</span>
    case 'onlySuggested':
      return <span className="text-xl text-[var(--t3)] underline decoration-dotted">/</span>
    case 'onlyMine':
      return <span className="text-xl font-semibold text-[var(--warning)] line-through">/</span>
    default:
      return <span className="mx-[3px] inline-block h-4 w-px bg-[var(--bd)]" />
  }
}

export function MiddleScene({ sceneId, p, input, reduced }: SceneProps) {
  if (sceneId === 'rung') return <BandRungs slug="middle" p={p} input={input} reduced={reduced} />

  // 장면별로 선 자리 · 표시 · 역할 · 읽는 덩어리
  let breaks: number[] = []
  let mark: (at: number) => Mark = () => 'none'
  if (sceneId === 'slash') {
    const n = Math.floor(clamp(p * 1.2) * (MINE.length + 0.001))
    breaks = MINE.slice(0, n)
    mark = (at) => (breaks.includes(at) ? 'mine' : 'none')
  } else if (sceneId === 'compare') {
    const shown = p > 0.25
    breaks = shown ? [...new Set([...MINE, ...SUGGESTED])] : MINE
    mark = (at) => {
      if (!shown) return MINE.includes(at) ? 'mine' : 'none'
      if (CMP.same.includes(at)) return 'same'
      if (CMP.onlySuggested.includes(at)) return 'onlySuggested'
      if (CMP.onlyMine.includes(at)) return 'onlyMine'
      return 'none'
    }
  } else if (sceneId === 'roles' || sceneId === 'flow') {
    breaks = SUGGESTED
    mark = (at) => (breaks.includes(at) ? 'mine' : 'none')
  }
  const chunks = chunksOf(WORDS, breaks)
  const starts = chunks.reduce<number[]>((acc, _c, i) => [...acc, i === 0 ? 0 : acc[i - 1]! + chunks[i - 1]!.length], [])
  const gap = breaks.length > 0 ? 1 : 0
  const reading = sceneId === 'flow' ? Math.min(chunks.length - 1, Math.floor(clamp(p * 1.1) * chunks.length)) : -1

  return (
    <div className="flex h-full w-full flex-col justify-center gap-3 p-4 sm:p-6" aria-hidden="true">
      <div
        lang="en"
        className="flex flex-wrap items-start gap-y-3 rounded-2xl border border-[var(--bd)] bg-[var(--bg2)] p-3 sm:p-5"
        style={{ fontFamily: 'Lora, serif', opacity: sceneId === 'sentence' ? 0.3 + 0.7 * clamp(p * 1.6) : 1 }}
      >
        {chunks.map((chunk, ci) => {
          const start = starts[ci]!
          const roleOn = sceneId === 'roles' ? seg(p, 0.1 + ci * 0.12, 0.25 + ci * 0.12) : 0
          return (
            <span key={`${start}-${chunk.length}`} className="flex items-start">
              {ci > 0 && (
                <span className="flex h-8 items-center px-0.5">
                  <Slash kind={mark(start)} />
                </span>
              )}
              <span className="flex flex-col items-start" style={{ marginLeft: gap && !reduced ? 2 : 0 }}>
                <span
                  className={`rounded-xl px-1 text-[17px] leading-8 text-[var(--t1)] sm:text-[19px] ${gap ? 'bg-[var(--bg)] shadow-[var(--sh-xs)]' : ''} ${
                    ci === reading ? 'outline outline-2 outline-[var(--p)]' : reading >= 0 && ci > reading ? 'opacity-40' : ''
                  }`}
                >
                  {chunk.join(' ')}
                </span>
                {sceneId === 'roles' && (
                  <span lang="ko" className="mt-1 break-keep px-1 font-body text-[11px] text-[var(--p)]" style={{ opacity: roleOn }}>
                    {ROLE_LABEL[chunkRole(chunk, ci)]}
                  </span>
                )}
              </span>
            </span>
          )
        })}
      </div>
      {sceneId === 'compare' && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 break-keep text-[12px] text-[var(--t2)]" style={{ opacity: seg(p, 0.3, 0.6) }}>
          <li>
            <Slash kind="same" /> 같은 자리
          </li>
          <li>
            <Slash kind="onlySuggested" /> 보기에만
          </li>
          <li>
            <Slash kind="onlyMine" /> 나만
          </li>
          <li className="text-[var(--t3)]">보기는 여러 끊기 중 하나예요</li>
        </ul>
      )}
    </div>
  )
}
