/** node scripts/textbook/lineage.mjs <factory-directory> <outputs-directory> <new-report.json>
 * Offline inventory. Never writes in the factory, exports source or actor data,
 * issues approvals, or treats identical volume hashes as shared review authority.
 */
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync, existsSync, realpathSync } from 'node:fs'
import { resolve, join, dirname, sep } from 'node:path'

const sha = data => createHash('sha256').update(data).digest('hex')
// Matches canonicalJson in apps/web/src/lib/csat/map/v62 for parsed JSON.
function canonical(x) {
  if (Array.isArray(x)) return '[' + x.map(canonical).join(',') + ']'
  if (x && typeof x === 'object') return '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + canonical(x[k])).join(',') + '}'
  if (typeof x === 'number' && !Number.isFinite(x)) throw Error('nonfinite')
  return JSON.stringify(x)
}
const hash = x => sha(canonical(x))
const parse = f => JSON.parse(readFileSync(f,'utf8').replace(/^\uFEFF/, ''))
const uuid = s => typeof s === 'string' && /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(s)
const same = (a,b) => hash([...a].sort()) === hash([...b].sort())
function inventory(factory, outputs) {
  const db = {packet:new Map(), import:new Map(), review:new Map()}
  for (const f of readdirSync(factory,{withFileTypes:true})) {
    const m = /^(packet|import|review)-([a-f\d-]+)\.json$/i.exec(f.name)
    if (!m) continue
    if (!f.isFile() || !uuid(m[2])) throw Error('invalid file')
    const path = join(factory,f.name)
    const r = parse(path)
    if (r.id !== m[2] || db[m[1]].has(r.id)) throw Error('duplicate or misplaced record')
    db[m[1]].set(r.id, r)
  }
  const exports = []
  const reviews = new Map()
  const file = path => join(outputs,path)
  function add(path, volume, req) {
    const match = req && db.import.get(req.ref.import_id)
    const digest = hash(volume)
    const refBound = !req ? null : !!match && req.ref.packet_id === match.packet_id &&
      req.ref.packet_digest === match.packet_digest && req.target.packet_digest === match.packet_digest &&
      req.target.volume_digest === digest && digest === match.volume_digest &&
      hash(req.target.items) === hash(volume.activities.map(a => ({id:a.id,digest:hash(a)})))
    exports.push({path, bytes_sha256:sha(readFileSync(file(path.split('#')[0]))), canonical_sha256:digest, refBound,
      bound_import:refBound ? sha(match.id) : null})
  }
  for (const name of readdirSync(outputs).sort()) {
    if (/^vocab-pilot-(?:final|reviewed|r\d+)$/.test(name)) {
      const path = name + '/volume.json'
      if (existsSync(file(path))) add(path,parse(file(path)))
    }
    if (/^authenticated-new-requests(?:-r\d+)?\.json$/.test(name)) {
      parse(file(name)).forEach((r,n) => add(name+'#'+n,r.volume,r))
    }
    if (/^authenticated-claude-reviews(?:-r\d+)?\.json$/.test(name)) {
      parse(file(name)).forEach((r,n) => {
        const key = hash(r)
        reviews.set(key,[...(reviews.get(key)??[]),name+'#'+n])
      })
    }
  }
  for (const name of ['A-reading','B-vocab-2','B-vocab-3','C-map','D-syntax']) {
    const path = 'samples-reviewed/'+name+'/result.json'
    if (existsSync(file(path))) add(path,parse(file(path)))
  }
  const imports = [...db.import.values()].map(i => {
    const p = db.packet.get(i.packet_id)
    const v = i.volume
    const digest = hash(v)
    const valid = !!p && p.schema === 'vf.local-sample-packet/1' && uuid(p.producer_uid) &&
      hash(p) === i.packet_digest && digest === i.volume_digest && p.order.series === v.series &&
      p.order.step === v.step && p.order.goal === v.goal && p.order.quantity === v.activities.length &&
      new Set(v.activities.map(a=>a.id)).size === v.activities.length && v.activities.every(a => {
        const text = a.passage || v.activities.find(x => x.id === a.passage_ref)?.passage
        return !!text && p.sources.some(s => s.content === text)
      })
    const records = [...db.review.values()].filter(r=>r.import_id === i.id).map(r => {
      const a = r.review
      const separated = uuid(r.reviewer_uid) && uuid(p?.producer_uid) && r.reviewer_uid !== p.producer_uid
      const fixture = /synthetic|fixture|test-contract/i.test(a.reviewer.session) || a.items.some(x=>/synthetic negative fixture/i.test(x.why))
      const expected = a.items.some(x=>x.verdict==='fail')?'fail':a.items.some(x=>x.verdict==='hold')?'hold':'pass'
      const bound = valid && separated && a.schema === 'vf.local-sample-review/1' && a.reviewer.kind==='ai' &&
        a.reviewer.model==='claude' && !!a.reviewer.session?.trim() && a.volume_digest===digest && a.packet_digest===i.packet_digest &&
        a.items.length===v.activities.length && a.conclusion===expected && v.activities.every(x=>a.items.some(y=>
          x.id===y.id && y.digest===hash(x) && ['pass','fail','hold'].includes(y.verdict)))
      const key = hash(a)
      return { review_record:sha(r.id), review_sha256:key, separated, bound, fixture, verdict:bound?expected:'invalid', outputs:reviews.get(key)??[] }
    })
    const prev = db.import.get(i.previous_import)
    const changed = prev ? v.activities.filter((x,n)=>hash(x)!==hash(prev.volume.activities[n]??null)).map(a=>a.id) : []
    const replacementValid = !i.previous_import ? !i.replaced_ids.length :
      !!prev && prev.packet_id===i.packet_id && hash(prev.volume)===prev.volume_digest &&
      prev.volume.activities.length===v.activities.length && changed.length>0 && same(changed,i.replaced_ids) &&
      v.activities.every((x,n)=>x.id===prev.volume.activities[n].id && x.type===prev.volume.activities[n].type)
    return {import_record:sha(i.id), packet_record:sha(i.packet_id), packet_sha256:p?hash(p):null, packet_revision:p?.revision,
      series:['reading','vocab','syntax'].includes(v.series)?v.series:'other', step:Number(v.step), activities:v.activities.length,
      volume_sha256:digest, bound:valid, previous:i.previous_import?sha(i.previous_import):null,
      replaced:changed.length, retained:prev?v.activities.length-changed.length:null, replacement_valid:replacementValid,
      records, distinct_review_payloads:new Set(records.map(r=>r.review_sha256)).size}
  })
  for (const i of imports) {
    const parent = imports.find(p=>p.import_record===i.previous)
    i.matching_prior_rejection = !parent?null:parent.records.some(r=>{
      const record=[...db.review.values()].find(v=>sha(v.id)===r.review_record)
      const item=[...db.import.values()].find(v=>sha(v.id)===i.import_record)
      return r.bound && same(record.review.items.filter(x=>x.verdict!=='pass').map(x=>x.id),item.replaced_ids)
    })
    i.has_linked_pass = i.bound && i.replacement_valid && (!i.previous || i.matching_prior_rejection) &&
      i.records.some(r=>r.bound && r.verdict==='pass' && !r.fixture && r.outputs.length)
  }
  for(const o of exports) {
    const matched = imports.filter(i=>i.volume_sha256===o.canonical_sha256 && i.bound)
    o.same_content_imports=matched.length
    o.has_matching_pass=matched.some(i=>i.has_linked_pass && (o.refBound===null || o.bound_import===i.import_record))
  }
  const html = ['everyEN-student.html','everyEN-teacher.html','vocab-pilot-reviewed/student.html','vocab-pilot-reviewed/teacher.html'].filter(p=>existsSync(file(p))).map(path=>({path,bytes_sha256:sha(readFileSync(file(path))),review_binding:'not_inferred_from_volume'}))
  return {schema:'vf.everyen-content-lineage/1', scope:'Local record binding only. Distinct operator fields cannot attest AI identity. Matching volume content grants no review transfer. HTML not covered by JSON review. No publication or content grading.',
    counts:{packets:db.packet.size,imports:imports.length,reviews:db.review.size,distinct_volumes:new Set(imports.map(i=>i.volume_sha256)).size,
      orphan_reviews:[...db.review.values()].filter(r=>!db.import.has(r.import_id)).length,
      orphan_packets:[...db.packet.values()].filter(p=>!imports.some(i=>i.packet_record===sha(p.id))).length},
    unlinked_packet_sha256:[...db.packet.values()].filter(p=>!imports.some(i=>i.packet_record===sha(p.id))).map(hash),
    unlinked_reviews:[...reviews].filter(([key])=>!imports.some(i=>i.records.some(r=>r.review_sha256===key))).flatMap(([,paths])=>paths),
    imports,exports,html}
}
try {
  const [factory,outputs,dest] = process.argv.slice(2)
  if (!factory || !outputs || !dest) throw Error('arguments')
  if ((realpathSync(dirname(resolve(dest)))+sep).startsWith(realpathSync(factory)+sep)) throw Error('factory output forbidden')
  const result=inventory(factory,outputs)
  writeFileSync(dest, JSON.stringify(result,null,2)+'\n',{flag:'wx'})
  console.log(JSON.stringify(result.counts))
} catch {
  console.error('lineage failed: check input directories, JSON records and unused report path')
  process.exitCode=1
}
