// scripts/csat/bundle-drain/M2509/h.cjs — 작성 도우미(조각 · 인용)
const en = (t) => ({ en: t })
const c = (r, t, s, p = 500) => ({ r, t, p, s })
const lure = (n, spot, longA, longB, short) => ({
  long: { cues: [c('trap', `sentence:${spot}`, longA, 600), c('eliminate', `reject:${n}`, longB, 400)] },
  short: { cues: [c('eliminate', `reject:${n}`, short, 400)] },
})
const open = (a, b) => ({ cues: [c('intro', 'head', a), c('intro', 'ability', b)] })
const tf = (...cues) => ({ cues: cues.map(([k, s], i) => c(i === cues.length - 1 ? 'evidence' : 'evidence', i === cues.length - 1 && k == null ? 'answer' : `sentence:${k}`, s, i === cues.length - 1 ? 900 : 700)) })
module.exports = { en, c, lure, open, tf }
