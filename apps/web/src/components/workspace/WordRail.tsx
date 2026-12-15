// apps/web/src/components/workspace/WordRail.tsx
// PC(≥1280px) 낱말 레일 — 읽기 펼침면 옆에 고정되는 비모달 보조 영역.
// 선택한 학습 단어 + 이 글의 내 단어(기억 상태별). 포커스를 가두지 않고 Esc 도 가로채지 않는다.

'use client'

import type { MemoryStatus, Word } from '@/types/library'

export const RAIL_STATUS_ORDER: MemoryStatus[] = ['risk', 'shaky', 'new', 'stable']

const STATUS_LABEL: Record<MemoryStatus, string> = {
  risk: '위험',
  shaky: '흔들림',
  new: '신규',
  stable: '안정',
}

/** 본문 밑줄과 같은 형태 문법(두께·점선) — 색만으로 상태를 전하지 않는다 */
const STATUS_SHAPE: Record<MemoryStatus, string> = {
  stable: 'border-b border-solid border-[var(--memory-stable)]',
  shaky: 'border-b-2 border-solid border-[var(--memory-shaky)]',
  risk: 'border-b-[3px] border-solid border-[var(--memory-risk)]',
  new: 'border-b-2 border-dotted border-[var(--memory-new)]',
}

export interface RailGroup {
  status: MemoryStatus
  words: Word[]
}

interface PartLike {
  word?: Word
}
interface ParagraphLike {
  sentences: Array<{ parts: PartLike[] }>
}

/** 문단에서 학습 단어를 등장 순서대로 모으고(id 중복 제거) 기억 상태별로 묶는다. 빈 그룹은 뺀다. */
export function groupRailWords(paragraphs: ParagraphLike[]): RailGroup[] {
  const seen = new Set<string>()
  const byStatus = new Map<MemoryStatus, Word[]>()
  for (const p of paragraphs) {
    for (const s of p.sentences) {
      for (const part of s.parts) {
        const w = part.word
        if (!w || seen.has(w.id)) continue
        seen.add(w.id)
        const list = byStatus.get(w.status) ?? []
        list.push(w)
        byStatus.set(w.status, list)
      }
    }
  }
  return RAIL_STATUS_ORDER.filter((st) => (byStatus.get(st)?.length ?? 0) > 0).map((st) => ({
    status: st,
    words: byStatus.get(st) ?? [],
  }))
}

function StatusMark({ status }: { status: MemoryStatus }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-body text-[12px] text-[var(--t2)]">
      <span aria-hidden="true" className={`inline-block h-2 w-4 ${STATUS_SHAPE[status]}`} />
      {STATUS_LABEL[status]}
    </span>
  )
}

interface WordRailProps {
  selectedWord: Word | null
  groups: RailGroup[]
  /** 단어 목록 클릭 — 본문 첫 등장 위치로 이동·강조 */
  onJumpToWord: (word: Word) => void
}

export function WordRail({ selectedWord, groups, onJumpToWord }: WordRailProps) {
  const total = groups.reduce((n, g) => n + g.words.length, 0)
  return (
    <aside
      role="complementary"
      aria-label="낱말 레일"
      className="hidden xl:sticky xl:top-20 xl:block xl:max-h-[calc(100vh-6rem)] xl:w-[340px] xl:shrink-0 xl:overflow-y-auto xl:py-6 xl:pr-6"
    >
      <section
        aria-live="polite"
        className="rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] p-4"
      >
        <h2 className="font-display text-[12px] font-[600] tracking-[0.04em] text-[var(--t2)]">
          선택한 낱말
        </h2>
        {selectedWord ? (
          <div className="mt-2" data-rail-selected={selectedWord.id}>
            <p className="font-display text-[22px] font-[700] text-[var(--t1)]">
              {selectedWord.text}
              {selectedWord.pos && (
                <span className="ml-2 font-body text-[12px] font-[400] italic text-[var(--t2)]">
                  {selectedWord.pos}
                </span>
              )}
            </p>
            {selectedWord.pronunciation && (
              <p className="font-body text-[12px] text-[var(--t2)]">{selectedWord.pronunciation}</p>
            )}
            <p className="mt-2 break-keep font-body text-[14px] text-[var(--t1)]">
              {selectedWord.meaning || '뜻이 아직 없어요'}
            </p>
            <p className="mt-3">
              <StatusMark status={selectedWord.status} />
            </p>
          </div>
        ) : (
          <p className="mt-2 break-keep font-body text-[13px] text-[var(--t2)]">
            본문의 밑줄 낱말을 고르면 여기에 뜻과 기억 상태가 보여요.
          </p>
        )}
      </section>

      <section className="mt-4 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] p-4">
        <h2 className="font-display text-[12px] font-[600] tracking-[0.04em] text-[var(--t2)]">
          {total > 0 ? `이 글의 내 단어 · ${total}` : '이 글의 내 단어'}
        </h2>
        {total === 0 ? (
          <p className="mt-2 break-keep font-body text-[13px] text-[var(--t2)]">
            이 글에는 학습 중인 단어가 없어요.
          </p>
        ) : (
          groups.map((g) => (
            <div key={g.status} className="mt-3" data-rail-group={g.status}>
              <h3 className="flex items-center justify-between">
                <StatusMark status={g.status} />
                <span className="font-body text-[12px] text-[var(--t2)]">{g.words.length}</span>
              </h3>
              <ul className="mt-1 flex flex-wrap gap-1">
                {g.words.map((w) => (
                  <li key={w.id}>
                    <button
                      type="button"
                      onClick={() => onJumpToWord(w)}
                      aria-label={`${w.text} — 본문 첫 위치로 이동`}
                      className="min-h-11 min-w-11 rounded-[var(--r-sm)] px-2 font-body text-[13px] text-[var(--t1)] transition-colors hover:bg-[color-mix(in_srgb,var(--p)_8%,transparent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
                    >
                      {w.text}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>
    </aside>
  )
}
