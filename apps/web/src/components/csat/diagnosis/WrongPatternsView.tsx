// apps/web/src/components/csat/diagnosis/WrongPatternsView.tsx
//
// B6 내 오답 패턴 화면 본문(CSAT_ANALYSIS_V2 · ⑥ 한 줄 해석 → 가장 큰 패턴 하나를 칸 그림으로 크게 → 아래) — 막대 셋(유형별 오답 수 · 근거 문장 못 짚은 비율 · 같은 계열 재선택) · 한 줄 해석 · 「이 패턴의 문항 다시 보기」.
// 막대마다 숫자와 글을 함께 적는다(색만으로 말하지 않는다). 계열 자료가 없으면 그 구역은 「자료 준비 중」.
// 막대 길이는 그 구역의 가장 큰 값 기준 비례(가장 큰 막대 = 가득). 상위 3 만 크게 · 나머지는 「나머지 n개」 로 접는다.
// 줄마다 단추를 되풀이하지 않는다 — 줄 자체가 그 패턴의 문항으로 가는 링크다.

import { RotateCcw } from 'lucide-react'
import Link from 'next/link'

import type { WrongPatterns } from '@/lib/csat/patterns/wrong-patterns'

const linkCls = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2'
const linkStyle: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 44, padding: '0 12px', borderRadius: 8, border: '1px solid var(--bd)', color: 'var(--t1)', textDecoration: 'none', fontSize: 14 }
const card: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 10, padding: 16, border: '1px solid var(--bd)', borderRadius: 12, background: 'var(--bg)' }
const h2: React.CSSProperties = { fontSize: 16, fontWeight: 600, color: 'var(--t1)', margin: 0 }
const sub: React.CSSProperties = { fontSize: 13, color: 'var(--t2)', margin: 0 }

function Bar({ label, value, max, text, testId, big = false }: { label: string; value: number; max: number; text: string; testId?: string; big?: boolean }) {
  const pct = max > 0 ? Math.max(4, Math.round((value / max) * 100)) : 0
  return (
    <div data-testid={testId} data-big={big ? '1' : undefined} style={{ display: 'grid', gridTemplateColumns: 'minmax(96px, 180px) 1fr minmax(72px, auto)', alignItems: 'center', gap: 12, width: '100%' }}>
      <span className="break-keep" style={{ fontSize: big ? 15 : 14, fontWeight: big ? 600 : 400, color: 'var(--t1)' }}>{label}</span>
      <span aria-hidden="true" style={{ height: big ? 14 : 8, borderRadius: 7, background: 'var(--bg3)', overflow: 'hidden' }}>
        <span style={{ display: 'block', height: '100%', width: `${pct}%`, background: big ? 'var(--p)' : 'var(--t3, var(--t2))' }} />
      </span>
      <span className="break-keep" style={{ fontSize: big ? 15 : 13, fontWeight: big ? 600 : 400, color: big ? 'var(--t1)' : 'var(--t2)', fontVariantNumeric: 'tabular-nums', textAlign: 'right' }}>{text}</span>
    </div>
  )
}

/** 줄 전체가 링크(단추 되풀이 없음) — 링크가 없으면 막대만 */
function Row({ href, children, aria }: { href?: string; children: React.ReactNode; aria: string }) {
  if (!href) return <div style={{ minHeight: 44, display: 'flex', alignItems: 'center' }}>{children}</div>
  return (
    <Link href={href} aria-label={aria} className={linkCls} style={{ display: 'flex', alignItems: 'center', minHeight: 44, padding: '0 4px', borderRadius: 8, color: 'inherit', textDecoration: 'none' }}>
      {children}
    </Link>
  )
}

/** 상위 3 은 크게, 나머지는 접음 */
function Ranked<T>({ rows, render, restLabel }: { rows: readonly T[]; render: (row: T, big: boolean) => React.ReactNode; restLabel: string }) {
  const top = rows.slice(0, 3)
  const rest = rows.slice(3)
  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>{top.map((r) => render(r, true))}</div>
      {rest.length > 0 && (
        <details>
          <summary className={linkCls} style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, cursor: 'pointer', color: 'var(--t2)', fontSize: 14 }}>{restLabel} {rest.length}개 더 보기</summary>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>{rest.map((r) => render(r, false))}</div>
        </details>
      )}
    </>
  )
}

function Again({ href, count }: { href: string; count?: number }) {
  return (
    <Link href={href} className={linkCls} style={linkStyle}>
      <RotateCcw size={14} aria-hidden="true" />이 패턴의 문항 다시 보기{count !== undefined ? ` (${count})` : ''}
    </Link>
  )
}

/** ⑥ 가장 큰 패턴 하나를 크게 — 그 유형이 전체 오답에서 차지하는 몫을 칸 그림으로(칸 하나 = 오답 하나, 최대 20칸) */
function TopPattern({ name, wrong, total, href }: { name: string; wrong: number; total: number; href?: string }) {
  const cells = Math.min(total, 20)
  const filled = total > 0 ? Math.max(1, Math.round((wrong / total) * cells)) : 0
  return (
    <section aria-labelledby="pt-top" data-testid="pattern-top" style={{ ...card, gap: 12, padding: 20 }}>
      <h2 id="pt-top" style={{ ...h2, fontSize: 15, color: 'var(--t2)', fontWeight: 500 }}>가장 많이 틀린 유형</h2>
      <p style={{ margin: 0, display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 28, fontWeight: 700, color: 'var(--t1)' }}>{name}</span>
        <span style={{ fontSize: 16, color: 'var(--t1)', fontVariantNumeric: 'tabular-nums' }}>틀린 {total}문항 중 {wrong}문항</span>
      </p>
      <div aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: `repeat(${cells}, minmax(0, 28px))`, gap: 4 }}>
        {Array.from({ length: cells }, (_, i) => (
          <span key={i} style={{ height: 28, borderRadius: 4, background: i < filled ? 'var(--p)' : 'var(--bg3)' }} />
        ))}
      </div>
      {href && <span><Again href={href} count={wrong} /></span>}
    </section>
  )
}

export function WrongPatternsView({ patterns, typeName, familyName, judgmentsReadable = true }: { patterns: WrongPatterns; typeName: (t: string) => string; familyName: (f: string) => string; judgmentsReadable?: boolean }) {
  const { types, evidence, families } = patterns
  const typeMax = types[0]?.wrong ?? 0
  const typeTotal = types.reduce((n, t) => n + t.wrong, 0)
  const top = types[0]
  return (
    <div className="break-keep" data-testid="wrong-patterns" style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 880 }}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: 'var(--t1)', margin: 0 }}>내 오답 패턴</h1>
        <p data-testid="pattern-summary" style={{ fontSize: 15, color: 'var(--t1)', margin: 0 }}>{patterns.summary}</p>
      </header>

      {top && <TopPattern name={typeName(top.typeId)} wrong={top.wrong} total={typeTotal} href={top.href} />}

      <section aria-labelledby="pt-types" style={card}>
        <h2 id="pt-types" style={h2}>유형별 오답 수</h2>
        {types.length === 0 ? (
          <p style={sub}>아직 틀린 문항이 없어요.</p>
        ) : (
          <Ranked rows={types} restLabel="나머지 유형" render={(t, big) => (
            <Row key={t.typeId} href={t.href} aria={`${typeName(t.typeId)} 오답 ${t.wrong}개 — 이 유형의 문항 다시 보기`}>
              <Bar label={typeName(t.typeId)} value={t.wrong} max={typeMax} text={`${t.wrong}개`} testId="type-bar" big={big} />
            </Row>
          )} />
        )}
      </section>

      <section aria-labelledby="pt-evidence" style={card}>
        <h2 id="pt-evidence" style={h2}>정답 근거 문장을 못 짚은 비율</h2>
        {!judgmentsReadable ? (
          <p role="status" style={sub}>판단 기록을 지금 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>
        ) : evidence.rate === null ? (
          <p data-testid="evidence-empty" style={sub}>
            {evidence.unpicked > 0
              ? `판단한 ${evidence.unpicked}문항 모두 근거 문장을 고르지 않고 답만 냈어요. 다음 판단에서 답을 정한 문장 하나를 지문 위에서 고르면 여기에 쌓여요.`
              : '근거 문장을 짚어 판단한 문항이 아직 없어요. 문항에서 근거 문장을 짚고 답을 고르면 여기에 쌓여요.'}
          </p>
        ) : (
          <>
            <Bar label="못 짚음" value={evidence.missed} max={evidence.judged} text={`${evidence.judged}문항 중 ${evidence.missed}문항 · ${Math.round(evidence.rate * 100)}%`} testId="evidence-bar" big />
            {evidence.unpicked > 0 && <p style={sub}>근거 문장을 고르지 않은 판단 {evidence.unpicked}문항은 세지 않았어요.</p>}
            {evidence.items[0] && <span><Again href={evidence.items[0].href} count={evidence.items.length} /></span>}
          </>
        )}
      </section>

      <section aria-labelledby="pt-family" style={card}>
        <h2 id="pt-family" style={h2}>같은 계열 오답을 다시 고른 횟수</h2>
        {families === null ? (
          <p role="status" data-testid="family-preparing" style={sub}>자료 준비 중이에요 — 오답 선지의 계열이 검수되면 여기에 막대가 생겨요.</p>
        ) : (
          <>
            <Ranked rows={families} restLabel="나머지 계열" render={(f, big) => (
              <Row key={f.family} href={f.items[0]?.href} aria={`${familyName(f.family)} ${f.wrong}번 고름 — 이 계열의 문항 다시 보기`}>
                <Bar label={familyName(f.family)} value={f.wrong} max={families[0].wrong} text={`${f.wrong}번 고름 · 다시 ${f.repeats}번`} testId="family-bar" big={big} />
              </Row>
            )} />
          </>
        )}
      </section>
    </div>
  )
}
