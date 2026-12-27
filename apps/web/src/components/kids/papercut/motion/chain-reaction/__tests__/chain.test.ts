// apps/web/src/components/kids/papercut/motion/chain-reaction/__tests__/chain.test.ts
import { expect, it } from 'vitest'
import { seeded } from '../../core'
import { shuffle } from '../../sentence-train/round'
import { chainAsk, chainRound, colours, marble } from '../chain'

it('one colour is one step, retries retain the first selection', () => {
  const game = chainRound(chainAsk('green', 7), 7)
  game.pick('red')
  expect(game.view().result?.right).toBe(false)
  game.retry()
  game.pick('green')
  expect(game.answers.map(a => [a.firstTry,a.right,a.heardFull])).toEqual([[true,false,false],[false,true,false]])
})

it('requires exactly one of each event, the matching clue and all alternatives', () => {
  const a = chainAsk('red|green|blue', 1)
  expect(() => chainAsk('red|red|blue', 1)).toThrow()
  expect(() => chainRound({...a, contrast:['red|blue|green']},1)).toThrow()
  expect(() => chainRound({...a, say:'First, green.'},1)).toThrow()
  expect(chainRound(a,1).view().choices).toEqual(chainRound(chainAsk('green|blue|red',1),1).view().choices)
})

it('a marble strikes once then parks, separated from later arrivals', () => {
  const poses = Array.from({length:100},(_,i) => marble(0,i/100,false))
  expect(Math.max(...poses.map(p => p.hit))).toBeGreaterThan(0.95)
  expect(poses.every((p,i) => !i || poses[i-1].drive <= p.drive)).toBe(true)
  for (const i of [0,1,2]) expect(marble(i,0,true)).toEqual(marble(i,1,false))
  expect(marble(0,1,false).x - marble(1,1,false).x).toBeGreaterThan(98)
})

it.each([1,3])('R16 for %i steps, including following print order blindly', count => {
  const rng = seeded(104), n = 12000, wins = [0,0,0,0]
  for (let i=1; i<=n; i++) {
    const goal = shuffle(colours,rng).slice(0,count).join('|')
    const a = chainAsk(goal,i)
    const pieces = chainRound(a,i).view().choices
    const paths = [pieces,[...pieces].reverse(),shuffle(pieces,rng)]
    if (count===3) paths.push(a.say.match(/red|green|blue/g)!)
    paths.forEach((path,k) => {
      const game = chainRound(a,i)
      for (const part of path.slice(0,count)) { game.pick(part); game.pick(part) }
      if (game.answers[0].right) wins[k]++
    })
  }
  if (count===1) wins.pop()
  console.info('marbles R16', count, n, wins)
  for (const win of wins) expect(Math.abs(win/n - (count===1 ? 1/3 : 1/6))).toBeLessThan(0.02)
})
it.each(['blue','blue|green|red'])('help after two misses is guided practice only: %s', goal => {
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
