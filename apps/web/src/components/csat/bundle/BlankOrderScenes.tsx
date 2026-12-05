// apps/web/src/components/csat/bundle/BlankOrderScenes.tsx
//
// 유형 고유 정답 장면 두 가지(지시 10 P5) — 박자 셋, 끝 화면만 보고 무엇이 무엇으로 갔는지 읽힌다.
//   빈칸 두 개: (A) 칸의 조건이 걸려 맞지 않는 선지가 회색으로 빠지고, (B) 칸의 조건이 다시 걸려 한 쌍만 남는다.
//   장문 순서: 단락 끝(tail)과 다음 단락 머리(head)가 사건 · 인물 · 때로 걸려 고리가 하나씩 이어진다.
// 색: 남색 = 남은 것 · 근거 · 회색 = 조건에 걸려 빠진 선지.

'use client'

import { type ReactNode, useState } from 'react'

import type { Blank2Scene, ChainScene } from '@/lib/csat/bundles/model'
import { TYPE_SCENE_BEATS } from '@/lib/csat/bundles/model'

import { circled, Stage, useBeats, useSettled } from './Scenes'
import styles from './scenes.module.css'

const isEn = (s: string) => /[a-z]/i.test(s) && !/[가-힣]/.test(s)
const Txt = ({ children }: { children: string }) => (isEn(children) ? <em lang="en">{children}</em> : <>{children}</>)

type Props = { scene: Blank2Scene | ChainScene; answer: number | null; beat: number | null; caption: ReactNode | null }

/** 박자 b 까지 걸린 칸 조건을 모두 지난 선지 번호 */
export function survivors(scene: Blank2Scene, upTo: number): number[] {
  return scene.pairs.map((p) => p.n).filter((n) => scene.slots.slice(0, upTo).every((s) => s.keep.includes(n)))
}

export function BlankOrderScene({ scene, answer, beat, caption }: Props) {
  const [replay, setReplay] = useState(0)
  const total = TYPE_SCENE_BEATS
  const shown = useBeats(total, beat, replay)
  const settled = useSettled(shown)
  const lock = settled >= total
  const common = { testId: 'bundle-transform', caption, onReplay: () => setReplay((r) => r + 1) }
  const data = { beat: shown, total, lock, kind: scene.kind }
  const ring = <span className={styles.ring} data-testid="bundle-answer">{lock ? circled(answer) : ''}</span>

  if (scene.kind === 'blank2') {
    const passed = Math.min(shown, scene.slots.length)
    const left = survivors(scene, passed)
    const slot = scene.slots[passed - 1]
    const announce = shown === 0
      ? '두 칸에 걸린 조건을 하나씩 겁니다.'
      : shown <= scene.slots.length
        ? `${slot.label} 칸 조건 — ${slot.cond}. 남은 선지 ${left.map(circled).join(' ')}.`
        : `두 칸을 다 지난 한 쌍만 남는다 — 정답 ${circled(answer)}.`
    return (
      <Stage {...common} data={data} announce={announce} label="두 칸의 조건이 차례로 걸려 한 쌍만 남는 장면">
        <div className={styles.ts}>
          {scene.slots.map((s, i) => (
            <div key={s.label} className={styles.tsRow} data-on={shown >= i + 1} data-testid="bundle-blank2-slot">
              <span className={styles.tsHead}>{s.label} 칸</span>
              <span className={`${styles.tsDir} break-keep`}>{s.cond}</span>
            </div>
          ))}
          <table className={styles.tsTable}>
            <thead>
              <tr>
                <th scope="col">선지</th>
                {scene.slots.map((s) => (
                  <th key={s.label} scope="col">{s.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {scene.pairs.map((p) => {
                const out = !left.includes(p.n)
                return (
                  <tr key={p.n} data-out={out} data-testid="bundle-blank2-pair">
                    <th scope="row">{circled(p.n)}</th>
                    {[p.a, p.b].map((w, i) => (
                      <td key={i}>
                        <span className={styles.tok} data-kind={out ? 'past' : shown > i ? 'ask' : 'ink'}>
                          <Txt>{w}</Txt>
                        </span>
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className={styles.lock} data-on={lock} aria-hidden={!lock}>
          {ring}
          <span className="break-keep">한 칸만 맞는 쌍은 빠지고, 두 칸을 다 지난 쌍만 남는다</span>
        </div>
      </Stage>
    )
  }

  const n = Math.min(shown, scene.links.length)
  const last = scene.links[n - 1]
  const order = [scene.links[0]?.from, ...scene.links.map((l) => l.to)].filter(Boolean)
  const announce = shown === 0
    ? '단락 끝과 다음 단락 머리가 무엇으로 걸리는지 봅니다.'
    : shown < total
      ? `${last.from} 끝이 ${last.to} 머리로 — ${last.by}로 걸린다.`
      : `${order.join(' → ')} — 정답 ${circled(answer)}.`
  return (
    <Stage {...common} data={data} announce={announce} label="단락 끝과 다음 단락 머리가 사건 · 인물 · 때로 이어지는 장면">
      <div className={styles.ts}>
        {scene.links.map((l, i) => (
          <div key={i} className={styles.tsRow} data-on={shown >= i + 1} data-testid="bundle-chain-link">
            <span className={styles.tsHead}>
              {l.from} → {l.to}
            </span>
            <span className={styles.tok} data-kind="ask">
              <Txt>{l.tail}</Txt>
            </span>
            <span className={styles.tsArrow} data-dir="need" aria-hidden="true">→</span>
            <span className={styles.tok} data-kind="ask">
              <Txt>{l.head}</Txt>
            </span>
            <span className={`${styles.tsNote} break-keep`}>{l.by}</span>
          </div>
        ))}
      </div>
      <div className={styles.lock} data-on={lock} aria-hidden={!lock}>
        {ring}
        <span className="break-keep" data-testid="bundle-chain-order">{order.join(' → ')}</span>
      </div>
    </Stage>
  )
}
