// scripts/play/today-prep/20261219/source-textfix-lib.mts
//
// 원문(쪽 글) 결함 정리(source-textfix.mts)의 순수 함수 — DB 없음.
//  - collectIssues: 슬라이스·검수 반영 파일의 source_text_issue 를 형식 차이 없이 모아 책·쪽 단위로 합친다.
//  - textPages: 글 있는 삽화만 원서 순서대로(쪽 번호 = 1부터, 낭독 연출표 V2·page_words 와 같은 번호).
//  - applyEdits: 쪽 글 조각 치환(조각이 정확히 한 번 있어야 한다 — 없거나 둘 이상이면 오류).
//  - lockedPages: 이미 낭독 음성이 붙은 쪽(narration v1 = 원서 순번, narration_v2 = 글 있는 쪽 번호).
import fs from 'node:fs'
import path from 'node:path'

export interface Ill { idx: number; url?: string; alt?: string; [k: string]: unknown }
export interface Issue {
  bookId: string; title?: string; slice?: string
  page?: number; pages?: number[]; illustration_idx?: number
  problems: string[]; suggestions: string[]; files: string[]
}

/** 슬라이스(s*.json)·검수 반영(review-fixes-*.json·review-s*.json)의 source_text_issue 전부 — 책·쪽 단위 중복 제거. */
export function collectIssues(dir: string): Issue[] {
  const files = fs.readdirSync(dir).filter((f) => /^(review-fixes-.*|review-s.*|s\d[ab]?)\.json$/.test(f)).sort()
  type Raw = Record<string, unknown> & { file: string; bookId?: string; title?: string; slice?: string }
  const raw: Raw[] = []
  for (const fn of files) {
    const j = JSON.parse(fs.readFileSync(path.join(dir, fn), 'utf8'))
    const visit = (o: unknown, ctx: { bookId?: string; title?: string; slice?: string }) => {
      if (!o || typeof o !== 'object') return
      if (Array.isArray(o)) { o.forEach((x) => visit(x, ctx)); return }
      const r = o as Record<string, unknown>
      const c = { ...ctx }
      if (typeof r.bookId === 'string') { c.bookId = r.bookId; c.title = (r.title as string) ?? c.title; c.slice = (r.slice as string) ?? c.slice }
      for (const [k, v] of Object.entries(r)) {
        if (k === 'source_text_issue' && Array.isArray(v)) {
          for (const e of v as Record<string, unknown>[]) {
            if (!e || typeof e !== 'object') continue
            const base = { file: fn, bookId: (e.bookId as string) ?? c.bookId, title: (e.title as string) ?? c.title, slice: (e.slice as string) ?? c.slice }
            if (Array.isArray(e.issues)) for (const i of e.issues as Record<string, unknown>[]) raw.push({ ...i, ...base })
            else raw.push({ ...e, ...base })
          }
        } else visit(v, c)
      }
    }
    visit(j, { slice: j.slice })
  }
  const m = new Map<string, Issue>()
  for (const r of raw) {
    const problem = String(r.problem ?? r.issue_ko ?? r.issue ?? '')
    const suggestion = (r.suggested_text ?? r.suggestion) as string | undefined
    const where = r.page ?? (Array.isArray(r.pages) ? (r.pages as number[]).join(',') : `idx${r.illustration_idx}`)
    const key = `${r.bookId}|${where}`
    const o = m.get(key)
    if (!o) {
      m.set(key, {
        bookId: r.bookId!, title: r.title, slice: r.slice,
        ...(typeof r.page === 'number' ? { page: r.page } : {}), ...(Array.isArray(r.pages) ? { pages: r.pages as number[] } : {}),
        ...(typeof r.illustration_idx === 'number' ? { illustration_idx: r.illustration_idx } : {}),
        problems: [problem], suggestions: suggestion ? [suggestion] : [], files: [r.file],
      })
    } else {
      if (!o.files.includes(r.file)) o.files.push(r.file)
      if (!o.problems.includes(problem)) o.problems.push(problem)
      if (suggestion && !o.suggestions.includes(suggestion)) o.suggestions.push(suggestion)
    }
  }
  return [...m.values()]
}

export const sortedIlls = (ills: Ill[]) => [...ills].sort((a, b) => a.idx - b.idx)
/** 글 있는 삽화(원서 순서) — 배열 i 가 쪽 i+1. */
export const textPages = (ills: Ill[]) => sortedIlls(ills).filter((i) => (i.alt ?? '').trim())

export interface Edit { page: number; from: string; to: string; cls: 'a' | 'b'; why: string }

/** 쪽 글 조각 치환. 바뀐 삽화 배열(깊은 복사)과 쪽별 before/after. 글 있는 쪽 수가 바뀌면 오류(쪽 번호가 밀린다). */
export function applyEdits(ills: Ill[], edits: Edit[]): { next: Ill[]; changes: { page: number; idx: number; before: string; after: string }[] } {
  const next = sortedIlls(ills).map((x) => ({ ...x }))
  const pages = next.filter((i) => (i.alt ?? '').trim())
  const touched = new Map<number, string>()
  for (const e of edits) {
    const ill = pages[e.page - 1]
    if (!ill) throw new Error(`쪽 ${e.page} 없음`)
    if (!touched.has(e.page)) touched.set(e.page, ill.alt!)
    const parts = ill.alt!.split(e.from)
    if (parts.length !== 2) throw new Error(`쪽 ${e.page}: 조각이 정확히 한 번 있지 않다(${parts.length - 1}번) — ${JSON.stringify(e.from)}`)
    ill.alt = parts[0] + e.to + parts[1]
    if (!ill.alt.trim()) throw new Error(`쪽 ${e.page}: 고친 뒤 글이 비었다`)
  }
  if (next.filter((i) => (i.alt ?? '').trim()).length !== pages.length) throw new Error('글 있는 쪽 수가 바뀐다')
  const changes = [...touched].map(([page, before]) => ({ page, idx: pages[page - 1].idx, before, after: pages[page - 1].alt! }))
  return { next, changes }
}

/** 이미 낭독 음성이 붙은 쪽(글 있는 쪽 번호). v1 narration 의 page 는 원서 순번(1부터) → 글 있는 쪽 번호로 옮긴다. */
export function lockedPages(elements: Record<string, unknown>, ills: Ill[]): Set<number> {
  const out = new Set<number>()
  const s = sortedIlls(ills)
  const tp = textPages(ills)
  const v1 = elements.narration as { page?: number; audio?: string }[] | undefined
  if (Array.isArray(v1)) for (const n of v1) {
    if (!n?.audio) continue
    const ill = s[(n.page ?? 0) - 1]
    const p = ill ? tp.indexOf(ill) + 1 : 0
    if (p > 0) out.add(p)
    else out.add(-1) // 원서 순번이 글 없는 삽화 — 판정 불가, 책 전체 잠금 표시
  }
  const v2 = elements.narration_v2 as { sentences?: { page?: number; story?: unknown; clear?: unknown }[] } | undefined
  for (const x of v2?.sentences ?? []) if (x && (x.story || x.clear) && Number(x.page) >= 1) out.add(Number(x.page))
  return out
}
