// scripts/csat/bundle-drain/fast/find.mts — 읽기 전용: 최신 발행 분석에 오답 함정 이름이 없는 문항 찾기
import { serviceDb } from '../../../../apps/web/scripts/csat-lecture/env.mts'
const EX = ['2021','2020','2019','2018','2017','2016','2015','2014B','2014A','M2406','M2309','M2306','M2209','M2206','M2109','M2106','M2006','M1809']
const db = await serviceDb()
const res: Record<string, string[]> = {}
for (const ex of EX) {
  const { data: it } = await db.from('csat_items').select('id,type_id,answer').like('id', `${ex}#%`)
  const ids = (it ?? []).map((x) => x.id)
  const { data: an } = await db.from('csat_item_analyses').select('item_id,version,choice_analysis,answer_unknown').in('item_id', ids).eq('status', 'published')
  const latest = new Map<string, any>()
  for (const a of an ?? []) if (!latest.get(a.item_id) || a.version > latest.get(a.item_id).version) latest.set(a.item_id, a)
  const out: string[] = []
  for (const x of it ?? []) {
    const a = latest.get(x.id); if (!a || a.answer_unknown) continue
    const ca = (a.choice_analysis ?? []) as any[]
    const lures = ca.filter((c, i) => (c.choice ?? c.n ?? i + 1) !== x.answer && !c.correct && !c.is_answer)
    const named = ca.some((c) => typeof c.trap === 'string' && c.trap.trim())
    if (!named) out.push(`${x.id}:${x.type_id}`)
  }
  res[ex] = out.sort((a, b) => parseInt(a.split('#')[1]) - parseInt(b.split('#')[1]))
}
console.log(JSON.stringify(res, null, 1))
