// apps/web/src/app/admin/play/guide/GuidePreview.tsx
'use client'
// 세 판 미리보기(PLAY_GUIDE_PACK_CURATION_DESIGN §2.4) — 부모용(영어 편함 / 한국어로) · 핍용 · 나중에용을 나란히.
// 실제 Play 화면이 아니라 재료 확인용이다. 판마다 성립 여부는 guideReadiness 의 variants 를 그대로 쓴다.
import type { ReactNode } from 'react'
import { MOMENTS, guideReadiness, type GuideMoment, type PlayGuidePack } from '@/lib/play-factory/guide-pack'
import { MOMENT_LABEL } from './GuideEditor'

const Empty = () => <span className="text-[var(--t2)]">(비어 있음)</span>
const pics = (m: GuideMoment) => (m.answer?.kind === 'pick' ? `그림 ${m.answer.pictures.map((p: number) => p + 1).join('·')}쪽 중 고르기` : '「해 봤어요」')

export function GuidePreview({ guide, pageCount }: { guide: PlayGuidePack; pageCount: number }) {
  if (guide.grade === 'C') return <p className="text-sm text-[var(--t2)]">C 등급은 세 순간이 없어 세 판 미리보기가 해당 없습니다. 배우는 것: {guide.learnKo || <Empty />}</p>
  const { variants } = guideReadiness(guide, { pageCount })
  const v = guide.voice ?? {}
  const cols: { key: keyof typeof variants; title: string; render: (m: GuideMoment, k: (typeof MOMENTS)[number]) => ReactNode }[] = [
    { key: 'parentEn', title: '부모용 · 영어가 편함', render: (m) => <><p lang="en">{m.en || <Empty />}</p><p className="text-[var(--t2)]">도움말: {m.parentTipKo || <Empty />}</p></> },
    { key: 'parentKo', title: '부모용 · 한국어로', render: (m, k) => <><p>{m.parentKo || <Empty />}</p><p lang="en">▶ {m.en || <Empty />} {v[k] ? '' : '(소리 없음)'}</p></> },
    { key: 'pip', title: '핍용 · 부모가 지금 못 함', render: (m, k) => { const pk = k === 'open' ? 'pipOpen' : k === 'point' ? 'pipPoint' : 'pipLink'; return <><p>핍: {m.pipKo || <Empty />} {v[pk] ? '' : '(소리 없음)'}</p><p lang="en">{m.en}</p><p className="text-[var(--t2)]">답 자리: {pics(m)}</p></> } },
    { key: 'later', title: '나중에용 · 부모에게 가는 한 줄', render: (m) => <><p>{m.laterLineKo || <Empty />}</p><p className="text-[var(--t2)]">돌려줄 말: {(m.replies ?? []).filter(Boolean).join(' / ') || <Empty />}</p></> },
  ]
  return (
    <section aria-label="세 판 미리보기" className="space-y-2">
      <p role="note" className="rounded-lg border border-dashed border-[var(--bd)] p-2 text-sm">재료 미리보기입니다 — 실제 Play 화면이 아닙니다. 부모가 고르는 형편 설정과 화면 배치는 Play 쪽 설계에서 정합니다.</p>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {cols.map((c) => (
          <article key={c.key} className="space-y-2 rounded-lg border border-[var(--bd)] p-3 text-sm">
            <h4 className="font-semibold">{c.title}</h4>
            <p className={variants[c.key] ? 'text-[var(--t1)]' : 'font-semibold'}>{variants[c.key] ? '✓ 판 성립' : '✗ 판 성립 안 됨 — 재료가 모자랍니다'}</p>
            {MOMENTS.map((k) => {
              const m = guide.moments?.[k]
              return <div key={k} className="space-y-1 border-t border-[var(--bd)] pt-2"><p className="font-semibold">{MOMENT_LABEL[k]}</p>{m ? c.render(m, k) : <Empty />}</div>
            })}
          </article>
        ))}
      </div>
    </section>
  )
}
