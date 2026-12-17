// apps/web/src/components/kids/guide/guide-clips.ts
// 이끎 책 한 권이 쓰는 소리 클립 주소(낭독·미리 만나기·이끎 순간). B5 받기·보관이 같은 목록을 쓴다.
import type { GuideBook } from './guide-types'

export function bookVoiceHashes(pages: GuideBook['pages']) {
  const urls: Record<string, string> = {}
  for (const page of pages) for (const sentence of page.voice ?? []) {
    for (const clip of [sentence.story, sentence.clear]) if (clip) urls[clip.url] = clip.sha256
  }
  return urls
}

export function guideBookClips(book: GuideBook): string[] {
  const m = book.guide?.moments
  const srcs = [...book.pages.flatMap(p => p.voice?.length ? p.voice.flatMap(s => [s.story?.url, s.clear?.url]) : [p.audio]), ...book.meet.map(w => w.sound), ...(m ? [m.open, m.point, m.link].map(x => x?.clip) : [])]
  return [...new Set(srcs.filter((s): s is string => typeof s === 'string' && s.length > 0))]
}

/** 오늘 책과 그다음 책(내일 책) — 우편에 없는(아직 안 읽은) 이끎 책을 순서대로 count 권. */
export function upcomingGuideBooks(books: readonly GuideBook[], readIds: ReadonlySet<string>, count = 2): GuideBook[] {
  return books.filter(book => book.guide && !readIds.has(book.id)).slice(0, count)
}
