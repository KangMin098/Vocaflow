// apps/web/src/components/curriculum/LandingCurriculumIntro.tsx
// 대문 첫 화면(구간 설계 ⑥-4) — 지도의 정지 장면 · 「나는 누구인가요」 다섯 카드 · 실측 숫자 띠.
// 서버 컴포넌트다. 숫자는 DB 실측만(`curriculum_supply()` 합계 · `shared_dictionary` 표제어 수) —
// 못 읽은 숫자는 띠에서 빠지고, 전부 못 읽으면 띠가 없다(낡은 숫자를 보여 주느니 안 보여 준다).

import Image from 'next/image'

import { BandLink } from '@/components/curriculum/CurriculumTrack'
import { LandingFitCta } from '@/components/curriculum/LandingFitCta'
import { LadderMap } from '@/components/curriculum/LadderMap'
import { BANDS, typicalLabel } from '@/lib/curriculum/bands'
import { loadCurriculum, loadDictionaryTotal, supplyTotals, type CurriculumData } from '@/lib/curriculum/load'
import { createAdminClient } from '@/lib/supabase/admin'

const WHO: Record<string, string> = {
  preschool: '소리와 그림으로 첫 낱말을 만나는 아이',
  elementary: '파닉스와 생활 어휘를 쌓는 초등학생',
  middle: '교과서 밖 글을 처음 읽는 중학생',
  high: '시험 지문을 읽어 내야 하는 고등학생',
  general: '목적에 맞는 칸까지 가려는 성인',
}

export async function LandingCurriculumIntro() {
  let data: CurriculumData = { rungs: [], supplyAvailable: false, levelsAvailable: false }
  let dict: number | null = null
  try {
    const db = createAdminClient()
    ;[data, dict] = await Promise.all([loadCurriculum(db), loadDictionaryTotal(db)])
  } catch {
    /* 지도와 숫자 없이 카드만 */
  }
  const totals = supplyTotals(data)
  const numbers = [
    dict !== null ? { label: '사전 표제어', value: dict } : null,
    totals ? { label: '칸이 매겨진 발행 도서', value: totals.book } : null,
    totals ? { label: '칸이 매겨진 발행 글', value: totals.article } : null,
    totals ? { label: '칸이 매겨진 단어장', value: totals.word_set } : null,
  ].filter((x): x is { label: string; value: number } => x !== null)

  return (
    <section aria-labelledby="landing-curriculum" className="mx-auto max-w-[1360px] px-4 pb-12 pt-8 lg:px-10">
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div>
          <p className="font-display text-[14px] font-[700] text-[var(--ju)]">커리큘럼</p>
          <h2 id="landing-curriculum" className="mt-3 break-keep font-display text-[32px] font-[500] leading-[1.12] text-[var(--t1)] md:text-[44px]">
            열두 칸, 나는 어디에 서 있나요
          </h2>
          <p className="mt-4 break-keep font-serif text-[18px] leading-[1.5] text-[var(--t2)]">
            한 칸은 「이 칸에 서면 글의 낱말 95%를 안다」는 하나의 자입니다.
          </p>
          {/* 주 행동 하나 — 로그인 없이 읽을 글로 내 칸을 잰다 */}
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
            <LandingFitCta />
            <span className="break-keep font-body text-[13px] text-[var(--t2)]">로그인 없이 · 글 한 편이면 충분해요</span>
          </div>
          <h3 className="mt-8 font-display text-[16px] font-[700] text-[var(--t1)]">나는 누구인가요</h3>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {BANDS.map((b) => (
              <li key={b.slug}>
                <BandLink
                  href={`/for/${b.slug}`}
                  band={b.band}
                  from="landing"
                  target="band"
                  className="flex min-h-[64px] flex-col justify-center rounded-[var(--r-md)] border border-[var(--bd)] px-4 py-3 hover:bg-[var(--bg2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
                >
                  <span className="font-display text-[15px] font-[700] text-[var(--t1)]">
                    {b.label} <span className="font-mono text-[12px] font-[500] text-[var(--t2)]">{typicalLabel(b)}</span>
                  </span>
                  <span className="break-keep font-body text-[13px] text-[var(--t2)]">{WHO[b.band]}</span>
                </BandLink>
              </li>
            ))}
          </ul>
          <BandLink
            href="/curriculum"
            band="none"
            from="landing"
            target="map"
            className="mt-4 inline-flex min-h-[44px] items-center font-display text-[14px] font-[600] text-[var(--t1)] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
          >
            전체 지도 보기
          </BandLink>
          {/* 정서 장면 — 지도(정보) 옆에 「읽는 사람」을 둔다. 장식이므로 대체 텍스트 없음. */}
          <div className="relative mt-6 hidden aspect-[3/2] overflow-hidden rounded-[var(--r-lg,12px)] lg:block" aria-hidden>
            <Image src="/art/journey-hero-v2.webp" alt="" fill sizes="(min-width: 1024px) 620px, 0px" className="object-cover object-right" />
          </div>
        </div>
        {data.rungs.length > 0 && (
          <div aria-label="12칸 지도의 정지 장면" className="rounded-[var(--r-lg,12px)] border border-[var(--bd)] bg-[var(--bg)] p-4">
            <LadderMap rungs={data.rungs} supplyAvailable={data.supplyAvailable} mode="still" />
          </div>
        )}
      </div>
      {numbers.length > 0 && (
        <dl aria-label="실측 숫자" className="mt-8 grid grid-cols-2 gap-4 border-y border-[var(--bd)] py-5 md:grid-cols-4">
          {numbers.map((n) => (
            <div key={n.label} className="flex flex-col-reverse">
              <dt className="break-keep font-body text-[13px] text-[var(--t2)]">{n.label}</dt>
              <dd className="font-mono text-[24px] font-[700] text-[var(--t1)]">{n.value.toLocaleString('ko-KR')}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}
