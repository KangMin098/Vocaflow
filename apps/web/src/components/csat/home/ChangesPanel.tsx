// apps/web/src/components/csat/home/ChangesPanel.tsx
'use client'
//
// `/csat` 첫 화면 「달라진 것」 — 오늘 할 일 다음 자리. 수행 결과가 기록에서 어떻게 달라졌는지 문항 수로만 보인다(lib/csat/map/changes).
//   ① 이전 시험 → 이번 시험: 학습 항목별 「n문항 중 m 맞음」을 나란히(5문항 미만은 「아직 이릅니다」)
//   ② 다시 확인 · 다른 글 적용으로 푼 문항 수와 맞힌 수
//   ③ 다시 재 보기: 재평가용으로 남겨 둔, 아직 손대지 않은 회차 하나 → 답안 입력으로
// 점수 차이를 실력 변화로 말하지 않는다. 비율 · 예측 · 응시자 정답률은 없다. 보일 것이 없으면 구역을 그리지 않는다.

import Link from 'next/link'

import { track } from '@/lib/analytics/client'
import { hasChanges, type ExamPoint, type MapChanges, type Tally } from '@/lib/csat/map/changes'
import { taskOf } from '@/lib/csat/map/v4/definition'

import s from './today.module.css'

const tally = (t: Tally) => `${t.items}문항 중 ${t.correct} 맞음`
const point = (p: ExamPoint) => `${p.label}${p.raw === null ? '' : ` ${p.raw}점`}`

export function ChangesPanel({ changes, reassess, hasRecord }: { changes: MapChanges | null; reassess: { examId: string; label: string } | null; hasRecord: boolean }) {
  const shown = hasChanges(changes)
  if (!shown && !reassess) return null
  const rows = changes ? Object.entries(changes.byTask).flatMap(([task, c]) => (c.exam ? [{ task, ...c.exam }] : [])) : []
  return (
    <section id="csat-changes" className={s.panel} aria-labelledby="csat-changes-title" data-testid="csat-changes" data-state={shown ? 'list' : 'reassess-only'}>
      <h2 id="csat-changes-title" className={s.heading}>달라진 것</h2>
      {changes?.exams && (
        <>
          <p className={`${s.note} break-keep`} data-testid="csat-changes-exams">
            <b>{point(changes.exams.prev)}</b> → <b>{point(changes.exams.latest)}</b> ·{' '}
            {changes.exams.samePaper ? '같은 시험지를 다시 푼 기록이라 처음 본 문항의 결과가 아니에요.' : '서로 다른 시험지라 점수 차이를 실력 변화로 읽지 않아요. 항목별 맞힌 수를 봐 주세요.'}
          </p>
          {rows.length > 0 ? (
            <table className={s.table} data-testid="csat-changes-table">
              <caption className="sr-only">학습 항목별 이전 시험과 이번 시험의 맞힌 문항 수</caption>
              <thead>
                <tr><th scope="col">학습 항목</th><th scope="col">이전 시험</th><th scope="col">이번 시험</th><th scope="col">읽는 법</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.task} data-task={r.task} data-early={r.early ? 'true' : 'false'}>
                    <th scope="row" className="break-keep">{taskOf(r.task).name}</th>
                    <td>{tally(r.before)}</td>
                    <td>{tally(r.after)}</td>
                    <td className="break-keep">{r.early ? '아직 판단하기 이릅니다' : '문항 수로 비교할 수 있어요'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className={`${s.note} break-keep`}>두 시험에 함께 나온 학습 항목의 문항이 없어 항목별로 나란히 보일 것이 없어요.</p>
          )}
        </>
      )}
      {changes && (changes.recheck.items > 0 || changes.apply.items > 0) && (
        <p className={`${s.note} break-keep`} data-testid="csat-changes-practice">
          {[changes.recheck.items > 0 ? `다시 확인 ${tally(changes.recheck)}` : null, changes.apply.items > 0 ? `다른 글 적용 ${tally(changes.apply)}` : null].filter(Boolean).join(' · ')}
          {' — '}처음 보는 문항을 해설 없이 푼 기록만 세요.
        </p>
      )}
      {reassess && (
        <p className={`${s.note} break-keep`} data-testid="csat-reassess">
          <b>다시 재 보기</b> · 아직 풀지 않은 {reassess.label}을 남겨 두었어요. 시간을 재고 푼 뒤 답안을 넣으면 {hasRecord ? '지금 기록과 나란히 보여요.' : '지도에 내 기록이 생겨요.'}{' '}
          <Link className={s.inline} href={`/csat/diagnosis?tab=records&modal=new&exam=${encodeURIComponent(reassess.examId)}`} onClick={() => track({ name: 'csat_resume_clicked', props: { kind: 'reassess', from: 'home' } })}>
            {reassess.label} 답안 넣기
          </Link>
        </p>
      )}
    </section>
  )
}
