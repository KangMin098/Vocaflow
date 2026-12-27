// apps/web/src/components/kids/papercut/motion/sentence-train/__tests__/round.test.ts
import { expect, it } from 'vitest'
import { seeded } from '../../core'
import { carriage, parcel } from '../motion'
import { assembled, drawTrain, relations, shuffle, stationAsk, trainRound } from '../round'

it('rejects copied prompts, ungrounded relations, wrong tests, duplicates and extra alternatives', () => {
  const a = stationAsk('in','order')
  for (const patch of [{ contrast: [] }, { contrast: '' }, { contrast: a.goal }, { contrast: [String(a.contrast),String(a.contrast)] },
    {contrast:'the box|is on|the ball'}, {goal:'under'}, {tests:['under']}, {say:'Below.'},
    {say:'The ball is in the box.'}]) expect(()=>trainRound({...a,...patch},5)).toThrow()
  expect(trainRound({...a,contrast:[String(a.contrast)]},5).view().choices).toHaveLength(4)
})

it('identical racks, one valid order per scene at every cut and two distinct meanings', () => {
  for (let split=0;split<6;split++) {
    const racks = relations.map(key=>trainRound(stationAsk(key,'order',split),45).view().choices)
    expect(racks[0]).toEqual(racks[1])
    for (const key of relations) {
      const a=stationAsk(key,'order',split)
      expect(a.say).not.toContain('the ball')
      expect(assembled(a.goal.split('|'))).toBe(key)
      let wins=0
      for (const x of racks[0]) for (const y of racks[0]) for (const z of racks[0]) {
        const game=trainRound(a,45)
        for(const word of [x,y,z]) game.pick(word)
        if(game.answers[0]?.right) wins++
      }
      expect(wins).toBe(1)
    }
  }
  const pair=relations.map(key=>trainRound(stationAsk(key,'position'),23).view())
  expect(pair[0].choices).toEqual(pair[1].choices)
  expect(pair[0].prompt.length).toEqual(pair[1].prompt.length)
})

it.each(['order','position'] as const)('retains first response and explicit practice: %s', skill=>{
  const a=stationAsk('in',skill)
  const game=trainRound(a,4)
  game.help()
  expect(game.view().hint).toBeUndefined()
  for(let i=0;i<2;i++) {
    for(const word of String(a.contrast).split('|')) { game.pick(word); expect(game.pick(word)).toBe(false) }
    game.retry()
  }
  game.help()
  for(const word of a.goal.split('|')) {
    expect(game.view().hint).toBe(word)
    game.pick(word)
  }
  expect(game.answers.map(x=>[x.skill,x.firstTry,x.hinted,x.right,x.heardFull])).toEqual([
    [skill,true,false,false,false],[skill,false,false,false,false],[skill,false,true,true,false]])
})

it('compresses and latches before departure, with a still equivalent',()=>{
  expect(carriage(1,0.27,false,false).compression).toBeGreaterThan(0.9)
  expect(carriage(1,0.42,true,false)).toEqual(carriage(1,0,true,true))
  expect(carriage(3,0.71,true,false).rotation).toBeGreaterThan(carriage(0,0.71,true,false).rotation)
  for(const word of relations) expect(parcel(word,0,true)).toEqual(parcel(word,2,false))
})

it('R16 compares blind actions with conditional meaning guesses and the old fixed frame',()=>{
  const rng=seeded(87235), blind=seeded(5473)
  const n=12000, hits=Array<number>(11).fill(0)
  let twoStage=0, oldApplicable=0
  let previous='in'
  for(let i=0;i<n;i++) {
    const game=drawTrain('order',rng), read=drawTrain('position',rng)
    const {choices,prompt}=game.view()
    const old=['the ball',choices.find(w=>w.startsWith('is ')),'the box']
    if (old.every(word=>word && choices.includes(word))) oldApplicable++
    const byLength=[...choices].sort((a,b)=>b.length-a.length)
    const orderPaths=[choices,shuffle(choices,blind),byLength,old]
    for(const part of choices.slice(0,3)) game.pick(part)
    const goal=prompt==='ball-in-box'?'in':'on'
    const frame=stationAsk(goal,'order',Array.from({length:6},(_,k)=>k).find(k=>stationAsk(goal,'order',k).goal.split('|').every(w=>choices.includes(w)))!)
    orderPaths.forEach((p,k)=>{if(p.slice(0,3).join('|')===frame.goal) hits[k]++})
    if(game.answers[0].right!== (choices.slice(0,3).join('|')===frame.goal)) throw Error('scoring drift')
    // Stronger attacker already knows all word boundaries and grammar, but ignores the scene.
    const guess=choices.find(w=>/\b(in|on)\b/.test(w))!.split(' ').find(w=>w==='in'||w==='on')
    if(guess===goal) hits[4]++
    const view=read.view()
    const paths=[view.choices[0],shuffle(view.choices,blind)[0],view.prompt.length===23?'in':'on',
      i%2?'in':'on',previous,goal]
    read.pick('in')
    previous=read.answers[0].right?'in':'on'
    if (guess===goal && paths[2]===previous) twoStage++
    paths.forEach((w,j)=>{if(w===previous)hits[5+j]++})
  }
  console.info('station 24',n,hits,oldApplicable,twoStage)
  for(const h of hits.slice(0,2)) expect(Math.abs(h/n-1/24)).toBeLessThan(0.015)
  // A deterministic sorting rule need not ever produce a grammatical sentence.
  expect(hits[2]/n).toBeLessThanOrEqual(1/24+0.015)
  expect(oldApplicable/n).toBeCloseTo(1/6,1)
  expect(Math.abs(hits[3]/oldApplicable-0.5)).toBeLessThan(0.04)
  expect(Math.abs(twoStage/n-0.25)).toBeLessThan(0.02)
  for(const h of hits.slice(4)) expect(Math.abs(h/n-0.5)).toBeLessThan(0.02)
})
