// art-src/game/tools/chatgpt-cardgrab.js
// 보조 도우미 — 답이 화면 안 그림이 아니라 「파일 카드(.png 미리보기)」로 올 때 그 원본을 받아 중계 창으로 보낸다.
// chatgpt-helpers.js 뒤에 붙여 넣는다. __start 가 no-image 로 끝나면 새 카드를 찾아 대신 받는다.
// data: 주소는 페이지 정책상 fetch 가 막혀 base64 를 직접 푼다(__toBuf).
(() => {
  const W = window
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  W.__toBuf = async (src) => {
    if (src.startsWith('data:')) {
      const b = atob(src.split(',')[1])
      const u = new Uint8Array(b.length)
      for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i)
      return u.buffer
    }
    return (await fetch(src)).arrayBuffer()
  }
  const closePreview = () => {
    const c = [...document.querySelectorAll('button')].find((b) => /닫기|Close/.test(b.getAttribute('aria-label') || ''))
    if (c) c.click()
    return !!c
  }
  W.__cards = () => [...document.querySelectorAll('main button[aria-label$="미리보기 열기"]')].filter((b) => /\.png/i.test(b.getAttribute('aria-label')))
  W.__grabCard = async (card, rel) => {
    if (closePreview()) await sleep(1200)
    const before = new Set([...document.querySelectorAll('img')].map((i) => i.src))
    card.click()
    let img = null
    const t0 = Date.now()
    while (!img && Date.now() - t0 < 15000) {
      await sleep(500)
      img = [...document.querySelectorAll('img')].find((i) => !before.has(i.src) && i.src.startsWith('data:image/png') && i.naturalWidth >= 500)
    }
    if (!img) { closePreview(); return { rel, ok: false, reason: 'no-preview' } }
    const buf = await W.__toBuf(img.src)
    delete W.__acks[rel]
    W.__bw.postMessage({ rel, buf }, '*')
    const t1 = Date.now()
    while (!W.__acks[rel] && Date.now() - t1 < 20000) await sleep(300)
    closePreview()
    return { rel, ok: W.__acks[rel]?.status === 200, w: img.naturalWidth, h: img.naturalHeight, bytes: buf.byteLength }
  }
  W.__send = async (rel) => {
    const imgs = W.__imgs()
    const img = imgs[imgs.length - 1]
    const buf = await W.__toBuf(img.src)
    delete W.__acks[rel]
    W.__bw.postMessage({ rel, buf }, '*')
    const t0 = Date.now()
    while (!W.__acks[rel] && Date.now() - t0 < 20000) await sleep(300)
    return { rel, ok: W.__acks[rel]?.status === 200, w: img.naturalWidth, h: img.naturalHeight, bytes: buf.byteLength }
  }
  W.__start = (text, rel, refs) => {
    W.__job = { rel, state: 'running', t0: Date.now() }
    ;(async () => {
      try {
        const prev = new Set(W.__imgs().map((i) => i.src)).size
        const prevCards = new Set(W.__cards().map((c) => c.getAttribute('aria-label')))
        if (refs && refs.length) await W.__attach(refs)
        const s = text ? await W.__submit(text) : 'sent'
        if (s !== 'sent') { W.__job.state = 'fail:' + s; return }
        await sleep(8000)
        const w = await W.__wait(prev, 400000)
        if (!w.done) {
          const t0 = Date.now()
          while (W.__busy() && Date.now() - t0 < 120000) await sleep(2000)
          await sleep(3000)
          const fresh = W.__cards().filter((c) => !prevCards.has(c.getAttribute('aria-label')))
          if (fresh.length) {
            W.__job.res = await W.__grabCard(fresh[fresh.length - 1], rel)
            W.__job.state = W.__job.res.ok ? 'done' : 'fail:card'
            return
          }
          W.__job.state = 'fail:' + w.reason
          W.__job.info = w.text
          return
        }
        await sleep(2000)
        W.__job.res = await W.__send(rel)
        W.__job.state = W.__job.res.ok ? 'done' : 'fail:save'
      } catch (e) { W.__job.state = 'error:' + e.message }
    })()
    return 'started'
  }
  return 'cardgrab ok'
})()
