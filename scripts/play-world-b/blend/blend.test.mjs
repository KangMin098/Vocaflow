// scripts/play-world-b/blend/blend.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import sharp from 'sharp'
import {generate,inspect,wav} from './audit.mjs'
import {eligible,lessons,validLesson,resolvePicture,history} from './scope.mjs'
import {printed,MeaningProbe,afterMill,millResult,followUp,compareExposure} from './meaning.mjs'

const courses=generate()
const released=JSON.parse(readFileSync(new URL('../../../scripts/kids/phonics-island/phonics-island-release.bundle.json',import.meta.url))).courses
const day=p=>courses.find(c=>c.id===p.id)
const primary=lessons[1]

test('150 exact days, 30 changes, only the intended eleven slots and meanings',()=>{
  assert.equal(courses.length,150)
  assert.equal(new Set(courses.map(c=>c.id)).size,150)
  assert.equal(courses.flatMap(c=>c.activities.filter(a=>a.kind==='word-change')).length,30)
  for(const c of courses)assert.deepEqual([c],released.filter(r=>r.id===c.id))
  assert.equal(new Set(lessons.map(p=>p.id)).size,11)
  for(const p of lessons){
    const c=day(p)
    assert.ok(validLesson(c,p,released.find(r=>r.id===c.id)))
    const edited=structuredClone(c)
    edited.activities[p.slot-1].target.ko='다른 뜻'
    assert.ok(!validLesson(edited,p,edited))
    const [a,b]=p.pair
    assert.deepEqual(a.spans.with(p.changed,b.change),b.spans)
    if(p.pattern==='split')assert.equal(b.linked.map(i=>b.spans[i]).join(''),b.word[1]+'e')
    assert.ok(history(courses,p,b.word).some(e=>e.phase==='earlier'))
  }
  assert.deepEqual(printed('sing'),['s','i','ng'])
  assert.deepEqual(lessons.map(p=>p.pair[0].spans.join('-')),[
    'sh-i-p','r-i-ng','r-i-ng','p-i-ck','t-r-y','n-a-m-e','b-i-k-e','f-i-n-e','t-ai-l','b-oo-k','p-ar-k'])
  assert.deepEqual(lessons.slice(1,3).map(p=>history(courses,p,'sing').filter(e=>e.phase==='earlier').length),[4,16])
})

test('binding rejects wrong original, duplicate and wrong gloss; missing/corrupt/empty cells are excluded',async()=>{
  const w=day(primary).activities[0].target
  const b={word:'sing',meanings:[w.ko],original:w.picture,picture:{x:0,y:0,rows:1,columns:1,src:'local'},source_sha256:'a'.repeat(64)}
  assert.ok(resolvePicture(w,[b]))
  for(const bindings of [[b,b],[{...b,meanings:['반지']}],[{...b,original:{...w.picture,x:2}}]])
    assert.equal(resolvePicture(w,bindings),null)
  const blank=await sharp({create:{width:100,height:100,channels:4,background:'#00000000'}}).png().toBuffer()
  for(const bytes of [null,Buffer.from('bad'),blank]) {
    assert.equal((await inspect(bytes,w.picture)).ink,false)
    assert.equal(wav(bytes),false)
  }
  assert.equal((await inspect(blank,w.picture,b.source_sha256)).error,'image-hash')
})

// Hypothetical receipts exercise the predicate only; no real asset is approved by this test.
function sample(p){
  const activity=structuredClone(day(p).activities[p.slot-1])
  const cards=[activity.from,activity.target].map(({word,ko,picture,audio},i)=>{
    const cell={ink:true,picture,hash:String(i).repeat(64)}
    return {word,ko,spelling:p.pair[i],original:cell,current:cell,display:cell,voice:{src:audio,playable:true,hash:'a'.repeat(64)}}
  })
  const row={id:p.id,revision:'1',slot:p.slot,pattern:p.pattern,activity,cards,complete:true,matched:true}
  const receipt={course:p.id,revision:'1',activity:structuredClone(activity),millCommit:'b'.repeat(40),
    r41:'PASS',courseApproved:true,splitVowel:true,rhoticReviewed:true,namingContext:true,
    cards:cards.map(c=>({word:c.word,ko:c.ko,imageHash:c.display.hash,clipHash:c.voice.hash,
      original:c.original.picture,picture:c.display.picture,audio:c.voice.src,meaningReviewed:true,rights:true,r14:true}))}
  return {row,receipt}
}
test('no receipt, no matching deployment, no approved picture or no verified audio means no offer',()=>{
  for(const p of lessons){
    const {row,receipt}=sample(p)
    assert.equal(eligible(row,null),false)
    assert.equal(eligible(row,receipt),true)
    for(const k of ['r14','rights','meaningReviewed','audio','ko','original','picture','clipHash','imageHash']){
      const copy=structuredClone(receipt)
      delete copy.cards[1][k]
      assert.equal(eligible(row,copy),false,k)
    }
    for(const k of ['current','display','voice']){
      const copy=structuredClone(row)
      delete copy.cards[0][k]
      assert.equal(eligible(copy,receipt),false,k)
    }
    if(p.pattern==='split')assert.equal(eligible(row,{...receipt,splitVowel:false}),false)
    if(p.pattern==='rhotic')assert.equal(eligible(row,{...receipt,rhoticReviewed:false}),false)
    if(p.pair[0].word==='name')assert.equal(eligible(row,{...receipt,namingContext:false}),false)
  }
})
test('both days require completed assembly, full target and result audio, no pending independent question',async()=>{
  for(const p of lessons.slice(1,3)){
    const {row}=sample(p)
    const e={course:p.id,revision:'1',activity:row.activity.id,completed:true,selectedClipEnded:true,
      interrupted:false,demonstration:false,pendingAssessment:false,replays:0,
      attempt:{ask:{say:'sing',clip:row.activity.target.audio,goal:'s',contrast:'r',tests:['s']},
        heardFull:true,firstTry:true,hinted:false,picked:'s'}}
    assert.equal(afterMill(row,e),null)
    row.allowed=true
    assert.deepEqual(afterMill(row,e),{assembled:'sing',practice:true,priorHelp:false})
    assert.deepEqual(millResult(row,{...e,completed:false,attempt:{...e.attempt,picked:'r'}}),
      {assembled:'ring',action:'lift',retry:true})
    assert.equal(millResult(row,e).action,'perform')
    assert.equal(followUp(row,{...e,demonstration:true},Math.random),null)
    const probe=followUp(row,{...e,replays:1},()=>0)
    await probe.listen(async src=>src===row.activity.from.audio)
    const attempt=probe.pick(0)
    assert.ok(attempt.firstTry && attempt.priorHelp && attempt.practice && attempt.right)
    for(const change of [{completed:false},{selectedClipEnded:false},{interrupted:true},{revision:'2'},
      {pendingAssessment:true},{demonstration:true},{attempt:{...e.attempt,picked:'r'}},{attempt:{...e.attempt,heardFull:false}}])
      assert.equal(afterMill(row,{...e,...change}),null)
  }
})

test('failed, timed out, interrupted or late audio cannot record a choice',async()=>{
  for(const play of [async()=>false,async()=>{throw Error('offline')},()=>new Promise(()=>{})]){
    const g=new MeaningProbe(()=>0)
    assert.equal(await g.listen(play,10),false)
    assert.equal(g.view().phase,'closed')
    assert.equal(g.pick(0),null)
  }
  const g=new MeaningProbe(()=>0)
  let finish
  const playing=g.listen(()=>new Promise(r=>{finish=r}))
  assert.equal(g.pick(1),null)
  g.close()
  finish(true)
  assert.equal(await playing,false)
  assert.equal(g.attempts.length,0)
  assert.equal(new MeaningProbe(()=>0).view().phase,'idle')
})

test('first response, replay, retries and explicit help remain separate',async()=>{
  const g=new MeaningProbe(()=>0)
  const play=async src=>src.endsWith('/ring.wav')
  await g.listen(play)
  await g.listen(play)
  g.help()
  assert.equal(g.view().hint,null)
  const first=g.pick(1)
  assert.ok(first.firstTry&&first.heardFull&&!first.right&&!first.hinted&&first.replays===1)
  assert.equal(g.view().picked,'sing')
  assert.equal(g.pick(0),null)
  g.settle()
  await g.listen(play)
  g.pick(1)
  g.settle()
  await g.listen(play)
  g.help()
  assert.equal(g.view().hint,'ring')
  const last=g.pick(0)
  assert.ok(last.hinted&&!last.firstTry&&last.right)
  assert.equal(g.attempts[0],first)
  g.settle()
  assert.equal(g.view().phase,'done')
})

test('12,000 meaning trials; two visible objects, independent goal, no audio-mode visual clue',async()=>{
  let seed=2801,previous=0
  function rng(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const hits=Array(7).fill(0)
  for(const goal of [0,1]){
    const seq=[goal*.9,.1]
    const g=new MeaningProbe(()=>seq.shift())
    await g.listen(async()=>true)
    assert.deepEqual(g.view(),{phase:'ready',choices:['ring','sing'],text:null,hint:null,canHint:false,picked:null})
  }
  for(let i=0;i<12000;i++){
    const assembled=rng()<.5?'sing':'ring'
    const g=new MeaningProbe(rng,true)
    await g.listen()
    const {text,choices}=g.view()
    const answer=choices.indexOf(text)
    const strategies=[0,Math.floor(rng()*2),i%2,previous,choices.indexOf('ring'),choices.indexOf(assembled),text.length%2]
    strategies.forEach((slot,k)=>{hits[k]+=Number(slot===answer)})
    previous=answer
    const a=g.pick(answer)
    assert.ok(a.right&&!a.heardFull&&a.ask.clip===null&&a.practice)
  }
  console.log('left/random/alternate/previous/gold/assembled/length',hits)
  assert.ok(hits.every(n=>Math.abs(n-6000)<240))
})

test('M6 requires comparable foreground playback; synthetic fixtures check accounting only',()=>{
  const sample={durationMs:300000,condition:'same',realPlayback:true,foreground:true,events:[
    {start:0,end:500,kind:'word',verified:true,ended:true,replay:true},
    {start:501,end:800,kind:'word',verified:true,ended:false},
    {start:299980,end:300200,kind:'sentence',verified:true,ended:true}]}
  for(const invalid of [null,{realPlayback:false},{durationMs:250000},{foreground:false},{condition:'other'}])
    assert.equal(compareExposure(invalid&&{...sample,...invalid},sample).status,'unmeasured')
  assert.deepEqual(compareExposure(sample,sample).game,{words:1,sentences:0,replays:1})
  assert.equal(compareExposure({...sample,events:[]},sample).status,'short')
})
