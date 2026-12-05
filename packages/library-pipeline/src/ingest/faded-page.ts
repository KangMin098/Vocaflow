// packages/library-pipeline/src/ingest/faded-page.ts
// LCP — Faded Page(fadedpage.com, Distributed Proofreaders Canada) 본문 ingester.
// 권리: 캐나다 PD. 한국 노출 여부는 카탈로그 권리 판정(kr_only 등)과 copyright_safe_in_kr 트리거가 정한다 —
//   이 파일은 본문만 가져온다. 파일 머리말의 「상업적 이용·수정 시 FP 관리자 확인」 문구는 FP 전사본에 대한
//   요청이므로 RawBook.license 에 그대로 남겨 검수자가 보게 한다.
// 요청 간격(≥1.1초)은 호출자 책임.

import type { RawBook } from '../types'

const FP_TXT_URL = (id: string): string => `https://www.fadedpage.com/books/${id}/${id}.txt`
const USER_AGENT = 'Vocaflow-LCP/2.0 (research)'

export interface FadedPageParsed {
  title: string
  author?: string
  author_birth_year?: number
  author_death_year?: number
  first_published?: number
  translators: string[]
  body: string
}

/** "Orwell, George [Blair, Eric Arthur] (1903-1950)" → 이름 · 생몰년 */
function parseAuthorLine(v: string): { name: string; birth?: number; death?: number } {
  const years = v.match(/\((\d{3,4})\s*-\s*(\d{3,4})?\)/)
  const bare = v.replace(/\[[^\]]*\]/g, '').replace(/\([^)]*\)/g, '').trim()
  const [last, first] = bare.split(',').map((s) => s.trim())
  const name = first ? `${first} ${last}` : (last ?? bare)
  return {
    name,
    ...(years?.[1] && { birth: Number(years[1]) }),
    ...(years?.[2] && { death: Number(years[2]) }),
  }
}

/** 순수 함수 — FP txt 에서 머리 메타와 본문을 가른다. 테스트용 export. */
export function parseFadedPageText(raw: string): FadedPageParsed {
  const text = raw.replace(/^﻿/, '').replace(/\r\n?/g, '\n')
  const field = (k: string): string | undefined =>
    text.match(new RegExp(`^${k}:[ \\t]*(.+)$`, 'm'))?.[1]?.trim()
  const title = field('Title')
  if (!title) throw new Error('Faded Page: Title 줄 없음')
  const authorLine = field('Author')
  const a = authorLine ? parseAuthorLine(authorLine) : null
  const translators = [...text.matchAll(/^Translator:[ \t]*(.+)$/gm)].map((m) => parseAuthorLine(m[1]!).name)
  const pub = field('Date of first publication')?.match(/\d{4}/)?.[0]

  // 머리 블록 끝 = 「Faded Page ebook#…」 다음의 「produced by」 문단. 없으면 ebook# 줄.
  const lines = text.split('\n')
  let start = lines.findIndex((l) => /^Faded Page ebook#/i.test(l))
  if (start < 0) throw new Error('Faded Page: 머리 블록(Faded Page ebook#) 없음')
  const produced = lines.findIndex((l, i) => i > start && i < start + 8 && /produced by/i.test(l))
  if (produced >= 0) start = produced
  let body = lines.slice(start + 1)
  // 앞붙이(속표지·판권)를 건너뛴다 — 첫 장 제목이 있으면 거기서 시작
  const firstHead = body.findIndex((l) => /^(CHAPTER|Chapter|PART|Part|BOOK|Book)\s+([IVXLC]+|\d+|ONE|One)\b/.test(l.trim()))
  if (firstHead >= 0) body = body.slice(firstHead)
  // 꼬리 「[End of …]」 이후 제거
  const end = body.findIndex((l) => /^\[End of /.test(l.trim()))
  if (end >= 0) body = body.slice(0, end)
  const out = body.join('\n').trim()
  if (out.length < 500) throw new Error(`Faded Page: 본문이 너무 짧다(${out.length}자)`)

  return {
    title,
    ...(a?.name && { author: a.name }),
    ...(a?.birth !== undefined && { author_birth_year: a.birth }),
    ...(a?.death !== undefined && { author_death_year: a.death }),
    ...(pub && { first_published: Number(pub) }),
    translators,
    body: out,
  }
}

export async function ingestFromFadedPage(id: string): Promise<RawBook> {
  if (!/^[0-9A-Za-z]{6,12}$/.test(id)) throw new Error(`Invalid Faded Page ID: ${id}`)
  const res = await fetch(FP_TXT_URL(id), { headers: { 'User-Agent': USER_AGENT } })
  if (!res.ok) throw new Error(`Faded Page TXT fetch failed: ${res.status}`)
  const p = parseFadedPageText(await res.text())
  return {
    source: 'faded_page',
    source_id: id,
    source_url: `https://www.fadedpage.com/showbook.php?pid=${id}`,
    title: p.title,
    ...(p.author !== undefined && { author: p.author }),
    ...(p.author_birth_year !== undefined && { author_birth_year: p.author_birth_year }),
    ...(p.author_death_year !== undefined && { author_death_year: p.author_death_year }),
    language: 'en',
    license: 'Public domain in Canada (Faded Page) — commercial use/modification: check with FP administrator',
    ...(p.translators.length > 0 && { translators: p.translators }),
    raw_content: p.body,
    fetched_at: new Date(),
  }
}
