// apps/web/src/lib/csat/map/management/__tests__/model.test.ts
import { describe,it,expect } from 'vitest'
import { baselineCatalog } from '../baseline'
import { parseMapDocument,validateCatalog,learnerCatalog,safeLearningHref,catalogDiff } from '../model'
const clone = <T,>(x:T):T => JSON.parse(JSON.stringify(x))
describe('versioned learning map catalog',() => {
  it('round-trips the actual built-in catalog with no blocking issue',() => {
    const b = baselineCatalog(); expect(parseMapDocument(b)).toEqual(b)
    expect(validateCatalog(b,b,b).filter(i => i.level === 'error')).toEqual([])
  })
  it('does not convert changed or new semantics into existing achievement',() => {
    const b = baselineCatalog(); const n = clone(b); n.tasks[0].goal = 'A different construct'
    expect(validateCatalog(n,b,b).some(i => i.message.includes('새 수행'))).toBe(true)
    n.tasks[0].interpretation = 'recheck'
    expect(validateCatalog(n,b,b).some(i => i.message.includes('대응'))).toBe(true)
    n.crosswalk.push({from:n.tasks[0].id,to:[n.tasks[0].id],kind:'replaced',note:'기존 결과 보존, 신판 추가 확인'})
    expect(validateCatalog(n,b,b).filter(i => i.level === 'error')).toEqual([])
  })
  it('allows domain evolution without deriving membership from an old slug',() => {
    const b = baselineCatalog(); const n = clone(b); n.domains.push({id:'new-domain',name:'새 영역',description:'',active:true}); n.tasks[0].domain = 'new-domain'
    expect(validateCatalog(n,b,b).filter(i => i.level === 'error')).toEqual([])
    expect(learnerCatalog(n,'release').tasks[0].domain).toBe('new-domain')
  })
  it('detects missing links, cyclic prerequisites and unsafe deleted history',() => {
    const b = baselineCatalog(); const n = clone(b); n.tasks.pop()
    n.relations.push({id:'cycle-1',from:n.tasks[0].id,to:n.tasks[1].id,kind:'PREREQUISITE',basis:'candidate',source:'',approved:true,use:'explanation'}, {id:'cycle-2',from:n.tasks[1].id,to:n.tasks[0].id,kind:'PREREQUISITE',basis:'candidate',source:'',approved:true,use:'explanation'})
    const errors = validateCatalog(n,b,b)
    expect(errors.some(i => i.message.includes('순환'))).toBe(true); expect(errors.some(i => i.message.includes('삭제'))).toBe(true)
  })
  it('does not permit a manually entered assessment link to gain assessment eligibility',() => {
    const b = baselineCatalog(); const n = clone(b); n.materials.push({id:'fake-check',task:n.tasks[0].id,role:'check',href:'/csat/diagnosis',title:'fake',note:''})
    expect(validateCatalog(n,b,b).some(i => i.message.includes('검수·노출'))).toBe(true)
  })
  it('learner projection strips provenance, review, policy and migration data',() => {
    const b = baselineCatalog(); b.tasks[0].source = 'private-source'; b.tasks[0].limitations = 'internal-limit'; b.crosswalk = [{from:b.tasks[0].id,to:[],kind:'none',note:'private-review'}]
    const out = learnerCatalog(b,'r'); const json = JSON.stringify(out)
    for (const secret of ['private-source','internal-limit','private-review','engineVersion','existing_policy','crosswalk','approved']) expect(json).not.toContain(secret)
    expect(out.relations.length).toBe(b.relations.filter(r => r.approved).length)
  })
  it.each(['https://evil.test','//evil.test','/admin/csat','/api/admin','/csat/../admin','/csat/%2e%2e/admin','/csat/\\evil','javascript:alert(1)'])('rejects unsafe learning link %s',href => expect(safeLearningHref(href)).toBe(false))
  it('parses explicit fields without leaking unknown supplied keys',() => {
    const b = baselineCatalog(); expect(parseMapDocument({...b,secret:'x'})).not.toHaveProperty('secret')
    expect(catalogDiff(b,b)).toEqual([])
  })
})
