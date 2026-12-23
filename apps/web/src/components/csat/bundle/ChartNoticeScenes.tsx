// apps/web/src/components/csat/bundle/ChartNoticeScenes.tsx
//
// 도표 · 안내문 장면(지시 10 P5) — 선지 조건이 범주 · 단위 · 값에 가서 계산된다. 박자 셋:
//   ① 선지마다 가리키는 범주(행 · 항목)에 가서 앉는다 → ② 그 범주의 단위 · 조건과 값을 꺼낸다 → ③ 선지의 말과 계산해 맞대고, 어긋난 줄만 주황.
// 도표 원본을 확인하지 못한 문항은 값(value)을 null 로 두고 「어떻게 계산하나」(how)만 보인다 — 값을 지어내지 않는다.
// 색: 남색 = 근거(지문 · 도표 쪽 값) · 회색 = 단위 · 조건 · 주황 = 어긋난 계산.

'use client'

import { type ReactNode, useState } from 'react'

import type { CalcScene } from '@/lib/csat/bundles/model'
import { TYPE_SCENE_BEATS } from '@/lib/csat/bundles/model'

import { calcVerdict, plainContent } from './scene-verdict'
import { circled, Stage, useBeats, useSettled } from './Scenes'
import styles from './scenes.module.css'

/** 값이 하나도 정해지지 않은 장면 — 방법만 보인다 */
export const methodOnly = (scene: CalcScene) => scene.rows.every((r) => r.value == null)

export function CalcTypeScene({ scene, answer, beat = null, caption }: { scene: CalcScene; answer: number | null; beat?: number | null; caption?: ReactNode | null }) {
  const [replay, setReplay] = useState(0)
  const total = TYPE_SCENE_BEATS
  const shown = useBeats(total, beat, replay)
  const settled = useSettled(shown)
  const lock = settled >= total
  const onlyHow = methodOnly(scene)
  const what = scene.source === 'chart' ? '도표' : '안내문'
  const off = scene.rows.filter((r) => r.off)
  const announce = shown === 0
    ? `선지마다 ${what}의 어느 범주에 가서 계산하는지 봅니다.`
    : shown === 1
      ? `선지 ${scene.rows.length}개가 ${scene.rows.map((r) => r.cat).join(' · ')} 범주에 앉았다.`
      : shown === 2
        ? onlyHow
          ? '범주마다 단위 · 조건을 확인한다 — 원본 값은 아직 정하지 않는다.'
          : `범주마다 단위 · 조건과 ${what} 값을 꺼냈다.`
        : onlyHow
          ? `계산 방법: ${scene.rows.map((r) => r.how).join(' / ')}. ${scene.pick}.`
          : `${calcVerdict(scene.pick, scene.source === 'chart' ? 'chart' : 'notice', off.map((r) => r.cat), scene.rows.length)} — ${plainContent(scene.content)}. ${scene.pick}.`

  return (
    <Stage testId="bundle-transform" caption={caption} onReplay={() => setReplay((r) => r + 1)} data={{ beat: shown, total, lock, kind: 'calc' }} announce={announce} label={`선지 조건을 ${what}의 범주 · 단위 · 값에 가서 계산하는 장면`}>
      <table className={styles.tsTable} data-testid="bundle-calc" data-source={scene.source} data-method={onlyHow}>
        <thead>
          <tr>
            <th scope="col">선지</th>
            <th scope="col">범주</th>
            <th scope="col">단위 · 조건</th>
            <th scope="col">{what} 값</th>
            <th scope="col">계산</th>
          </tr>
        </thead>
        <tbody>
          {scene.rows.map((r, i) => {
            const judged = shown >= 3
            return (
              <tr key={i} data-on={shown >= 1} data-off={Boolean(r.off) && judged}>
                <th scope="row">
                  <span className={styles.tok} data-kind={r.off && judged ? 'new' : 'ink'}>
                    {r.choice}
                  </span>
                </th>
                <td className="break-keep">{shown >= 1 ? r.cat : ''}</td>
                <td className="break-keep">
                  {shown >= 2 ? (
                    <span className={styles.tok} data-kind="past">
                      {r.unit}
                    </span>
                  ) : null}
                </td>
                <td className="break-keep">
                  {shown >= 2 ? (
                    r.value == null ? (
                      <span data-testid="bundle-calc-novalue">원본 확인 전</span>
                    ) : (
                      <span className={styles.tok} data-kind="ask">
                        {r.value}
                      </span>
                    )
                  ) : null}
                </td>
                <td className="break-keep" data-testid={r.off ? 'bundle-calc-off' : undefined}>
                  {judged ? r.how : ''}
                  {judged && r.value != null ? <span className="sr-only">{r.off ? ' — 어긋남' : ' — 맞음'}</span> : null}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div className={styles.lock} data-on={lock} aria-hidden={!lock}>
        <span className={styles.ring} data-testid="bundle-answer">{lock && !onlyHow ? circled(answer) : ''}</span>
        <span className={styles.tsTwo}>
          <span className="break-keep" data-testid="bundle-calc-content">선지 내용 — {plainContent(scene.content)}</span>
          <span className="break-keep" data-testid="bundle-calc-pick">발문 — {scene.pick}</span>
        </span>
      </div>
    </Stage>
  )
}
