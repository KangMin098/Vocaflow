// apps/web/src/components/csat/bundle/MoodReferScenes.tsx
//
// 유형 고유 정답 장면 — 심경 · 지칭(지시 10 P5). 박자 셋, 끝 화면만 보고 무엇이 무엇으로 갔는지 읽힌다.
//   심경: 전환점(turn) 앞 감정 근거 → 전환점 → 뒤 감정 근거. 두 감정이 화살표로 이어져 선지가 된다.
//   지칭: 밑줄 대명사마다 그 행동(act)의 주인에게 가서 붙는다. 주인이 다른 하나만 주황으로 갈라진다.
// 색: 남색 = 근거 · 회색 = 지난 쪽 · 주황 = 갈라진 하나(지칭만).

'use client'

import { type ReactNode, useState } from 'react'

import type { MoodScene, ReferScene } from '@/lib/csat/bundles/model'
import { TYPE_SCENE_BEATS } from '@/lib/csat/bundles/model'

import { circled, Stage, useBeats, useSettled } from './Scenes'
import styles from './scenes.module.css'

const isEn = (s: string) => /[a-z]/i.test(s) && !/[가-힣]/.test(s)
const Txt = ({ children }: { children: string }) => (isEn(children) ? <em lang="en">{children}</em> : <>{children}</>)

type Props<S> = { scene: S; answer: number | null; beat?: number | null; caption?: ReactNode | null }

function useScene(beat: number | null | undefined) {
  const [replay, setReplay] = useState(0)
  const total = TYPE_SCENE_BEATS
  const shown = useBeats(total, beat ?? null, replay)
  const settled = useSettled(shown)
  return { shown, total, lock: settled >= total, onReplay: () => setReplay((r) => r + 1) }
}

export function MoodTypeScene({ scene, answer, beat = null, caption = null }: Props<MoodScene>) {
  const { shown, total, lock, onReplay } = useScene(beat)
  const announce = shown === 0
    ? '감정이 바뀌는 자리를 찾습니다.'
    : shown === 1
      ? `앞쪽 근거가 「${scene.before.feel}」을 가리킨다.`
      : shown === 2
        ? `「${scene.turn}」에서 바뀐다 — 뒤쪽 근거가 「${scene.after.feel}」을 가리킨다.`
        : `${scene.before.feel} → ${scene.after.feel} — 정답 ${circled(answer)}.`
  return (
    <Stage testId="bundle-transform" caption={caption} onReplay={onReplay} data={{ beat: shown, total, lock, kind: 'mood' }} announce={announce} label="전환점 앞뒤로 감정 근거가 갈리는 장면">
      <div className={styles.ts}>
        <div className={styles.tsRow} data-on={shown >= 1}>
          <span className={styles.tsHead}>앞</span>
          <span className={styles.tsToks}>
            {scene.before.clues.map((c, i) => (
              <span key={i} className={styles.tok} data-kind={shown >= 2 ? 'past' : 'ask'}>
                <Txt>{c}</Txt>
              </span>
            ))}
          </span>
          <span className={styles.tsArrow} data-dir="need" aria-hidden="true">→</span>
          <span className={`${styles.tsDir} break-keep`} data-testid="bundle-mood-before">{scene.before.feel}</span>
        </div>
        <div className={styles.tsRow} data-on={shown >= 2}>
          <span className={styles.tsHead}>전환</span>
          <span className={styles.tok} data-kind="ink" data-testid="bundle-mood-turn">
            <Txt>{scene.turn}</Txt>
          </span>
        </div>
        <div className={styles.tsRow} data-on={shown >= 2}>
          <span className={styles.tsHead}>뒤</span>
          <span className={styles.tsToks}>
            {scene.after.clues.map((c, i) => (
              <span key={i} className={styles.tok} data-kind="ask">
                <Txt>{c}</Txt>
              </span>
            ))}
          </span>
          <span className={styles.tsArrow} data-dir="need" aria-hidden="true">→</span>
          <span className={`${styles.tsDir} break-keep`} data-testid="bundle-mood-after">{scene.after.feel}</span>
        </div>
      </div>
      <div className={styles.lock} data-on={lock} aria-hidden={!lock}>
        <span className={styles.ring} data-testid="bundle-answer">{lock ? circled(answer) : ''}</span>
        <span className="break-keep">{scene.before.feel} → {scene.after.feel} — 전환점 앞뒤 근거가 각각 정한다</span>
      </div>
    </Stage>
  )
}

export function ReferTypeScene({ scene, answer, beat = null, caption = null }: Props<ReferScene>) {
  const { shown, total, lock, onReplay } = useScene(beat)
  const odd = scene.marks.find((m) => m.odd)
  const main = scene.marks.find((m) => !m.odd)?.owner ?? ''
  const announce = shown === 0
    ? '밑줄마다 그 행동의 주인을 찾습니다.'
    : shown === 1
      ? `밑줄 ${scene.marks.length}개를 행동과 함께 놓았다.`
      : shown === 2
        ? `${scene.marks.filter((m) => !m.odd).map((m) => m.n).join(' · ')}은 「${main}」에게 붙는다.`
        : `${odd?.n ?? ''}만 「${odd?.owner ?? ''}」에게 붙는다 — 정답 ${circled(answer)}.`
  return (
    <Stage testId="bundle-transform" caption={caption} onReplay={onReplay} data={{ beat: shown, total, lock, kind: 'refer' }} announce={announce} label="대명사가 행동의 주인에게 가서 붙는 장면">
      <table className={styles.tsTable}>
        <thead>
          <tr>
            <th scope="col">밑줄</th>
            <th scope="col">하는 일</th>
            <th scope="col">주인</th>
          </tr>
        </thead>
        <tbody>
          {scene.marks.map((m, i) => {
            const placed = m.odd ? shown >= 3 : shown >= 2
            return (
              <tr key={i} data-on={shown >= 1} data-off={Boolean(m.odd) && shown >= 3}>
                <th scope="row">
                  {m.n} <Txt>{m.word}</Txt>
                </th>
                <td className="break-keep">
                  <Txt>{m.act}</Txt>
                </td>
                <td className="break-keep" data-testid={m.odd ? 'bundle-refer-odd' : undefined}>
                  {placed ? (
                    <span className={styles.tok} data-kind={m.odd ? 'new' : 'ask'}>
                      <Txt>{m.owner}</Txt>
                    </span>
                  ) : ''}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div className={styles.lock} data-on={lock} aria-hidden={!lock}>
        <span className={styles.ring} data-testid="bundle-answer">{lock ? circled(answer) : ''}</span>
        <span className="break-keep">행동의 주인이 다른 하나 — {odd?.owner ?? ''}</span>
      </div>
    </Stage>
  )
}
