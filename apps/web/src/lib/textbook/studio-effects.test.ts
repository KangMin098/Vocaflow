import { describe, expect, it } from 'vitest'

import { effects } from './studio-effects'

const row=(...bits:number[])=>bits.map(x=>({independent:x===1}))
const repeat=(n:number,...bits:number[])=>Array.from({length:n},()=>row(...bits))

describe('synthetic paired comparisons only',()=>{
  it('keeps original order and applies Holm to exact two-sided binomial tails',()=>{
    // all discordances are wins: 5, 8 and 6 discordances
    const data=[...repeat(5,1,0,0,0),row(1,1,0,0),...repeat(2,1,1,0,1)]
    const r=effects(data,0,8)
    expect(r.map(x=>x.gapPP)).toEqual([62.5,100,75])
    expect(r[0]!.adjustedP).toBeCloseTo(1/16,12)
    expect(r[1]!.adjustedP).toBeCloseTo(3/128,12)
    expect(r[2]!.adjustedP).toBeCloseTo(2/32,12)
    expect(r.every(x=>!x.aboveMargin)).toBe(true)
  })
  it('counts concordant pairs in the gap but not in the exact null distribution',()=>{
    const r=effects([...repeat(9,1,0,1,0),row(0,1,0,1),...repeat(10,0,0,0,0)],0,1)
    expect(r[0]!.gapPP).toBe(40)
    expect(r[0]!.adjustedP).toBeCloseTo(3*2*11/1024,12)
    expect(r[1]!.adjustedP).toBe(1)
    expect(r[2]!.adjustedP).toBe(r[0]!.adjustedP)
    expect(r[1]!.highPP).toBeCloseTo(100*Math.sqrt(2*Math.log(120)/20),10)
  })
  it('requires enough observations and strictly clears the specified practical margin',()=>{
    const data=repeat(5000,1,0,1,0)
    const r=effects(data,5,5000)
    expect(r[0]!.aboveMargin).toBe(true)
    expect(r[0]!.highPP).toBe(100)
    expect(r[0]!.adjustedP).toBeGreaterThan(0)
    expect(effects(data,r[0]!.lowPP,5000)[0]!.aboveMargin).toBe(false)
    expect(effects(data,0,5001)[0]!.aboveMargin).toBe(false)
    const negative=effects(repeat(5000,0,1,1,1),0,1)
    expect(negative.every(x=>!x.aboveMargin&&x.lowPP===-100)).toBe(true)
  })
  it('stays finite near the middle for 5000 discordant observations',()=>{
    const r=effects([...repeat(2501,1,0,0,0),...repeat(2499,0,1,1,1)],0,1)
    expect(r.every(x=>x.adjustedP===1&&Number.isFinite(x.lowPP))).toBe(true)
  })
  it('rejects missing, non-boolean, oversized and invalid design inputs',()=>{
    for(const x of [[],[row(1,0,1)],repeat(5001,1,0,1,0),[new Array(4)]]){
      expect(()=>effects(x,1,1)).toThrow()
    }
    expect(()=>effects([row(1,0,1,0)],Number.NaN,1)).toThrow()
    expect(()=>effects([row(1,0,1,0)],0,0)).toThrow()
  })
})
