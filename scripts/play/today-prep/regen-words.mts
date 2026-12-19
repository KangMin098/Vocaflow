// scripts/play/today-prep/regen-words.mts
//
// **오늘의 책 슬라이스 page_words.words 다시 만들기 — 기본 DRY-RUN(파일을 고치지 않음).**
// 낱말 규칙 정본은 낭독 저장(scripts/kids/voice/queue/publish.mjs)의 pageWords 다. 2026-12-19 그 규칙이
// 둥근 아포스트로피(’)에서 낱말을 쪼개던 결함(It’s → it, s · don’t → don, t)을 고쳤으므로, 옛 규칙으로 만든
// 슬라이스 파일(s1a·s2a·s2b·s3·s4 …)의 낱말 목록을 통합 단계에서 이 스크립트로 맞춘다.
// 쪽 글(text)·쪽 번호·질문 등 다른 칸은 건드리지 않는다. DB 읽기·쓰기 없음. 재실행 안전(이미 맞으면 0건).
//
// 실행(apps/web 에서):
//   pnpm exec tsx --tsconfig tsconfig.json ../../scripts/play/today-prep/regen-words.mts [슬라이스…] [--dir <폴더>] [--write]
//   슬라이스를 안 주면 --dir(기본 20261219) 안의 s*.json 중 items[].page_words 가 있는 파일 전부.
//   --write 를 줘야 파일을 고친다(JSON 들여쓰기 1칸 · 끝 줄바꿈 — 슬라이스 파일 형식 그대로).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { pageWords } from '../../kids/voice/queue/publish.mjs'

interface PageWords { page: number; text: string; words: string[] }
interface SliceFile { slice?: string; items?: { bookId: string; title?: string; page_words?: PageWords[] }[] }

const here = path.dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const write = args.includes('--write')
const di = args.indexOf('--dir')
const dir = path.resolve(here, di >= 0 ? args[di + 1] : '20261219')
const named = args.filter((a, i) => !a.startsWith('--') && (di < 0 || i !== di + 1))
const files = named.length
  ? named.map((n) => path.resolve(dir, n.endsWith('.json') ? n : `${n}.json`))
  : fs.readdirSync(dir).filter((f) => /^s\d+[a-z]?\.json$/.test(f)).map((f) => path.join(dir, f))

/** 순수: 한 슬라이스의 낱말 목록을 고친 규칙으로 맞춘 결과와 바뀐 쪽 목록. */
export function regenSlice(file: SliceFile): { changed: { bookId: string; title?: string; page: number; before: string[]; after: string[] }[] } {
  const changed: { bookId: string; title?: string; page: number; before: string[]; after: string[] }[] = []
  for (const it of file.items ?? []) for (const p of it.page_words ?? []) {
    const after = pageWords(p.text)
    if (JSON.stringify(after) !== JSON.stringify(p.words)) { changed.push({ bookId: it.bookId, title: it.title, page: p.page, before: p.words, after }); p.words = after }
  }
  return { changed }
}

let total = 0
for (const f of files) {
  if (!fs.existsSync(f)) { console.log(`없음 ${path.basename(f)}`); process.exitCode = 1; continue }
  const data = JSON.parse(fs.readFileSync(f, 'utf8')) as SliceFile
  if (!data.items?.some((it) => Array.isArray(it.page_words))) { console.log(`건너뜀 ${path.basename(f)} — page_words 없음`); continue }
  const { changed } = regenSlice(data)
  const books = new Set(changed.map((c) => c.bookId)).size
  total += changed.length
  console.log(`${path.basename(f)}: 바뀔 쪽 ${changed.length} · 책 ${books}${write && changed.length ? ' — 씀' : ''}`)
  for (const c of changed.slice(0, 5)) console.log(`  ${c.bookId.slice(0, 8)} ${c.title ?? ''} p${c.page}: ${c.before.join(',')} → ${c.after.join(',')}`)
  if (changed.length > 5) console.log(`  … ${changed.length - 5}쪽 더`)
  if (write && changed.length) fs.writeFileSync(f, JSON.stringify(data, null, 1) + '\n')
}
console.log(`${write ? '반영' : 'DRY-RUN'}: 바뀔 쪽 합계 ${total}${write ? '' : ' (--write 로 반영)'}`)
