// scripts/kids/voice/publish-stem-ten.mjs
// 새 STEM 10권의 검사 통과 낭독만 원문 초안에 연결한다. 기본은 계획, 쓰기는 --commit과 VOICE_PUBLISH_APPROVED=1.
import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'
import { loadConfig, VOICE_DIR } from './queue/config.mjs'
import { LEDGER_FILE, QUEUE_FILE, readJsonFile } from './queue/queue.mjs'
import { publish } from './queue/publish.mjs'
import { draftDirection } from '../../../apps/web/src/lib/play-content/narration.ts'
import { isDeepStrictEqual } from 'node:util'
import { stemTenPlan } from './stem-ten.mjs'

const { directions } = JSON.parse(fs.readFileSync(path.join(VOICE_DIR,'stem-ten-directions.json'),'utf8'))
stemTenPlan()
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession:false } })
const ids = directions.map(d => d.book_id)
const {data,error} = await db.from('library_books')
  .select('id,title,illustrations,age_band,license,slate:curation_metadata->play_slate_p500,b:play_book_bundles(id,status,edition_id,revision,elements)')
  .in('id',ids)
if (error || data.length !== ids.length) throw Error('선정표 조회 실패')
const eligible = []
const rows = new Map()
for(const d of directions) {
  const b = data.find(x => x.id === d.book_id)
  const row = b.b.find(x => !x.edition_id)
  const pages = [...b.illustrations].sort((a,b)=>a.idx-b.idx).map(p=>p.alt?.trim()).filter(Boolean)
  const {island,bundle_revision,...source} = d
  if (!b.slate?.stem || 'excluded' in b.slate || b.age_band !== 'kids' || b.license !== 'CC BY 4.0' ||
    row?.status !== 'draft' || row.elements.story?.source !== 'original' || row.elements.level !== island ||
    !isDeepStrictEqual(source,draftDirection({id:b.id,title:b.title,pages,island}))) {
    console.log('보류',b.title)
    continue
  }
  rows.set(b.id,row)
  eligible.push(b.id)
}
const ledger = readJsonFile(LEDGER_FILE), queue = readJsonFile(QUEUE_FILE)
for(const set of ['clear','story']) {
  const args = {ledger,queue,cfg:loadConfig().cfg,set,directions,bookIds:eligible}
  const dry = await publish(args,{log:()=>{}})
  const changed = dry.plans.filter(p => !p.skip && !p.unchanged)
  for(const p of changed) {
    const row = rows.get(p.book_id)
    if (p.bundle_id !== row.id || p.revision !== row.revision) throw Error('꾸러미 개정 충돌')
    console.log(set,p.book_id,p.diff.before,'→',p.diff.after,'clips',p.diff.v2_after)
  }
  if (!changed.length || !process.argv.includes('--commit')) continue
  const result = await publish({...args,bookIds:changed.map(p=>p.book_id),commit:true},{log:()=>{}})
  if (result.written !== changed.length) throw Error('저장 수 불일치')
  const check = await db.from('play_book_bundles').select('id,status,elements_sha256').in('id',changed.map(p=>p.bundle_id))
  if (check.error || !changed.every(p=>check.data.some(b=>b.id===p.bundle_id && b.status==='draft' && b.elements_sha256===p.sha))) throw Error('저장 결과 불일치')
  console.log('verified', result.written)
}
