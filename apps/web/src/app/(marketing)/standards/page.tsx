// apps/web/src/app/(marketing)/standards/page.tsx
// 기준과 실측(구간 설계 ⑥-3) — 칸별 사전 낱말 수(정의상 누적 vs 사전 실측 누적)와 분류 검증 상태,
// 시험 요구선 표(`kr_exam_line`), 잠정값과 실측값의 구분, 하지 않는 것.
// 모든 수치는 `vocaflow_levels` 를 요청 때 읽는다. 교과서 기준선(`kr_public_line`)은 내지 않는다.

import type { Metadata } from 'next'
import Link from 'next/link'

import { CurriculumViewBeacon } from '@/components/curriculum/CurriculumTrack'
import { WRAP } from '@/components/marketing/sections'
import { loadCurriculum, type CurriculumData } from '@/lib/curriculum/load'
import { createAdminClient } from '@/lib/supabase/admin'

export const metadata: Metadata = {
  title: '기준과 실측',
  description: '칸마다 사전에 든 낱말 수와 분류 검증 상태, 시험 지문이 요구하는 칸, 잠정값과 실측값의 구분.',
  alternates: { canonical: '/standards' },
}

export const dynamic = 'force-dynamic'

const METHOD_LABEL: Record<string, string> = {
  in_progress: '분류 진행 중',
  partially_verified: '일부 검증',
  claude_verified: '검증됨(AI 검토)',
}

const NOT_DOING = [
  '교과서(교육과정) 기준선을 학습자 화면의 칸 이름으로 쓰지 않습니다.',
  '「몇 주 만에」「등급 상승」 같은 효과를 약속하지 않습니다.',
  '구간을 상한으로 쓰지 않습니다 — 초등 학습자도 V7 에 설 수 있습니다.',
  '측정하지 않은 수치를 상수로 적지 않습니다. 못 읽으면 「집계 준비 중」으로 둡니다.',
  '자유 서술이나 개인 자료로 칸을 매기지 않습니다.',
]

const TH = 'px-3 py-2 text-left font-display text-[12px] font-[600] text-[var(--t2)]'
const TD = 'px-3 py-2 align-top font-body text-[14px] text-[var(--t1)]'
const fmt = (n: number | null) => (n === null ? '—' : n.toLocaleString('ko-KR'))

export default async function StandardsPage() {
  let data: CurriculumData = { rungs: [], supplyAvailable: false, levelsAvailable: false }
  try {
    data = await loadCurriculum(createAdminClient())
  } catch {
    /* 아래에서 「불러오지 못했어요」 */
  }

  return (
    <div className={`${WRAP} py-10 lg:py-14`}>
      <CurriculumViewBeacon page="standards" signedIn={false} />
      <header className="max-w-[46rem]">
        <p className="font-display text-[14px] font-[700] text-[var(--ju)]">기준과 실측</p>
        <h1 className="mt-3 break-keep font-display text-[32px] font-[500] leading-[1.15] text-[var(--t1)] md:text-[44px]">
          칸을 무엇으로 재는가
        </h1>
        <p className="mt-4 break-keep font-serif text-[18px] leading-[1.5] text-[var(--t2)]">
          한 칸은 사전의 낱말 묶음입니다. 아래 표는 요청할 때마다 데이터베이스에서 다시 읽습니다.
        </p>
      </header>

      {!data.levelsAvailable ? (
        <p className="mt-8 font-body text-[14px] text-[var(--t2)]">기준표를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>
      ) : (
        <>
          <section aria-labelledby="std-dict" className="mt-10">
            <h2 id="std-dict" className="font-display text-[22px] font-[600] text-[var(--t1)]">칸별 사전 낱말 수</h2>
            <p className="mt-2 break-keep font-body text-[14px] text-[var(--t2)]">
              「정의상 누적」은 칸을 처음 설계할 때의 목표치, 「사전 실측 누적」은 지금 사전에 그 칸 이하로 분류된 낱말 수입니다.
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse">
                <thead>
                  <tr className="border-b border-[var(--bd)]">
                    <th scope="col" className={TH}>칸</th>
                    <th scope="col" className={TH}>할 수 있는 것</th>
                    <th scope="col" className={`${TH} text-right`}>정의상 누적</th>
                    <th scope="col" className={`${TH} text-right`}>사전 실측 누적</th>
                    <th scope="col" className={TH}>분류 상태</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rungs.map((r) => (
                    <tr key={r.level} className="border-b border-[var(--bd)]">
                      <th scope="row" className={`${TD} font-mono font-[700]`}>V{r.level}</th>
                      <td className={`${TD} break-keep`}>{r.capability ?? '—'}</td>
                      <td className={`${TD} text-right font-mono`}>{fmt(r.dict.defined)}</td>
                      <td className={`${TD} text-right font-mono`}>{fmt(r.dict.measured)}</td>
                      <td className={`${TD} break-keep`}>
                        {r.classification.method ? (METHOD_LABEL[r.classification.method] ?? r.classification.method) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="std-exam" className="mt-12">
            <h2 id="std-exam" className="font-display text-[22px] font-[600] text-[var(--t1)]">시험 지문이 요구하는 칸</h2>
            <p className="mt-2 break-keep font-body text-[14px] text-[var(--t2)]">
              학평·모평·수능 지문의 낱말을 칸별 사전으로 다시 재서, 그 칸에 선 학습자가 지문 낱말의 몇 %를 아는지 적은 것입니다(실측).
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[480px] border-collapse">
                <thead>
                  <tr className="border-b border-[var(--bd)]">
                    <th scope="col" className={TH}>칸</th>
                    <th scope="col" className={TH}>시험 요구선 · 실측</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rungs
                    .filter((r) => r.lines.exam)
                    .map((r) => (
                      <tr key={r.level} className="border-b border-[var(--bd)]">
                        <th scope="row" className={`${TD} font-mono font-[700]`}>V{r.level}</th>
                        <td className={`${TD} break-keep`}>{r.lines.exam}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="std-prov" className="mt-12">
            <h2 id="std-prov" className="font-display text-[22px] font-[600] text-[var(--t1)]">잠정값과 실측값</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse">
                <thead>
                  <tr className="border-b border-[var(--bd)]">
                    <th scope="col" className={TH}>칸</th>
                    <th scope="col" className={TH}>기본 경로</th>
                    <th scope="col" className={TH}>영어유치원 경로</th>
                    <th scope="col" className={TH}>구분</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rungs
                    .filter((r) => r.lines.reality || r.lines.advanced)
                    .map((r) => (
                      <tr key={r.level} className="border-b border-[var(--bd)]">
                        <th scope="row" className={`${TD} font-mono font-[700]`}>V{r.level}</th>
                        <td className={`${TD} break-keep`}>{r.lines.reality ?? '—'}</td>
                        <td className={`${TD} break-keep`}>{r.lines.advanced ?? '—'}</td>
                        <td className={TD}>{r.level <= 5 ? '잠정' : '시험 지문 실측과 대조'}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 break-keep font-body text-[13px] text-[var(--t2)]">
              V0~V5 의 학년 경로는 아직 학습자 측정이 없는 잠정값입니다. 다시 재는 방법과 재현 스크립트는 저장소 문서
              <code className="mx-1 font-mono text-[12px]">docs/V_LEVEL_KR_BASELINES.md</code>에 있습니다.
            </p>
          </section>
        </>
      )}

      <section aria-labelledby="std-not" className="mt-12">
        <h2 id="std-not" className="font-display text-[22px] font-[600] text-[var(--t1)]">하지 않는 것</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 font-body text-[15px] text-[var(--t1)]">
          {NOT_DOING.map((t) => (
            <li key={t} className="break-keep">{t}</li>
          ))}
        </ul>
      </section>

      <p className="mt-10 font-body text-[14px]">
        <Link href="/curriculum" className="inline-flex min-h-[44px] items-center underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]">
          12칸 지도로 돌아가기
        </Link>
      </p>
    </div>
  )
}
