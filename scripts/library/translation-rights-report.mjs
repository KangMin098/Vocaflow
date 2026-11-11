// scripts/library/translation-rights-report.mjs
//
// 읽기 전용 보고 — 현재 published 도서 중 **번역본인데 번역자 권리 확인 기록이 없는** 것.
// copyright_safe_in_kr 는 저자 사망연도·license 만 보므로(J08 2026-11-12) 이 목록은 사람이
// 권리를 다시 판단할 후보다. 이 스크립트는 SELECT 만 한다 — 게시 상태·플래그를 바꾸지 않는다.
//
// 감지 근거(DB 에 번역자 컬럼이 없어 본문 헤더 없이 판정 — 누락 가능):
//   · Standard Ebooks source_id 세 번째 조각(기여자 = 보통 번역자)
//   · 알려진 비영어 저자 목록(KNOWN_NON_ENGLISH_AUTHORS)
//   · curation_metadata.translation_rights.status='verified' 면 확인됨으로 본다
//
// 재실행 안전: 쓰기 없음. 몇 번 돌려도 DB 는 그대로다.
// 사용:
//   node scripts/library/translation-rights-report.mjs           # 요약 + 목록
//   node scripts/library/translation-rights-report.mjs --json    # JSON 출력

import { makeClient } from '../dict-common.mjs'
import { classifyTranslationRights } from '../../packages/library-pipeline/src/rights/translation-rights.ts'

const AS_JSON = process.argv.includes('--json')
const db = makeClient()

async function fetchPublished() {
  const rows = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from('library_books')
      .select('id, title, source, source_id, author, language, copyright_safe_in_kr, curation_metadata')
      .eq('status', 'published')
      .order('title', { ascending: true })
      .range(from, from + 999)
    if (error) throw new Error(`조회 실패: ${error.message}`)
    rows.push(...data)
    if (data.length < 1000) break
  }
  return rows
}

async function main() {
  const books = await fetchPublished()
  const nowYear = new Date().getUTCFullYear()
  const flagged = []
  let verified = 0
  for (const b of books) {
    const r = classifyTranslationRights(b, nowYear)
    if (r.status === 'translation_verified') verified++
    if (r.status === 'translation_unverified') {
      flagged.push({
        id: b.id,
        title: b.title,
        author: b.author,
        source: b.source,
        source_id: b.source_id,
        copyright_safe_in_kr: b.copyright_safe_in_kr,
        signals: r.signals,
      })
    }
  }
  const bySource = {}
  for (const f of flagged) bySource[f.source] = (bySource[f.source] ?? 0) + 1

  if (AS_JSON) {
    console.log(JSON.stringify({ published: books.length, translation_verified: verified, translation_unverified: flagged.length, by_source: bySource, books: flagged }, null, 2))
    return
  }
  console.log(`published ${books.length} · 번역 확인됨 ${verified} · 번역 권리 미확인 ${flagged.length}`)
  console.log(`출처별: ${Object.entries(bySource).map(([k, v]) => `${k} ${v}`).join(' · ') || '없음'}\n`)
  for (const f of flagged) {
    console.log(`  - ${f.title} — ${f.author ?? '저자 미상'} [${f.source}/${f.source_id}] (${f.signals.join(', ')})`)
  }
  console.log('\n이 목록은 보고만 한다. 게시를 내리거나 플래그를 바꾸려면 사람 결정 후 별도 승인 경로를 쓴다.')
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : String(e))
  process.exit(1)
})
