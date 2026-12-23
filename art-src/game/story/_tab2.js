// art-src/game/story/_tab2.js — 이야기 쪽 그림 ChatGPT 탭 도우미 2판(1판 _tab.js 의 보내기·완료 감지가 새 화면에서 멈춰서 다시 씀).
// 바뀐 점: 시도마다 새 채팅(SPA 이동이라 창 상태 유지) · 보내기 = 단추 여러 이름 + Enter 대체 · 보냄 판정 = 주소가 /c/ 로 바뀜 ·
// 완료 = 생성 이미지가 있고 중지 단추가 8초 연속 없음 · 차례 = 디스크(판정 파일)에서 읽어 이어 감(재실행 안전, 탭마다 다른 목록).
// 붙이는 법: 이 파일 내용을 ChatGPT 탭 javascript 실행에 그대로 붙이고, 자홍 단추(VF BRIDGE)를 눌러 다리 창을 연 뒤 __run2([...]).
(() => {
  const W = window
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  W.__files = W.__files || {}
  W.__acks = W.__acks || {}
  if (!W.__vfListen) {
    W.__vfListen = true
    W.addEventListener('message', (e) => {
      if (e.origin !== 'http://127.0.0.1:8765' || !e.data) return
      if ('vfFile' in e.data) W.__files[e.data.vfFile] = e.data.buf
      if ('vfAck' in e.data) W.__acks[e.data.vfAck] = e.data
    })
  }
  if (!document.getElementById('vfbridgebtn')) {
    const btn = document.createElement('button')
    btn.id = 'vfbridgebtn'
    btn.textContent = 'VF BRIDGE'
    btn.style.cssText = 'position:fixed;left:10px;top:10px;z-index:999999;width:120px;height:60px;background:#f0f;color:#fff'
    btn.onclick = () => { W.__bw = W.open('http://127.0.0.1:8765/bridge', W.__bwName || 'vfbridge', 'width=300,height=200'); btn.style.display = 'none' }
    document.body.appendChild(btn)
  }
  W.__getFile = async (rel) => {
    delete W.__files[rel]
    W.__bw.postMessage({ get: rel }, '*')
    const t0 = Date.now()
    while (!(rel in W.__files) && Date.now() - t0 < 15000) await sleep(200)
    const buf = W.__files[rel]
    if (!buf) throw new Error('no file ' + rel)
    return new File([buf], rel.split('/').pop(), { type: rel.endsWith('.json') ? 'application/json' : 'image/png' })
  }
  const readJson = async (rel) => { try { return JSON.parse(await (await W.__getFile(rel)).text()) } catch { return null } }
  const exists = async (rel) => { try { await W.__getFile(rel); return true } catch { return false } }
  W.__busy = () => !!document.querySelector('button[data-testid="stop-button"], button[aria-label*="중지"], button[aria-label*="Stop"]')
  W.__imgs = () => [...document.querySelectorAll('main img')].filter((i) => i.naturalWidth >= 512 && i.complete && /생성된 이미지|Generated image/.test(i.alt))
  // 보이는 작성창만 쓴다(숨은 작성창·숨은 단추가 먼저 잡히면 글이 안 보내진다)
  const vis = (e) => e && e.getBoundingClientRect().width > 0
  const ed = () => [...document.querySelectorAll('div.ProseMirror[contenteditable="true"]')].find(vis) || null
  const form = () => ed()?.closest('form') || document
  const sendBtn = () => form().querySelector('button[data-testid="send-button"], #composer-submit-button, button[aria-label*="프롬프트 보내기"], button[aria-label*="보내기"], button[aria-label*="전송"], button[aria-label*="Send"]')
  W.__newChat = async () => {
    // 새 채팅 단추는 a 가 아니라 button 일 때가 있다 — 못 누르면 같은 대화에 남아 앞 그림을 다시 줍는다(1차 실수). 주소 '/' 를 확인하고, 보이는 단추만 누른다(숨은 같은 이름 단추가 먼저 잡힌다).
    const a = [...document.querySelectorAll('a,button')].find((e) => (e.dataset.testid === 'create-new-chat-button' || (e.innerText || '').trim() === '새 채팅' || (e.innerText || '').trim() === 'New chat' || e.getAttribute('aria-label') === '새 채팅') && e.getBoundingClientRect().width > 0)
    if (a) a.click()
    const t0 = Date.now()
    while (Date.now() - t0 < 30000) { await sleep(800); if (location.pathname === '/' && ed() && document.querySelector('input[type="file"]')) { await sleep(1500); W.__prev = new Set(W.__imgs().map((i) => i.src)); return true } }
    return false
  }
  W.__attach = async (rels) => {
    const input = form().querySelector('input[type="file"][multiple]') || form().querySelector('input[type="file"]') || document.querySelector('input[type="file"]')
    if (!input) throw new Error('no file input')
    const dt = new DataTransfer()
    for (const r of rels) dt.items.add(await W.__getFile(r))
    input.files = dt.files
    input.dispatchEvent(new Event('change', { bubbles: true }))
    const t0 = Date.now()
    while (Date.now() - t0 < 40000) { await sleep(1000); const pending = document.querySelector('[role="progressbar"], circle[stroke-dasharray]'); if (!pending && Date.now() - t0 > 4000) break }
  }
  W.__send = async (text) => {
    if (location.pathname !== '/') return 'not-new-chat'
    W.__prev = new Set(W.__imgs().map((i) => i.src)) // 첫 화면에도 앞 그림이 남아 보일 때가 있다 — 보내기 전 그림은 빼고 센다
    const e = ed(); e.focus(); document.execCommand('selectAll'); document.execCommand('insertText', false, text)
    const t0 = Date.now()
    let tries = 0
    while (Date.now() - t0 < 120000) {
      await sleep(2000)
      if (location.pathname.startsWith('/c/')) return 'sent'
      const b = sendBtn()
      if (b && !b.disabled) b.click()
      else if (++tries % 3 === 0) { const x = ed(); x.focus(); x.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true })) }
    }
    return 'send-stuck'
  }
  W.__waitImg = async (ms) => {
    const t0 = Date.now()
    let idle = 0
    while (Date.now() - t0 < ms) {
      await sleep(2000)
      const img = W.__imgs().filter((i) => !(W.__prev || new Set()).has(i.src)).pop()
      idle = W.__busy() ? 0 : idle + 2000
      if (img && idle >= 8000) return img
    }
    return null
  }
  W.__saveImg = async (img, rel) => {
    const buf = await (await fetch(img.src)).arrayBuffer()
    delete W.__acks[rel]; W.__bw.postMessage({ rel, buf }, '*')
    const t0 = Date.now(); while (!W.__acks[rel] && Date.now() - t0 < 20000) await sleep(300)
    return W.__acks[rel]?.status === 200
  }
  W.__log2 = W.__log2 || []
  const log = (o) => { W.__log2.push({ t: new Date().toISOString().slice(11, 19), ...o }) }
  W.__run2 = async (ids, rounds = 3) => {
    if (W.__running2) return 'busy'
    W.__running2 = true
    W.__P = W.__P || (await readJson('story/_prompts.json'))
    try {
      for (let round = 1; round <= rounds; round++) for (const id of ids) {
        const p = W.__P.find((x) => x.id === id)
        if (await exists(`story/${p.sid}/p${p.n}.png`)) { log({ id, s: 'already-passed' }); continue }
        let fix = ''
        for (let k = 1; k <= 5; k++) {
          const jrel = `judge/story-${p.sid}-p${p.n}-r${k}.json`
          const img = `story/${p.sid}/p${p.n}.r${k}.png`
          let j = await readJson(jrel)
          if (!j && !(await exists(img))) {
            if (p.chain && !(await exists(`story/${p.chain}.png`))) { log({ id, k, s: 'chain-missing' }); break } // 앞 쪽이 아직 없으면 다음 바퀴에
            let saved = false
            for (let g = 0; g < 3 && !saved; g++) {
              W.__state = { id, k, g, s: 'newchat' }
              if (!(await W.__newChat())) { log({ id, k, g, s: 'newchat-fail' }); continue }
              W.__state.s = 'attach'
              await W.__attach(['ref/ref-pip.png', 'ref/ref-island1.r2.png', 'ref/ref-props.png', ...(p.chain ? [`story/${p.chain}.png`] : [])])
              W.__state.s = 'send'
              const s = await W.__send(p.prompt + (fix ? ' FIX FROM REVIEW: ' + fix : ''))
              if (s !== 'sent') { log({ id, k, g, s }); continue }
              W.__state.s = 'wait'
              const im = await W.__waitImg(900000)
              if (!im) { log({ id, k, g, s: 'no-image' }); continue }
              saved = await W.__saveImg(im, img)
              log({ id, k, g, s: saved ? 'saved' : 'save-fail' })
            }
            if (!saved) { log({ id, k, s: 'gave-up-generation' }); break }
          }
          W.__state = { id, k, s: 'judge' }
          for (let t = 0; t < 180 && !j; t++) { j = await readJson(jrel); if (!j) await sleep(10000) }
          if (!j) { log({ id, k, s: 'judge-timeout' }); break }
          const v = j[id] || j[`${id}.r${k}`]
          log({ id, k, v: v.verdict })
          if (v.verdict === 'pass') break
          fix = v.fix || ''
        }
      }
    } finally { W.__running2 = false; W.__state = { s: 'done' } }
    return 'done'
  }
  return 'tab2 ok'
})()
