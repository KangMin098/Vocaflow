// scripts/lcp/sourcing/runs/20261206-gutenberg-australia-audit/findings.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import crypto from 'node:crypto'
import { BOOK_BODY_SOURCES, SEED_CATALOG_SOURCES } from '../../../../../apps/web/src/lib/library/sourcing/committable.ts'
const base=new URL('./',import.meta.url)
const report=JSON.parse(fs.readFileSync(new URL('findings.json',base),'utf8'))
const bytes=fs.readFileSync(new URL('../catalog/gutenberg_au.jsonl',base))
const rows=bytes.toString('utf8').trim().split(/\r?\n/).map(JSON.parse)
test('all 700 original records remain byte-for-byte unchanged and have unique source ids',()=>{
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),report.original_sha256)
 assert.equal(rows.length,700)
 assert.equal(new Set(rows.map(r=>r.source_id)).size,700)
 assert.ok(rows.every(r=>r.source==='gutenberg_au'))
})
test('site-only evidence never becomes verified item rights in the audit',()=>{
 assert.equal(rows.filter(r=>/site-level statement/i.test(r.curation_meta?.license_evidence??'')).length,700)
 assert.equal(rows.filter(r=>r.curation_meta?.item_license_verified===true).length,0)
 assert.deepEqual(report.existing_db_metadata_snapshot.verdicts,{hold:700})
 assert.equal(report.disposition,'retain_existing_hold_no_new_harvest')
})
test('catalog source admission is not confused with a supported book body adapter',()=>{
 assert.ok(SEED_CATALOG_SOURCES.includes('gutenberg_au'))
 assert.equal(BOOK_BODY_SOURCES.includes('gutenberg_au'),false)
 assert.equal(report.effective_body_adapter_supported,false)
 assert.equal(report.receivable_pass_candidates,0)
})
test('an inaccessible robots response and challenge never imply permission or verified body access',()=>{
 assert.equal(report.robots.state,'unverified')
 assert.equal(report.access.http_status,null)
 assert.equal(report.access.blocked_response_title,'One moment, please...')
 for(const field of ['item_body_requests','item_body_downloads','item_head_requests','db_requests','rights_recalculations','original_rows_changed','new_harvest_rows'])assert.equal(report[field],0)
 assert.ok(report.access.metadata_pages_opened.every(url=>!new URL(url).pathname.startsWith('/ebooks')))
})
