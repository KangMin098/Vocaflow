// apps/web/src/app/admin/play/review-sheet/ReviewSheetCard.tsx
// 검수 한 장 카드 하나 — 근거 쪽 · AI 검수가 짚은 곳 · 들을 소리 셋. 표시만.

import { SHEET_SOUND_KO, type ReviewSheet } from '@/lib/play-factory/review-sheet'

const ROLE_KO: Record<string, string> = { english: '영어', fact: '사실', tone_safety: '말투·안전' }
const CONFIRMED_KO = { human: '사람 확정', ai_review: 'AI 확정만', none: '미확정' } as const

export function ReviewSheetCard({ s }: { s: ReviewSheet }) {
  const e = s.evidence
  return (
    <article aria-labelledby={`sheet-${s.bundleId}`} className="rounded-xl border border-[var(--bd)] p-4 break-keep">
      <h2 id={`sheet-${s.bundleId}`} className="mb-3 font-display text-[16px] font-[600]">{s.title || s.bookId} <span className="text-[12px] font-normal text-[var(--t2)]">개정 {s.revision}</span></h2>
      <div className="grid gap-4 md:grid-cols-[220px_1fr_1fr]">
        <section aria-label="근거 쪽">
          <h3 className="mb-1 text-[13px] font-[600]">근거 쪽 {e.page ?? '—'}</h3>
          {e.image ? <img src={e.image} alt={`근거 쪽 ${e.page} 그림`} className="w-full rounded-lg border border-[var(--bd)]" loading="lazy" /> : <p className="text-[13px] text-[var(--t2)]">그림 없음</p>}
          <p className="mt-1 text-[13px]">주석 {e.noteCount}개 · {CONFIRMED_KO[e.confirmed]} · AI 확인 {e.aiConfirmations}{e.rejections ? ` · 거부 ${e.rejections}` : ''}</p>
        </section>
        <section aria-label="AI 검수가 짚은 곳">
          <h3 className="mb-1 text-[13px] font-[600]">AI 검수가 짚은 곳 {s.flags.length + s.noteRecords.length}</h3>
          {s.flags.length + s.noteRecords.length === 0 ? <p className="text-[13px] text-[var(--t2)]">짚은 곳 없음</p> : (
            <ul className="space-y-1 text-[13px]">
              {s.flags.map((f, i) => (
                <li key={`f${i}`}>
                  <strong>{ROLE_KO[f.role] ?? f.role}</strong> {f.decision === 'approved' ? '승인' : '고침 요청'}{f.current ? '' : ' (옛 개정)'}
                  {f.changed?.length ? <> · 고친 칸 {f.changed.join(', ')}</> : null}
                  {f.note ? <> — {f.note}</> : null}
                </li>
              ))}
              {s.noteRecords.map((r, i) => <li key={`n${i}`}><strong>쪽 주석</strong> {r.verdict === 'rejected' ? '거부' : '확인'}{r.ai_model ? ` (${r.ai_model})` : ''}{r.note ? <> — {r.note}</> : null}</li>)}
            </ul>
          )}
        </section>
        <section aria-label="들을 소리">
          <h3 className="mb-1 text-[13px] font-[600]">들을 소리 셋</h3>
          <ul className="space-y-2 text-[13px]">
            {s.sounds.map((snd) => (
              <li key={snd.kind}>
                <p><strong>{SHEET_SOUND_KO[snd.kind]}</strong>{snd.page ? ` · ${snd.page}쪽` : ''}{snd.why ? ` · ${snd.why}` : ''}</p>
                {snd.text ? <p className="text-[var(--t2)]">{snd.text}</p> : null}
                {snd.url ? <audio controls preload="none" src={snd.url} aria-label={`${SHEET_SOUND_KO[snd.kind]} 소리`} className="mt-1 w-full" /> : <p className="text-[var(--t2)]">아직 없음</p>}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </article>
  )
}
