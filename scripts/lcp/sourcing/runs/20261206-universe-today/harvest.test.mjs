// scripts/lcp/sourcing/runs/20261206-universe-today/harvest.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {parseListing,parseSitemap,decode} from './harvest.mjs'
const html=fs.readFileSync(new URL('./home.html',import.meta.url),'utf8')
test('extracts actual listing title/byline/date, excluding descriptions and image paths',()=>{
 const rows=parseListing(html)
 assert.equal(rows.length,50)
 assert.equal(rows[0].title,'NASA Data Yields New Method for Hunting Hard-to-Find Pulsars')
 assert.equal(rows[0].author,'Matthew Williams')
 assert.equal(rows[0].published_at,'2026-12-05T21:54:00.000Z')
 assert.ok(rows.every(r=>r.harvest_eligible===false&&r.body_source===null&&!r.item_license_verified&&r.images_excluded))
 assert.ok(rows.every(r=>!('description' in r)&&!('image' in r)&&r.audience.cefr===null))
})
test('decodes numeric punctuation and preserves approximate displayed reads',()=>{
 assert.equal(decode('Gaia&#39;s &#34;test&#34; &amp; &#x2019;'),`Gaia's "test" & ’`)
 const row=parseListing(html).find(r=>r.source_id==='searching-for-the-fingerprints-of-dark-matter-in-the-universe')
 assert.deepEqual(row.popularity,{metric:'publisher_displayed_reads',display:'14K reads',approximate:true,measured_at:'2026-12-06',url:'https://www.universetoday.com/'})
 assert.equal(parseListing(html)[0].popularity,null)
})
test('sitemap lastmod is separate from publication; unsafe or incomplete card ignored',()=>{
 assert.deepEqual(parseSitemap('<url><loc>https://example/a</loc><lastmod>2026-01-01</lastmod></url>'),[{url:'https://example/a',last_modified:'2026-01-01'}])
 assert.deepEqual(parseListing('<article class="article-card"><h2><a href="https://evil.test/">Fake</a></h2></article>'),[])
})
