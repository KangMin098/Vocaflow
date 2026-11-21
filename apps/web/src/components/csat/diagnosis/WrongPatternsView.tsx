// apps/web/src/components/csat/diagnosis/WrongPatternsView.tsx
//
// B6 내 오답 패턴 화면 본문(CSAT_ANALYSIS_V2) — 막대 셋(유형별 오답 수 · 근거 문장 못 짚은 비율 · 같은 계열 재선택) · 한 줄 해석 · 「이 패턴의 문항 다시 보기」.
// 막대마다 숫자와 글을 함께 적는다(색만으로 말하지 않는다). 계열 자료가 없으면 그 구역은 「자료 준비 중」.

import { RotateCcw } from 'lucide-react'
import Link from 'next/link'

import type { WrongPatterns } from '@/lib/csat/patterns/wrong-patterns'

const linkCls = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2'
const linkStyle: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 44, padding: '0 12px', borderRadius: 8, border: '1px solid var(--bd)', color: 'var(--t1)', textDecoration: 'none', fontSize: 14 }
const card: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 10, padding: 16, border: '1px solid var(--bd)', borderRadius: 12, background: 'var(--bg)' }
const h2: React.CSSProperties = { fontSize: 16, fontWeight: 600, color: 'var(--t1)', margin: 0 }
const sub: React.CSSProperties = { fontSize: 13, color: 'var(--t2)', margin: 0 }

function Bar({ label, value, max, text, testId }: { label: string; value: number; max: number; text: string; testId?: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0
  return (
    <div data-testid={testId} style={{ display: 'grid', gridTemplateColumns: 'minmax(96px, 160px) 1fr auto', alignItems: 'center', gap: 10 }}>
      <span className="break-keep" style={{ fontSize: 14, color: 'var(--t1)' }}>{label}</span>
      <span aria-hidden="true" style={{ height: 10, borderRadius: 5, background: 'var(--bg3)', overflow: 'hidden' }}>
        <span style={{ display: 'block', height: '100%', width: `${pct}%`, background: 'var(--p)' }} />
      </span>
      <span className="break-keep" style={{ fontSize: 13, color: 'var(--t2)', fontVariantNumeric: 'tabular-nums' }}>{text}</span>
    </div>
  )
}

function Again({ href, count }: { href: string; count?: number }) {
  return (
    <Link href={href} className={linkCls} style={linkStyle}>
      <RotateCcw size={14} aria-hidden="true" />이 패턴의 문항 다시 보기{count !== undefined ? ` (${count})` : ''}
    </Link>
  )
}

export function WrongPatternsView({ patterns, typeName, familyName, judgmentsReadable = true }: { patterns: WrongPatterns; typeName: (t: string) => string; familyName: (f: string) => string; judgmentsReadable?: boolean }) {
  const { types, evidence, families } = patterns
  const typeMax = types[0]?.wrong ?? 0
  return (
    <div className="break-keep" data-testid="wrong-patterns" style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 880 }}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: 'var(--t1)', margin: 0 }}>내 오답 패턴</h1>
        <p data-testid="pattern-summary" style={{ fontSize: 15, color: 'var(--t1)', margin: 0 }}>{patterns.summary}</p>
      </header>

      <section aria-labelledby="pt-types" style={card}>
        <h2 id="pt-types" style={h2}>유형별 오답 수</h2>
        <p style={sub}>시험 기록과 처음 판단에서 틀린 문항을 유형마다 한 번씩 셌어요.</p>
        {types.length === 0 ? (
          <p style={sub}>아직 틀린 문항이 없어요.</p>
        ) : (
          types.slice(0, 8).map((t) => (
            <div key={t.typeId} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <Bar label={typeName(t.typeId)} value={t.wrong} max={typeMax} text={`${t.wrong}개`} testId="type-bar" />
              <span><Again href={t.href} count={t.wrong} /></span>
            </div>
          ))
        )}
      </section>

      <section aria-labelledby="pt-evidence" style={card}>
        <h2 id="pt-evidence" style={h2}>정답 근거 문장을 못 짚은 비율</h2>
        {!judgmentsReadable ? (
          <p role="status" style={sub}>판단 기록을 지금 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>
        ) : evidence.rate === null ? (
          <p style={sub}>근거 문장을 짚어 판단한 문항이 아직 없어요. 문항에서 근거 문장을 짚고 답을 고르면 여기에 쌓여요.</p>
        ) : (
          <>
            <Bar label="못 짚음" value={evidence.missed} max={evidence.judged} text={`${evidence.judged}문항 중 ${evidence.missed}문항 · ${Math.round(evidence.rate * 100)}%`} testId="evidence-bar" />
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
            <p style={sub}>검수된 함정 계열이 붙은 오답만 셌어요. 두 번째부터가 「다시 고른」 횟수예요.</p>
            {families.slice(0, 6).map((f) => (
              <div key={f.family} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <Bar label={familyName(f.family)} value={f.wrong} max={families[0].wrong} text={`${f.wrong}번 고름 · 다시 ${f.repeats}번`} testId="family-bar" />
                {f.items[0] && <span><Again href={f.items[0].href} count={f.items.length} /></span>}
              </div>
            ))}
          </>
        )}
      </section>
    </div>
  )
}
