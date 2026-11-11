// scripts/dict/w0906-fill-gates.mjs
// Pure validation for dictionary gap imports; never reads or writes the database.

export const LATIN_PHRASE = /^\p{Script=Latin}[\p{Script=Latin}\p{M} '’\-]*$/u

function holdsWord(phrase, word) {
  const p = phrase.toLowerCase()
  const w = word.toLowerCase()
  if (p.includes(w)) return true
  const stem = w.length > 4 ? w.slice(0, -1) : w
  return p.includes(stem)
}

export function gateCollocations(value, word) {
  if (!Array.isArray(value)) return null
  const out = []
  for (const raw of value) {
    if (typeof raw !== 'string') continue
    const phrase = raw.normalize('NFC').trim().replace(/\s+/g, ' ')
    if (!LATIN_PHRASE.test(phrase)) continue
    const count = phrase.split(' ').length
    if (count < 2 || count > 5 || phrase.toLowerCase() === word.toLowerCase()) continue
    if (!holdsWord(phrase, word.normalize('NFC'))) continue
    if (out.some((entry) => entry.toLowerCase() === phrase.toLowerCase())) continue
    out.push(phrase)
  }
  return out.length >= 2 ? out.slice(0, 5) : null
}

export function gateSynonyms(value, word) {
  if (!Array.isArray(value)) return null
  const out = []
  for (const raw of value) {
    if (typeof raw !== 'string') continue
    const phrase = raw.normalize('NFC').trim().replace(/\s+/g, ' ')
    if (!LATIN_PHRASE.test(phrase) || phrase.split(' ').length > 3) continue
    if (phrase.toLowerCase() === word.normalize('NFC').toLowerCase()) continue
    if (out.some((entry) => entry.toLowerCase() === phrase.toLowerCase())) continue
    out.push(phrase)
  }
  return out.length >= 2 ? out.slice(0, 5) : null
}

export function gateNote(value, meaning) {
  if (typeof value !== 'string') return null
  const note = value.trim().replace(/\s+/g, ' ')
  if (note.length < 12 || note.length > 160 || !/[가-힣]/.test(note) || /\uFFFD/.test(note)) return null
  const compactMeaning = String(meaning ?? '').replace(/\s+/g, '')
  if (compactMeaning && note.replace(/\s+/g, '').includes(compactMeaning) && note.length < compactMeaning.length + 20) return null
  return note
}

export function gateIpa(value) {
  if (typeof value !== 'string') return null
  const ipa = value.trim().replace(/^\/+|\/+$/g, '').replace(/^\[|\]$/g, '').trim()
  if (!ipa || ipa.length > 40 || /[가-힣0-9?\uFFFD]/.test(ipa)) return null
  if (!/[ˈˌəɪʊɛæɑɔʌʃʒθðŋɹɜː]/.test(ipa)) return null
  return ipa
}
