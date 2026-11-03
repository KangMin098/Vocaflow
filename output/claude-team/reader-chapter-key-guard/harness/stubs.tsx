// output/claude-team/reader-chapter-key-guard/harness/stubs.tsx
// 대역 — 장 본문 · 단어 조회(reader-queries) · 장 단어(chapter-words-queries) · Supabase · next/link · next/navigation. 네트워크 · DB 0.
import type { ReactNode } from 'react'
declare global { interface Window { __chapterReads: number[]; __lookups: string[] } }
const text = (n: number) => `Chapter ${n} opens by the harbor. The lantern swung over the meadow while the keeper waited.`
export async function getChapterContent(_c: unknown, _b: string, idx: number) {
  window.__chapterReads.push(idx)
  await new Promise((r) => setTimeout(r, 40))
  const content = text(idx)
  return { chapter_idx: idx, chapter_title: `Chapter ${idx}`, content, word_count: content.split(' ').length, paragraph_offsets: [0], sentence_offsets: [0] }
}
export async function getSampleWords() { return [] }
export async function lookupWord(_c: unknown, surface: string) {
  window.__lookups.push(surface)
  await new Promise((r) => setTimeout(r, 40))
  return { found: true, surface, resolvedWord: surface.toLowerCase(), meaningKo: '등불', pos: 'noun', cefrLevel: 'B1', vLevel: 4, exampleEn: 'A lantern glowed.', matchVia: 'direct', wordRegister: 'standard', collocations: null }
}
export async function getChapterWordsForUser() { return null }
export async function deliverChapterVocab() { return null }
export async function commitChapterVocab() { return null }
export function createClient() { return { auth: { getUser: async () => ({ data: { user: null } }), getSession: async () => ({ data: { session: null } }) } } }
export function usePathname() { return '/library/books/synthetic' }
export function useRouter() { return { push() {}, replace() {}, refresh() {} } }
export function useSearchParams() { return new URLSearchParams() }
export default function Link({ href, children, ...rest }: { href: string; children: ReactNode }) { return <a href={href} {...rest}>{children}</a> }
