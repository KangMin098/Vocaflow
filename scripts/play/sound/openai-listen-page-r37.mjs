// scripts/play/sound/openai-listen-page-r37.mjs
// 37차 18:15 조율 ② — 사람이 10분에 듣는 한 쪽(HTML). 대상 = 아직 탈락 + 「같은 소리」·「글자-소리 맞춤」·「문장 속 자르기」로 통과한 클립.
//   차례: ① 아이가 승급·확인에서 꼭 듣는 낱말(키에 check · 코스 낱말) ② 그 밖의 코스 ③ 책 낭독 — 그 안에서 의심 큰 것부터
//         (탈락 > 맞춤 점수·자르기 통과 > 철자만 다른 같은 소리).
//   탈락 클립은 듣게 하려고 개발 Storage `openai/cedar-review/<clip>.wav` 에 올린다(--upload · upsert false · 앱이 쓰는 자리 아님).
// 실행(apps/web 에서): node --env-file=<env> ../../scripts/play/sound/openai-listen-page-r37.mjs <inventory.json> <ledger.jsonl> <wav 폴더> <out.html> [--upload]
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const req = createRequire(path.resolve(HERE, '../../../apps/web/package.json'))
const [invFile, ledgerFile, wavDir, outFile] = process.argv.slice(2)
const upload = process.argv.includes('--upload')
const PUB = 'https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/'
const inv = JSON.parse(fs.readFileSync(invFile, 'utf8'))
const keys = {}
for (const r of inv.rows) (keys[r.clip] ??= []).push(r.key)
const rows = fs.readFileSync(ledgerFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
const last = new Map()
for (const r of rows) last.set(r.clip, r)
const db = upload ? req('@supabase/supabase-js').createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) : null

const how = (r) => {
  if (r.status !== 'ok') return { tag: '탈락', doubt: 3 }
  const by = r.check?.by ?? ''
  if (/align/.test(by)) return { tag: '소리 꼴 맞춤', doubt: 2 }
  if (/carrier/.test(by)) return { tag: '문장 속 자르기', doubt: 2 }
  if (/same-sound/.test(by)) {
    const heard = String(r.check.heard ?? '')
    const spellingOnly = /colou?r|favou?r|neighbou?r|metre|meter|fibre|fiber|ok|okay|pyjama|travell|cosy|grey|plough|mum/i.test(r.text + heard)
    return { tag: spellingOnly ? '철자만 다름' : '같은 소리', doubt: spellingOnly ? 0 : 1 }
  }
  return null
}
const tier = (r, ks) => {
  if (ks.some((k) => /check/.test(k)) || (['word', 'pair'].includes(r.kind) && /^c[3-6]$/.test(r.group))) return 0
  if (/^c[3-6]$/.test(r.group) || ks.some((k) => /island/.test(k))) return 1
  return 2
}
const items = []
for (const r of last.values()) {
  const h = how(r)
  if (!h) continue
  const ks = keys[r.clip] ?? []
  let url = r.storage ? PUB + r.storage : null
  if (!url) {
    const local = path.join(wavDir, `${r.clip}.wav`)
    if (upload && fs.existsSync(local)) {
      const object = `openai/cedar-review/${r.clip}.wav`
      const { error } = await db.storage.from('play-book-audio').upload(object, fs.readFileSync(local), { contentType: 'audio/wav', upsert: false })
      if (error && !/exists|Duplicate/i.test(error.message)) throw new Error(`올리기 실패 ${object}: ${error.message}`)
      url = `${PUB}play-book-audio/${object}`
    }
  }
  const heard = r.status === 'ok' ? r.check?.heard : (r.check?.tries?.at(-1)?.heard ?? r.check?.tried?.map((t) => t.heard) ?? [])
  items.push({ clip: r.clip, tier: tier(r, ks), doubt: h.doubt, tag: h.tag, text: r.text, heard: [].concat(heard ?? []).slice(0, 2).join(' / '), where: ks.slice(0, 2).join(' · '), more: Math.max(0, ks.length - 2), url })
}
items.sort((a, b) => a.tier - b.tier || b.doubt - a.doubt || a.text.localeCompare(b.text))
const TIER = ['승급·확인에서 꼭 듣는 낱말', '그 밖의 코스', '책 낭독']
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
let body = '', cur = -1, n = 0
for (const it of items) {
  if (it.tier !== cur) { cur = it.tier; body += `${n ? '</tbody></table>' : ''}<h2>${TIER[cur]} <small>${items.filter((x) => x.tier === cur).length}</small></h2><table><thead><tr><th>#</th><th>듣기</th><th>글</th><th>받아 적기가 들은 것</th><th>왜 여기</th><th>판정</th></tr></thead><tbody>` }
  n++
  body += `<tr data-clip="${it.clip}"><td>${n}</td><td>${it.url ? `<button type="button" data-src="${esc(it.url)}" aria-label="재생: ${esc(it.text)}">▶</button>` : '소리 없음'}</td><td lang="en"><b>${esc(it.text)}</b><div class="w">${esc(it.where)}${it.more ? ` 외 ${it.more}` : ''}</div></td><td lang="en">${esc(it.heard)}</td><td><span class="t d${it.doubt}">${esc(it.tag)}</span></td><td><label><input type="radio" name="${it.clip}" value="ok"> 좋다</label> <label><input type="radio" name="${it.clip}" value="redo"> 다시</label></td></tr>`
}
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>소리 듣기 확인</title>
<style>
:root{--bg:#faf7f2;--fg:#2a2622;--mut:#7a7067;--line:#e4ddd3;--d3:#9C3A30;--d2:#B5803A;--d1:#5a6b7a;--d0:#8A8278}
@media (prefers-color-scheme:dark){:root{--bg:#1d1b19;--fg:#eee8e0;--mut:#a59b90;--line:#38332e}}
body{margin:0;padding:16px;background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,sans-serif;word-break:keep-all}
h1{font-size:20px;margin:0 0 4px}p{color:var(--mut);margin:0 0 12px}h2{font-size:16px;margin:24px 0 8px}small{color:var(--mut);font-weight:400}
table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid var(--line);padding:6px 4px;text-align:left;vertical-align:top}th{font-size:12px;color:var(--mut)}
.w{font-size:12px;color:var(--mut)}button{min-width:44px;min-height:44px;border:1px solid var(--line);border-radius:8px;background:transparent;color:var(--fg);font-size:16px;cursor:pointer}
button:focus-visible,input:focus-visible{outline:3px solid var(--d2);outline-offset:2px}.t{font-size:12px;padding:2px 6px;border-radius:6px;border:1px solid currentColor;white-space:nowrap}
.d3{color:var(--d3)}.d2{color:var(--d2)}.d1{color:var(--d1)}.d0{color:var(--d0)}#out{width:100%;min-height:80px;margin-top:16px}
@media (max-width:600px){th:nth-child(4),td:nth-child(4){display:none}}
</style></head><body>
<h1>소리 듣기 확인 — ${items.length}개</h1>
<p>목소리 cedar. 위에서부터 들으면 된다(아이가 승급·확인에서 듣는 낱말 → 코스 → 책 · 그 안에서 의심 큰 것부터). 「탈락」은 앱에 넣지 않은 소리다. 판정을 고르면 맨 아래 칸에 모인다 — 그 글을 복사해 콘텐츠 세션에 주면 된다.</p>
${body}</tbody></table>
<h2>판정 모음</h2><textarea id="out" readonly aria-label="판정 모음"></textarea>
<script>
const a=new Audio();document.addEventListener('click',e=>{const b=e.target.closest('button[data-src]');if(b){a.src=b.dataset.src;a.play()}});
document.addEventListener('change',()=>{const v=[...document.querySelectorAll('input:checked')].map(i=>i.name+' '+i.value);document.getElementById('out').value=v.join('\\n')});
</script></body></html>
`
fs.writeFileSync(outFile, html)
const count = (f) => items.filter(f).length
console.log(JSON.stringify({ items: items.length, by_tier: [0, 1, 2].map((t) => count((i) => i.tier === t)), by_tag: items.reduce((a, i) => ((a[i.tag] = (a[i.tag] ?? 0) + 1), a), {}), no_audio: count((i) => !i.url) }, null, 1))
