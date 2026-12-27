// scripts/play-world-b/blend/scope.mjs
import { isDeepStrictEqual as same } from 'node:util'

// These are written spans, never a playlist of isolated sounds.
// A split vowel has two spelling positions but one nucleus and no final /e/.
const plans = [
  ['11-u1','sh i p','배','sh o p','가게','ou','vowel'],
  ['11-u4','r i ng','반지','s i ng','노래하다','ks','onset'],
  ['11-u6','r i ng','반지','s i ng','노래하다','ks','onset'],
  ['12-u1','p i ck','고르다','s i ck','아픈','st','onset'],
  ['12-u3','t r y','해 보다','d r y','마른','dl','cluster'],
  ['13-u1','n a m e','이름','s a m e','같은','sz','split'],
  ['13-u4','b i k e','자전거','h i k e','산을 걷다','gh','split'],
  ['13-u5','f i n e','괜찮은','l i n e','줄','dl','split'],
  ['14-u1','t ai l','꼬리','f ai l','실패하다','fw','onset'],
  ['14-u4','b oo k','책','c oo k','요리하다','cd','onset'],
  ['15-u1','p ar k','공원','d ar k','어두운','ds','rhotic'],
]

export const lessons = plans.map(([suffix,source,ko,target,meaning,letters,pattern])=>{
  const review = suffix.endsWith('u6')
  const unit = 'i3-l'+suffix, day = review ? 4 : 3, slot = review ? 2 : 1
  const changed = pattern==='vowel' ? 1 : 0
  const pair = [[source,ko],[target,meaning]].map(([text,sense])=>{
    const spans=text.split(' ')
    return { word:spans.join(''), ko:sense, spans, linked:pattern==='split' ? [1,3] : [],
      change:spans[changed], index:spans.slice(0,changed).join('').length }
  })
  return {id:unit+'-day-'+day, unit, day, slot, pair, letters, pattern, changed}
})

export function validLesson(course, plan, release) {
  if (!course || !plan || !release || !same(course,release) || course.id!==plan.id ||
      course.revision!=='1' || course.unitId!==plan.unit || course.dayInUnit!==plan.day ||
      !Array.isArray(course.activities)) return false
  const a=course.activities[plan.slot-1]
  return a?.kind==='word-change' && a.id===plan.id+'-activity-'+plan.slot &&
    a.index===plan.pair[1].index && a.answer===plan.pair[1].change &&
    Array.isArray(a.choices) && a.choices.map(x=>x.letter).sort().join('')===plan.letters &&
    [a.from,a.target].every((w,i)=>w?.word===plan.pair[i].word && w.ko===plan.pair[i].ko)
}

// Occurrences are curriculum opportunities, not observations of a learner.
export function history(courses, plan, word) {
  const events=[]
  function contains(x) {
    if (!x || typeof x!=='object') return false
    return x.word===word || Object.values(x).some(contains)
  }
  for (const c of courses) {
    for (const [slot,a] of c.activities.entries()) {
      const roles=Object.keys(a).filter(k=>contains(a[k]))
      if(roles.length) events.push({course:c.id,slot:slot+1,kind:a.kind,roles,
        phase:c.id!==plan.id || slot+1<plan.slot?'earlier':slot+1===plan.slot?'change':'after'})
    }
    if(c.id===plan.id) break
  }
  return events
}

export function resolvePicture(w, bindings) {
  const rows=bindings.filter(b=>b.word===w.word)
  if (!rows.length) return {picture:w.picture}
  const [b]=rows
  if(rows.length!==1 || !b.meanings.includes(w.ko) || !same(b.original,w.picture) ||
    b.pictureCue || b.comparisonPicture || b.picture?.columns!==1 || b.picture.rows!==1 ||
    b.picture.x!==0 || b.picture.y!==0 || !/^[a-f0-9]{64}$/.test(b.source_sha256)) return null
  return {picture:b.picture,expected:b.source_sha256}
}

// Only independent, word-specific evidence counts. The audit never manufactures approvals.
export function eligible(row, acceptance) {
  const plan=lessons.find(p=>p.id===row?.id)
  if(!plan || !acceptance || row.matched!==true || row.complete!==true || row.cards?.length!==2 ||
    row.slot!==plan.slot || row.pattern!==plan.pattern || row.revision!=='1' ||
    row.activity?.id!==row.id+'-activity-'+plan.slot || row.activity.kind!=='word-change' ||
    row.activity.answer!==plan.pair[1].change || row.activity.index!==plan.pair[1].index ||
    row.id!==acceptance.course || acceptance.revision!==row.revision ||
    !same(acceptance.activity,row.activity) || !/^[0-9a-f]{40}$/.test(acceptance.millCommit) ||
    acceptance.r41!=='PASS' || acceptance.courseApproved!==true ||
    row.pattern==='split' && acceptance.splitVowel!==true ||
    row.pattern==='rhotic' && acceptance.rhoticReviewed!==true ||
    row.cards[0].word==='name' && acceptance.namingContext!==true) return false
  const approved=acceptance.cards
  return Array.isArray(approved) && approved.length===2 && row.cards.every((card,i)=>{
    const a=approved[i]
    const w=i?row.activity.target:row.activity.from
    if (!a || !w || !card || !card.original?.picture || !same(card.spelling,plan.pair[i]) ||
      card.word!==plan.pair[i].word || card.ko!==plan.pair[i].ko ||
      w.word!==card.word || w.ko!==card.ko || !same(w.picture,card.original.picture) ||
      !card.current?.ink || !card.current.picture?.src || !same(card.current.picture,card.display?.picture) ||
      card.current.hash!==card.display.hash || !card.voice?.src ||
      ['80fe0ae0a5d694579e5cf91eaa077623b2d450a3a94d3464c024e2642909005a',
       'eab0156e401775aaaa268acfa8e5b8422fe175e2dee08da0f4f98596cea7adea',
       '636201a6c949ee6ea6967aee08c9153454c5e4ff0e471850b18f59d96b5ea8de'].includes(card.display.hash)) return false
    return card.word===a.word && card.ko===a.ko && card.display?.ink===true &&
      card.voice?.playable===true && card.display.hash===a.imageHash && card.voice.hash===a.clipHash &&
      [a.imageHash,a.clipHash].every(h=>typeof h==='string' && /^[a-f0-9]{64}$/.test(h)) &&
      same(card.display.picture,a.picture) && same(card.original.picture,a.original) &&
      card.voice.src===a.audio && a.meaningReviewed===true && a.rights===true && a.r14===true
  })
}
