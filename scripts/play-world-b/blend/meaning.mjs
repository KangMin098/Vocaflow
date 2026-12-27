// scripts/play-world-b/blend/meaning.mjs
// B-only post-assembly probe. No course registration, recorder, synthetic speech or persistence.
const pair=['ring','sing']
const clips={ring:'/kids/media/letter-island/words/ring.wav',sing:'/kids/media/phonics-island/words/sing.wav'}
const opposite=word=>word==='ring'?'sing':'ring'
export const printed=word=>[word[0],'i','ng']

// A's onAttempt precedes its motion and final playback. It cannot itself open this stage.
export function millResult(row, event) {
  if(row?.allowed!==true || !['i3-l11-u4-day-3','i3-l11-u6-day-4'].includes(row.id) ||
    event?.course!==row.id || event.revision!==row.revision || !row.activity || event.activity!==row.activity.id ||
    event.selectedClipEnded!==true || event.interrupted!==false ||
    event.demonstration!==false || event.pendingAssessment!==false) return null
  const a=event.attempt, word=a?.ask?.say
  if(!pair.includes(word) || a.heardFull!==true || a.ask.clip!==clips[word] ||
      a.ask.goal!==word[0] || a.ask.contrast!==opposite(word)[0] || ![word[0],opposite(word)[0]].includes(a.picked) ||
      a.ask.tests?.length!==1 || a.ask.tests[0]!==word[0]) return null
  const made=a.picked===word[0]?word:opposite(word)
  return {assembled:made,action:made==='sing'?'perform':'lift',retry:made!==word}
}

export function afterMill(row,event) {
  const result=millResult(row,event)
  if(!result || result.retry || event.completed!==true) return null
  const a=event.attempt
  return {assembled:result.assembled,practice:true,priorHelp:a.firstTry!==true||a.hinted!==false||event.replays!==0}
}

// Only used after app-side eligibility, consent and assessment checks. No automatic launch.
export function followUp(row,event,random){
  const outcome=afterMill(row,event)
  return outcome ? new MeaningProbe(random,false,outcome.priorHelp) : null
}

// No deterministic echo of the assembled word or its side. Even a correct answer is practice.
export class MeaningProbe {
  #goal
  #choices
  #random
  #phase='idle'
  #history=[]
  #hinted=false
  #replays=0
  #heard=false
  #cancel
  #read
  #priorHelp
  constructor(random, readingOnly=false,priorHelp=false) {
    this.#priorHelp=priorHelp
    this.#random=random
    this.#read=readingOnly
    this.#goal=pair[Math.floor(random()*2)]
    this.#shuffle()
  }
  #shuffle() { this.#choices=this.#random()<0.5?[...pair]:[...pair].reverse() }
  get attempts(){ return this.#history.slice() }
  view() {
    const phase=this.#phase
    const picked=phase==='result'||phase==='done'?this.#history.at(-1).picked:null
    return {phase,picked,choices:[...this.#choices],
      text:this.#read && phase!=='closed'?this.#goal:null,
      canHint:phase==='ready' && this.#history.length>=2 && !this.#hinted,
      hint:this.#hinted && phase==='ready'?this.#goal:null}
  }
  async listen(play, timeoutMs=8000) {
    if(!['idle','ready','retry'].includes(this.#phase)) return false
    if(this.#phase==='ready') this.#replays++
    this.#heard=false
    if(this.#read) {this.#phase='ready'; return true}
    this.#phase='listening'
    const cancel=new AbortController()
    this.#cancel=cancel
    const timer=setTimeout(()=>cancel.abort(),timeoutMs)
    try {
      const aborted=new Promise(resolve=>cancel.signal.addEventListener('abort',()=>resolve(false),{once:true}))
      const ended=await Promise.race([play(clips[this.#goal],cancel.signal),aborted])
      if(cancel.signal.aborted) {this.close();return false}
      if(ended!==true) {this.close();return false}
      this.#phase='ready'
      this.#heard=true
      return true
    } catch { this.close();return false } finally { clearTimeout(timer) }
  }
  help() { if(this.view().canHint) this.#hinted=true }
  pick(slot) {
    if(this.#phase!=='ready'||![0,1].includes(slot)) return null
    const picked=this.#choices[slot],goal=this.#goal
    const attempt=Object.freeze({ask:Object.freeze({say:goal,clip:this.#read?null:clips[goal],
      goal,contrast:opposite(goal),tests:Object.freeze([goal])}),picked,right:picked===goal,
      firstTry:this.#history.length===0,heardFull:this.#heard,hinted:this.#hinted,
      priorHelp:this.#priorHelp,replays:this.#replays,practice:true})
    this.#history.push(attempt)
    this.#phase='result'
    return attempt
  }
  // Resolve the child's actual action before resetting; never turn a wrong choice into the right animation.
  settle() {
    if(this.#phase!=='result') return
    if(this.#history.at(-1).right) this.#phase='done'
    else {this.#phase='retry'; this.#shuffle()}
  }
  close(){ this.#phase='closed';this.#cancel?.abort() }
}

// Same five-minute foreground window and task material. Only fully heard utterances count.
export function compareExposure(game, baseline) {
  function totals(sample) {
    if(!sample || sample.durationMs!==300000 || sample.foreground!==true ||
       sample.realPlayback!==true || !sample.condition || !Array.isArray(sample.events)) return null
    let words=0,sentences=0,end=0,replays=0
    for(const e of sample.events) {
      if(!e || !Number.isFinite(e.start)||!Number.isFinite(e.end)||e.start<end||e.end<=e.start) return null
      end=e.end
      if(e.ended!==true || end>300000) continue
      if(e.verified!==true || !['word','sentence'].includes(e.kind)) return null
      if(e.kind==='word') words++
      else sentences++
      if(e.replay) replays++
    }
    return {words,sentences,replays}
  }
  const a=totals(game),b=totals(baseline)
  if(!a||!b||game.condition!==baseline.condition||!b.words&&!b.sentences) return {status:'unmeasured'}
  return {game:a,baseline:b,status:a.words>=b.words&&a.sentences>=b.sentences?'pass':'short'}
}
