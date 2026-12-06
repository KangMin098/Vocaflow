// scripts/lcp/sourcing/runs/20261206-free-kids-books/enrich.mjs
// 에이전트가 항목별로 작성한 curation.txt를 enrichment.json으로 옮긴다. 내용 판단·DB쓰기는 하지 않는다.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const here=path.dirname(fileURLToPath(import.meta.url))
const profiles={s:[.65,.8,.4],y:[.2,.85,.65],n:[.3,.8,.65],a:[.1,.7,.85]}
const out={}
for(const line of fs.readFileSync(path.join(here,'curation.txt'),'utf8').split(/\r?\n/).filter(Boolean)){
 const [id,genres,profile,cautions,appeal]=line.split('|')
 if(out[id])throw new Error('duplicate '+id)
 if(genres==='X'){out[id]={exclude_reason:profile};continue}
 if(!/^\d+$/.test(id)||!appeal||appeal.length<15||appeal.length>240||!profiles[profile])throw new Error('invalid '+id)
 const [child,teen,adult]=profiles[profile]
 out[id]={genres:genres.split(','),audience_fit:{child,teen,adult},cautions:cautions?cautions.split(';'):[],appeal}
}
fs.writeFileSync(path.join(here,'enrichment.json'),JSON.stringify(out,null,1)+'\n')
console.log(`judgments ${Object.keys(out).length}`)
