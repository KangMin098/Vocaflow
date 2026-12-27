// scripts/play/own-books/own-books-merge-r34.mjs
// 34차 ①② — 글쓴이 파일(stage4-*.json · cast-g*.json) + 판정(*.judge.json · Claude 한 번) → 고침 적용 → 검사기 다시 → 한 파일 + 쪽 그림 요청(로컬 파일만 · DB 쓰기 0).
//   고침: 판정 fixes 의 {n, field, now, to} 를 그대로 바꾼다(now 가 지금 글과 다르면 바꾸지 않고 셈). 바꾼 뒤 검사기가 NG 면 그 책은 원래 글로 되돌리고 「고침 실패」.
//   다시 판정(*.rejudge.json · 고친 책만 한 번 더)이 있으면 그 판정이 마지막이다 — 유닛 맞춤 이야기와 같은 길(첫 판정 → 고침 → 고친 것만 다시 판정).
//   출력: <out-dir>/books.json(책 · 판정 · 검사 줄) · <art.json>(쪽 그림 요청 — 캐릭터 책은 heroes.json cast.<who>.look 을 붙인다).
// 실행: node own-books-merge-r34.mjs <books-dir> <out-dir> <art.json>
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkBook } from './own-books-check-r34.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const [dir, outDir, artFile] = process.argv.slice(2)
if (!artFile) throw new Error('사용: own-books-merge-r34.mjs <books-dir> <out-dir> <art.json>')
const HEROES = JSON.parse(fs.readFileSync(path.join(here, '..', 'own-stories', 'heroes.json'), 'utf8')).cast
const OVERRIDES = fs.existsSync(path.join(dir, 'fix-overrides.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'fix-overrides.json'), 'utf8')).items : []
const files = fs.readdirSync(dir).filter((f) => /^(stage4-[a-z]|cast-g\d)\.json$/.test(f)).sort()
const books = []
const log = { fixes_applied: 0, fixes_skipped: [], fix_failed: [], verdict: {} }
for (const f of files) {
  const src = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
  const judgeOf = (suffix) => { const p = [f.replace(/\.json$/, `.${suffix}.json`), `${f}.${suffix}.json`].map((x) => path.join(dir, x)).find((x) => fs.existsSync(x)); return p ? JSON.parse(fs.readFileSync(p, 'utf8')) : null }
  const judge = judgeOf('judge'), rejudge = judgeOf('rejudge')
  for (const b of src.books) {
    const j = judge?.items.find((x) => x.id === b.id) ?? null
    const rj = rejudge?.items.find((x) => x.id === b.id) ?? null
    let book = structuredClone(b)
    const applied = []
    if (j?.verdict === 'fix') {
      const next = structuredClone(b)
      for (const raw of j.fixes ?? []) {
        // 판정 고침이 검사기 한도를 넘을 때 편집자(이 세션)가 같은 뜻으로 줄인 글 — fix-overrides.json {id, n, field, to}
        const ov = OVERRIDES.find((o) => o.id === b.id && o.n === raw.n && o.field === raw.field)
        const fx = ov ? { ...raw, to: ov.to, overridden: ov.why } : raw
        const tgt = fx.field === 'title' ? next : fx.field === 'question' ? null : next.pages.find((p) => p.n === fx.n)
        if (fx.field === 'question') {
          // 질문 고침: 통째 객체(또는 그 JSON 글) → 합침(evidence 가 빠지면 지금 것 유지) · 조각 글 → 질문 JSON 글에서 now→to 바꿈
          let obj = typeof fx.to === 'object' ? fx.to : null
          if (!obj) { try { const p = JSON.parse(fx.to); if (p && typeof p === 'object' && p.prompt_ko) obj = p } catch { /* 조각 글 */ } }
          if (obj) { next.question = { ...next.question, ...obj, evidence: obj.evidence ?? next.question?.evidence }; applied.push(fx); continue }
          const s = JSON.stringify(next.question)
          const tight = (x) => String(x ?? '').replace(/":\s+/g, '":')
          if (fx.now && s.includes(tight(fx.now))) { next.question = JSON.parse(s.replace(tight(fx.now), tight(fx.to))); applied.push(fx) } else log.fixes_skipped.push({ id: b.id, n: fx.n, field: fx.field, why: '질문 조각 불일치' })
          continue
        }
        if (!tgt || typeof fx.to !== 'string') { log.fixes_skipped.push({ id: b.id, n: fx.n, field: fx.field, why: '자리 없음' }); continue }
        const key = fx.field === 'title' ? 'title' : fx.field
        if (fx.now && String(tgt[key]).trim() !== String(fx.now).trim() && !String(tgt[key]).includes(String(fx.now).trim())) { log.fixes_skipped.push({ id: b.id, n: fx.n, field: fx.field, why: 'now 불일치' }); continue }
        tgt[key] = fx.now && String(tgt[key]).trim() !== String(fx.now).trim() ? String(tgt[key]).replace(String(fx.now).trim(), fx.to) : fx.to
        applied.push(fx)
      }
      const c = checkBook(next)
      if (c.ok) { book = next; log.fixes_applied += applied.length } else { log.fix_failed.push({ id: b.id, issues: c.issues }); applied.length = 0 }
    }
    const c = checkBook(book)
    const final = rj ?? j
    const verdict = !final ? 'unjudged' : rj ? (rj.verdict === 'pass' && c.ok ? 'pass' : 'fail') : j.verdict === 'pass' ? 'pass' : applied.length && c.ok ? 'fixed_needs_rejudge' : 'fail'
    log.verdict[verdict] = (log.verdict[verdict] ?? 0) + 1
    books.push({ ...book, writer: src.writer, check: { ok: c.ok, issues: c.issues, stage: c.stage, pages: c.pages, words: c.words, known_ratio: c.known_ratio, unknown: c.unknown }, judge: j ? { verdict: j.verdict, scores: j.scores, why: j.why, notes: j.notes ?? [], fixes_applied: applied.length } : null, rejudge: rj ? { verdict: rj.verdict, why: rj.why, scores: rj.scores } : null, verdict })
  }
}
fs.mkdirSync(outDir, { recursive: true })
const summary = { books: books.length, stage4: books.filter((b) => b.kind === 'stage4').length, cast: books.filter((b) => b.kind === 'cast').length, check_ok: books.filter((b) => b.check.ok).length, ...log, byTheme: Object.fromEntries([...new Set(books.map((b) => b.theme))].map((t) => [t, books.filter((b) => b.theme === t).length])), words: Object.fromEntries(books.map((b) => [b.id, b.check.words])) }
fs.writeFileSync(path.join(outDir, 'books.json'), JSON.stringify({ made: '2026-12-28 34차(06:15 조율 1·2)', rule: 'own-books-check-r34.mjs · 판정 _OWN_BOOKS_JUDGE_R34_PROMPT.md(Claude 한 번 · 고친 것만 다시 판정)', summary, books }, null, 1) + '\n')

// 쪽 그림 요청
const art = {
  made: '2026-12-28 34차(06:15 조율 1·2) · 콘텐츠 세션',
  for: 'D1(그래픽) — 쪽 그림을 그린다',
  order: '급한 차례 = 캐릭터 책(만나는 장면 뒤 책장 맨 앞) 첫 무리 → 둘째 → 셋째 → 단계 4 열둘',
  rules: [
    '그림은 그 쪽 글과 맞아야 한다(글에 없는 사람·동물·물건·색·수를 더하지 않음)',
    '캐릭터 책의 주인공 = heroes.json cast.<who> — 시트 cast-<이름>.jpg(feat/play-world play-design-baseline)의 닻 넷과 색 그대로 · 같은 책 안에서 모습을 바꾸지 않음 · 무리의 형태·재질 단계(PLAY_DESIGN_BASELINE 세 무리 표)를 따름',
    '단계 4 책의 사람은 생김새(피부·몸)를 글이 정하지 않으면 그림도 정하지 않음 · 첫 쪽에 정한 인물 모습을 끝까지',
    'everyEn Play 그림 기준 PLAY_VISUAL_STYLE.md · 타사 캐릭터·그림책 장면 복제 금지(옛이야기는 현대 그림책 판본의 구도를 따르지 않음)',
  ],
  heroes: Object.fromEntries(Object.entries(HEROES).map(([k, h]) => [k, { name: h.name, group: h.group, sheet: h.sheet, look: h.look, carry: h.carry, way: h.way }])),
  summary: { books: books.length, pages: books.reduce((a, b) => a + b.pages.length, 0) },
  books: books.map((b) => ({ id: b.id, kind: b.kind, who: b.who ?? null, theme: b.theme, title: b.title, title_ko: b.title_ko, verdict: b.verdict, pages: b.pages.length,
    page_list: b.pages.map((p) => ({ page: p.n, draw: b.kind === 'cast' ? `${p.art} — 주인공 ${HEROES[b.who].name} 모습: heroes.${b.who}.look` : p.art, text: p.text, drawn: false })) })),
}
fs.writeFileSync(artFile, JSON.stringify(art, null, 1) + '\n')
console.log(JSON.stringify(summary))
