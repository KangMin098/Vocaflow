// apps/web/src/app/admin/csat/new/OrderWizard.tsx
//
// **새 교재 만들기 — 네 걸음.**
//
// ── 왜 이 화면이 생겼나 (2026-09-06) ─────────────────────────────────
// 교재 공장의 공정 화면 여덟은 전부 「공장 전체가 지금 어떤가」를 말한다 — 재고 65만,
// 해설 보유율, 밴드별 구멍. 그런데 관리자가 실제로 하려는 일은 **한 권을 내는 것**이고,
// 그 일을 시작할 자리가 없었다. 여덟 화면을 돌며 머릿속에서 한 권 몫을 골라내야 했는데
// 그 골라내기가 어디에도 안 적혀 있어서 **매번 다시** 했다.
//
// 그래서 이 화면은 공정을 다시 그리지 않는다. 이미 준비된 것들 — 기출 분석 · 시중 교재
// 코퍼스 · 유형 정본 · 브랜드 · 시리즈 · 재고 — 을 **한 권 기준으로 모아** 네 걸음으로 편다:
//
//   ① 무엇을   시리즈를 고르고, 그 시리즈의 어느 권인지 고른다
//   ② 무엇으로 그 권이 쓰는 유형마다 재고와 **근거**(평가원 기출 분석 / 시중 교재 코퍼스)
//   ③ 규격     브랜드 · 표지 · 학령 · 단원 수 · 문항 수
//   ④ 발주     관문 넷과, 못 넘은 관문을 채우는 명령 · 인자가 다 채워진 조판 명령
//
// **한 번에 한 걸음만 보인다**(철학 2 Progressive Disclosure). 넷을 다 펴면 이 화면도
// 공정 화면들과 똑같이 "한 번에 다 보이지만 그래서 아무것도 안 보이는" 판이 된다.
//
// 조작 버튼은 없다 — 교재 생성은 사전·재고 전체를 훑는 일이라 웹 요청 시간 안에 안 끝난다.
// 이 화면의 산출물은 **인자가 다 채워진 명령 한 줄**이고, 그것이 공장 화면들과 다른 점이다
// (저쪽은 `--band 6` 같은 예시를 든다 — 자기 권의 값으로 고치려면 다시 여덟 화면을 본다).

'use client'

import { Bot, Check, ClipboardCheck, Copy, Sparkles, TriangleAlert, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { withFactoryContext, updateAdminUrl } from '@/lib/admin/navigation'

import { coverSvg } from '@vocaflow/library-pipeline/textbook-cover'

import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { StepHeader } from '@/components/admin/factory/StepHeader'
import { stepByKey } from '@/lib/csat/factory-plain'
import { groupByBrand, levelColumns } from '@/lib/csat/series-model'
import { restoreOrderProgress } from '@/lib/csat/order-progress'
import { levelAudienceLabel } from '@vocaflow/library-pipeline/textbook-level-scale'
import {
  claudeAsk,
  claudeAskGate,
  contentsCommand,
  firstBlocked,
  judgeGates,
  pressPlan,
  renderCommand,
  type OrderView,
  type OrderVolume,
} from '@/lib/csat/order-model'

const STEPS = ['무엇을', '무엇으로', '규격', '발주'] as const

/** 명령 한 줄 + 복사. 공정 화면과 같은 모양이라 관리자가 다시 안 배운다. */
/** 복사 단추 — 명령 그대로 · Claude Code 지시문 둘이 같은 모양을 쓴다. */
export function CopyButton({
  text,
  label,
  children,
}: {
  text: string
  label: string
  children?: React.ReactNode
}) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(
          () => {
            setCopied(true)
            window.setTimeout(() => setCopied(false), 1600)
          },
          () => setCopied(false)
        )
      }}
      aria-label={label}
      className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-[var(--r-sm)] border border-[var(--bd)] px-2.5 font-display text-[12px] font-[700] text-[var(--t2)] transition-colors duration-[var(--dur-normal)] ease-[var(--ease)] hover:bg-[var(--bg2)] hover:text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] active:bg-[var(--bd)]"
    >
      {copied ? (
        <ClipboardCheck
          size={15}
          strokeWidth={1.75}
          className="text-[var(--success-ink)]"
          aria-hidden
        />
      ) : children ? null : (
        <Copy size={15} strokeWidth={1.75} aria-hidden />
      )}
      {copied && children ? '복사됨' : children}
    </button>
  )
}

function CommandRow({ cmd, why, claudeCode }: { cmd: string; why: string; claudeCode?: boolean }) {
  const [copied, setCopied] = useState(false)
  return (
    <li className="flex flex-col gap-1 border-t border-[var(--bd)] pt-2 first:border-0 first:pt-0">
      <div className="flex items-start gap-2">
        <code className="min-w-0 flex-1 break-all font-mono text-[11.5px] leading-relaxed text-[var(--t1)]">
          {cmd}
        </code>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(cmd).then(
              () => {
                setCopied(true)
                window.setTimeout(() => setCopied(false), 1600)
              },
              () => setCopied(false)
            )
          }}
          aria-label={`명령 복사: ${cmd}`}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--r-sm)] border border-[var(--bd)] text-[var(--t3)] transition-colors duration-[var(--dur-normal)] ease-[var(--ease)] hover:bg-[var(--bg2)] hover:text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] active:bg-[var(--bd)]"
        >
          {copied ? (
            <ClipboardCheck
              size={15}
              strokeWidth={1.75}
              className="text-[var(--memory-stable)]"
              aria-hidden
            />
          ) : (
            <Copy size={15} strokeWidth={1.75} aria-hidden />
          )}
        </button>
        {/* 터미널을 안 여는 사람의 길 — 이 줄을 Claude Code 에 맡기는 지시문. */}
        {claudeCode ? null : (
          <CopyButton text={claudeAsk(cmd, why)} label={`Claude 에게 맡기는 지시문 복사: ${cmd}`}>
            <Bot size={14} strokeWidth={1.9} aria-hidden />
            Claude 에게 맡기기
          </CopyButton>
        )}
      </div>
      <p className="break-keep font-body text-[11.5px] leading-snug text-[var(--t3)]">
        {claudeCode ? (
          <span className="mr-1 inline-flex items-center gap-0.5 rounded bg-[color-mix(in_srgb,var(--p)_12%,transparent)] px-1 py-0.5 text-[10px] font-[600] text-[var(--p)]">
            <Sparkles size={10} strokeWidth={2} aria-hidden />
            Claude Code
          </span>
        ) : null}
        {why}
      </p>
    </li>
  )
}

/** 표지 미니어처 — 조판기와 **같은 함수**를 쓴다. 다른 그림을 쓰면 매대와 책이 달라진다. */
function Cover({ v, width = 40 }: { v: OrderVolume; width?: number }) {
  const short = v.short ?? v.brand.split(' ').slice(-1)[0] ?? v.brand
  return (
    <span
      aria-hidden
      className="shrink-0"
      style={{ width, display: 'inline-block' }}
      dangerouslySetInnerHTML={{
        __html: coverSvg(
          {
            brand: short,
            accent: v.accent,
            step: v.step,
            totalSteps: v.totalSteps,
            // 고르기 화면의 표지는 통일 수준 표기를 싣는다 — 옛 학령 라벨을 섞지 않는다.
            schoolBand: v.levelLabel,
            pending: !v.published,
          },
          width
        ),
      }}
    />
  )
}

// `guide` = 「어떤 교재를 만드나요?」 — 페이지가 넘긴다. 그 부품이 이 파일의 `CopyButton` 을 쓰므로
// 여기서 import 하면 순환이다. (⚠️ 이 설명을 prop 타입의 중괄호 바로 안에 JSDoc 블록으로 적으면
// 제목 회귀의 JSX 주석 걷어내기가 그 뒤 50줄을 삼킨다 — 실측 2026-09-24.)
type WizardProps = OrderView & { guide?: React.ReactNode }

export function OrderWizard({
  volumes,
  evidence,
  itemsPerVolume,
  unitsPerBook,
  itemsPerUnit,
  unitsRange,
  inventoryAt,
  loadError,
  guide,
}: WizardProps) {
  const search = useSearchParams() ?? new URLSearchParams()
  const selectedVolume = volumes.find(
    (v) => v.seriesId === search.get('series') && String(v.step) === search.get('band')
  )
  const [pick, setPick] = useState<string | null>(() =>
    selectedVolume ? selectedVolume.seriesId + '|' + selectedVolume.step : null
  )
  useEffect(() => {
    setPick(selectedVolume ? selectedVolume.seriesId + '|' + selectedVolume.step : null)
  }, [selectedVolume])
  function chooseVolume(v: OrderVolume) {
    const url = new URL(window.location.href)
    url.searchParams.set('series', v.seriesId)
    url.searchParams.set('band', String(v.step))
    updateAdminUrl(url)
    setPick(v.seriesId + '|' + v.step)
  }
  const progress = restoreOrderProgress(search, { min: unitsRange.min, max: unitsRange.max, defaultUnits: unitsPerBook })
  const [at, setAtState] = useState(selectedVolume ? progress.at : 0)
  // ③ 규격의 단원 수 — 기본은 시중 실측 중앙값. 2026-09-24 전에는 이 값을 고를 수 없어서
  //   「왜 고정인가」가 됐다(조판기 `--units` 는 처음부터 받았다). 문제 수는 따라 바뀐다.
  const [units, setUnitsState] = useState(progress.units)
  useEffect(() => {
    setAtState(selectedVolume ? progress.at : 0)
    setUnitsState(progress.units)
  }, [progress.at, progress.units, selectedVolume])
  function setAt(next: number) {
    const url = new URL(window.location.href)
    url.searchParams.set('wizard_step', String(next))
    updateAdminUrl(url)
    setAtState(next)
  }
  function setUnits(next: number) {
    const url = new URL(window.location.href)
    url.searchParams.set('units', String(next))
    updateAdminUrl(url)
    setUnitsState(next)
  }
  const itemsNeeded = units * itemsPerUnit

  const chosen = volumes.find((v) => `${v.seriesId}|${v.step}` === pick) ?? null
  const gates = useMemo(
    () => (chosen ? judgeGates(chosen, itemsNeeded, units) : []),
    [chosen, itemsNeeded, units]
  )
  const blocked = firstBlocked(gates)

  const series = useMemo(() => {
    const seen = new Map<string, OrderVolume[]>()
    for (const v of volumes) {
      const list = seen.get(v.seriesId) ?? []
      list.push(v)
      seen.set(v.seriesId, list)
    }
    // 구간 → 브랜드 → 시리즈(2026-12-05). 31줄을 평평하게 깔면 못 고른다.
    return groupByBrand([...seen.entries()], ([, list]) => list[0]!.brandId)
  }, [volumes])

  return (
    <div className="flex flex-col gap-4">
      <StepHeader step={stepByKey('order')} help={<AdminScreenHelp screen="csat-new" />} />
      {guide}
      <a
        href="/admin/csat/new/fast"
        className="inline-flex min-h-[44px] items-center self-start rounded-[var(--r-md)] border border-[var(--bd)] px-3 py-2 font-body text-[13px] text-[var(--t1)] hover:bg-[var(--bg2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]"
      >
        빠른 학습지 — 기존 제작 팩 하나를 고쳐 문제지 · 해설지로
      </a>

      <div id="wizard" className="flex scroll-mt-20 flex-col gap-0.5">
        <h2 className="font-display text-[16px] font-[800] text-[var(--t1)]">한 권 고르기</h2>
        <p className="break-keep font-body text-[13px] text-[var(--t2)]">
          A · B 갈래는 여기서 해요. 구간 → 브랜드 → 시리즈에서 권 칸을 누르면 네 걸음이 이어져요.
        </p>
      </div>

      {loadError ? (
        <p
          role="alert"
          className="rounded-[var(--r-md)] border border-[var(--memory-risk)] bg-[var(--bg)] p-3 font-body text-[13px] text-[var(--memory-risk)]"
        >
          {loadError}
        </p>
      ) : null}

      {/* ── 걸음 표시 ── 지난 걸음으로만 돌아갈 수 있다. 아직 안 고른 앞 걸음은 누를 게 없다. */}
      <ol className="flex flex-wrap items-stretch gap-1.5" aria-label="진행 단계">
        {STEPS.map((label, i) => {
          const reachable = i === 0 || (chosen != null && i <= Math.max(at, 1))
          const here = i === at
          return (
            <li key={label} className="min-w-0 flex-1">
              <button
                type="button"
                disabled={!reachable}
                onClick={() => setAt(i)}
                aria-current={here ? 'step' : undefined}
                className={`flex min-h-[44px] w-full items-center gap-2 rounded-[var(--r-md)] border px-2.5 py-2 text-left font-display text-[12.5px] transition-all duration-[var(--dur-normal)] ease-[var(--ease)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] ${
                  here
                    ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_8%,transparent)] font-[700] text-[var(--t1)]'
                    : reachable
                      ? 'border-[var(--bd)] bg-[var(--bg)] font-[500] text-[var(--t2)] hover:bg-[var(--bg2)]'
                      : 'cursor-not-allowed border-dashed border-[var(--bd)] bg-transparent font-[500] text-[var(--t3)]'
                }`}
              >
                <span className="font-mono text-[11px] tabular-nums text-[var(--t3)]">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate">{label}</span>
              </button>
            </li>
          )
        })}
      </ol>

      {/* ── ① 무엇을 만드나 ── */}
      {at === 0 ? (
        <section aria-label="권 고르기" className="flex flex-col gap-4">
          {series.map((g) => (
            <section key={g.level} aria-label={g.level} className="flex flex-col gap-2">
              <h3 className="border-b border-[var(--bd)] pb-1 font-display text-[14px] font-[800] text-[var(--t1)]">
                {g.level}
              </h3>
              {g.brands.map((b) => {
                // 열 = V 단(REVIEW-1 B) — 권 번호는 시리즈마다 따로 세서 열이 될 수 없다.
                const cols = levelColumns(b.items.flatMap(([, l]) => l.map((v) => v.vLevels)))
                const tpl = {
                  gridTemplateColumns: `repeat(${Math.max(1, cols.length)}, minmax(104px,1fr))`,
                }
                return (
                  <div key={b.brand.id} className="flex flex-col gap-2 pl-1">
                    <h4 className="flex flex-wrap items-baseline gap-x-2 break-keep font-display text-[13px] font-[700] text-[var(--t1)]">
                      {b.brand.name}
                      <span className="font-body text-[11.5px] font-[400] text-[var(--t2)]">
                        {b.brand.nameKo}
                      </span>
                    </h4>
                    {b.items.map(([id, list]) => {
                      const head = list[0]!
                      return (
                        <div
                          key={id}
                          className="flex flex-col gap-2 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] p-3"
                        >
                          <div className="flex items-center gap-2.5">
                            <Cover v={head} />
                            <div className="min-w-0">
                              <h5 className="font-display text-[14px] font-[700] text-[var(--t1)]">
                                {head.brand}
                              </h5>
                              <p className="font-mono text-[11px] tabular-nums text-[var(--t3)]">
                                {list.filter((v) => v.published).length}/{list.length} 권 냈음
                              </p>
                            </div>
                          </div>
                          <div className="overflow-x-auto">
                            <div role="row" className="grid min-w-fit gap-1.5" style={tpl}>
                              {cols.map((c) => {
                                const here = list.filter((v) => v.vLevels.includes(c))
                                return (
                                  <div key={c} role="cell" className="flex flex-col gap-1">
                                    <span className="break-keep font-body text-[10px] leading-tight text-[var(--t3)]">
                                      {levelAudienceLabel([c])}
                                    </span>
                                    {here.length === 0 ? (
                                      <span
                                        aria-hidden
                                        className="min-h-[44px] rounded-[var(--r-sm)] border border-dashed border-[var(--bd)]"
                                      />
                                    ) : null}
                                    {here.map((v) => {
                                      const key = `${v.seriesId}|${v.step}`
                                      const ready = v.items != null && v.items >= itemsPerVolume
                                      return (
                                        <button
                                          key={key}
                                          type="button"
                                          onClick={() => {
                                            chooseVolume(v)
                                            setAt(1)
                                          }}
                                          className={`flex min-h-[44px] flex-col justify-center rounded-[var(--r-sm)] border px-2.5 py-1.5 text-left transition-all duration-[var(--dur-normal)] ease-[var(--ease)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] ${
                                            pick === key
                                              ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_8%,transparent)]'
                                              : 'border-[var(--bd)] bg-[var(--bg2)] hover:bg-[var(--bg3)]'
                                          }`}
                                        >
                                          <span className="font-display text-[12.5px] font-[600] text-[var(--t1)]">
                                            {`${v.step}권 · ${v.role}`}
                                          </span>
                                          <span className="font-mono text-[11px] tabular-nums text-[var(--t3)]">
                                            {v.published
                                              ? '냈음'
                                              : v.items == null
                                                ? '못 잼'
                                                : `${v.items.toLocaleString()}/${itemsPerVolume}`}
                                            <span
                                              aria-hidden
                                              className="ml-1"
                                              style={{
                                                color:
                                                  v.published || ready
                                                    ? 'var(--memory-stable)'
                                                    : 'var(--memory-shaky)',
                                              }}
                                            >
                                              {v.published ? '●' : ready ? '○' : '◔'}
                                            </span>
                                          </span>
                                        </button>
                                      )
                                    })}
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )
              })}
            </section>
          ))}
        </section>
      ) : null}

      {/* ── ② 무엇으로 만드나 ── */}
      {at === 1 && chosen ? (
        <section
          aria-label="재료"
          className="flex flex-col gap-3 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] p-4"
        >
          <h3 className="font-display text-[14px] font-[700] text-[var(--t1)]">
            {chosen.title}
            <span className="ml-2 font-body text-[12px] font-[400] text-[var(--t3)]">
              {`${chosen.levelLabel} · ${chosen.role}`}
            </span>
          </h3>
          <p className="break-keep font-body text-[12px] leading-snug text-[var(--t2)]">
            {chosen.recipe}
          </p>

          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[var(--bd)]">
                <th className="pb-1 font-display text-[11px] font-[600] text-[var(--t3)]">유형</th>
                <th className="pb-1 text-right font-display text-[11px] font-[600] text-[var(--t3)]">
                  재고 · 해설
                </th>
                <th className="pb-1 pl-2 font-display text-[11px] font-[600] text-[var(--t3)]">
                  근거
                </th>
              </tr>
            </thead>
            <tbody>
              {chosen.types.map((t) => (
                <tr key={t.type} className="border-b border-[var(--bd)] last:border-0">
                  <td className="py-1.5 font-display text-[12.5px] text-[var(--t1)]">{t.label}</td>
                  <td className="py-1.5 text-right font-mono text-[12px] tabular-nums text-[var(--t2)]">
                    {t.items == null ? '못 잼' : t.items.toLocaleString()}
                    <span className="text-[var(--t3)]">
                      {' · '}
                      {t.explained == null ? '?' : t.explained.toLocaleString()}
                    </span>
                  </td>
                  <td className="break-keep py-1.5 pl-2 font-body text-[11.5px] text-[var(--t2)]">
                    {t.csat.length ? (
                      t.csat.map((c) => (
                        <span key={c.id} className="mr-2 inline-block whitespace-nowrap">
                          {c.name}{' '}
                          <span className="font-mono text-[11px] tabular-nums text-[var(--t3)]">
                            기출 {c.items} · 분석 {c.analyses}
                          </span>
                          <span
                            aria-label={c.report ? '유형 리포트 발행됨' : '유형 리포트 없음'}
                            className="ml-0.5"
                            style={{
                              color: c.report ? 'var(--memory-stable)' : 'var(--memory-shaky)',
                            }}
                          >
                            {c.report ? '●' : '○'}
                          </span>
                        </span>
                      ))
                    ) : (
                      // 평가원에 대응 유형이 **없는** 축이다. 억지로 이어 붙이면 "기출 근거 있음"
                      // 이라는 거짓이 만들어진다 — 그 자리의 진짜 근거를 적는다.
                      <span className="text-[var(--t3)]">
                        평가원 대응 없음 — 시중 교재 코퍼스 {evidence.market.documents}종
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <p className="break-keep font-body text-[11.5px] leading-snug text-[var(--t3)]">
            <span className="text-[var(--t2)]">준비된 근거 · </span>
            수능 {evidence.exams.suneung} · 모의 {evidence.exams.mock} 회분 → 기출 문항{' '}
            {evidence.items.toLocaleString()} · 분석 {evidence.analyses.toLocaleString()} · 검토{' '}
            {evidence.reviews.toLocaleString()} · 유형 리포트 {evidence.typeReports}/
            {evidence.typeReportsTotal} · 시중 교재 {evidence.market.documents}종{' '}
            {evidence.market.itemsMeasured.toLocaleString()}문항(12축 지수{' '}
            {evidence.market.index.toFixed(3)})
            {inventoryAt ? ` · 재고 ${new Date(inventoryAt).toLocaleString('ko-KR')} 기준` : ''}
          </p>

          <button
            type="button"
            onClick={() => setAt(2)}
            className="min-h-[44px] w-fit rounded-[var(--r-md)] border border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_8%,transparent)] px-4 font-display text-[13px] font-[600] text-[var(--t1)] transition-colors duration-[var(--dur-normal)] ease-[var(--ease)] hover:bg-[color-mix(in_srgb,var(--p)_16%,transparent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
          >
            규격 보기
          </button>
        </section>
      ) : null}

      {/* ── ③ 규격 ── */}
      {at === 2 && chosen ? (
        <section
          aria-label="규격"
          className="flex flex-col gap-3 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] p-4"
        >
          <div className="flex items-start gap-3">
            <Cover v={chosen} width={64} />
            <dl className="grid min-w-0 flex-1 grid-cols-2 gap-x-3 gap-y-1.5">
              {[
                ['브랜드', chosen.brand],
                ['권 이름', chosen.title],
                ['수준', `${chosen.levelLabel} · ${chosen.role}`],
                ['권 (조판 --band)', `${chosen.step} / ${chosen.totalSteps}`],
                ['단원', `${units}단원`],
                ['문제', `${itemsNeeded}문제 (단원마다 ${itemsPerUnit})`],
              ].map(([k, val]) => (
                <div key={k} className="flex items-baseline justify-between gap-2">
                  <dt className="font-body text-[11.5px] text-[var(--t3)]">{k}</dt>
                  <dd className="truncate font-display text-[12.5px] font-[600] text-[var(--t1)]">
                    {val}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="font-display text-[12.5px] font-[700] text-[var(--t1)]">
              단원 수 고르기
            </legend>
            <p className="break-keep font-body text-[11.5px] text-[var(--t2)]">
              시중 교재 {unitsRange.min}~{unitsRange.max}단원 · 가운데 {unitsRange.median}. 단원이
              늘면 필요한 문제도 늘어요.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  [unitsRange.min, '가장 짧게'],
                  [unitsRange.p25, '짧게'],
                  [unitsRange.median, '보통(기본)'],
                  [unitsRange.p75, '길게'],
                ] as const
              ).map(([n, label]) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={units === n}
                  onClick={() => setUnits(n)}
                  className={`min-h-[44px] rounded-[var(--r-sm)] border px-3 font-display text-[12.5px] font-[600] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] ${
                    units === n
                      ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_10%,transparent)] text-[var(--t1)]'
                      : 'border-[var(--bd)] text-[var(--t2)] hover:bg-[var(--bg2)]'
                  }`}
                >
                  {n}단원 · {label}
                </button>
              ))}
              <label className="inline-flex min-h-[44px] items-center gap-1.5 font-body text-[12px] text-[var(--t2)]">
                직접
                <input
                  type="number"
                  min={unitsRange.min}
                  max={unitsRange.max}
                  value={units}
                  onChange={(e) => {
                    const n = Math.round(Number(e.target.value))
                    if (Number.isFinite(n))
                      setUnits(Math.min(unitsRange.max, Math.max(unitsRange.min, n)))
                  }}
                  className="min-h-[44px] w-20 rounded-[var(--r-sm)] border border-[var(--bd)] bg-[var(--bg)] px-2 font-mono text-[13px] text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]"
                />
                단원
              </label>
            </div>
          </fieldset>
          <p className="break-keep font-body text-[11.5px] leading-snug text-[var(--t3)]">
            브랜드 이름과 표지 색은 시리즈가 정해요 — 바꾸려면 위 「D. 새 브랜드 · 이름 바꾸기」.
            표지·색·서체는 조판기가 <code className="font-mono">coverSvg</code> 로 그리는 것과 같은
            값이다 — 이 그림이 곧 나올 책의 표지다.
          </p>
          <button
            type="button"
            onClick={() => setAt(3)}
            className="min-h-[44px] w-fit rounded-[var(--r-md)] border border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_8%,transparent)] px-4 font-display text-[13px] font-[600] text-[var(--t1)] transition-colors duration-[var(--dur-normal)] ease-[var(--ease)] hover:bg-[color-mix(in_srgb,var(--p)_16%,transparent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
          >
            발주 확인
          </button>
        </section>
      ) : null}

      {/* ── ④ 발주 ── */}
      {at === 3 && chosen ? (
        <section
          aria-label="발주"
          className="flex flex-col gap-3 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] p-4"
        >
          <ul className="flex flex-col gap-1.5">
            {gates.map((g) => (
              <li key={g.id} className="flex items-start gap-2">
                {g.pass ? (
                  <Check
                    size={14}
                    strokeWidth={2.25}
                    className="mt-0.5 shrink-0 text-[var(--memory-stable)]"
                    aria-hidden
                  />
                ) : (
                  <X
                    size={14}
                    strokeWidth={2.25}
                    className="mt-0.5 shrink-0 text-[var(--memory-shaky)]"
                    aria-hidden
                  />
                )}
                <span className="break-keep font-body text-[12.5px] leading-snug text-[var(--t1)]">
                  {g.question}
                  {g.why ? (
                    <span className="ml-1.5 font-mono text-[11.5px] text-[var(--memory-shaky)]">
                      {g.why}
                    </span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>

          {blocked ? (
            <>
              <p className="flex items-start gap-1.5 break-keep rounded-[var(--r-sm)] bg-[var(--bg2)] p-2 font-body text-[12px] leading-snug text-[var(--t2)]">
                <TriangleAlert
                  size={13}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-[var(--memory-shaky)]"
                  aria-hidden
                />
                먼저 「{blocked.question}」 를 채운다 — 뒤 관문이 더 나빠 보여도 여기부터 푼다.
              </p>
              <ul className="flex flex-col gap-2 rounded-[var(--r-sm)] bg-[var(--bg2)] p-2.5">
                {blocked.commands.map((c) => (
                  <CommandRow key={c.cmd} {...c} />
                ))}
              </ul>
              <CopyButton
                text={claudeAskGate(chosen.title, blocked.question, blocked.commands)}
                label="이 확인을 통째로 Claude 에게 맡기는 지시문 복사"
              >
                <Bot size={14} strokeWidth={1.9} aria-hidden />이 확인을 통째로 Claude 에게 맡기기
                (위 줄을 순서대로)
              </CopyButton>
            </>
          ) : (
            <>
              {/* 문구는 `pressPlan()` 이 정한다 — 이 갈래는 걸음 ④ 에서만 보여서 DOM 으로는
                  검증이 안 되기 때문이다(그 이유는 그 함수 머리말). */}
              <p className="break-keep font-body text-[12.5px] leading-snug text-[var(--memory-stable)]">
                {pressPlan(chosen, gates.length).note}
              </p>
              <ul className="flex flex-col gap-2 rounded-[var(--r-sm)] bg-[var(--bg2)] p-2.5">
                <CommandRow
                  cmd={renderCommand(chosen, units)}
                  why={`① 책으로 묶기 — ${pressPlan(chosen, gates.length).why}`}
                />
                <CommandRow
                  cmd={contentsCommand(chosen, units)}
                  why="② 목차 굽기 — 묶은 다음에 돌린다. 안 돌리면 학습자 상세 화면에 목차가 없다(DB 읽기만 · 스냅샷 파일 하나를 덮어쓴다)"
                />
              </ul>
              <p className="break-keep font-body text-[12px] leading-snug text-[var(--t2)]">
                다음: 「확인하기」에서 네 겹 확인 → 「책으로 내기」에서 「발행 승인」. 승인하지
                않으면 학습자에게 나가지 않아요.{' '}
                <a
                  href={withFactoryContext('/admin/csat/review', search)}
                  className="inline-flex min-h-[44px] items-center font-[700] text-[var(--p)] underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]"
                >
                  확인하기 열기
                </a>
                {' · '}
                <a
                  href={withFactoryContext('/admin/csat/press', search)}
                  className="inline-flex min-h-[44px] items-center font-[700] text-[var(--p)] underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]"
                >
                  책으로 내기 열기
                </a>
              </p>
            </>
          )}
        </section>
      ) : null}
    </div>
  )
}
