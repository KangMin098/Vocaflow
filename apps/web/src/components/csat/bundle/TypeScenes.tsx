// apps/web/src/components/csat/bundle/TypeScenes.tsx
//
// 유형 고유 정답 장면(지시문 9 §4) — 박자 셋, 끝 화면만 보고 무엇이 무엇으로 갔는지 읽힌다.
//   어휘: 문맥이 요구하는 방향(→)과 밑줄 낱말의 방향이 맞선다 → 반대말로 바꾸면 방향이 맞는다.
//   내용 일치: 선지 성분이 지문의 같은 성분 자리에 맞대지고, 바뀐 성분 하나만 주황으로 어긋난다.
//     선지 내용의 참 · 거짓(content)과 발문이 찾는 것(pick)을 두 줄로 따로 쓴다 — 둘을 섞지 않는다.
//   주장: 판단 문장이 열리고 그 방향이 선지로 건너간다. 필자 쪽이 아닌 말은 회색으로 남는다.
// 색: 남색 = 근거 · 회색 = 필자 쪽 아님/이미 놓인 말 · 주황 = 바뀐 곳(내용 일치의 어긋난 성분만).

'use client'

import { type ReactNode, useState } from 'react'

import type { TypeScene } from '@/lib/csat/bundles/model'
import { TYPE_SCENE_BEATS } from '@/lib/csat/bundles/model'

import { BlankOrderScene } from './BlankOrderScenes'
import { CalcTypeScene } from './ChartNoticeScenes'
import { MoodTypeScene, ReferTypeScene } from './MoodReferScenes'
import { factVerdict, plainContent } from './scene-verdict'
import { circled, Stage, useBeats, useSettled } from './Scenes'
import styles from './scenes.module.css'

const isEn = (s: string) => /[a-z]/i.test(s) && !/[가-힣]/.test(s)
const Txt = ({ children }: { children: string }) => (isEn(children) ? <em lang="en">{children}</em> : <>{children}</>)

/** 장면 자료가 그 갈래가 받는 꼴인가 — 모르는 꼴이면 장면을 건너뛴다(2025#30 `scene.clues.map` TypeError · FULL_WALK) */
export function sceneRenderable(scene: unknown): scene is TypeScene {
  if (!scene || typeof scene !== 'object') return false
  const s = scene as Record<string, unknown>
  if (s.kind === 'vocab') return (Array.isArray(s.clues) && typeof s.word === 'string') || (Array.isArray(s.rows) && typeof s.dir === 'string')
  if (s.kind === 'fact') return Array.isArray(s.rows)
  return typeof s.kind === 'string'
}

export function TypeAnswerScene({ scene, answer, beat = null, caption }: { scene: TypeScene; answer: number | null; beat?: number | null; caption?: ReactNode | null }) {
  if (!sceneRenderable(scene)) return null
  if (scene.kind === 'vocab' && 'rows' in scene) return <VocabRowsScene scene={scene} answer={answer} beat={beat} caption={caption} />
  if (scene.kind === 'blank2' || scene.kind === 'chain') return <BlankOrderScene scene={scene} answer={answer} beat={beat} caption={caption} />
  if (scene.kind === 'calc') return <CalcTypeScene scene={scene} answer={answer} beat={beat} caption={caption} />
  if (scene.kind === 'mood' || scene.kind === 'refer') return <MoodOrRefer scene={scene} answer={answer} beat={beat} caption={caption} />
  return <CoreScene scene={scene} answer={answer} beat={beat} caption={caption} />
}

function MoodOrRefer({ scene, ...p }: { scene: Extract<TypeScene, { kind: 'mood' | 'refer' }>; answer: number | null; beat: number | null; caption: ReactNode | null }) {
  return scene.kind === 'mood' ? <MoodTypeScene scene={scene} {...p} /> : <ReferTypeScene scene={scene} {...p} />
}

/** 어휘 선지 줄 꼴 — 문맥 방향 → 선지마다 낱말 · 까닭, 끝 박자에 방향과 어긋난 낱말 하나가 정답으로 잠긴다 */
function VocabRowsScene({ scene, answer, beat, caption }: { scene: Extract<TypeScene, { kind: 'vocab'; rows: unknown }>; answer: number | null; beat: number | null; caption: ReactNode | null }) {
  const [replay, setReplay] = useState(0)
  const total = TYPE_SCENE_BEATS
  const shown = useBeats(total, beat, replay)
  const settled = useSettled(shown)
  const lock = settled >= total
  const off = scene.rows.find((r) => !r.fit)
  const announce = shown === 0
    ? '문맥이 어느 쪽을 요구하는지 봅니다.'
    : shown === 1
      ? `문맥 방향은 「${scene.dir}」.`
      : shown === 2
        ? '선지 낱말을 하나씩 그 방향에 댑니다.'
        : `「${off?.word ?? ''}」만 방향과 어긋난다 — 정답 ${circled(answer)}.`
  return (
    <Stage testId="bundle-transform" caption={caption} onReplay={() => setReplay((r) => r + 1)} data={{ beat: shown, total, lock, kind: 'vocab' }} announce={announce} label="문맥의 방향에 선지 낱말을 하나씩 대는 장면">
      <div className={styles.ts} data-testid="bundle-vocab-rows">
        <div className={styles.tsRow} data-on={shown >= 1}>
          <span className={styles.tsHead}>문맥 방향</span>
          <span className={`${styles.tsDir} break-keep`}>{scene.dir}</span>
        </div>
        {scene.rows.map((r, i) => (
          <div key={i} className={styles.tsRow} data-on={shown >= 2} data-clash={lock && !r.fit}>
            <span className={styles.tsHead}>{r.choice}</span>
            <span className={styles.tsToks}>
              <span className={styles.tok} data-kind={lock && !r.fit ? 'was' : 'ink'}>
                <Txt>{r.word}</Txt>
              </span>
            </span>
            <span className={`${styles.tsDir} break-keep`}>{lock ? `${r.fit ? '맞음' : '어긋남'} — ${r.why}` : r.why}</span>
          </div>
        ))}
      </div>
      <div className={styles.lock} data-on={lock} aria-hidden={!lock}>
        <span className={styles.ring} data-testid="bundle-answer">{lock ? circled(answer) : ''}</span>
        <span className="break-keep">문맥 방향과 어긋난 낱말 하나</span>
      </div>
    </Stage>
  )
}

function CoreScene({ scene, answer, beat, caption }: { scene: Exclude<TypeScene, { kind: 'mood' | 'refer' | 'blank2' | 'chain' | 'calc' } | { rows: { fit: boolean }[] }>; answer: number | null; beat: number | null; caption: ReactNode | null }) {
  const [replay, setReplay] = useState(0)
  const total = TYPE_SCENE_BEATS
  const shown = useBeats(total, beat, replay)
  const settled = useSettled(shown)
  const lock = settled >= total
  const common = { testId: 'bundle-transform', caption, onReplay: () => setReplay((r) => r + 1) }
  const data = { beat: shown, total, lock, kind: scene.kind }
  const ring = <span className={styles.ring} data-testid="bundle-answer">{lock ? circled(answer) : ''}</span>

  if (scene.kind === 'vocab') {
    const announce = shown === 0
      ? '문맥이 어느 쪽을 요구하는지 봅니다.'
      : shown === 1
        ? `문맥 단서가 「${scene.need}」 쪽을 요구한다.`
        : shown === 2
          ? `밑줄 낱말 「${scene.word}」은 「${scene.says}」 쪽 — 문맥과 맞선다.`
          : `「${scene.swap}」로 바꾸면 방향이 맞는다 — 정답 ${circled(answer)}.`
    return (
      <Stage {...common} data={data} announce={announce} label="문맥의 방향과 밑줄 낱말의 방향을 맞대는 장면">
        <div className={styles.ts}>
          <div className={styles.tsRow} data-on={shown >= 1}>
            <span className={styles.tsHead}>문맥 단서</span>
            <span className={styles.tsToks}>
              {scene.clues.map((c, i) => (
                <span key={i} className={styles.tok} data-kind="ask">
                  <Txt>{c}</Txt>
                </span>
              ))}
            </span>
            <span className={styles.tsArrow} data-dir="need" aria-hidden="true">→</span>
            <span className={`${styles.tsDir} break-keep`}>{scene.need}</span>
          </div>
          <div className={styles.tsRow} data-on={shown >= 2} data-clash={shown === 2}>
            <span className={styles.tsHead}>밑줄 낱말</span>
            <span className={styles.tsToks}>
              <span className={styles.tok} data-kind={shown >= 3 ? 'was' : 'ink'}>
                <Txt>{scene.word}</Txt>
              </span>
              {shown >= 3 ? (
                <span className={styles.tok} data-kind="ask" data-testid="bundle-vocab-swap">
                  <Txt>{scene.swap}</Txt>
                </span>
              ) : null}
            </span>
            <span className={styles.tsArrow} data-dir={shown >= 3 ? 'need' : 'against'} aria-hidden="true">
              {shown >= 3 ? '→' : '←'}
            </span>
            <span className={`${styles.tsDir} break-keep`}>{shown >= 3 ? scene.need : scene.says}</span>
          </div>
          {shown === 2 ? <p className={`${styles.tsNote} break-keep`}>방향이 맞선다 — 문맥과 거꾸로 놓인 낱말</p> : null}
        </div>
        <div className={styles.lock} data-on={lock} aria-hidden={!lock}>
          {ring}
          <span className="break-keep">반대말로 바꾸면 문맥 방향과 맞는다</span>
        </div>
      </Stage>
    )
  }

  if (scene.kind === 'fact') {
    const off = scene.rows.filter((r) => r.off)
    const content = plainContent(scene.content)
    const announce = shown === 0
      ? '선지의 누가 · 무엇 · 언제 · 얼마를 지문의 같은 자리에 맞댑니다.'
      : shown === 1
        ? `선지 성분 ${scene.rows.length}개가 지문 자리에 놓였다.`
        : shown === 2
          ? `${scene.rows.filter((r) => !r.off).map((r) => r.k).join(' · ')}은 같다.`
          : `${factVerdict(scene.pick, off.map((r) => r.k), scene.rows.length)} — ${content}. ${scene.pick}.`
    return (
      <Stage {...common} data={data} announce={announce} label="선지 성분을 지문 성분에 맞대는 장면">
        <table className={styles.tsTable}>
          <thead>
            <tr>
              <th scope="col">성분</th>
              <th scope="col">선지</th>
              <th scope="col">지문</th>
              <th scope="col"><span className="sr-only">맞대기</span></th>
            </tr>
          </thead>
          <tbody>
            {scene.rows.map((r, i) => {
              const judged = r.off ? shown >= 3 : shown >= 2
              return (
                <tr key={i} data-on={shown >= 1} data-off={Boolean(r.off) && shown >= 3}>
                  <th scope="row">{r.k}</th>
                  <td>
                    <span className={styles.tok} data-kind={r.off && shown >= 3 ? 'new' : 'ink'}>
                      <Txt>{r.choice}</Txt>
                    </span>
                  </td>
                  <td>
                    <span className={styles.tok} data-kind="ask">
                      <Txt>{r.text}</Txt>
                    </span>
                  </td>
                  <td className="break-keep" data-testid={r.off ? 'bundle-fact-off' : undefined}>
                    {judged ? (r.off ? '어긋남' : '같음') : ''}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <div className={styles.lock} data-on={lock} aria-hidden={!lock}>
          {ring}
          <span className={styles.tsTwo}>
            <span className="break-keep" data-testid="bundle-fact-content">선지 내용 — {content}</span>
            <span className="break-keep" data-testid="bundle-fact-pick">발문 — {scene.pick}</span>
          </span>
        </div>
      </Stage>
    )
  }

  const announce = shown === 0
    ? '필자의 판단 문장을 찾습니다.'
    : shown === 1
      ? `문제: ${scene.problem}${scene.other ? ` — ${scene.other.who}의 말은 필자 쪽이 아니다` : ''}.`
      : shown === 2
        ? `판단 문장이 열린다 — ${scene.dir}.`
        : `그 방향이 선지로 건너간다 — 정답 ${circled(answer)}.`
  return (
    <Stage {...common} data={data} announce={announce} label="필자의 판단 방향이 선지로 건너가는 장면">
      <div className={styles.ts}>
        <div className={styles.tsRow} data-on={shown >= 1}>
          <span className={styles.tsHead}>문제</span>
          <span className={`${styles.tsDir} break-keep`}>{scene.problem}</span>
          {scene.other ? (
            <span className={styles.tok} data-kind="past" data-testid="bundle-claim-other">
              {scene.other.who} · <Txt>{scene.other.says}</Txt>
            </span>
          ) : null}
        </div>
        <div className={styles.tsRow} data-on={shown >= 2}>
          <span className={styles.tsHead}>판단 문장</span>
          <span className={styles.tok} data-kind="ask">
            <Txt>{scene.judge}</Txt>
          </span>
          <span className={styles.tsArrow} data-dir="need" aria-hidden="true">→</span>
          <span className={`${styles.tsDir} break-keep`}>{scene.dir}</span>
        </div>
        <div className={styles.tsRow} data-on={shown >= 3}>
          <span className={styles.tsHead}>선지</span>
          <span className={styles.tsArrow} data-dir="need" aria-hidden="true">↳</span>
          <span className={styles.tok} data-kind="ask" data-testid="bundle-claim-choice">
            {scene.choice}
          </span>
        </div>
      </div>
      <div className={styles.lock} data-on={lock} aria-hidden={!lock}>
        {ring}
        <span className="break-keep">판단의 방향 그대로 — 필자 쪽 말만 건너간다</span>
      </div>
    </Stage>
  )
}
