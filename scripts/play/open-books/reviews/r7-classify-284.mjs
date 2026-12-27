// 7차 §1 — 12-22 실패 284조각 사유 분류(읽기만). 입력 fail-284.json(fail-dump.cjs 산출) → 분류표 JSON.
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
const MAIN = 'D:/workspace/Vocaflow-main-serving'
const { normalizeWords, sameSpeech } = await import(pathToFileURL(MAIN + '/scripts/kids/voice/gemini-tts.mjs').href)
const { wordCount } = await import(pathToFileURL(MAIN + '/scripts/kids/voice/voice-rules.mjs').href)
const [inp, out] = process.argv.slice(2)
const rows = JSON.parse(fs.readFileSync(inp, 'utf8'))
const W = (t) => normalizeWords(t ?? '').filter(Boolean)
const overlap = (a, b) => { const s = new Set(b); return a.length ? a.filter((w) => s.has(w)).length / a.length : 0 }
// 셈 기호가 숫자에 붙은 글(「1 +1 =6」)은 N5 가 못 바꾼다 — 떼어 쓴 글로 다시 견준다(검사 고칠 안 후보).
const spaceOps = (t) => String(t).replace(/([+=])/g, ' $1 ').replace(/\s+/g, ' ')
// 한 낱말 다시 듣기의 소리 같은 말(검사 고칠 안 후보)
const HOMO = [['wear', 'where'], ['high', 'hi'], ['hear', 'here'], ['week', 'weak'], ['right', 'write'], ['new', 'knew'], ['no', 'know'], ['sight', 'site'], ['flower', 'flour'], ['sun', 'son']]
const homo = (a, b) => { const x = W(a).join(' '), y = W(b).join(' '); return HOMO.some(([p, q]) => (x === p && y === q) || (x === q && y === p)) }
const spoken = (t) => W(spaceOps(t)).length // 셈 기호를 plus·equals 로 센 말한 낱말 수
const cls = []
for (const r of rows) {
  const base = [...new Set(r.reasons.map((x) => x.split(':')[0]))]
  const mism = base.includes('transcript_mismatch')
  const single = base.includes('single_transcript_mismatch') || (base.includes('neighbour_sentence') && !mism)
  let cat, verdict, note = ''
  if (single) {
    // 어제(12-21) 판정에는 없던 「통과 조각 하나씩 다시 듣기」(confirmSingles)에서 걸린 것
    const h = r.single ?? ''
    if (homo(r.text, h)) { cat = 'single_relisten'; verdict = 'checker_strict'; note = '소리 같은 말' }
    else if (base.includes('neighbour_sentence')) { cat = 'neighbour_bleed'; verdict = 'clip_bad'; note = '다시 듣기에서 이웃 문장이 붙어 들림' }
    else if (W(h).length > W(r.text).length + 2) { cat = 'single_relisten'; verdict = 'clip_bad'; note = '다시 듣기에서 다른 말이 더 들림' }
    else { cat = 'single_relisten'; verdict = 'unclear'; note = '짧은 낱말을 다르게 받아 적음' }
  } else if (mism) {
    const h = W(r.heard), own = W(r.text), nb = [...W(r.prev), ...W(r.next)]
    const ownHit = overlap(h, own), nbHit = overlap(h, nb.filter((w) => !own.includes(w)))
    if (!h.length) { cat = 'transcript_mismatch'; verdict = 'clip_bad'; note = '말소리 없음(받아 적기 빈칸)' }
    else if (sameSpeech(spaceOps(r.text), r.heard, 'en', {})) { cat = 'transcript_mismatch'; verdict = 'checker_strict'; note = '셈 기호 붙여 쓰기 정규화' }
    else if (base.includes('neighbour_sentence') || (nbHit > 0.3 && ownHit < 0.8) || ownHit < 0.5) { cat = 'misaligned_cut'; verdict = 'clip_bad'; note = base.includes('neighbour_sentence') ? '이웃 문장 섞임(판정 사유)' : '자르기 어긋남(들은 말이 제 문장이 아님)' }
    else { cat = 'transcript_mismatch'; verdict = 'clip_bad'; note = '제 문장을 다르게 읽음(낱말 더함·빠뜨림·이름)' }
  } else if (base.includes('pace') || base.includes('single_word_too_long')) {
    const m = r.reasons.find((x) => x.startsWith('pace:'))
    const per = m ? Number(m.split(':')[1].replace('s/word', '')) : NaN
    const sec = per * wordCount(r.text)
    const per2 = sec / Math.max(1, spoken(r.text))
    cat = 'pace'
    if (Number.isFinite(per2) && per2 >= 0.25 && per2 <= 0.9) { verdict = 'checker_strict'; note = `말한 낱말 수로 세면 ${per2.toFixed(2)}s/word(셈 기호·말한 낱말)` }
    else if (per > 0.9 && per <= 1.2) { verdict = 'unclear'; note = '또렷한 벌 짧은 문장의 느린 읽기(0.9~1.2s/word)' }
    else { verdict = 'clip_bad'; note = '너무 빠르거나 느림' }
  } else if (base.some((x) => x.startsWith('drift'))) {
    cat = 'drift'; verdict = r.kind === 'word' ? 'unclear' : 'unclear'; note = base.join('+')
  } else if (base.includes('word_end_rise')) { cat = 'word_end_rise'; verdict = 'clip_bad'; note = '낱말 끝 올림(목록 읽기 억양)' }
  else { cat = 'other'; verdict = 'unclear'; note = base.join('+') }
  cls.push({ ...r, cat, verdict, note, yesterday_pass: single })
}
const tab = {}
for (const c of cls) { const k = `${c.cat}|${c.verdict}`; tab[k] = (tab[k] ?? 0) + 1 }
const byNote = {}
for (const c of cls) { const k = `${c.cat}|${c.note}`; byNote[k] = (byNote[k] ?? 0) + 1 }
const res = { total: cls.length, yesterday_criteria_pass: cls.filter((c) => c.yesterday_pass).length, by_cat_verdict: tab, by_note: byNote, by_kind_lane: Object.fromEntries(Object.entries(cls.reduce((a, c) => { const k = `${c.kind}/${c.lane}|${c.cat}`; a[k] = (a[k] ?? 0) + 1; return a }, {})).sort()) }
fs.writeFileSync(out, JSON.stringify({ ...res, rows: cls.map(({ req, lane, kind, id, text, heard, single, reasons, cat, verdict, note }) => ({ req, lane, kind, id, text, heard, single, reasons, cat, verdict, note })) }, null, 1))
console.log(JSON.stringify(res, null, 1))
