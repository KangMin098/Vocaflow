// art-src/game/story/_tab8.js — 8회차판(2판에서: 첨부 = 차례표의 refs · 시도 번호는 k0 부터 · 다시 그릴 쪽은 이미 통과 그림이 있어도 진행 · 원화/앞 쪽이 없으면 다음 바퀴).
// (원문 머리) art-src/game/story/_tab2.js — 이야기 쪽 그림 ChatGPT 탭 도우미 2판(1판 _tab.js 의 보내기·완료 감지가 새 화면에서 멈춰서 다시 씀).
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
    // 8회차: 첨부 올리기가 2분을 넘을 때가 있어(그사이 보내지면 그림을 놓쳤다) 5분 · 올리는 중엔 누르지 않는다
    while (Date.now() - t0 < 300000) {
      await sleep(2000)
      if (location.pathname.startsWith('/c/')) return 'sent'
      if (document.querySelector('[role="progressbar"], circle[stroke-dasharray]')) continue
      const b = sendBtn()
      if (b && !b.disabled) b.click()
      else if (++tries % 3 === 0) { const x = ed(); x.focus(); x.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true })) }
    }
    return 'send-stuck'
  }
  // 9회차 감시 심장박동: 1분마다 recv 에 story/__beat_<탭이름> 을 묻는다(감시기가 10분 넘게 없으면 탭 묶음이 죽은 것으로 본다)
  W.__beat = (done = false) => { try { if (W.__bw && !W.__bw.closed && Date.now() - (W.__lastBeat || 0) > 55000 || done) { W.__lastBeat = Date.now(); W.__bw.postMessage({ get: `story/__beat${done ? 'done' : ''}_${W.__bwName || 'tab'}` }, '*') } } catch { /* 다리 없음 */ } }
  W.__waitImg = async (ms) => {
    const t0 = Date.now()
    let idle = 0
    while (Date.now() - t0 < ms) {
      await sleep(2000)
      W.__beat()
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
  W.__run8 = async (ids, rounds = 3) => {
    if (W.__running2) return 'busy'
    W.__running2 = true
    W.__P = await readJson('story/_prompts8.json')
    try {
      for (let round = 1; round <= rounds; round++) for (const id of ids) {
        const p = W.__P.find((x) => x.id === id)
        if (p.k0 === 1 && (await exists(`story/${p.sid}/p${p.n}.png`))) { log({ id, s: 'already-passed' }); continue }
        let fix = ''
        for (let k = p.k0; k < p.k0 + 5; k++) {
          const jrel = `judge/story-${p.sid}-p${p.n}-r${k}.json`
          const img = `story/${p.sid}/p${p.n}.r${k}.png`
          let j = await readJson(jrel)
          if (!j && !(await exists(img))) {
            let miss = null; for (const r of p.refs.slice(3)) if (!(await exists(r))) { miss = r; break }
            if (miss) { log({ id, k, s: 'ref-missing', miss }); break } // 앞 쪽이 아직 없으면 다음 바퀴에
            let saved = false
            for (let g = 0; g < 3 && !saved; g++) {
              W.__state = { id, k, g, s: 'newchat' }
              if (!(await W.__newChat())) { log({ id, k, g, s: 'newchat-fail' }); continue }
              W.__state.s = 'attach'
              await W.__attach(p.refs)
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
  // 8회차 실행 중 보강: 다리 창(팝업)이 다른 탭 조작 때 닫혀 저장 1건(body-friends p1 · colors p5 각 1회 생성분)을 잃었다.
  //   닫힌 다리로 읽으면 「파일 없음」으로 잘못 보고 같은 번호를 다시 생성해 덮을 수 있어, 닫히면 다시 열릴 때까지 기다린다(VF BRIDGE 단추 다시 누름).
  const waitBridge = async () => { while (!W.__bw || W.__bw.closed) { if (W.__state) W.__state.bridge = 'closed'; const b = document.getElementById('vfbridgebtn'); if (b) b.style.display = 'block'; await sleep(2000) } if (W.__state) delete W.__state.bridge }
  W.__getFile = async (rel) => {
    await waitBridge()
    delete W.__files[rel]
    W.__bw.postMessage({ get: rel }, '*')
    const t0 = Date.now()
    while (!(rel in W.__files) && Date.now() - t0 < 15000) await sleep(200)
    if (!(rel in W.__files)) { await waitBridge(); return W.__getFile(rel) }
    const buf = W.__files[rel]
    if (!buf) throw new Error('no file ' + rel)
    return new File([buf], rel.split('/').pop(), { type: rel.endsWith('.json') ? 'application/json' : 'image/png' })
  }
  W.__saveImg = async (img, rel) => {
    const buf = await (await fetch(img.src)).arrayBuffer()
    await waitBridge()
    delete W.__acks[rel]; W.__bw.postMessage({ rel, buf }, '*')
    const t0 = Date.now(); while (!W.__acks[rel] && Date.now() - t0 < 20000) await sleep(300)
    if (!W.__acks[rel] && W.__bw.closed) { await waitBridge(); return W.__saveImg(img, rel) }
    return W.__acks[rel]?.status === 200
  }
  // __run8b: 판정을 기다리지 않는 흐름판 — 바퀴마다 디스크 상태로 각 쪽을 본다: 통과 → 끝 · 시도 그림만 있고 판정 없음 → 기다림(감시기가 판정) ·
  //   마지막 판정 실패 → 다음 번호를 그 고침(fix)으로 생성 · 원화/앞 쪽 없음 → 기다림. 생성 창은 한 탭에 한 번에 하나(차례로).
  W.__run8b = async (ids) => {
    if (W.__running2) return 'busy'
    W.__running2 = true
    W.__stop = false
    W.__P = await readJson('story/_prompts8.json')
    const done = new Set()
    let idleLoops = 0
    try {
      for (let loop = 0; loop < 3000 && !W.__stop; loop++) {
        let did = false
        let judging = 0
        for (const id of ids) {
          if (done.has(id) || W.__stop) continue
          const p = W.__P.find((x) => x.id === id)
          let next = null
          let fix = ''
          for (let k = p.k0; k < p.k0 + 5; k++) {
            const j = await readJson(`judge/story-${p.sid}-p${p.n}-r${k}.json`)
            if (j) { const v = j[id] || j[`${id}.r${k}`]; if (v.verdict === 'pass') { done.add(id); log({ id, k, v: 'pass' }); break } fix = v.fix || ''; continue }
            if (await exists(`story/${p.sid}/p${p.n}.r${k}.png`)) { next = 'judging'; break }
            next = k
            break
          }
          if (done.has(id)) continue
          if (next === null) { done.add(id); log({ id, s: '5-fails' }); continue }
          if (next === 'judging') { judging++; continue }
          let miss = null
          for (const r of p.refs.slice(3)) if (!(await exists(r))) { miss = r; break }
          if (miss) { W.__state = { id, s: 'ref-missing', miss }; continue }
          const k = next
          const img = `story/${p.sid}/p${p.n}.r${k}.png`
          let saved = false
          for (let g = 0; g < 3 && !saved && !W.__stop; g++) {
            W.__state = { id, k, g, s: 'newchat' }
            if (!(await W.__newChat())) { log({ id, k, g, s: 'newchat-fail' }); continue }
            W.__state.s = 'attach'
            await W.__attach(p.refs)
            W.__state.s = 'send'
            const s = await W.__send(p.prompt + (fix ? ' FIX FROM REVIEW: ' + fix : ''))
            if (s !== 'sent') { log({ id, k, g, s }); continue }
            W.__state.s = 'wait'
            const im = await W.__waitImg(900000)
            if (!im) { log({ id, k, g, s: 'no-image' }); continue }
            saved = await W.__saveImg(im, img)
            log({ id, k, g, s: saved ? 'saved' : 'save-fail' })
          }
          if (!saved) { done.add(id); log({ id, k, s: 'gave-up-generation' }) }
          did = true
        }
        if (done.size === ids.length) break
        if (did) idleLoops = 0
        else { idleLoops = judging ? 0 : idleLoops + 1; if (idleLoops > 45) { log({ s: 'stalled-ref-missing' }); break } await sleep(20000) }
      }
    } finally { W.__running2 = false; W.__state = { s: 'done', done: done.size } }
    return 'done'
  }
  // __run8c (8회차 실행 중 3판): 다리 창이 백그라운드에서 느려(그림 한 장 37초 · 없는 파일 확인 4.5초) 바퀴마다 몇 분이 들었다.
  //   상태는 recv 의 story/__state8.json(디스크에서 한 번에 계산) 한 번으로 읽고, 첨부 그림(기준·원화·앞 쪽)은 탭 안에 붙잡아 둔다.
  //   저장 직전에 상태를 다시 읽어 그 번호가 아직 생성 차례일 때만 저장한다(이미 판정한 시도 그림을 덮지 않는다). 한 탭에 한 흐름만(토큰).
  W.__fcache = W.__fcache || {}
  const cached = async (rel) => (W.__fcache[rel] = W.__fcache[rel] || (await W.__getFile(rel)))
  W.__attachC = async (rels) => {
    const input = form().querySelector('input[type="file"][multiple]') || form().querySelector('input[type="file"]') || document.querySelector('input[type="file"]')
    if (!input) throw new Error('no file input')
    const dt = new DataTransfer()
    for (const r of rels) dt.items.add(await cached(r))
    input.files = dt.files
    input.dispatchEvent(new Event('change', { bubbles: true }))
    const t0 = Date.now()
    while (Date.now() - t0 < 40000) { await sleep(1000); const pending = document.querySelector('[role="progressbar"], circle[stroke-dasharray]'); if (!pending && Date.now() - t0 > 4000) break }
  }
  W.__run8c = async (ids) => {
    const tok = (W.__runTok = Math.random())
    W.__P = await readJson('story/_prompts8.json')
    let idle = 0
    try {
      for (let loop = 0; loop < 5000 && W.__runTok === tok; loop++) {
        const st = await readJson('story/__state8.json')
        if (!st) { await sleep(10000); continue }
        const mine = ids.map((id) => [id, st[id]])
        if (mine.every(([, s]) => s.s === 'pass' || s.s === 'fail5')) { log({ s: 'all-done' }); break }
        const pick = mine.find(([, s]) => s.s === 'gen')
        if (!pick) { idle = mine.some(([, s]) => s.s === 'judging') ? 0 : idle + 1; if (idle > 60) { log({ s: 'stalled-refmiss' }); break } await sleep(20000); continue }
        idle = 0
        const [id, s] = pick
        const p = W.__P.find((x) => x.id === id)
        const img = `story/${p.sid}/p${p.n}.r${s.k}.png`
        let saved = false
        for (let g = 0; g < 3 && !saved && W.__runTok === tok; g++) {
          W.__state = { id, k: s.k, g, s: 'newchat', at: new Date().toISOString().slice(11, 19) }
          if (!(await W.__newChat())) { log({ id, k: s.k, g, s: 'newchat-fail' }); continue }
          W.__state.s = 'attach'
          await W.__attachC(p.refs)
          W.__state.s = 'send'
          const r = await W.__send(p.prompt + (s.fix ? ' FIX FROM REVIEW: ' + s.fix : ''))
          if (r !== 'sent') { log({ id, k: s.k, g, s: r }); continue }
          W.__state.s = 'wait'
          const im = await W.__waitImg(900000)
          if (!im) { log({ id, k: s.k, g, s: 'no-image', text: (W.__lastText || '').slice(0, 120) }); continue }
          const now = (await readJson('story/__state8.json'))?.[id]
          if (!now || now.s !== 'gen' || now.k !== s.k) { log({ id, k: s.k, s: 'dup-skip' }); saved = true; break }
          saved = await W.__saveImg(im, img)
          log({ id, k: s.k, g, s: saved ? 'saved' : 'save-fail' })
        }
        if (!saved) { log({ id, k: s.k, s: 'gave-up-generation' }); await sleep(60000) }
      }
    } finally { if (W.__runTok === tok) W.__state = { s: 'done' } }
    return 'done'
  }
  // __run9 (9회차): 책 한 권 = 대화 하나. 기준 그림·원화는 그 대화에서 한 번만 올리고, 같은 대화에서 그 책의 쪽을 차례로(다시 그리기 포함) 이어 그린다.
  //   끝 판단은 화면 캡처가 아니라 받은 파일(recv 저장 → __state9.json 의 judging/pass)로 한다. 한 탭에 한 흐름(토큰).
  // 9회차 보강: ChatGPT 화면에서 [data-message-author-role] 가 사라져(0개) 보냄을 못 알아 매번 5분 뒤 send-stuck 이 났다 —
  //   보냄 = 보내기 단추를 누른 뒤 작성창이 비었거나 중지 단추가 보임. 심장박동은 탭 안 타이머로 1분마다(감시기 TAB_DEAD 용).
  // 9회차 실행 중 발견: 크롬이 뒤에 깔린 탭을 몇 분씩 얼려(20:35~20:42 박동 0) 생성 흐름이 멈췄다 — Web Lock 을 쥔 쪽은 얼리지 않는다
  if (!W.__keepLock) { W.__keepLock = true; navigator.locks?.request(`vf-keepalive-${W.__bwName || 'tab'}`, () => new Promise(() => {})) }
  if (!W.__beatIv) W.__beatIv = setInterval(() => { try { if (W.__bw && !W.__bw.closed) W.__bw.postMessage({ get: `story/__beat${W.__state?.s === 'done' ? 'done' : ''}_${W.__bwName || 'tab'}` }, '*') } catch { /* 다리 없음 */ } }, 55000)
  W.__sendIn = async (text) => {
    W.__prev = new Set(W.__imgs().map((i) => i.src))
    let clicked = false
    const e = ed(); e.focus(); document.execCommand('selectAll'); document.execCommand('insertText', false, text)
    const t0 = Date.now()
    let tries = 0
    while (Date.now() - t0 < 300000) {
      await sleep(2000)
      if (clicked && (W.__busy() || !(ed()?.innerText || '').trim())) return 'sent'
      if (document.querySelector('[role="progressbar"], circle[stroke-dasharray]')) continue
      if (W.__busy()) continue
      const b = sendBtn()
      if (b && !b.disabled) { b.click(); clicked = true }
      else if (++tries % 3 === 0) { const x = ed(); x.focus(); x.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true })); clicked = true }
    }
    return 'send-stuck'
  }
  const refNote = (refs) => `Reference images uploaded in this conversation (by file name): ${refs.map((r) => r.split('/').pop()).join(', ')}. "The first attached reference" means ref-pip.png (PIP); ref-pip.png, ref-island1.r2.png and ref-props.png are the style references; a "<word> master" is the file <word>.png; p<N>.png is page N of this same book. `
  W.__run9 = async (sids) => {
    const tok = (W.__runTok = Math.random())
    W.__P = await readJson('story/_prompts9.json')
    try {
      for (const sid of sids) {
        const pages = W.__P.filter((x) => x.sid === sid)
        const up = new Set() // 이 대화에 이미 올린 첨부
        let inChat = false
        let idle = 0
        for (let loop = 0; loop < 3000 && W.__runTok === tok; loop++) {
          W.__beat()
          const st = await readJson('story/__state9.json')
          if (!st) { await sleep(10000); continue }
          const mine = pages.map((p) => [p, st[p.id]])
          if (mine.every(([, s]) => s.s === 'pass' || s.s === 'fail5')) { log({ sid, s: 'book-done' }); break }
          const pick = mine.find(([, s]) => s.s === 'gen')
          if (!pick) { idle = mine.some(([, s]) => s.s === 'judging') ? 0 : idle + 1; if (idle > 60) { log({ sid, s: 'stalled-refmiss' }); break } await sleep(15000); continue }
          idle = 0
          const [p, s] = pick
          const img = `${p.adir || 'story/' + p.sid}/p${p.n}.r${s.k}.png`
          let saved = false
          for (let g = 0; g < 3 && !saved && W.__runTok === tok; g++) {
            W.__state = { sid, id: p.id, k: s.k, g, s: inChat ? 'continue' : 'newchat', at: new Date().toISOString().slice(11, 19) }
            if (!inChat) { if (!(await W.__newChat())) { log({ id: p.id, k: s.k, g, s: 'newchat-fail' }); continue } up.clear() }
            const need = p.refs.filter((r) => !up.has(r))
            if (need.length) { W.__state.s = 'attach'; await W.__attachC(need) }
            W.__state.s = 'send'
            const body = p.prompt + (s.fix ? ' FIX FROM REVIEW: ' + s.fix : '')
            const text = inChat ? `NEXT PAGE of the same picture book — create ONE NEW separate image for this page only (do not edit the previous image). ${refNote(p.refs)}\n\n${body}` : body
            const r = inChat ? await W.__sendIn(text) : await W.__send(text)
            if (r !== 'sent') { log({ id: p.id, k: s.k, g, s: r }); inChat = false; continue }
            need.forEach((x) => up.add(x))
            inChat = true
            W.__state.s = 'wait'
            const im = await W.__waitImg(900000)
            if (!im) { log({ id: p.id, k: s.k, g, s: 'no-image' }); inChat = false; continue } // 이 대화가 막히면 새 대화로
            const now = (await readJson('story/__state9.json'))?.[p.id]
            if (!now || now.s !== 'gen' || now.k !== s.k) { log({ id: p.id, k: s.k, s: 'dup-skip' }); saved = true; break }
            saved = await W.__saveImg(im, img)
            log({ id: p.id, k: s.k, g, s: saved ? 'saved' : 'save-fail', chat: location.pathname.slice(3, 11) })
          }
          if (!saved) { log({ id: p.id, k: s.k, s: 'gave-up-generation' }); await sleep(60000) }
        }
      }
    } finally { if (W.__runTok === tok) { W.__state = { s: 'done' }; W.__beat(true) } }
    return 'done'
  }
  return 'tab8 ok'
})()
