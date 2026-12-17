// apps/web/src/components/kids/guide/GuardianGuideToday.tsx
'use client'
// 보호자 「오늘」 맨 위 — 아이가 오늘 이끎 책에서 한 생각 한 줄 + 돌려주기 셋(고정 보기, 자유 글 없음) + 이번 주의 순간 + 이끄는 이 기본값.
// 기록이 없으면 아무것도 그리지 않는다(부모가 안 봐도 아이 진행·보상은 같다).
import { useEffect, useState } from 'react'
import { Heart, Mic, CalendarDays } from 'lucide-react'
import './guide-moments.css'
import { GuardianExploreCard, type ExploreGuardianView } from './GuardianExploreCard'

export interface GuardianGuideLineView { bookId: string; readAt: string; line: string; replies: string[]; materialsKo: string | null; reply: string | null; met?: { word: string; layer: 'curriculum' | 'story' }[] }
export interface GuardianGuideActions {
  lines: () => Promise<{ today: GuardianGuideLineView[]; week: GuardianGuideLineView[]; exploration?: ExploreGuardianView }>
  reply: (bookId: string, readAt: string, choice: number) => Promise<{ reply: string }>
}

export const LEAD_DEFAULT_KEY = (childId: string) => `everyen-play-guide-lead:${childId}`
const LEADS = [{ value: 'adult_korean', label: '어른(한국어 안내)' }, { value: 'adult_english', label: '어른(영어만)' }, { value: 'pip', label: '핍이 이끌기' }] as const

function LineCard({ item, onReply }: { item: GuardianGuideLineView; onReply: (choice: number) => Promise<void> }) {
  const [picked, setPicked] = useState<string | null>(item.reply)
  const [busy, setBusy] = useState(false)
  return <article className="guide-guardian-line">
    <p className="guide-guardian-text break-keep">{item.line}</p>
    {!!item.met?.length && <p className="guide-guardian-met break-keep">책 앞에서 만난 낱말: {item.met.map((m, i) => <span key={m.word}>{i ? ' · ' : ''}<span lang="en">{m.word}</span>({m.layer === 'curriculum' ? '교육과정' : '이야기 낱말'})</span>)}</p>}
    {item.materialsKo && <p className="guide-guardian-materials break-keep">같이 해 보기 준비물: {item.materialsKo}</p>}
    <div className="guide-guardian-replies" role="group" aria-label="아이에게 돌려주기">
      {item.replies.map((text, i) => <button key={text} type="button" className="guide-guardian-reply break-keep" aria-pressed={picked === text} disabled={busy}
        onClick={async () => { setBusy(true); try { await onReply(i); setPicked(text) } catch { /* 그대로 두고 다시 고르게 */ } finally { setBusy(false) } }}>
        <Heart size={18} aria-hidden /> {text}</button>)}
    </div>
    {picked && <p className="guide-guardian-sent break-keep" role="status">아이 우편함에 「{picked}」가 갔어요.</p>}
    {picked && <button type="button" className="guide-guardian-reply break-keep" onClick={() => document.getElementById('play-praise-voice')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}><Mic size={18} aria-hidden /> 목소리로도 칭찬하기</button>}
  </article>
}

export function GuardianGuideToday({ childId, actions }: { childId: string; actions: GuardianGuideActions }) {
  const [data, setData] = useState<Awaited<ReturnType<GuardianGuideActions['lines']>> | null>(null)
  const [lead, setLead] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    void actions.lines().then(found => { if (live) setData(found) }).catch(() => undefined)
    try { setLead(localStorage.getItem(LEAD_DEFAULT_KEY(childId))) } catch { /* 기기 저장 불가 */ }
    return () => { live = false }
  }, [actions, childId])
  const chooseLead = (value: string) => { setLead(value); try { localStorage.setItem(LEAD_DEFAULT_KEY(childId), value) } catch { /* 기기 저장 불가 */ } }
  const today = data?.today ?? []
  const weekOnly = (data?.week ?? []).filter(item => !today.some(t => t.bookId === item.bookId && t.readAt === item.readAt))
  return <section className="guide-guardian" aria-label="오늘 책에서 한 생각">
    <GuardianExploreCard unit={data?.exploration ?? null} />
    {today.map(item => <LineCard key={`${item.bookId}-${item.readAt}`} item={item} onReply={async i => { await actions.reply(item.bookId, item.readAt, i) }} />)}
    {weekOnly.length > 0 && <div className="guide-guardian-week">
      <h4 className="break-keep"><CalendarDays size={18} aria-hidden /> 이번 주의 순간</h4>
      <ul>{weekOnly.map(item => <li key={`${item.bookId}-${item.readAt}`} className="break-keep">{item.line}</li>)}</ul>
    </div>}
    <div className="guide-guardian-lead" role="radiogroup" aria-label="책을 누구랑 시작할지 기본값">
      <span className="break-keep">책 시작 기본값</span>
      {LEADS.map(option => <button key={option.value} type="button" role="radio" aria-checked={lead === option.value} className="guide-guardian-lead-option break-keep" onClick={() => chooseLead(option.value)}>{option.label}</button>)}
    </div>
  </section>
}
