// apps/web/src/components/explainer-video/AdultScenes.tsx
// ⑦ 일반 — 장면 부품. 목적 트랙 입구(components/track/TrackPicker)의 목적 정의(PURPOSE_DEFS)를 그대로 쓰고,
// 누르기 대신 진행도 p 로 「원서 읽기」가 골라져 서가가 펼쳐진다. 수는 그리지 않는다(서가 수는 /track 이 실측으로 보인다).

import { PURPOSES, PURPOSE_DEFS } from '@/lib/track/purposes'

import { appear, clamp, seg } from './band-scene-parts'
import type { SceneProps } from './scene-types'

const PICK = 'books' as const

function Ladder({ p, sceneId, levels, reduced }: { p: number; sceneId: string; levels: number[]; reduced: boolean }) {
  const start = 2
  const goal = Math.min(levels.length - 1, 7)
  const me =
    sceneId === 'climb' ? start + Math.floor(clamp(p * 1.15) * (goal - start + 0.001)) : sceneId === 'ladder' ? -1 : start
  return (
    <div className="flex h-full flex-col-reverse gap-[3px]">
      {levels.map((l, i) => {
        const shown = sceneId === 'ladder' ? seg(p, i * 0.05, i * 0.05 + 0.3) : 1
        const on = l === levels[me]
        const passed = me >= 0 && i < me && i >= start
        return (
          <div
            key={l}
            className={`flex min-h-0 flex-1 items-center rounded-[var(--r-sm)] border px-2 ${
              on ? 'border-2 border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_16%,transparent)]' : passed ? 'border-[var(--p)]' : 'border-[var(--bd)] bg-[var(--bg)]'
            } ${sceneId === 'climb' && i === goal ? 'border-dashed' : ''}`}
            style={appear(shown, reduced, 6)}
          >
            <span className="font-mono text-[10px] font-[700] text-[var(--t1)]">V{l}</span>
            {on && <span className="ml-auto break-keep text-[10px] font-[700] text-[var(--p)]">나</span>}
          </div>
        )
      })}
    </div>
  )
}

export function AdultScene({ sceneId, p, input, reduced }: SceneProps) {
  const levels = [...input.rungs].map((r) => r.level).sort((a, b) => a - b)
  const chosen = sceneId === 'pick' ? p > 0.3 : sceneId === 'shelf' || sceneId === 'climb'
  const panel = sceneId === 'pick' ? seg(p, 0.4, 0.8) : chosen ? 1 : 0
  const def = PURPOSE_DEFS[PICK]

  return (
    <div className="grid h-full w-full grid-cols-[1fr_3fr] gap-4 p-4 sm:p-6" aria-hidden="true">
      <Ladder p={p} sceneId={sceneId} levels={levels} reduced={reduced} />
      <div className="flex flex-col justify-center gap-3">
        {sceneId !== 'ladder' && (
          <div className="grid grid-cols-2 gap-2">
            {PURPOSES.map((id, i) => {
              const on = chosen && id === PICK
              return (
                <div
                  key={id}
                  className={`rounded-xl border p-3 ${
                    on ? 'border-2 border-[var(--p)] bg-[var(--p-light)]' : chosen ? 'border-[var(--bd)] opacity-60' : 'border-[var(--bd)] bg-[var(--bg)]'
                  }`}
                  style={sceneId === 'purposes' ? appear(seg(p, i * 0.15, i * 0.15 + 0.3), reduced) : undefined}
                >
                  <span className="block break-keep text-[15px] font-semibold text-[var(--t1)]">{PURPOSE_DEFS[id].label}</span>
                </div>
              )
            })}
          </div>
        )}
        {panel > 0 && (
          <div style={appear(panel, reduced)} className="flex flex-col gap-2">
            <p className="break-keep text-[12px] text-[var(--t2)]">{def.line}</p>
            <div
              className={`rounded-xl border bg-[var(--bg2)] px-3 py-2 ${sceneId === 'shelf' ? 'border-2 border-[var(--p)]' : 'border-[var(--bd)]'}`}
            >
              <span className="block break-keep text-[14px] font-semibold text-[var(--t1)]">{def.shelfLabel}</span>
              {sceneId === 'shelf' && (
                <span className="mt-2 flex gap-[4px]">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <span
                      key={i}
                      className="h-10 w-6 rounded-[3px] border border-[var(--p)] bg-[var(--bg)]"
                      style={appear(seg(p, 0.1 + i * 0.12, 0.3 + i * 0.12), reduced, 8)}
                    />
                  ))}
                </span>
              )}
            </div>
            <span className="break-keep text-[12px] font-semibold text-[var(--t2)]">단어장 묶음</span>
          </div>
        )}
      </div>
    </div>
  )
}
