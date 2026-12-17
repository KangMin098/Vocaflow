// tsx --tsconfig apps/web/tsconfig.json scripts/textbook/everyen-compare.mts <edition-dir> <new-report.json> [worksheet.json]
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { parseLocalSample, renderLocalSample } from '../../apps/web/src/lib/textbook/local-sample'
import { evaluate, worksheet, type QualityPack } from '../../apps/web/src/lib/textbook/market-quality'
import { qualityBrief } from '../../apps/web/src/lib/textbook/quality-brief'
import { buildQuality } from '../../apps/web/src/lib/textbook/quality-package'

const [dir,out,file] = process.argv.slice(2)
if (!dir || !out) throw Error('edition-directory new-report.json [worksheet.json]')
const read = (p:string)=>readFileSync(p,'utf8').replace(/^\uFEFF/,'')
const student=read(join(dir,'student.html')), teacher=read(join(dir,'teacher.html'))
const source=join(dir,existsSync(join(dir,'volume.json'))?'volume.json':'result.json')
let pack:QualityPack
if (existsSync(source)) {
  const v=parseLocalSample(JSON.parse(read(source)))
  if (renderLocalSample(v,'student')!==student || renderLocalSample(v,'teacher')!==teacher) throw Error('render_mismatch')
  pack=buildQuality(v)
} else {
  const digest=createHash('sha256').update(JSON.stringify([student,teacher])).digest('hex')
  pack={digest,brief:qualityBrief('',''),findings:[],worksheet:worksheet(digest)}
}
const input=file?JSON.parse(read(file)):pack.worksheet
const data=input.data??input.worksheet??input
const report=evaluate(pack,data)
writeFileSync(out,JSON.stringify({advisoryOnly:true,publication:false,claimAuthorized:false,
  scope:existsSync(source)?'volume_and_renders':'html_pair_only_no_item_preflight',brief:pack.brief,data,report},null,2),{flag:'wx'})
console.log(report.status,report.findings.length)
