// apps/web/src/lib/library/catalog/linked-body-rights.test.ts
import {describe,it,expect} from 'vitest'
import {computeCatalogRights,type CatalogRightsRow} from './rights-apply'
import {exactWorkIdentity,readLinkedBodyRightsRow} from './linked-body-rights'
const now=new Date('2026-12-06T00:00:00Z')
const edition={source:'gutenberg',source_id:'1',title:'A Work',author:'Example, John',author_death_year:1900,published_year:null,source_url:'https://www.gutenberg.org/ebooks/1',body_url:'https://aleph.pglaf.org/cache/epub/1/pg1.txt',language:'en',curation_meta:{license:'Public domain',death_year_evidence:{author:{persons:[{name:'John Example',death_year:1900,evidence:['https://www.gutenberg.org/ebooks/1']}]}}}}
const row:CatalogRightsRow={source:'hathitrust',source_id:'old',title:'A Work',author:'John Example',author_death_year:null,published_year:null,source_url:'https://catalog.hathitrust.org/1',language:'en',curation_meta:{license:'Public domain',rights_hold_reason:'본문·권리 근거 없음',body_source:{source:'gutenberg',source_id:'1',url:edition.body_url},body_rights_edition:edition}}
describe('linked PG/FP edition rights',()=>{
 it('rechecks the actual alternate edition instead of promoting a site statement',()=>{expect(computeCatalogRights(row,now)).toMatchObject({verdict:'pass',author_death_year:1900})})
 it('a body URL alone never clears the prior hold',()=>{expect(computeCatalogRights({...row,curation_meta:{...row.curation_meta,body_rights_edition:null}},now).verdict).toBe('hold')})
 it.each([{author:'Other Example'},{title:'Another Work'},{language:'fr'},{body_url:'https://invalid.example/book.txt'},{source:'hathitrust'}])('rejects mismatched identity, language or source %j',patch=>{const r={...row,curation_meta:{...row.curation_meta,body_rights_edition:{...edition,...patch}}};expect(readLinkedBodyRightsRow(r)).toBe(null);expect(computeCatalogRights(r,now).verdict).toBe('hold')})
 it('does not equate different full given names merely because surnames match',()=>{expect(exactWorkIdentity('A Work','John Example')).not.toBe(exactWorkIdentity('A Work','James Example'))})
 it('retains the alternate copyrighted rejection',()=>{const r={...row,curation_meta:{...row.curation_meta,body_rights_edition:{...edition,curation_meta:{...edition.curation_meta,pg_copyrighted:true}}}};expect(computeCatalogRights(r,now).verdict).toBe('reject')})
})

describe('linked body identity binding',()=>{
 it.each([{source_id:undefined},{source_id:{}},{source_id:'other'},{source_url:'https://www.gutenberg.org/ebooks/2'},{body_url:'https://aleph.pglaf.org/cache/epub/2/pg2.txt'}])('rejects unbound id and URL %j',patch=>{
 const changed={...edition,...patch};const r={...row,curation_meta:{...row.curation_meta,body_rights_edition:changed,body_source:{source:'gutenberg',source_id:changed.source_id,url:changed.body_url}}};expect(readLinkedBodyRightsRow(r)).toBeNull()
 })
 it('preserves given-name order',()=>{expect(exactWorkIdentity('Work','John James Example')).not.toBe(exactWorkIdentity('Work','James John Example'))})
})

describe('scheduled legacy links',()=>{
 it.each(['2027-01-01','invalid'])('a valid link cannot bypass original schedule %s',us_pd_from=>{expect(computeCatalogRights({...row,curation_meta:{...row.curation_meta,us_pd_from}},now).verdict).toBe('hold')})
})
