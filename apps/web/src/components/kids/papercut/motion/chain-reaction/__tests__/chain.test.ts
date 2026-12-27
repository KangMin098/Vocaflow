// apps/web/src/components/kids/papercut/motion/chain-reaction/__tests__/chain.test.ts
import { expect, it } from 'vitest'
import { seeded } from '../../core'
import { shuffle } from '../../sentence-train/round'
import { chainAsk, chainRound, colours, drawChain, marble } from '../chain'

it('one colour is one step, retries retain the first selection', () => {
  const game = chainRound(chainAsk('green', 7), 7)
  game.pick('brown')
  expect(game.view().result?.right).toBe(false)
  game.retry()
  game.pick('green')
  expect(game.answers.map(a => [a.firstTry,a.right,a.heardFull])).toEqual([[true,false,false],[false,true,false]])
})

it('requires exactly one of each event, the matching clue and all alternatives', () => {
  const a = chainAsk('brown|green|white', 1)
  expect(() => chainAsk('brown|brown|white', 1)).toThrow()
  expect(() => chainRound({...a, contrast:['brown|white|green']},1)).toThrow()
  expect(() => chainRound({...a, say:'First, green.'},1)).toThrow()
  expect(chainRound(a,1).view().choices).toEqual(chainRound(chainAsk('green|white|brown',1),1).view().choices)
})

it('a marble strikes once then parks, separated from later arrivals', () => {
  const poses = Array.from({length:100},(_,i) => marble(0,i/100,false))
  expect(Math.max(...poses.map(p => p.hit))).toBeGreaterThan(0.95)
  expect(poses.every((p,i) => !i || poses[i-1].drive <= p.drive)).toBe(true)
  for (const i of [0,1,2]) expect(marble(i,0,true)).toEqual(marble(i,1,false))
  expect(marble(0,1,false).x - marble(1,1,false).x).toBeGreaterThan(98)
})

it.each([1,3])('R16 %i steps in the live generator', count=>{
  const rng=seeded(104), blind=seeded(4815), n=12000
  const wins=[0,0,0,0,0]
  let previous=colours.join('|'), printed=0, longer=0
  const cycle=[...colours]
  for(let i=0;i<n;i++) {
    const game=drawChain(count===1,rng)
    const {choices,prompt}=game.view()
    const labels=prompt.match(/brown|green|white/g)!
    const goal=count===1?labels[0]:[
      prompt.match(/First · (\w+)/)![1],colours.find(c=>!labels.includes(c)),prompt.match(/(?:End|Finish) · (\w+)/)![1]
    ].join('|')
    const paths=[choices,shuffle(choices,blind),[...choices].sort((a,b)=>b.length-a.length),cycle,previous.split('|')]
    if(count===3) {
      const longerFirst=prompt.split(' / ').sort((a,b)=>b.length-a.length)[0].split(' · ')[1]
      if (goal.startsWith(longerFirst)) longer++
    }
    paths.forEach((p,k)=>{if(p.slice(0,count).join('|')===goal) wins[k]++})
    if(count===3 && goal.startsWith(labels[0])) printed++
    for (const part of goal.split('|')) {game.pick(part);game.pick(part)}
    if (!game.answers[0]?.right) throw Error('Unsolvable order')
    previous=goal
    cycle.push(cycle.shift()!)
  }
  console.info('marble 24',count,wins,printed,longer)
  for(const h of wins) expect(Math.abs(h/n-(count===1?1/3:1/6))).toBeLessThan(0.02)
  if(count===3) for(const x of [printed,longer]) expect(Math.abs(x/n-0.5)).toBeLessThan(0.02)
})
it('the same rack and two colour names require opposite actions when order labels change',()=>{
  const a=chainAsk('green|brown|white',39)
  const b=chainAsk('white|brown|green',39)
  const left=chainRound(a,39), right=chainRound(b,39)
  expect(left.view().choices).toEqual(right.view().choices)
  expect(a.say.length).toBe(b.say.length)
  for(const word of a.goal.split('|')) {left.pick(word);right.pick(word)}
  expect(left.answers[0].right).toBe(true)
  expect(right.answers[0].right).toBe(false)
})
it.each(['white','white|green|brown'])('help after two misses is guided practice only: %s', goal => {
  const game = chainRound(chainAsk(goal,22),22)
  for (let i=0;i<2;i++) {
    for (const word of colours) game.pick(word)
    game.retry()
  }
  game.help()
  for (const word of goal.split('|')) {
    expect(game.view().hint).toBe(word)
    game.pick(word)
  }
  expect(game.answers[0]).toMatchObject({firstTry:true,hinted:false,right:false})
  expect(game.answers[2]).toMatchObject({firstTry:false,hinted:true,right:true,practice:true})
})
