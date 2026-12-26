// art-src/game/tools/register-reviewed.test.cjs
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const crypto = require('node:crypto')
const { reviewedAssets } = require('./register-reviewed.cjs')
const sha = b => crypto.createHash('sha256').update(b).digest('hex')

test('real accepted WebP is registered without changing its bytes', () => {
  const root=path.resolve(__dirname,'../../..'),file=path.join(root,'apps/web/public/kids/papercut/island3-level-map.webp')
  const before=fs.readFileSync(file)
  assert.equal(reviewedAssets()['island3-level-map'].bytes,before.length)
  assert.deepEqual(fs.readFileSync(file),before)
})
test('changed review/art bytes and one-model reviews are rejected', () => {
  const parent=path.resolve(os.tmpdir()),root=fs.mkdtempSync(path.join(parent,'play-reviewed-'))
  try {
    const file='apps/web/public/kids/papercut/map.webp',bytes=Buffer.from('fixture image')
    fs.mkdirSync(path.dirname(path.join(root,file)),{recursive:true});fs.writeFileSync(path.join(root,file),bytes)
    const reviews=['first','second'].map((model,i)=>{
      const body=JSON.stringify({verdict:'PASS',configured_model:model,input_sha256:sha(bytes)})
      fs.writeFileSync(path.join(root,`review-${i}.json`),body)
      return {path:`review-${i}.json`,verdict:'PASS',configured_model:model,sha256:sha(body)}
    })
    const receipt={reviews,files:[{path:file,sha256:sha(bytes),size:[2,2],bytes:bytes.length}]}
    const write=()=>fs.writeFileSync(path.join(root,'receipt.json'),JSON.stringify(receipt))
    write();assert.equal(reviewedAssets(root,['receipt.json']).map.w,2)
    assert.equal(reviewedAssets(root,[receipt]).map.w,2)
    fs.appendFileSync(path.join(root,file),'changed');assert.throws(()=>reviewedAssets(root,['receipt.json']),/Art bytes changed/)
    fs.writeFileSync(path.join(root,file),bytes);fs.appendFileSync(path.join(root,'review-0.json'),' ')
    assert.throws(()=>reviewedAssets(root,['receipt.json']),/Review bytes changed/)
    const same=JSON.stringify({verdict:'PASS',configured_model:'first',input_sha256:sha(bytes)})
    receipt.reviews=receipt.reviews.map((row,i)=>{fs.writeFileSync(path.join(root,`review-${i}.json`),same);return {...row,configured_model:'first',sha256:sha(same)}})
    write();assert.throws(()=>reviewedAssets(root,['receipt.json']),/Two distinct/)
  } finally {
    assert.equal(path.dirname(path.resolve(root)),parent)
    assert.ok(path.basename(root).startsWith('play-reviewed-'))
    fs.rmSync(root,{recursive:true,force:true})
  }
})
