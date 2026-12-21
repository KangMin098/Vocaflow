// art-src/game/tools/chatgpt-waitfix.js
// 보조 도우미 3 — 대화 목록이 화면 밖 그림을 지우므로(가상 목록) 「그림 개수가 늘었나」로는 새 그림을 못 알아챈다.
// 요청 직전의 그림 주소 묶음에 없는 새 「생성된 이미지」가 생겼는지로 판정한다. chatgpt-cardgrab.js 뒤에 붙인다.
(() => {
  const W = window
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  W.__freshImg = (prevSet) => W.__imgs().filter((i) => !prevSet.has(i.src)).pop() || null
  W.__waitFresh = async (prevSet, ms) => {
    const t0 = Date.now()
    while (Date.now() - t0 < ms) {
      const img = W.__freshImg(prevSet)
      if (!W.__busy() && img && img.complete && img.naturalWidth >= 512) return { done: true, img }
      if (!W.__busy() && Date.now() - t0 > 30000 && !img) return { done: false, reason: 'no-image' }
      await sleep(3000)
    }
    return { done: false, reason: 'timeout' }
  }
  W.__sendImg = async (img, rel) => {
    const buf = await W.__toBuf(img.src)
    delete W.__acks[rel]
    W.__bw.postMessage({ rel, buf }, '*')
    const t0 = Date.now()
    while (!W.__acks[rel] && Date.now() - t0 < 20000) await sleep(300)
    return { rel, ok: W.__acks[rel]?.status === 200, w: img.naturalWidth, h: img.naturalHeight, bytes: buf.byteLength }
  }
  // 첨부가 올라가는 동안 보내기 단추가 잠겨 있어 한 번 누름으로는 안 보내지는 일이 잦다 — 단추가 사라질(보내짐) 때까지 다시 누른다.
  W.__sendBtn = () => document.querySelector('button[data-testid="send-button"], button[aria-label*="보내기"], button[aria-label*="Send"]')
  W.__submit = async (text) => {
    const ed = document.querySelector('div.ProseMirror[contenteditable="true"]')
    ed.focus()
    document.execCommand('selectAll')
    document.execCommand('insertText', false, text)
    const t0 = Date.now()
    while (Date.now() - t0 < 180000) {
      await sleep(1500)
      const sb = W.__sendBtn()
      if (!sb || W.__busy()) return 'sent'
      if (!sb.disabled) sb.click()
    }
    return 'send-stuck'
  }
  W.__start = (text, rel, refs) => {
    W.__job = { rel, state: 'running', t0: Date.now() }
    ;(async () => {
      try {
        const prevSet = new Set(W.__imgs().map((i) => i.src))
        const prevCards = new Set(W.__cards().map((c) => c.getAttribute('aria-label')))
        if (refs && refs.length) await W.__attach(refs)
        const s = text ? await W.__submit(text) : 'sent'
        if (s !== 'sent') { W.__job.state = 'fail:' + s; return }
        await sleep(8000)
        const w = await W.__waitFresh(prevSet, 600000)
        if (w.done) { await sleep(1500); W.__job.res = await W.__sendImg(W.__freshImg(prevSet) || w.img, rel); W.__job.state = W.__job.res.ok ? 'done' : 'fail:save'; return }
        const fresh = W.__cards().filter((c) => !prevCards.has(c.getAttribute('aria-label')))
        if (fresh.length) { W.__job.res = await W.__grabCard(fresh[fresh.length - 1], rel); W.__job.state = W.__job.res.ok ? 'done' : 'fail:card'; return }
        W.__job.state = 'fail:' + w.reason
      } catch (e) { W.__job.state = 'error:' + e.message }
    })()
    return 'started'
  }
  return 'waitfix ok'
})()
