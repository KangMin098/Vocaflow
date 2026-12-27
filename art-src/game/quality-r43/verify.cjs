// art-src/game/quality-r43/verify.cjs
const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { execFileSync } = require('node:child_process')
const assert = require('node:assert/strict')
const root = path.resolve(__dirname, '../../..')
const base = 'art-src/game/quality-r43/'
const git = process.argv.find(a => a.startsWith('--commit='))?.slice(9)
const bytes = file => git ? execFileSync('git',['show',git+':'+file],{cwd:root,maxBuffer:32*1024*1024}) : fs.readFileSync(path.join(root,file))
const json = name => JSON.parse(bytes(base + name + '.json'))
const hash = data => createHash('sha256').update(data).digest('hex')
function exact(ref) {
  const data = bytes(ref.path)
  if (hash(data) === ref.sha256) return
  if (!/\.(?:json|ts|tsx|mts|css|md)$/.test(ref.path)) throw Error(ref.path)
  const lf=data.toString().replaceAll('\r\n','\n')
  // The reviewed fixture retained one final CRLF before Git normalized text.
  assert.ok([hash(lf),hash(lf.replace(/\n$/,'\r\n')),hash(lf.replaceAll('\n','\r\n'))].includes(ref.sha256),ref.path)
}
const art=json('priority'), app=json('app-r2')
for(const r of [art.policy,art.reference,art.table,art.resolver,app.input,app.previous,...app.sources])exact(r)
for(const r of art.items) {
  exact(r.png)
  exact(r.webp)
  assert.equal(r.webp.path,'apps/web/public'+r.picture.src)
}
for (const [id,model] of [['sol','gpt-6.2-sol'],['terra','gpt-6.1-terra']]) {
  for (const [suffix,input] of [['art','priority'],['app-r2','app-r2']]) {
    const vote=json(id+'-'+suffix)
    assert.equal(vote.selected_model,model)
    assert.equal(vote.actual_response_model,null)
    exact({path:base+input+'.json',sha256:vote.input_sha256})
    if(suffix==='art') for(const item of art.items){
      const v=vote.items.find(x=>x.word===item.word)
      assert.equal(v.verdict,'PASS')
      assert.equal(v.png_sha256,item.png.sha256)
      assert.equal(v.webp_sha256,item.webp.sha256)
    } else {
      assert.equal(vote.artwork_connection,'PASS')
      assert.equal(vote.screen_verdict,'PASS')
    }
  }
}
if (!git) {
  for(const r of app.captures)exact(r)
  const report=JSON.parse(bytes(app.captures.find(x=>x.path.endsWith('results.json')).path))
  for(const k of ['errors','writes','failures','missing'])assert.equal(report[k].length,0)
  assert.equal(report.results.length,6)
}
console.log('R43 sing/hike + three word-change activities PASS',git||'local capture check')
