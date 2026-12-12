// apps/web/src/components/explainer-video/ElementaryScenes.tsx
// ④ 초등 — 장면 부품. 파닉스 동작판(components/phonics/PhonicsBoard)의 조각 나누기(splitTiles)·결정적 섞기(shuffleTiles)·
// 단원 표(UNITS · STAGE_ORDER)를 그대로 쓰고, 끌어 놓기 대신 진행도 p 로 조각이 자리에 들어간다(음성 없음).

import { STAGE_LABEL, STAGE_ORDER, UNITS, shuffleTiles, splitTiles } from '@/lib/phonics/units'

import { BandRungs, appear, clamp, seg } from './band-scene-parts'
import type { SceneProps } from './scene-types'

const WORD = 'ship'
const UNIT = 'digraph-sh' as const
const TARGET = splitTiles(WORD, UNIT)
const POOL = shuffleTiles(TARGET, WORD)
const SENTENCE = ['A', 'fish', 'swims', 'by', 'the', 'ship.']

const TILE = 'flex h-14 min-w-[56px] items-center justify-center rounded-[var(--r-md)] px-3 font-mono text-[24px] font-[700]'

function Board({ placed, built, p, reduced }: { placed: number; built: boolean; p: number; reduced: boolean }) {
  // 자리에 들어간 조각은 정답 순서의 앞에서부터 — 남은 조각은 섞인 순서대로 아래 줄에
  const left = [...POOL]
  for (const t of TARGET.slice(0, placed)) left.splice(left.indexOf(t), 1)
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-5 p-4 sm:p-6" aria-hidden="true">
      <ol className="flex gap-2">
        {TARGET.map((t, i) => (
          <li
            key={i}
            className={`${TILE} border-2 ${
              built
                ? 'border-[#2E7D5A] bg-[var(--bg2)] text-[#2E7D5A]'
                : i < placed
                  ? 'border-[var(--p)] bg-[var(--bg2)] text-[var(--ju)]'
                  : 'border-dashed border-[var(--bd)] text-transparent'
            }`}
          >
            {i < placed ? t : '·'}
          </li>
        ))}
      </ol>
      <p className="min-h-[24px] break-keep text-[15px] text-[var(--ju)]" style={{ opacity: built ? 1 : 0 }}>
        <strong className="font-mono">{WORD}</strong> — 배
      </p>
      <ul className="flex min-h-[56px] gap-2">
        {left.map((t, i) => (
          <li key={`${t}-${i}`} className={`${TILE} border border-[var(--bd)] bg-[var(--bg2)] text-[var(--ju)]`} style={appear(seg(p, i * 0.12, 0.3 + i * 0.12), reduced, 14)}>
            {t}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function ElementaryScene({ sceneId, p, input, reduced }: SceneProps) {
  if (sceneId === 'rung') return <BandRungs slug="elementary" p={p} input={input} reduced={reduced} />
  if (sceneId === 'tiles') return <Board placed={0} built={false} p={p} reduced={reduced} />
  if (sceneId === 'build') {
    const placed = Math.min(TARGET.length, Math.floor(clamp(p * 1.25) * (TARGET.length + 0.001)))
    return <Board placed={placed} built={placed === TARGET.length && p > 0.85} p={1} reduced={reduced} />
  }

  if (sceneId === 'rules') {
    return (
      <div className="flex h-full w-full flex-col justify-center gap-3 p-4 sm:p-6" aria-hidden="true">
        {STAGE_ORDER.map((stage, i) => {
          const on = seg(p, i * 0.2, i * 0.2 + 0.2)
          const units = UNITS.filter((u) => u.stage === stage)
          return (
            <div key={stage} className="flex items-center gap-3" style={appear(0.25 + 0.75 * on, reduced, 6)}>
              <span
                className={`w-24 shrink-0 break-keep font-display text-[13px] font-[700] ${on >= 1 ? 'text-[var(--p)]' : 'text-[var(--t2)]'}`}
              >
                {STAGE_LABEL[stage]}
              </span>
              <span className="flex flex-wrap gap-1">
                {units.map((u) => (
                  <span
                    key={u.id}
                    className={`rounded-[var(--r-sm)] border px-2 py-0.5 font-mono text-[12px] ${
                      on >= 1 ? 'border-[var(--p)] font-[700] text-[var(--ju)]' : 'border-[var(--bd)] text-[var(--t3)]'
                    } ${u.id === UNIT && on >= 1 ? 'bg-[var(--bg2)] underline underline-offset-4' : ''}`}
                  >
                    {u.label}
                  </span>
                ))}
              </span>
            </div>
          )
        })}
      </div>
    )
  }

  if (sceneId === 'sentence') {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-4 p-4 sm:p-6" aria-hidden="true">
        <p lang="en" className="flex flex-wrap justify-center gap-2 font-serif text-[26px] text-[var(--ju)]">
          {SENTENCE.map((w, i) => {
            const shown = seg(p, i * 0.1, i * 0.1 + 0.2)
            const unit = w.toLowerCase().replace(/[^a-z]/g, '') === WORD || w === 'fish'
            return (
              <span
                key={i}
                style={{ opacity: 0.2 + 0.8 * shown }}
                className={unit && p > 0.7 ? 'rounded-sm bg-[var(--bg2)] px-0.5 font-[700] text-[var(--p)] underline underline-offset-4' : ''}
              >
                {w}
              </span>
            )
          })}
        </p>
      </div>
    )
  }

  // book — 이야기책 한 권을 끝까지: 쪽이 넘어가고 아래 띠가 끝까지 찬다
  const pages = 8
  const turned = Math.floor(clamp(p * 1.1) * pages)
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-5 p-4 sm:p-6" aria-hidden="true">
      <div className="flex gap-[3px]">
        {Array.from({ length: pages }, (_, i) => (
          <span
            key={i}
            className={`h-24 w-8 rounded-[var(--r-sm)] border ${i < turned ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_16%,transparent)]' : 'border-[var(--bd)] bg-[var(--bg)]'}`}
            style={{ transform: reduced || i >= turned ? undefined : 'translateY(-4px)' }}
          />
        ))}
      </div>
      <span className="relative h-[8px] w-64 max-w-full overflow-hidden rounded-full bg-[var(--bg2)]">
        <span className="absolute inset-y-0 left-0 rounded-full bg-[var(--p)]" style={{ width: `${(turned / pages) * 100}%` }} />
      </span>
      <span className="break-keep font-display text-[13px] font-[700] text-[var(--t1)]" style={{ opacity: turned === pages ? 1 : 0 }}>
        끝까지 읽었어요
      </span>
    </div>
  )
}
