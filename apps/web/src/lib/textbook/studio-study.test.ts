import { describe, expect, it } from 'vitest'

import { compareStudy, studyHash, studyTemplate, studyWorksheet } from './studio-study'

const edition = 'f'.repeat(64)
const screening={digest:edition,status:'pass',proof:'a'.repeat(64)}
const files = ['one', 'two', 'three'].map(t => new Blob([t]))
const record = (v: unknown) => new Blob([JSON.stringify(v)])

async function sample() {
  const hashes = await Promise.all(files.map(f => studyHash(f)))
  const study = studyTemplate(edition, hashes)
  Object.assign(study, {
    origin:'observed-learners',minN:40,marginPP:5,independentUnits:true,fixedStopping:true, condition:'same beginner task', population:'beginner readers',
    medium:'print',helpRule:'one hint',taskEquivalence:'matched within band',
    timeLimitSec:120, preregisteredAt:'2025-02-01T08:00:00Z',analysis:'paired differences',
    permissionRef:'example',limitations:'two rows only',
  })
  study.books.forEach((b,i) => Object.assign(b,{edition:'edition '+i,pages:'p.2',matched:true}))
  const runs = study.participants[0]!.runs
  study.participants = [0,1].map(i=>({
    code:'P00'+i, baseline:75,
    runs: (i ? [...runs].reverse() : runs).map((r,j)=>({
      ...r,task:'form-'+j,observedAt:'2025-02-02T08:0'+j+':00Z',seconds:48,help:0,
      independent:j!==0,explained:true,corrected:j===0?true:null,reason:'anonymous example',
    })),
  }))
  const scores = await studyWorksheet(edition, hashes, record(study))
  return { study, scores, hashes }
}

describe('studio crossover evidence',()=>{
  it('hashes actual bytes, rejects empty input and duplicate books', async()=>{
    expect(await studyHash(new Blob(['abc']))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
    await expect(studyHash(new Blob([]))).rejects.toThrow()
    expect(()=>studyTemplate(edition,[edition,edition,edition])).toThrow()
  })
  it('summarizes participant-paired data without promoting a self-declared study to a claim',async()=>{
    const {study,scores}=await sample()
    await expect(compareStudy(edition,files,record(study),scores)).rejects.toThrow()
    await expect(compareStudy(edition,files,record(study),scores,{...screening,status:'hold'})).rejects.toThrow()
    const result=await compareStudy(edition,files,record(study),scores,screening)
    expect(result.intervals.every(i=>!i.aboveMargin)).toBe(true)
    expect(result.metrics[1]).toMatchObject({pairedGapPP:-50,pairedSEPP:50})
    expect(result.metrics[3]).toMatchObject({pairedGapPP:0,pairedSEPP:100})
    expect(result.report.results.every(r=>r.total===null)).toBe(true)
    expect(result).toMatchObject({authenticityVerified:false,claimAuthorized:false,publication:false})
    expect(JSON.stringify(result)).not.toContain('anonymous example')
  })
  it('rejects swapped editions, modified study bytes and stale worksheet evidence',async()=>{
    const {study,scores}=await sample()
    await expect(compareStudy(edition,[...files].reverse(),record(study),scores,screening)).rejects.toThrow()
    await expect(compareStudy(edition,files,record({...study,analysis:'edited'}),scores,screening)).rejects.toThrow()
    scores.books[1]!.pages = 'other'
    await expect(compareStudy(edition,files,record(study),scores,screening)).rejects.toThrow()
  })
  it('rejects synthetic data, duplicate subjects, unchanged order and impossible measurements',async()=>{
    const {study,hashes}=await sample()
    for(const mutation of ['origin','subject','order','help','time','task','baseline','future']){
      const input=structuredClone(study)
      const a=input.participants[0]!
      const run=a.runs[1]!
      if(mutation==='origin')input.origin='ai'
      if(mutation==='subject')a.code=input.participants[1]!.code
      if(mutation==='order')input.participants[1]!.runs=a.runs
      if(mutation==='help')run.help=1
      if(mutation==='time')run.seconds=140
      if(mutation==='task')run.task=a.runs[0]!.task
      if(mutation==='baseline')a.baseline=null
      if(mutation==='future')run.observedAt='2999-01-01T00:00:00Z'
      await expect(studyWorksheet(edition,hashes,record(input))).rejects.toThrow()
    }
  })
})
