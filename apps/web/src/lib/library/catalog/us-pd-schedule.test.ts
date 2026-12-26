// apps/web/src/lib/library/catalog/us-pd-schedule.test.ts
import {describe,it,expect} from 'vitest'
import {computeCatalogRights, type CatalogRightsRow} from './rights-apply'
const row:CatalogRightsRow={source:'gutenberg',source_id:'1',author:'Example',author_death_year:1940,published_year:1931,source_url:'https://www.gutenberg.org/ebooks/1',language:'en',curation_meta:{license:'Public domain in the USA.',origin_country:'US',us_pd_from:'2027-01-01'}}
describe('offline catalog rights safeguards',()=>{
 it('keeps the scheduled US cohort on hold even when its author is KR PD',()=>{expect(computeCatalogRights(row,new Date('2026-12-31T23:59:59Z')).verdict).toBe('hold')})
 it('reopens the scheduled cohort after the injected date',()=>{expect(computeCatalogRights(row,new Date('2027-01-01T00:00:00Z')).verdict).toBe('pass')})
 it('does not promote foreign/unknown origin after the date without a separate KR basis',()=>{const r={...row,author_death_year:1970,curation_meta:{...row.curation_meta,origin_country:null}};expect(computeCatalogRights(r,new Date('2027-01-01T00:00:00Z')).verdict).not.toBe('pass')})
 it.each(['2027-02-30','not-a-date','2027-1-1'] as const)('holds invalid schedule %s',date=>{expect(computeCatalogRights({...row,curation_meta:{...row.curation_meta,us_pd_from:date}},new Date('2028-01-01T00:00:00Z')).verdict).toBe('hold')})
 it('rejects copyrighted PG deposits instead of using old-author death',()=>{const r={...row,curation_meta:{...row.curation_meta,pg_copyrighted:true}};expect(computeCatalogRights(r,new Date('2028-01-01T00:00:00Z')).verdict).toBe('reject')})
 it('does not relabel a license rejection as a scheduled hold',()=>{expect(computeCatalogRights({...row,curation_meta:{...row.curation_meta,license:'CC BY-NC 4.0'}},new Date('2026-12-31T00:00:00Z')).verdict).toBe('reject')})
})
