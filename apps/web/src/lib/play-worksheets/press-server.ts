// apps/web/src/lib/play-worksheets/press-server.ts
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadFactoryBase } from '@/lib/play-factory/admin-catalog'
import { readPlayWorksheetHtml } from '@/app/kids/_data/worksheets-server'
import { parsePlayWorksheetEntries, playWorksheetUnitRevision } from './model'
/** Called only after the existing admin screen/action guard. Read failures block admission. */
export async function inspectPlayWorksheetPress(colophon:unknown):Promise<{valid:boolean;issues:string[]}> {
 try {
  const entries=parsePlayWorksheetEntries(colophon),catalog=await loadFactoryBase()
  if(!catalog)throw new Error('발행한 Play 코스 원천이 없습니다.')
  const sources=entries.map(entry=>{
   const unit=catalog.units.find(unit=>unit.id===entry.unitId),quiz=unit&&catalog.quizzes.find(quiz=>quiz.id===unit.quizId&&quiz.unitId===unit.id)
   const locations=catalog.islands.flatMap(island=>island.levels.filter(level=>level.unitIds.includes(entry.unitId)).map(level=>({island,level})))
   if(!unit||!quiz||locations.length!==1||locations[0].island.vLevel!==0||locations[0].level.vLevel!==0||!catalog.sourceRefs?.some(ref=>ref.kind==='worksheet'&&ref.id==='everyen-play:0'&&ref.unitId===unit.id)||playWorksheetUnitRevision(unit,catalog.courses,quiz)!==entry.unitRevision||entry.spec.words.some(word=>!unit.wordIds.includes(word)))throw new Error('워크시트 원천 유닛 개정·V0 위치·자료 연결이 달라졌습니다.')
   return {entry,unit}
  })
  const words=[...new Set(sources.flatMap(({unit})=>[...unit.wordIds]))]
  const db=createAdminClient() as unknown as SupabaseClient
  const [core,safe]=await Promise.all([db.from('dictionary_kid_core').select('word,kid_v_level').in('word',words),db.from('shared_dictionary').select('word,kid_safe').in('word',words)])
  if(core.error||safe.error||!Array.isArray(core.data)||!Array.isArray(safe.data)||words.some(word=>!core.data.some(row=>row.word===word&&row.kid_v_level===0)||!safe.data.some(row=>row.word===word&&row.kid_safe===true)))throw new Error('워크시트 낱말의 현재 V0 핵심·아이 적합성 관문을 통과하지 못했습니다.')
  for(const {entry} of sources){
   await readPlayWorksheetHtml(entry)
  }
  return {valid:true,issues:[]}
 }catch(error){return {valid:false,issues:[error instanceof Error?error.message:'워크시트 원문을 검사하지 못했습니다.']}}
}
