// .vfc-runs/execution-control/reading-goal-live-qa/preparation/test/fixture-app.mjs
// 드라이버 합성 시험용 **로컬** 대역 앱(127.0.0.1 만) — 실제 C 결합의 관측 가능한 표면만 흉내 낸다:
//   /login 일반 비밀번호 폼 → Supabase 대역 token → sb-<ref>-auth-token 쿠키 · next 로 이동
//   /library/scripts: section[data-reading-goals] · 「이 목표 저장하기」→ group「목표 저장 확인」「저장」· 「잠시 멈추기」「다시 시작하기」
//   서버 액션 = 같은 경로 POST + Next-Action 머리 + 인자 배열 본문 → text/x-component 줄 응답
//   화면 진입 때 분석(sendBeacon /api/analytics/event · fetch posthog 외부) 요청을 보낸다 — 드라이버가 막아야 한다
//   결함 주입: /__fault { appendDrop, dupConfirm, appendHold(커밋 뒤 응답을 닫을 때까지 보류) } — 실제 시스템을 흉내 낸 것이며 실제 Auth/DB 가 아니다.
import http from 'node:http'
import { randomUUID } from 'node:crypto'

export const IDS = { load: 'a'.repeat(40), append: 'b'.repeat(40), status: 'c'.repeat(40) }
const UNRELATED = 'd'.repeat(40)

const PAGE = (owner) => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><script>self.createServerReference=(id)=>id</script></head><body>
<section data-reading-goals="loading" aria-labelledby="t"><h2 id="t">저장한 읽기 목표</h2><div id="body"></div></section>
<script>window.__owner=${JSON.stringify(owner)}</script>
<script src="/_next/static/chunks/actions.js"></script><script src="/_next/static/chunks/other.js"></script><script src="/_next/static/chunks/app.js"></script>
</body></html>`

const ACTIONS_CHUNK = `self.__refs={load:createServerReference("${IDS.load}"),append:createServerReference("${IDS.append}"),status:createServerReference("${IDS.status}")}`
const OTHER_CHUNK = `self.__other=createServerReference("${UNRELATED}")`

const APP = `
const S=document.querySelector('section'),B=document.getElementById('body'),R=self.__refs,O=window.__owner
navigator.sendBeacon && navigator.sendBeacon('/api/analytics/event', '{}')
fetch('https://eu.i.posthog.com/e/',{method:'POST',body:'{}'}).catch(()=>{})
let snap=null,busy=false
const call=async(id,args)=>{const r=await fetch(location.pathname,{method:'POST',headers:{'Next-Action':id,'Accept':'text/x-component','Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(args)});const t=await r.text();return JSON.parse(t.split('\\n')[1].slice(2))}
const key=()=>crypto.randomUUID()
function render(){
  S.dataset.readingGoals=snap?snap.state:'unavailable'
  if(!snap||snap.state!=='own'){B.textContent='목표를 불러오지 못했어요.';return}
  const g=snap.goals[0]
  B.innerHTML=''
  if(g){const ul=document.createElement('ul');ul.setAttribute('aria-label','목표');const li=document.createElement('li');li.textContent=(g.lifecycle==='active'?'진행 중':'멈춤')+' · 개정 '+g.revision;const b=document.createElement('button');b.type='button';b.textContent=g.lifecycle==='active'?'잠시 멈추기':'다시 시작하기';b.onclick=()=>change(g,g.lifecycle==='active'?'pause':'resume');li.appendChild(b);ul.appendChild(li);B.appendChild(ul)}
  else{const b=document.createElement('button');b.type='button';b.textContent='이 목표 저장하기';b.onclick=draft;B.appendChild(b)}
}
function draft(){const d=document.createElement('div');d.setAttribute('role','group');d.setAttribute('aria-label','목표 저장 확인');const s=document.createElement('button');s.type='button';s.textContent='저장';const k=key();s.onclick=()=>send({requestKey:k,action:'create',goalId:null,expectedPreviousRevision:null,templateId:'C-RD1',templateVersion:1});d.appendChild(s);B.appendChild(d)}
function change(g,action){send({requestKey:key(),action,goalId:g.goalId,expectedPreviousRevision:g.revision,templateId:g.templateId,templateVersion:g.templateVersion})}
async function send(req){if(busy)return;busy=!self.__dup;try{const tasks=[call(R.append,[O,req])];if(self.__dup)tasks.push(call(R.append,[O,req]));const r=await tasks[0];if(r.status==='appended'){await load()}}catch{B.insertAdjacentText('beforeend',' 저장됐는지 확인하지 못했어요.')}finally{busy=false}}
async function load(){try{snap=await call(R.load,[O])}catch{snap=null}render()}
fetch('/__fault').then(r=>r.json()).then(f=>{self.__dup=!!f.dupConfirm;load()})
`

const LOGIN = `<!doctype html><html lang="ko"><body><form id="f"><input type="email"><input type="password"><button type="submit">로그인</button></form>
<script>document.getElementById('f').onsubmit=async(e)=>{e.preventDefault();const [em,pw]=[...document.querySelectorAll('input')].map(i=>i.value);
const r=await fetch(window.__SB+'/auth/v1/token?grant_type=password',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:em,password:pw})});
if(!r.ok)return;const j=await r.json();await fetch('/__session',{method:'POST',body:JSON.stringify(j)});location.href=new URL(location.href).searchParams.get('next')}</script></body></html>`

export async function startFixture(o = {}) {
  const users = { 'a@qa.test': { pw: 'pw-a', id: randomUUID() }, 'b@qa.test': { pw: 'pw-b', id: randomUUID() } }
  const ledger = new Map()
  if (o.aExisting) ledger.set(users['a@qa.test'].id, [{ goalId: randomUUID(), revision: 1, previousRevision: null, templateId: 'C-RD1', templateVersion: 1, action: 'create', lifecycle: 'active', recordedAt: '2026-11-02T00:00:00.000Z', requestKey: randomUUID() }])
  const sessions = new Map()
  const fault = { appendDrop: false, dupConfirm: false, appendHold: false, ...o.fault }
  const sbHits = { token: 0 }
  const writes = { app: 0 }
  const rowsOf = (uid) => ledger.get(uid) ?? []
  const latest = (rows) => Object.values(rows.reduce((m, r) => ((m[r.goalId] = !m[r.goalId] || m[r.goalId].revision < r.revision ? r : m[r.goalId]), m), {}))
  const flight = (v) => `0:{"a":"$@1","f":"","b":"fixture"}\n1:${JSON.stringify(v)}\n`
  const sb = http.createServer((q, s) => {
    let body = ''
    q.on('data', (c) => (body += c))
    q.on('end', () => {
      s.setHeader('access-control-allow-origin', '*')
      s.setHeader('access-control-allow-headers', 'content-type')
      if (q.method === 'OPTIONS') return void (s.writeHead(204), s.end())
      if (q.url.startsWith('/auth/v1/token?grant_type=password')) {
        sbHits.token++
        const { email, password } = JSON.parse(body || '{}')
        const u = users[email]
        if (!u || u.pw !== password) return void (s.writeHead(400), s.end('{}'))
        return void (s.writeHead(200, { 'content-type': 'application/json' }), s.end(JSON.stringify({ user: { id: u.id }, expires_at: Math.floor(Date.now() / 1000) + 3600 })))
      }
      s.writeHead(404)
      s.end()
    })
  })
  await new Promise((r) => sb.listen(0, '127.0.0.1', r))
  const sbOrigin = `http://127.0.0.1:${sb.address().port}`
  const app = http.createServer((q, s) => {
    let body = ''
    q.on('data', (c) => (body += c))
    q.on('end', () => {
      const url = new URL(q.url, 'http://x')
      const sid = /sb-fixture-auth-token=([^;]+)/.exec(q.headers.cookie ?? '')?.[1]
      const uid = sid ? sessions.get(decodeURIComponent(sid)) : null
      if (url.pathname === '/__fault') return void (s.writeHead(200, { 'content-type': 'application/json' }), s.end(JSON.stringify(fault)))
      if (url.pathname === '/__session' && q.method === 'POST') {
        const j = JSON.parse(body)
        const tok = randomUUID()
        sessions.set(tok, j.user.id)
        // 실제 @supabase/ssr 과 같은 모양: base64- 접두 JSON(expires_at 포함). 값 자체는 대역 난수
        const val = 'base64-' + Buffer.from(JSON.stringify({ access_token: tok, expires_at: j.expires_at })).toString('base64')
        sessions.set(val, j.user.id)
        return void (s.writeHead(204, { 'set-cookie': `sb-fixture-auth-token=${encodeURIComponent(val)}; Path=/; HttpOnly` }), s.end())
      }
      if (url.pathname === '/login') return void (s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }), s.end(LOGIN.replace('<script>', `<script>window.__SB=${JSON.stringify(sbOrigin)};`)))
      if (url.pathname === '/_next/static/chunks/actions.js') return void (s.writeHead(200, { 'content-type': 'text/javascript' }), s.end(ACTIONS_CHUNK))
      if (url.pathname === '/_next/static/chunks/other.js') return void (s.writeHead(200, { 'content-type': 'text/javascript' }), s.end(OTHER_CHUNK))
      if (url.pathname === '/_next/static/chunks/app.js') return void (s.writeHead(200, { 'content-type': 'text/javascript' }), s.end(APP))
      if (url.pathname === '/api/analytics/event') {
        writes.app++
        return void (s.writeHead(204), s.end())
      }
      if (url.pathname === '/library/scripts' && q.method === 'GET') return void (s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }), s.end(PAGE(uid)))
      if (url.pathname === '/library/scripts' && q.method === 'POST') {
        const id = q.headers['next-action']
        const args = JSON.parse(body || 'null')
        const send = (v) => (s.writeHead(200, { 'content-type': 'text/x-component' }), s.end(flight(v)))
        if (!uid || args?.[0] !== uid) return send({ state: 'signed_out', status: 'signed_out' })
        if (id === IDS.load) return send({ state: 'own', ownerId: uid, goals: latest(rowsOf(uid)), history: rowsOf(uid) })
        if (id === IDS.status) {
          const hit = rowsOf(uid).find((r) => r.requestKey === args[1])
          return send(hit ? { status: 'found', ownerId: uid, revision: hit } : { status: 'absent', ownerId: uid })
        }
        if (id === IDS.append) {
          const req = args[1]
          const rows = rowsOf(uid)
          const same = rows.find((r) => r.requestKey === req.requestKey)
          if (same) return send({ status: 'replayed', ownerId: uid, revision: same })
          const goalId = req.goalId ?? randomUUID()
          const prev = rows.filter((r) => r.goalId === goalId).length
          const row = { goalId, revision: prev + 1, previousRevision: prev || null, templateId: 'C-RD1', templateVersion: 1, action: req.action, lifecycle: req.action === 'pause' ? 'paused' : 'active', recordedAt: new Date(Date.UTC(2026, 10, 2, 1, 0, rows.length)).toISOString(), requestKey: req.requestKey }
          ledger.set(uid, [...rows, row])
          if (fault.appendHold) return // 커밋했지만 응답을 보내지 않는다(요청은 나갔고 결과는 모름)
          if (fault.appendDrop) {
            fault.appendDrop = false
            // 커밋 뒤 응답을 읽을 수 없게(연결 끊기는 브라우저가 POST 를 조용히 다시 보낼 수 있어 응답 손상으로 흉내 낸다)
            return void (s.writeHead(200, { 'content-type': 'text/x-component' }), s.end(`0:{"a":"$@1"}
1:<truncated`))
          }
          return send({ status: 'appended', ownerId: uid, revision: row })
        }
        return void (s.writeHead(404), s.end())
      }
      s.writeHead(404)
      s.end()
    })
  })
  await new Promise((r) => app.listen(0, '127.0.0.1', r))
  return {
    appOrigin: `http://127.0.0.1:${app.address().port}`,
    sbOrigin,
    accounts: { A: { email: 'a@qa.test', password: 'pw-a' }, B: { email: 'b@qa.test', password: 'pw-b' } },
    ledgerRows: () => [...ledger.entries()].map(([k, v]) => ({ who: k === users['a@qa.test'].id ? 'A' : 'B', n: v.length })),
    writes,
    sbHits,
    close: () => {
      app.closeAllConnections?.()
      sb.closeAllConnections?.()
      return Promise.all([new Promise((r) => app.close(r)), new Promise((r) => sb.close(r))])
    },
  }
}
