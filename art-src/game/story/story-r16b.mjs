// art-src/game/story/story-r16b.mjs
// 16회차 — 섬 3 유닛 맞춤 이야기 나머지 21편(180쪽)을 책 단위로 미리 그린다(사용자 16회차 「도서 단위 · codex 로 진행」).
// 장면·목록은 books-r16.json(하위 에이전트 세 줄이 정본 r12/r13 에서 초안 → 주 세션이 쪽 글·물음·원화 순서 점검).
// 책 단위: refPage(색 기준 쪽)를 먼저 그려 두 판정 통과 → 나머지 쪽은 그 쪽을 chain 으로 첨부.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const R16B = JSON.parse(fs.readFileSync(path.join(HERE, 'books-r16.json'), 'utf8')).books

/** 새 원화(책 앞부분에 처음 나오는 쪽) — 통과하면 promote-wip.mjs 가 masters/<이름>.png 로 얼린다 */
export const R16B_MASTERS = Object.fromEntries(R16B.flatMap((b) => Object.entries(b.newMasters ?? {}).map(([w, m]) => [w, { from: m.from, frozen: false }])))

/** [story id, unitNo, page, text, scene, masters[], chain?] — story-r8.mjs 와 같은 형식 */
export const R16B_PAGES = R16B.flatMap((b) => b.pages.filter((p) => !p.skip).map((p) => {
  const row = [b.sid, b.unitNo, p.n, p.text, p.scene, p.masters ?? []]
  return p.chain && p.n !== b.refPage ? [...row, `${b.sid}/p${b.refPage}`] : row
}))
