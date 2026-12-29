// art-src/game/tools/recv.mjs
// 브라우저(ChatGPT 탭)에서 생성 그림을 받아 art-src/game/<path> 에 저장하는 로컬 수신기. 127.0.0.1 전용.
// POST /save?path=ref/try/x.png  (body = 그림 바이트)
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const GAME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PORT = Number(process.env.RECV_PORT ?? 8765)

http
  .createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', 'https://chatgpt.com')
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    res.setHeader('Access-Control-Allow-Private-Network', 'true')
    if (req.method === 'OPTIONS') return res.end()
    const u = new URL(req.url, 'http://x')
    // 8회차: 쪽마다 다음 할 일을 디스크에서 한 번에 계산해 돌려준다(탭이 다리 창으로 파일을 하나씩 확인하면 한 바퀴에 몇 분 걸렸다).
    //   통과 pass · 5번 실패 fail5 · 시도 그림만 있고 판정 없음 judging · 원화/앞 쪽 없음 refmiss · 생성 차례 gen(k, fix)
    // 9회차: story/__state9.json 은 _prompts9.json(남은 쪽 차례표)으로 같은 계산을 한다
    const stm = u.pathname === '/file' && /^story\/__state(\d+)\.json$/.exec(u.searchParams.get('path') ?? '')
    if (req.method === 'GET' && stm) {
      const items = JSON.parse(fs.readFileSync(path.join(GAME, `story/_prompts${stm[1]}.json`), 'utf8'))
      const out = {}
      for (const it of items) {
        let st = { s: 'gen', k: it.k0, fix: '' }
        for (let k = it.k0; k < it.k0 + 5; k++) {
          const jf = path.join(GAME, 'judge', `story-${it.sid}-p${it.n}-r${k}.json`)
          if (fs.existsSync(jf)) {
            const v = Object.entries(JSON.parse(fs.readFileSync(jf, 'utf8'))).find(([x]) => x !== '_meta')[1]
            if (v.verdict === 'pass') { st = { s: 'pass', k }; break }
            st = { s: 'fail5', k, fix: v.fix || '' }
            continue
          }
          if (fs.existsSync(path.join(GAME, it.adir ?? path.join('story', it.sid), `p${it.n}.r${k}.png`))) { st = { s: 'judging', k }; break }
          const miss = it.refs.slice(3).find((r) => !fs.existsSync(path.join(GAME, r)))
          st = miss ? { s: 'refmiss', k, miss } : { s: 'gen', k, fix: st.fix || '' }
          break
        }
        out[it.id] = st
      }
      res.setHeader('Content-Type', 'application/json')
      return res.end(JSON.stringify(out))
    }
    // 9회차 감시: 탭이 1분마다 story/__beat<탭이름> 을 묻는다 → story/.beat/<탭이름>.json 에 마지막 시각(끝나면 done)
    const bm = req.method === 'GET' && u.pathname === '/file' && /^story\/__beat(done)?_?([\w-]+)$/.exec(u.searchParams.get('path') ?? '')
    if (bm) {
      fs.mkdirSync(path.join(GAME, 'story/.beat'), { recursive: true })
      fs.writeFileSync(path.join(GAME, 'story/.beat', `${bm[2]}.json`), JSON.stringify({ t: Date.now(), done: !!bm[1] }))
      res.statusCode = 404
      return res.end('beat')
    }
    if (req.method === 'GET' && u.pathname === '/file') {
      const p = path.resolve(GAME, u.searchParams.get('path') ?? '')
      if (!p.startsWith(GAME + path.sep) || !fs.existsSync(p)) { res.statusCode = 404; return res.end('nf') }
      res.setHeader('Content-Type', 'image/png')
      return res.end(fs.readFileSync(p))
    }
    if (req.method === 'GET' && u.pathname === '/bridge') {
      // ChatGPT 창이 postMessage 로 {rel, buf} 를 보내면 같은 출처로 /save 에 올리고 결과를 돌려준다.
      res.setHeader('Content-Type', 'text/html; charset=utf-8')
      return res.end(`<!doctype html><title>vf bridge</title><p id=s>ready</p><script>
addEventListener('message', async (e) => {
  if (e.origin !== 'https://chatgpt.com' || !e.data) return
  if (e.data.get) {
    const r = await fetch('/file?path=' + encodeURIComponent(e.data.get))
    const buf = r.ok ? await r.arrayBuffer() : null
    e.source.postMessage({ vfFile: e.data.get, buf }, e.origin)
    return
  }
  if (!e.data.rel) return
  const r = await fetch('/save?path=' + encodeURIComponent(e.data.rel), { method: 'POST', body: e.data.buf })
  const t = await r.text()
  document.getElementById('s').textContent = e.data.rel + ' ' + t
  e.source.postMessage({ vfAck: e.data.rel, status: r.status, body: t }, e.origin)
})
</script>`)
    }
    const rel = u.searchParams.get('path') ?? ''
    const dest = path.resolve(GAME, rel)
    if (req.method !== 'POST' || !rel || !dest.startsWith(GAME + path.sep) || !/\.(png|webp|jpg)$/i.test(dest)) {
      res.statusCode = 400
      return res.end('bad')
    }
    const chunks = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => {
      fs.mkdirSync(path.dirname(dest), { recursive: true })
      const buf = Buffer.concat(chunks)
      fs.writeFileSync(dest, buf)
      console.log(`saved ${rel} ${buf.length}`)
      res.end(JSON.stringify({ ok: true, bytes: buf.length }))
    })
  })
  .listen(PORT, '127.0.0.1', () => console.log(`recv on ${PORT}`))
