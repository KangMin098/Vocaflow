// scripts/lcp/sourcing/runs/20261206-gutenberg-australia-audit/inspect-local.mjs
// Offline metadata audit only. Never imports or runs a harvester/rights writer.
import fs from 'node:fs'
import crypto from 'node:crypto'
const base=new URL('./',import.meta.url)
const sourceFile=new URL('../catalog/gutenberg_au.jsonl',base)
const bytes=fs.readFileSync(sourceFile)
const rows=bytes.toString('utf8').trim().split(/\r?\n/).map(JSON.parse)
const previous=JSON.parse(fs.readFileSync(new URL('../20261206-hathitrust-path-audit/catalog-metadata.json',base),'utf8')).filter(r=>r.source==='gutenberg_au')
const verdicts={}
for(const row of previous){const verdict=row.curation_meta?.rights?.verdict??'unknown';verdicts[verdict]=(verdicts[verdict]??0)+1}
const result={
 checked_at:'2026-12-06',source:'gutenberg_au',mode:'read_only_offline_audit',
 original_file:'scripts/lcp/sourcing/runs/catalog/gutenberg_au.jsonl',original_sha256:crypto.createHash('sha256').update(bytes).digest('hex'),
 original_rows:rows.length,unique_source_ids:new Set(rows.map(r=>r.source_id)).size,
 site_only_evidence_rows:rows.filter(r=>/site-level statement|사이트 수준만|checked on sample page/i.test(r.curation_meta?.license_evidence??'')).length,
 item_license_verified_rows:rows.filter(r=>r.curation_meta?.item_license_verified===true).length,
 english_metadata_rows:rows.filter(r=>/^(en|eng|english)$/i.test(r.language??'')).length,
 language_basis:'Existing harvester sets en for every row; this audit does not infer item language from downloaded bodies.',
 existing_db_metadata_snapshot:{file:'scripts/lcp/sourcing/runs/20261206-hathitrust-path-audit/catalog-metadata.json',rows:previous.length,verdicts,note:'Reused prior same-day SELECT snapshot. This task makes no DB requests or rights re-evaluations.'},
 effective_body_adapter_supported:false,receivable_pass_candidates:0,
 new_harvest_rows:0,item_body_requests:0,item_body_downloads:0,item_head_requests:0,db_requests:0,rights_recalculations:0,original_rows_changed:0,
 robots:{url:'https://gutenberg.net.au/robots.txt',state:'unverified',observation:'web open returned inaccessible; HTTP status and robots directives were not supplied. No allow claim.'},
 access:{metadata_pages_opened:['https://gutenberg.net.au/','https://gutenberg.net.au/licence.html','https://gutenberg.net.au/help.html','https://gutenberg.net.au/plusfifty.html','https://gutenberg.net.au/plusfifty-a-m.html','https://gutenberg.net.au/newsandreviews.html'],blocked_url:'https://gutenberg.net.au/plusfifty-n-z.html',blocked_response_title:'One moment, please...',http_status:null,action:'Stopped further source requests. Did not change clients, IPs, authentication, or use mirrors to bypass the challenge.'},
 disposition:'retain_existing_hold_no_new_harvest',
 constraints:['Country-specific copyright and item exceptions remain unverified.','The source has no currently supported book-body adapter.','Listing access challenge and unverified robots prevent a new automatic-harvest allow claim.','Technical file links documented by the help page are not verified item availability or rights.']
}
fs.writeFileSync(new URL('findings.json',base),JSON.stringify(result,null,2)+'\n')
console.log(JSON.stringify(result,null,2))
