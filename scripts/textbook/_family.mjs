// scripts/textbook/_family.mjs
//
// **글 가족(S50 · F 의 A-F1).** 「한 글은 한 품목에만」 을 글 행 id 가 아니라 **가족**으로 본다.
// 가벼운 고침(fix-… · `_lightfix`) · 넣기 다듬기(ins-…) · 재조합 글은 원래 글의 새 행으로 들어오고 `adapted_from_id` 로 원래 글을 가리킨다.
// 행 id 만 보면 원래 글과 고친 글이 서로 다른 열린 권에 실린다(2026-11-19 열린 27권에서 10쌍 — 첫 문장 낱말 하나만 다름).
// 가족의 뿌리 = `adapted_from_id` 를 끝까지 따라간 글. 같은 뿌리면 같은 글로 센다.

// _bank.mjs 는 불러올 때 TS 꾸러미를 읽는다 — 순수 함수(rootOf)만 쓰는 시험이 node 로 바로 돌도록 DB 함수 안에서 늦게 불러온다
const bank = () => import('./_bank.mjs')

/** 부모 지도(id → adapted_from_id)에서 뿌리를 찾는다(순수 · 고리가 있으면 20걸음에서 멈춘다). */
export function rootOf(parent, id) {
  let cur = String(id)
  for (let d = 0; d < 20; d++) {
    const p = parent.get(cur)
    if (!p || p === cur) break
    cur = p
  }
  return cur
}

/** 글 id 들의 뿌리(Map id → 뿌리 id). 부모를 차례로 읽어 올라간다. */
export async function articleRoots(db, ids) {
  const { selectIn } = await bank()
  const want = [...new Set([...ids].map(String))]
  const parent = new Map()
  const seen = new Set()
  let frontier = want
  while (frontier.length) {
    const batch = frontier.filter((i) => !seen.has(i))
    if (!batch.length) break
    for (const i of batch) seen.add(i)
    const rows = await selectIn(db, 'library_articles', 'id, adapted_from_id', 'id', batch)
    frontier = []
    for (const r of rows) {
      const p = r.adapted_from_id ? String(r.adapted_from_id) : null
      parent.set(String(r.id), p)
      if (p && !seen.has(p)) frontier.push(p)
    }
  }
  return new Map(want.map((i) => [i, rootOf(parent, i)]))
}

/** 열린 · 초안 품목에 실린 글(품목 id 제외 목록 밖)의 뿌리 집합 — 엮기가 다른 권과 같은 가족의 글을 싣지 않게. */
export async function productFamilyRoots(db, { except = [] } = {}) {
  const { selectIn } = await bank()
  const skip = new Set(except.map(String))
  const { data: prods, error } = await db.from('bank_product').select('id').in('state', ['open', 'draft'])
  if (error) throw new Error('bank_product: ' + error.message)
  const pids = prods.map((p) => String(p.id)).filter((id) => !skip.has(id))
  const units = await selectIn(db, 'bank_unit', 'id', 'product_id', pids)
  const lessons = await selectIn(db, 'bank_lesson', 'id', 'unit_id', units.map((u) => u.id))
  const lids = lessons.map((l) => l.id)
  const itemIds = []
  for (let i = 0; i < lids.length; i += 100) {
    const { data, error: e } = await db.from('bank_lesson_item').select('item_id').in('lesson_id', lids.slice(i, i + 100))
    if (e) throw new Error('bank_lesson_item: ' + e.message)
    itemIds.push(...data.map((r) => r.item_id))
  }
  const arts = new Set()
  for (let i = 0; i < itemIds.length; i += 200) {
    const { data, error: e } = await db.from('bank_item').select('source_article_id').in('item_id', itemIds.slice(i, i + 200))
    if (e) throw new Error('bank_item: ' + e.message)
    for (const r of data) if (r.source_article_id) arts.add(String(r.source_article_id))
  }
  return new Set((await articleRoots(db, arts)).values())
}
