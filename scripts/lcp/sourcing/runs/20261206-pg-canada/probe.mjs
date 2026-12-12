// scripts/lcp/sourcing/runs/20261206-pg-canada/probe.mjs
// Policy/catalogue endpoints only; no ebook body, authentication, cookies, or access workarounds.
import {writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
const results=[]
// The first probe established a 30-second crawl delay and an inside-page deny rule.
// Preserve that evidence; this policy-only recheck intentionally requests no other URL.
for(const url of ['https://gutenberg.ca/robots.txt']){
 const r=await fetch(url,{redirect:'manual',headers:{'User-Agent':'VocaflowCatalog/1.0 (metadata research)','Accept':'text/plain,text/html'},signal:AbortSignal.timeout(15000)})
 const text=await r.text()
 const result={url,status:r.status,content_type:r.headers.get('content-type'),location:r.headers.get('location'),title:text.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]??null,robots_text:url.endsWith('/robots.txt')?text.slice(0,6000):null,metadata_excerpt:url.endsWith('/robots.txt')?null:text.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim().slice(0,700),links:url.endsWith('/robots.txt')?[]:[...text.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)].slice(0,12).map(m=>({href:m[1],label:m[2].replace(/<[^>]+>/g,' ').trim()}))}
 results.push(result)
 console.log(JSON.stringify(result))
 if(r.status===401||r.status===403||r.status===429){console.log('Access restriction: stop without retry or workaround');break}
 await new Promise(resolve=>setTimeout(resolve,1200))
}
writeFileSync(join(dirname(fileURLToPath(import.meta.url)),'access-probe.json'),JSON.stringify({checked_on:'2026-12-06',results,ebook_requests:0,body_downloads:0},null,2)+'\n')
