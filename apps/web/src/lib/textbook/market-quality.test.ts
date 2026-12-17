import { describe, expect, it } from 'vitest'

import { evaluate, worksheet } from './market-quality'

function fixture() {
  const digest='a'.repeat(64)
  const data=worksheet(digest)
  const pack={digest,reviewedDigest:digest,brief:Array(7).fill('보완'),findings:[],worksheet:worksheet(digest)}
  data.producerSession='author'
  data.condition='same printed tasks'
  data.learnerStudy='e'.repeat(64)
  data.defects.forEach(d=>Object.assign(d,{count:0,evidence:'fixture'}))
  data.books.forEach((b,i)=>Object.assign(b,{matched:true,edition:'book'+i,pages:'p1',artifact:'abcd'[i]!.repeat(64)}))
  data.reviews.forEach((r,i)=>{
    Object.assign(r,{session:'test'+i,model:'Claude test',independent:true})
    r.products.forEach((p,b)=>{
      p.artifact=data.books[b]!.artifact
      p.marks.forEach(m=>Object.assign(m,{score:b?3:3.5,evidence:'p1',blindNote:'test'}))
    })
  })
  return {data,pack,report:()=>evaluate(pack,data)}
}
describe('editorial comparison only',()=>{
  it('withholds candidate status for unresolved edits or a weaker individual axis',()=>{
    const {pack,data,report}=fixture()
    expect(evaluate({...pack,reviewedDigest:'b'.repeat(64)},data).status).toBe('근거 대기')
    const finding={id:'x',issue:'same options',action:'rewrite'}
    expect(evaluate({...pack,findings:[finding]},data).status).toBe('보완 필요')
    data.reviews.forEach(r=>{r.products[2]!.marks[2]!.score=4})
    expect(report().gaps[1]?.priorities[0]?.delta).toBe(-0.5)
    expect(report().status).toBe('보완 필요')
  })
  it('calculates weighted medians against three actual competitors without approving claims',()=>{
    const {report}=fixture()
    expect(report()).toMatchObject({status:'입력값 기준 후보 · 검수 및 증빙 미확정',claimAuthorized:false,publication:false})
    expect(report().results.map(b=>b.total)).toEqual([87.5,75,75,75])
  })
  it('withholds missing axes and requires human evidence',()=>{
    const {pack,data,report}=fixture()
    expect(evaluate(pack,pack.worksheet).status).toBe('근거 대기')
    data.learnerStudy=''
    expect(report().results.every(r=>r.total===null)).toBe(true)
  })
  it('prevents cross-edition reuse, invalid scores and repeated sessions',()=>{
    const {data,report}=fixture()
    const mark=data.reviews[0]!.products[0]!.marks[0]!
    mark.score=3.1
    expect(report).toThrow()
    mark.score=3
    data.reviews[0]!.session='author'
    expect(report().status).toBe('근거 대기')
    data.digest='0'.repeat(64)
    expect(report).toThrow()
  })
  it('stops for critical failures and independent disagreement',()=>{
    const {data,report}=fixture()
    data.defects[0]!.count=1
    expect(report().status).toBe('보완 필요')
    data.reviews[1]!.products[2]!.marks[3]!.score=1.5
    expect(report().status).toBe('재검수')
  })
  it('checks lead and substantive advantages against each title separately',()=>{
    const {data,report}=fixture()
    data.reviews.forEach(r=>r.products[3]!.marks.forEach(m=>{m.score=3.5}))
    expect(report().repair.length).toBe(2)
    data.reviews.forEach(r=>r.products[3]!.marks.forEach((m,i)=>{if(i<2)m.score=2}))
    expect(report().repair).toHaveLength(1)
  })
  it('detects disagreement with an absent third mark and rejects unspecified learner evidence',()=>{
    const {data,report}=fixture()
    data.reviews[0]!.products[0]!.marks[0]!.score=null
    data.reviews[1]!.products[0]!.marks[0]!.score=2
    data.learnerStudy='yes'
    expect(report().dispute.length).toBe(1)
    expect(report().results[0]!.median[4]).toBeNull()
  })
  it('does not compensate for a weak axis or accept duplicated products',()=>{
    const {data,report}=fixture()
    data.books[1]!.edition='book2'
    expect(report().status).toBe('근거 대기')
    data.reviews.forEach(r=>{r.products[0]!.marks[6]!.score=2.5})
    expect(report().repair[0]).toContain('교재 소개')
  })
})
