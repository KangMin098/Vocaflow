// art-src/game/quality-r44/verify.cjs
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

const table = 'apps/web/src/lib/play-content/reviewed-phonics-pictures-r44.generated.json'
const records = JSON.parse(bytes(table))
const models = {sol:'gpt-6.2-sol',terra:'gpt-6.1-terra'}
function vote(id, suffix, input) {
  const v=json((suffix.startsWith('u')?'../quality-r44/':'')+id+'-'+suffix)
  assert.equal(v.selected_model,models[id])
  assert.equal(v.actual_response_model,null)
  exact({path:path.posix.normalize(base+input+'.json'),sha256:v.input_sha256})
  return v
}
assert.equal(records.length,6)
for(const record of records){
  const word=record.word
  const retry=['hang','kick'].includes(word)
  const packet=retry?'unit-r2':'unit-next'
  const source=json(packet)
  exact(source.policy)
  exact(source.reference)
  const item=source.items.find(x=>x.word===word)
  assert.deepEqual(record.original,item.original)
  assert.deepEqual(record.meanings,item.meanings)
  exact(item.png)
  exact(item.webp)
  exact({path:'apps/web/public'+record.picture.src,sha256:item.webp.sha256})
  const unit=word==='kick'?6:4
  for(const id of Object.keys(models)){
    const art=vote(id,retry?'r2':'next',packet).items.find(x=>x.word===word)
    assert.equal(art.verdict,'PASS')
    assert.equal(art.png_sha256,item.png.sha256)
    assert.equal(art.webp_sha256,item.webp.sha256)
    const screen=vote(id,'u'+unit,'../quality-r44/unit-'+unit)
    const shown=screen.items.find(x=>x.word===word)
    assert.equal(shown.verdict,'PASS')
    assert.equal(shown.webp_sha256,item.webp.sha256)
  }
}
console.log('R44: 6 exact pictures, two art and display decisions each. Whole-screen holds remain separate.')
