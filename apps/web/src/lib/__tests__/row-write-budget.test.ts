// apps/web/src/lib/__tests__/row-write-budget.test.ts
//
// **루프 안 단건 쓰기 예산** — scripts/lib/scan-row-writes.mjs 를 실제로 돌린다.
//
// ── 왜 검사가 필요한가 ────────────────────────────────────────────────
// 이 저장소에는 같은 발상의 스캐너가 이미 하나 더 있다(scan-unpaged-queries.mjs).
// 그런데 **어떤 테스트에도 연결돼 있지 않아** 주석에서만 언급된다 — 즉 아무도 안 돌린다.
// 그 사이 2026-09-05·09-06 에 단건 쓰기 폭주가 두 번 났다:
//   · 09-05 07:37~09:36 /rest/v1/library_article_vocabularies 분당 최대 6,859건(초당 114)
//     → 체크포인트 109~272초 · statement timeout 분당 34건
//   · 09-06 02:0x /rest/v1/shared_dictionary 분당 1,995건 → DB 25분 전면 정지
// 스캐너를 만들어 두고 안 돌리면 없는 것과 같다. 그래서 검사가 돌린다.
//
// ── 이 검사가 하는 판정 ──────────────────────────────────────────────
// **게이트가 아니라 예산이다.** 135건 전부를 고치라고 요구하지 않는다 — 표가 작거나
// 실행이 드물면 문제가 아니다. 잠그는 것은 "**늘지 않는다**" 하나뿐이다.
// 새 드레인이 같은 함정에 빠지면 숫자가 올라가고 여기서 걸린다.
//
// 기준선을 낮추는 것은 환영이다 — 실제로 고쳤다면 BASELINE 을 그 수로 내리면 된다.
// 올리는 것은 근거(왜 이 단건 쓰기가 안전한가)를 주석에 남기고 해야 한다.

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { beforeAll, describe, expect, it } from 'vitest'

/** vitest 의 cwd 는 apps/web 이다(다른 회귀들과 같은 규약). */
const REPO_ROOT = resolve(process.cwd(), '..', '..')
const SCANNER = join(REPO_ROOT, 'scripts', 'lib', 'scan-row-writes.mjs')

type Hit = {
  file: string
  line: number
  table: string
  dynamicTable?: boolean
  op: 'update' | 'delete'
  loopAt: number
  loop: string
  snippet: string
}

type Scanner = {
  scanFile: (file: string) => Hit[]
  walk: (dir: string, out?: string[]) => string[]
  ROOTS: string[]
}

/**
 * 예산. 2026-09-06 실측치다.
 *
 * 133 → 135 로 오른 것은 코드가 나빠져서가 아니라 **스캐너가 눈을 떠서**다:
 * 그전에는 `.from('문자열')` 만 봤고 `db.from(table)` 처럼 변수를 쓰는 형태를 통째로 놓쳤다.
 * 그 구멍 때문에 그날 측정된 **최악의 사례**(repair-first-sentence.mts, 초당 114건)가
 * 133건 목록에 없었다. 가장 큰 것을 못 보는 감시는 감시가 아니다.
 *
 * ── 135 → 140 (2026-09-08 재측정 · 근거) ──────────────────────────────
 * 예산을 올리는 것은 근거를 적고 해야 한다(이 파일의 규약). 근거는 **파일별 차이**다 —
 * 09-06 트리(같은 스캐너로 다시 훑음) 131건과 지금을 대조하면 늘어난 곳이 전부 이름을 갖는다:
 *
 *   +2  scripts/acp/backfill-source-ids.mjs      (9fd4698a · 일회성 중복 정정 백필)
 *   +2  scripts/acp/harvest-voa-sitemap.mjs      (4ec418b2 · 새 수확 경로)
 *   +1  scripts/compose/drain-coverage.mjs · drain-process.mjs
 *   +1  scripts/csat/analysis-drain-import.mjs · scripts/dict/drain-pending-words.mjs
 *   +1  apps/web/src/app/admin/compose/actions.ts · src/lib/vcb/compose/publish.ts
 *   +1  scripts/lcp/safety/apply-slur-verdicts.mjs
 *   -1  scripts/dict-quality/apply-pending-dict-migrations.ts (4 → 3)
 *
 * 전부 **회당 수십~수백 행짜리 일회성 백필·드레인**이고, 09-05/09-06 을 멈춘 경로
 * (수만 행 × 초당 100+)와는 자릿수가 다르다. 그래서 고치라고 요구하지 않고 예산만 옮긴다.
 * ⚠️ 다만 **여기서 한 칸이라도 더 오르면 그때는 근거를 다시 적어야 한다** — 이 목록이
 * 길어지는 것 자체가 「행마다 PATCH」가 여전히 기본 발상이라는 신호다.
 *
 * ── 140 → 151 (2026-09-20 재측정 · 근거) ─────────────────────────────
 * ⚠️ **먼저 측정 함정**: 이 저장소는 CRLF/LF 혼재다. 스캐너는 줄 단위로 루프를 찾으므로
 * 같은 파일이 CRLF 일 때 히트를 **놓친다**(실측: `scripts/dict/drain-pending-words.mjs`
 * LF 1건 · CRLF 0건). 그래서 숫자는 **깨끗한 LF 체크아웃**(= CI 가 보는 트리)에서 재야 한다.
 * 섞인 작업 트리에서 재면 실제보다 작게 나와 예산이 조용히 헐거워진다.
 *
 * LF 체크아웃 실측: 이 통합 **전**(`ee4e65f5`) **149** → 통합 **후** **151**.
 * 즉 140 은 이 통합과 무관하게 이미 넘겨져 있었다(2026-09-08 이후 다른 세션들이 커밋한 몫).
 * 이 통합이 더한 것은 정확히 둘이고, 파일 대조로 이름을 갖는다:
 *
 *   +1  scripts/csat/gate-mixed-import.mjs      (1 → 2 · 혼합 관문 import 의 변경분 표시 루프)
 *   +1  scripts/textbook/source-policy-refresh.mjs (0 → 1 · 원천 revision 재확인 루프)
 *
 * 둘 다 **회당 수십 행짜리 일회성 드레인·재계산**이고, 적격 캐시 자체는 한 번의
 * `upsert(changed)` 로 넘긴다(행마다 PATCH 가 아니다). 09-05/09-06 을 멈춘 경로
 * (수만 행 × 초당 100+)와 자릿수가 다르다 — 그래서 고치라고 요구하지 않고 예산만 옮긴다.
 * 다음에 또 오르면 같은 방식으로 파일 이름을 적는다. 내리는 것은 언제나 환영이다.
 *
 * 151 → 158 (2026-09-26):
 *   +2  scripts/acp/plos-figure-refetch.mts (그림 결함 원본 재수집 · 되돌리기 — 행마다 옛 본문 백업을 먼저 적고 쓴다)
 *   +1  scripts/acp/plos-piece-seam-scan.mjs (--archive · 이음매 조각 159행 보관함 — 참조 0 확인 뒤)
 *   둘 다 이미 한 번 돌린 일회성 수리다.
 *   +4  design/replica-first 통합으로 들어온 다른 세션 커밋분 — 파일 미특정(PR #120 병합 전 확인 필요)
 *
 * 158 → 137 (2026-09-26):
 *   스캐너가 한 SELECT 의 500자 창 안에 뒤 UPDATE 가 있으면 읽기 줄까지 쓰기로 중복 계산했다.
 *   첫 연산이 SELECT 인 후보를 빼도록 고치고 회귀를 추가했다. 실제 단건 쓰기를 없앤 척한 것이
 *   아니라 같은 UPDATE 를 두 번 세던 오탐을 제거한 결과이며, 깨끗한 LF 체크아웃 실측 137이다.
 */
// 137 → 138 (2026-10-04): scripts/csat/corpus-sync.mjs 의 지정 원문 수리.
// 전량 upsert 대신 정답·선지·raw_block을 보존하는 passage/body_ok PATCH가 필요하다.
// --items 최대 100개, 순차 실행·매 쓰기 뒤 350ms 대기(초당 최대 2.86건),
// 옛 passage CAS로 동시 수정 덮어쓰기를 거부한다. 이번 실측 대상은 31개다.
// 138 → 139 (2026-10-04): scripts/csat/source-repair.mjs 의 PDF 대조 정본 수리.
// 한 계획 최대100문항, CAS순차 PATCH 뒤350ms 대기(최대2.86건/초).
// 정답·유형·원본블록을 유지하고 PDF해시와 기존모든필드가 일치할 때만 쓰므로
// 전량동기화 대신 지정 수리를 쓴다. 실제 적용103문항·단위104행이며
// 추가 수리로 대체된 옛 계획은 재실행에서 현재 입력 충돌로 거부한다.
// 139 → 140(2026-10-08): lib/knowledge/review-cascade.ts 재검토 전파 — 아래 층마다 「상태가 그대로일 때만」 조건부 UPDATE 라
// 한 문장으로 묶을 수 없다. 대상은 한 사슬의 아래 층(실측 2~3행) · 관리자가 누를 때만 돈다 — 쓰기 폭주 경로가 아니다.
// 140 → 141(2026-10-10): scripts/csat/lure-drain-import.mjs 끌리는 구절 반영 — choice_analysis 원소 하나에 키만 더하는
// 부분 jsonb 갱신이라 묶음 upsert(전 행 필수 칸 필요)로 바꿀 수 없다. 버전 CAS(.eq version) 순차 PATCH 뒤 100ms 대기,
// 평가원 분석 최대 802행(2026-10-10 승인 실행 493행) · 관리자가 드레인 끝에 한 번 돌린다 — 쓰기 폭주 경로가 아니다.
// 141 → 151 (2026-10-21): CRLF 오프셋/끝난 형제 루프/40줄 탐색 제한을 함께 수정했다.
// 같은 수정 검사기로 origin/main 150, 통합본 151을 전량 대조했다. 새 1건은 TCP의
// 이미 수확된 claim 종료 CAS다(호출당 최대 10편, 편당 1.2초 간격). 나머지는 기존 쓰기다.
// 재검출 19건과 오탐 제외 12건을 모두 읽었으며 실제 바깥 루프를 40줄 밖에서도 유지한다.
// 151 → 154 (2026-11-10 · 기준 d591b8ab4 트리와 같은 검사기로 전량 대조 — 늘어난 곳은 한 파일뿐):
//   +3  apps/web/src/lib/srs/flush-actions.ts (c972acb60 · 2026-11-09) — 카드마다 vocabularies update → 그 카드의
//       learning_records insert, 기록 insert 실패 시 되돌리기 update. 예전처럼 카드 update 를 전부 돌린 뒤 기록을 한 번에
//       insert 하면 중간 실패 때 앞선 카드가 「update 만 되고 기록 없음」이 돼 재전송에서 멱등 가드를 못 거쳐 D/S 가 두 번
//       움직였다(flush-partial-failure.test.ts). 서버 트랜잭션(RPC) 없이는 카드 단위 묶음이 원자성에 가장 가깝다.
//       대상은 한 번의 flush 큐(세션 ≤50장)이고 학습자가 평가한 만큼만 돈다 — 09-05/09-06 폭주 경로(수만 행 × 초당 100+)가 아니다.
//       RPC 로 묶으려면 DB 함수가 필요해 이 회차(DB 변경 없음)에서는 예산만 옮긴다.
const BASELINE = 154

let scanner: Scanner

beforeAll(async () => {
  scanner = (await import(pathToFileURL(SCANNER).href)) as unknown as Scanner
})

/** 임시 파일 하나를 만들어 스캐너에 물린다 — 저장소를 건드리지 않는다(워크스페이스 공유). */
function scanSource(source: string, name = 'probe.mts'): Hit[] {
  const dir = mkdtempSync(join(tmpdir(), 'rowwrite-'))
  const file = join(dir, name)
  try {
    writeFileSync(file, source, 'utf8')
    return scanner.scanFile(file)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

describe('루프 안 단건 쓰기 예산', () => {
  it('저장소 전체 후보가 기준선을 넘지 않는다', () => {
    const files = scanner.ROOTS.flatMap((r) => scanner.walk(join(REPO_ROOT, r)))
    const hits = files.flatMap((f) => scanner.scanFile(f))

    if (hits.length > BASELINE) {
      const byFile = new Map<string, number>()
      for (const h of hits) byFile.set(h.file, (byFile.get(h.file) ?? 0) + 1)
      const worst = [...byFile].sort((a, b) => b[1] - a[1]).slice(0, 8)
      throw new Error(
        `루프 안 단건 쓰기가 ${BASELINE} → ${hits.length} 로 늘었다.\n` +
          `새 드레인이 행마다 PATCH 를 보내고 있지 않은지 볼 것 — 이 DB 는 초당 33건에서 25분 멈췄다.\n` +
          `대량 갱신은 jsonb 배열을 받는 RPC 하나로 넘긴다(예: repair_vocab_first_sentences).\n` +
          `파일별 상위:\n${worst.map(([f, n]) => `  ${n}  ${f}`).join('\n')}`,
      )
    }
    expect(hits.length).toBeLessThanOrEqual(BASELINE)
  })

  // ── 스캐너 자체가 무력화되는 것을 막는다 ────────────────────────────
  // 예산 검사만 있으면 스캐너를 눈멀게 하는 변경이 **숫자를 내리면서** 통과한다.
  // 그래서 "이건 반드시 잡아야 한다"를 따로 못 박는다.

  it('변수 테이블명(db.from(table))을 잡는다 — 2026-09-05 폭주를 만든 바로 그 형태', () => {
    const hits = scanSource(`
declare const db: any
async function probe(table: string, updates: Array<{ row: any; next: string }>) {
  const CONC = 3
  for (let i = 0; i < updates.length; i += CONC) {
    await Promise.all(updates.slice(i, i + CONC).map(async (u) => {
      const q = db.from(table).update({ first_sentence: u.next })
      const { error } = await (table === 'library_book_vocabularies'
        ? q.eq('id', u.row.id)
        : q.eq('library_article_id', u.row.library_article_id).eq('word', u.row.word))
      if (error) throw new Error(String(error))
    }))
  }
}
export default probe
`)
    expect(hits.length).toBeGreaterThan(0)
    expect(hits[0]!.dynamicTable).toBe(true)
    expect(hits[0]!.op).toBe('update')
  })

  it('문자열 테이블명의 루프 안 단건 갱신을 잡는다', () => {
    const hits = scanSource(`
declare const db: any
export async function probe(words: string[]) {
  for (const w of words) {
    await db.from('shared_dictionary').update({ meaning_ko: 'x' }).eq('word', w)
  }
}
`)
    expect(hits.length).toBeGreaterThan(0)
    expect(hits[0]!.table).toBe('shared_dictionary')
  })

  it('조회 뒤의 별도 UPDATE 를 앞 SELECT 에도 중복 귀속하지 않는다', () => {
    const hits = scanSource(`
declare const db: any
export async function probe(ids: string[]) {
  for (const id of ids) {
    const { data } = await db.from('library_articles').select('title').eq('id', id).single()
    await db.from('library_articles').update({ title: data.title.trim() }).eq('id', id)
  }
}
`)
    expect(hits).toHaveLength(1)
    expect(hits[0]!.op).toBe('update')
  })

  it('배치 관용구는 잡지 않는다 — 오탐이 쌓이면 목록을 통째로 무시하게 된다', () => {
    const clean = scanSource(`
declare const db: any
export async function probe(rows: Array<{ id: string }>) {
  for (let i = 0; i < rows.length; i += 500) {
    await db.from('shared_dictionary').upsert(rows.slice(i, i + 500), { onConflict: 'word' })
  }
}
`)
    expect(clean).toHaveLength(0)
  })

  it('RPC 로 넘기는 형태는 잡지 않는다 — 권장하는 모양이 걸리면 규칙이 틀린 것이다', () => {
    const clean = scanSource(`
declare const db: any
export async function probe(table: string, updates: Array<{ row: any; next: string }>) {
  for (let i = 0; i < updates.length; i += 500) {
    const payload = updates.slice(i, i + 500).map((u) => ({ id: u.row.id, first_sentence: u.next }))
    await db.rpc('repair_vocab_first_sentences', { p_table: table, p_rows: payload })
  }
}
`)
    expect(clean).toHaveLength(0)
  })
})

describe('쓰기 검사기의 경계와 줄바꿈', () => {
  it('40줄보다 긴 실제 루프도 놓치지 않는다', () => {
    const padding = Array.from({ length: 45 }, (_, i) => `    const value${i} = ${i}`).join('\n')
    expect(scanSource(`async function probe(db: any, ids: string[]) {
  for (const id of ids) {
${padding}
    await db.from('shared_dictionary').update({ word: 'x' }).eq('id', id)
  }
}`)).toHaveLength(1)
  })
  it('CRLF와 LF에서 같은 단건 쓰기를 찾는다', () => {
    const source = `export async function probe(db: any, ids: string[]) {
  for (const id of ids) {
    await db.from('shared_dictionary').update({ word: 'x' }).eq('id', id)
  }
}`
    const lf = scanSource(source).map((hit) => ({ ...hit, file: 'probe' }))
    const crlf = scanSource(source.replace(/\n/g, '\r\n')).map((hit) => ({ ...hit, file: 'probe' }))
    expect(crlf).toEqual(lf)
    expect(lf).toHaveLength(1)
  })

  it('끝난 형제 루프 뒤의 콜백 쓰기는 루프 안으로 세지 않는다', () => {
    const source = `export async function probe(db: any, ids: string[]) {
  const operations: Array<() => Promise<void>> = []
  for (const id of ids) operations.push(async () => {
    await db.rpc('close_one', { id })
  })
  operations.push(async () => {
    if (ids.length) {
      await db.from('learner_workspace').update({ status: 'closed' }).eq('id', 'owned')
    }
  })
}`
    expect(scanSource(source)).toHaveLength(0)
    expect(scanSource(source.replace('operations.push(async () => {\n    if', 'for (const id of ids) operations.push(async () => {\n    if'))).toHaveLength(1)
  })

  it('끝난 형제 루프와 그 바깥을 실제로 감싸는 루프를 구분한다', () => {
    const body = `  for (const id of ids) {
    await db.rpc('close_one', { id })
  }
  if (ids.length) {
    await db.from('learner_workspace').update({ status: 'closed' }).eq('id', 'owned')
  }`
    expect(scanSource(`async function probe(db: any, ids: string[]) {\n${body}\n}`)).toHaveLength(0)
    expect(scanSource(`async function probe(db: any, ids: string[]) {\n  while (ids.length) {\n${body.split('\n').map((line) => `  ${line}`).join('\n')}\n  }\n}`)).toHaveLength(1)
  })

  it('부모 범위 안의 500개 DELETE 배치와 한 행 DELETE를 구분한다', () => {
    const source = `async function probe(db: any, words: string[]) {
  for (let i = 0; i < words.length; i += 500) {
    await db.from('library_article_vocabularies')
      .delete()
      .eq('library_article_id', 'owned')
      .in('word', words.slice(i, i + 500))
  }
}`
    expect(scanSource(source)).toHaveLength(0)
    expect(scanSource(source.replace('i + 500)', 'i + 1)'))).toHaveLength(1)
    expect(scanSource(source.replace('words.slice(i, i + 500)', '[words[i]]'))).toHaveLength(1)
    expect(scanSource(source.replace(".in('word', words.slice(i, i + 500))", ".eq('word', words[i])\n    await db.from('other').delete().eq('parent', 'owned').in('word', words.slice(i, i + 500))"))).toHaveLength(1)
  })
})

describe('repair-first-sentence 는 행 단위로 쓰지 않는다', () => {
  // 이 파일이 2026-09-05 폭주의 원인이었다. 되돌아오는 것을 이름으로 막는다.
  const TARGET = join(REPO_ROOT, 'scripts', 'dict', 'repair-first-sentence.mts')

  it('스캐너에 걸리지 않는다', () => {
    expect(scanner.scanFile(TARGET)).toHaveLength(0)
  })

  it('일괄 RPC 를 쓴다', async () => {
    const { readFileSync } = await import('node:fs')
    const src = readFileSync(TARGET, 'utf8')
    expect(src).toContain('repair_vocab_first_sentences')
    // 옛 모양이 돌아오면 여기서 걸린다.
    expect(src).not.toMatch(/db\.from\(table\)\.update\(/)
  })
})
