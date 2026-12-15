// apps/web/src/app/admin/play/guide/ConfirmRecords.tsx
// 확인·검수 기록(지시 차례 2 P1) — 쪽 주석 확정·독립 확인(page_notes.confirmations)·이끎 검수·꾸러미 핵심 검수
// (bundle_core.reviews)를 한 표로. AI 기록(ai_review)과 사람 기록을 글로 구분한다 — AI 기록은 운영 관문의 사람 자리로 세지 않는다.
import type { PlayGuidePack } from '@/lib/play-factory/guide-pack'
import { confirmRecords, type ConfirmRecord } from '@/lib/play-factory/dev-release-action'

const SOURCE: Record<ConfirmRecord['source'], string> = { page_notes: '쪽 주석 첫 확정', page_notes_confirmation: '쪽 주석 독립 확인', guide_review: '이끎 검수', bundle_core_review: '꾸러미 핵심 검수' }
const VERDICT: Record<string, string> = { confirmed: '확인', rejected: '거부', approved: '승인', changes_requested: '고침 요청' }
const ROLE: Record<string, string> = { english: '영어', fact: '사실', tone_safety: '말투·안전' }

export function ConfirmRecords({ guide, elements }: { guide: PlayGuidePack; elements?: unknown }) {
  const rows = confirmRecords(guide, elements)
  const ai = rows.filter((r) => r.kind === 'ai_review').length
  return (
    <section aria-label="확인·검수 기록" className="space-y-1">
      <h5 className="font-semibold">확인·검수 기록 {rows.length}건 — AI {ai} · 사람 {rows.length - ai}</h5>
      {rows.length === 0 ? <p className="text-[var(--t2)]">기록이 없습니다.</p> : (
        <ul className="space-y-1">
          {rows.map((r, i) => (
            <li key={i} className="rounded border border-[var(--bd)] px-2 py-1">
              <strong>{r.kind === 'ai_review' ? `AI 기록(ai_review · ${r.ai_model ?? '모델 미상'})` : '사람 기록'}</strong>
              {' · '}{SOURCE[r.source]}{r.role ? ` · ${ROLE[r.role] ?? r.role}` : ''} · {VERDICT[r.verdict] ?? r.verdict} · <code>{r.actor.slice(0, 24)}</code>{r.at ? ` · ${r.at.slice(0, 16).replace('T', ' ')}` : ''}
              {r.kind === 'ai_review' ? ' — 운영 관문의 사람 확정·검수로 세지 않음' : ''}
              {r.note ? <span className="block text-[var(--t2)]">{r.note}</span> : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
