// scripts/lcp/sourcing/runs/20261206-cc-diff-mozilla/diff-policy.mjs
// Known About policy page only, after robots evidence; no article or list requests.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const dir=path.dirname(fileURLToPath(import.meta.url))
const url='https://diff.wikimedia.org/about/'
const r=await fetch(url,{headers:{'user-agent':'VocaflowCatalog/1.0 (policy research; https://vocaflow.app)'},redirect:'error',signal:AbortSignal.timeout(20000)})
const html=await r.text(),type=r.headers.get('content-type')||''
const challenge=/text\/html/i.test(type)&&/captcha|just a moment|cf-chl-|anubis|verify you are human|access denied/i.test(html)
const text=html.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ')
const evidence={url,status:r.status,challenge,content_type:type,license_links:r.ok&&!challenge?[...new Set(html.match(/https?:\/\/creativecommons\.org\/licenses\/[^"'<>\s]+/g)||[])]:[],footer_statement:r.ok&&!challenge?(text.match(/Content licensed under Creative Commons Attribution-ShareAlike [\s\S]{0,110}unless otherwise noted\./)||[])[0]||null:null,footer_terms_url:r.ok&&!challenge?(html.match(/href=["'](https:\/\/foundation\.wikimedia\.org\/[^"']+)["'][^>]*>\s*Terms of Use/i)||[])[1]||null:null}
fs.writeFileSync(path.join(dir,'diff-policy.json'),JSON.stringify(evidence,null,2)+'\n');console.log(JSON.stringify(evidence))
