// art-src/game/tools/chatgpt-helpers.js
// ChatGPT 탭에 붙여 넣는 도우미 — 새 대화마다 한 번. 로컬 중계 창(127.0.0.1:8765/bridge)과 postMessage 로 주고받는다.
// __start(text, rel, attachRefs) → 비동기 생성·저장, __status() 로 확인(도구 한 번 45초 한도 때문).
(() => {
  const W = window
  W.__busy = () => !!document.querySelector('button[data-testid="stop-button"], button[aria-label*="중지"], button[aria-label*="Stop"]')
  W.__imgs = () => [...document.querySelectorAll('main img')].filter((i) => i.naturalWidth >= 512 && /생성된 이미지|Generated image/.test(i.alt))
  W.__acks = W.__acks || {}
  W.__files = W.__files || {}
  if (!W.__vfListen) {
    W.__vfListen = true
    W.addEventListener('message', (e) => {
      if (e.origin !== 'http://127.0.0.1:8765' || !e.data) return
      if (e.data.vfAck) W.__acks[e.data.vfAck] = e.data
      if (e.data.vfFile) W.__files[e.data.vfFile] = e.data.buf
    })
  }
  let btn = document.getElementById('vfbridgebtn')
  if (!btn) {
    btn = document.createElement('button')
    btn.id = 'vfbridgebtn'
    btn.textContent = 'VF BRIDGE'
    btn.style.cssText = 'position:fixed;left:10px;top:10px;z-index:999999;width:120px;height:60px;background:#f0f;color:#fff'
    btn.onclick = () => { W.__bw = W.open('http://127.0.0.1:8765/bridge', 'vfbridge', 'width=300,height=200'); btn.style.display = 'none' }
    document.body.appendChild(btn)
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  W.__getFile = async (rel) => {
    delete W.__files[rel]
    W.__bw.postMessage({ get: rel }, '*')
    const t0 = Date.now()
    while (!(rel in W.__files) && Date.now() - t0 < 15000) await sleep(200)
    const buf = W.__files[rel]
    if (!buf) throw new Error('file relay failed ' + rel)
    return new File([buf], rel.split('/').pop(), { type: 'image/png' })
  }
  W.__attach = async (rels) => {
    const input = document.querySelector('input[type="file"][multiple]') || document.querySelector('input[type="file"]')
    if (!input) throw new Error('no file input')
    const dt = new DataTransfer()
    for (const r of rels) dt.items.add(await W.__getFile(r))
    input.files = dt.files
    input.dispatchEvent(new Event('change', { bubbles: true }))
    // 업로드 썸네일이 붙고 전송 버튼이 살아날 때까지
    const t0 = Date.now()
    while (Date.now() - t0 < 30000) {
      await sleep(1000)
      const sb = document.querySelector('button[data-testid="send-button"]')
      const pending = document.querySelector('[role="progressbar"], circle[stroke-dasharray]')
      if (sb && !sb.disabled && !pending) break
    }
  }
  W.__submit = async (text) => {
    const ed = document.querySelector('div.ProseMirror[contenteditable="true"]')
    ed.focus()
    document.execCommand('selectAll')
    document.execCommand('insertText', false, text)
    await sleep(1000)
    const sb = document.querySelector('button[data-testid="send-button"], button[aria-label*="보내기"], button[aria-label*="Send"]')
    if (!sb) return 'no-send-button'
    sb.click()
    return 'sent'
  }
  W.__wait = async (prevCount, ms) => {
    const t0 = Date.now()
    while (Date.now() - t0 < ms) {
      const n = new Set(W.__imgs().map((i) => i.src)).size
      if (!W.__busy() && n > prevCount) return { done: true, n }
      if (!W.__busy() && Date.now() - t0 > 20000 && n <= prevCount) return { done: false, reason: 'no-image', text: (document.querySelector('[data-message-author-role="assistant"]:last-of-type') || {}).innerText?.slice(0, 300) }
      await sleep(3000)
    }
    return { done: false, reason: 'timeout' }
  }
  W.__send = async (rel) => {
    const imgs = W.__imgs()
    const img = imgs[imgs.length - 1]
    const buf = await (await fetch(img.src)).arrayBuffer()
    delete W.__acks[rel]
    W.__bw.postMessage({ rel, buf }, '*')
    const t0 = Date.now()
    while (!W.__acks[rel] && Date.now() - t0 < 20000) await sleep(300)
    return { rel, ok: W.__acks[rel]?.status === 200, w: img.naturalWidth, h: img.naturalHeight, bytes: buf.byteLength }
  }
  W.__job = W.__job || {}
  W.__start = (text, rel, refs) => {
    W.__job = { rel, state: 'running', t0: Date.now() }
    ;(async () => {
      try {
        const prev = new Set(W.__imgs().map((i) => i.src)).size
        if (refs && refs.length) await W.__attach(refs)
        const s = text ? await W.__submit(text) : 'sent'
        if (s !== 'sent') { W.__job.state = 'fail:' + s; return }
        await sleep(8000)
        const w = await W.__wait(prev, 400000)
        if (!w.done) { W.__job.state = 'fail:' + w.reason; W.__job.info = w.text; return }
        await sleep(2000)
        W.__job.res = await W.__send(rel)
        W.__job.state = W.__job.res.ok ? 'done' : 'fail:save'
      } catch (e) { W.__job.state = 'error:' + e.message }
    })()
    return 'started'
  }
  W.__status = async (ms = 35000) => {
    const t0 = Date.now()
    while (W.__job.state === 'running' && Date.now() - t0 < ms) await sleep(2000)
    return JSON.stringify({ ...W.__job, secs: (Date.now() - W.__job.t0) / 1000, busy: W.__busy() })
  }
  return 'helpers ok'
})()
