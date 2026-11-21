// packages/lineart/scripts/seed-sql.mjs
// 장면 스펙 파일 → book_lineart_specs upsert SQL(표준 출력). 검증은 하지 않는다 — 먼저 `pnpm --filter @vocaflow/lineart test` 로 통과시킨다.
//   node packages/lineart/scripts/seed-sql.mjs packages/lineart/specs/a-study-in-scarlet.ch1.json b7706416-107f-4758-9402-f90603c7310c 1 [version=1] [status=published]
// 출력 SQL 은 개발 DB 에만 적용한다(MCP execute_sql). 같은 (book, chapter, version) 이 있으면 spec · status 를 덮는다 — 재실행 안전.
import { readFileSync } from 'node:fs'

const [file, bookId, chapterArg, versionArg = '1', status = 'published'] = process.argv.slice(2)
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const chapter = Number(chapterArg)
const version = Number(versionArg)
if (!file || !UUID.test(bookId ?? '') || !Number.isInteger(chapter) || chapter < 1 || !Number.isInteger(version) || version < 1 || !['draft', 'published', 'archived'].includes(status)) {
  console.error('사용법: seed-sql.mjs <spec.json> <book_uuid> <chapter_idx ≥1> [version ≥1] [draft|published|archived]')
  process.exit(2)
}
const json = JSON.stringify(JSON.parse(readFileSync(file, 'utf8')))
if (json.includes('$lineart$')) {
  console.error('스펙 안에 달러 인용 구분자가 있다')
  process.exit(2)
}
process.stdout.write(
  `insert into public.book_lineart_specs (book_id, chapter_idx, version, status, spec) values ('${bookId}', ${chapter}, ${version}, '${status}', $lineart$${json}$lineart$::jsonb)\n` +
    `on conflict (book_id, chapter_idx, version) do update set spec = excluded.spec, status = excluded.status\n` +
    `returning id, status, jsonb_array_length(spec->'lines') as lines;\n`,
)
