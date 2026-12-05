import { serviceDb } from '../../../../apps/web/scripts/csat-lecture/env.mts'
const db = await serviceDb()
const types = ['R-MOOD','X-BLANK','R-BLANK2','X-BLANK2']
const { data: items, error } = await db.from('csat_items').select('id,type_id,answer').in('type_id', types)
if (error) throw error
const ids = items!.map(i=>i.id)
const { data: an } = await db.from('csat_item_analyses').select('item_id,version,choice_analysis,answer_unknown').in('item_id', ids).eq('status','published')
const latest = new Map<string, any>()
for (const a of an ?? []) if (!latest.get(a.item_id) || a.version > latest.get(a.item_id).version) latest.set(a.item_id, a)
for (const t of types) {
  const rows = items!.filter(i=>i.type_id===t).map(i=>{const a=latest.get(i.id); const ch=(a?.choice_analysis??[]) as any[]; const d=ch.filter(c=>c.verdict==='distractor'); const named=d.filter(c=>c.trap&&String(c.trap).trim()).length; return `${i.id}:v${a?.version??'-'}:${named}/${d.length}${a?.answer_unknown?':UNK':''}`})
  console.log(t, rows.length); console.log(rows.sort().reverse().join(' '))
}
