// scripts/source-order/_order-fit.mjs
//
// W6 — 새 글(원장 구간)이 주문 규격(목표 유형 · 띠 · 갈래 · 구조 요건)에 맞는지와 「안 맞음 까닭」 닫힌 코드. 순수 함수만(DB · 파일 없음).
//   규격 = source_slot_spec(수요원 × 띠 × 유형)의 genre_mix · structure_req — 주문에는 수요원이 없어 같은 띠 × 유형의 행을 합친다(갈래 칸 합집합 · 구조 요건 합집합).
//   까닭(source_reject_codes_valid 닫힌 코드만): 띠 → band_too_easy · band_too_hard · other(주문 띠인데 out) /
//     갈래 → genre_mismatch(그 칸 기출 갈래 몫에 없는 mode × register) / 구조 → structure_missing(요건 코드 하나라도 no).
//   판정이 없는 것(register 없음 · 구조 판정 없음)은 까닭으로 세지 않고 「아직 판정 안 됨」으로 따로 센다(숫자를 짓지 않는다).

/** 자리 규격 구조 요건 닫힌 코드 14(source_slot_spec_structure_req_check · 20261122232000 과 같음). */
export const STRUCTURE_CODES = Object.freeze([
  'first_sentence_cue', 'reference_connective_cue', 'unexplained_metaphor', 'general_statement_slot',
  'referent_chain', 'letter_notice', 'emotion_shift_episode',
  'unique_order_cue', 'single_antecedent_gap', 'no_adjacent_gloss', 'purpose_not_surfaced',
  'single_emotion_cue', 'grammatical_outside_underline', 'no_article_clue',
])

/** 판정자에게 주는 코드 뜻(설계 §2 · K1 탈락 까닭 19:45 · 마이그레이션 주석과 같은 말). */
export const STRUCTURE_RUBRIC = Object.freeze({
  first_sentence_cue: '순서: 덩이 첫 문장에 앞 덩이를 잇는 단서가 있다',
  reference_connective_cue: '넣기: 지시어 · 연결어 단서가 있다',
  unexplained_metaphor: '함축: 풀이되지 않은 비유가 있다',
  general_statement_slot: '빈칸: 일반 진술이 들어갈 자리가 있다',
  referent_chain: '지칭: 인물 지칭이 이어지는 서사다',
  letter_notice: '목적: 편지 · 공지 꼴이다',
  emotion_shift_episode: '심경: 감정이 바뀌는 일화다',
  unique_order_cue: '순서: 단락마다 앞 단락을 가리키는 단서가 하나씩 있어 다른 차례가 성립하지 않는다',
  single_antecedent_gap: '넣기: 주어진 문장의 지시어 · 대명사가 가리킬 앞 문장이 하나뿐이고 자리 앞뒤에 단절이 있다',
  no_adjacent_gloss: '함축: 비유 바로 앞뒤 문장이 그 뜻을 풀어 주지 않는다',
  purpose_not_surfaced: '목적: 목적 문장을 끝에 그대로 드러내 선지와 표면 대응시키지 않는다',
  single_emotion_cue: '심경: 감정 단서가 한 갈래로 모여 선지 감정어 둘이 맞아 보이지 않는다',
  grammatical_outside_underline: '어법: 밑줄 밖 문장에 비문(쉼표 잇기 · 목적어 빠짐)이 없다',
  no_article_clue: '어휘: 관사(a/an) 등 형태 단서로 정답이 드러나지 않는다',
})

/** 갈래 칸이 「기출에 있다」고 볼 최소 몫 — 그보다 드문 칸은 규격 밖으로 보지 않고 아예 세지 않는다(한두 문항 우연). */
export const MIN_GENRE_SHARE = 0.05

/** 같은 띠 × 유형의 자리 규격 행들 → 주문 규격(구조 요건 합집합 · 갈래 칸 합집합). 행이 없으면 null(규격 모름). */
export function specForOrder(specRows, band, type) {
  const rows = (specRows ?? []).filter((r) => r.band === band && r.item_type === type)
  if (!rows.length) return null
  const req = new Set()
  const cells = new Set()
  let genreKnown = false
  for (const r of rows) {
    for (const c of r.structure_req ?? []) if (STRUCTURE_CODES.includes(c)) req.add(c)
    const gc = r.genre_mix?.cells
    if (Array.isArray(gc) && gc.length) {
      genreKnown = true
      for (const c of gc) if (Number(c.share) >= MIN_GENRE_SHARE && c.mode && c.register) cells.add(`${c.mode}|${c.register}`)
    }
  }
  return { structure_req: [...req].sort(), genre_cells: genreKnown ? cells : null }
}

/**
 * 구간 하나의 주문 맞음 판정.
 * @param order  { band, type }
 * @param spec   specForOrder 결과(null = 규격 모름 → 갈래 · 구조는 판정 안 됨)
 * @param span   { band: { exam_band, band_fit } | null, mode, register, structure: { missing: string[] } | null }
 * @returns { pass, code: 닫힌 코드 | null, unjudged: ('band'|'genre'|'structure')[] }
 *   까닭은 하나만(띠 → 갈래 → 구조 차례 · 한 구간이 탈락 수에 두 번 들지 않게).
 */
export function spanFit(order, spec, span) {
  const unjudged = []
  const b = span.band
  if (!b) return { pass: false, code: 'other', unjudged: ['band'] }
  if (!(b.exam_band === order.band && (b.band_fit === 'in' || b.band_fit === 'edge'))) {
    const rank = { below: 0, hak1: 1, hak2: 2, top: 3, above: 4 }
    const r = rank[b.exam_band]
    const code = r == null || b.exam_band === order.band ? 'other' : r < rank[order.band] ? 'band_too_easy' : 'band_too_hard'
    return { pass: false, code, unjudged }
  }
  let code = null
  if (!spec?.genre_cells || !span.mode || !span.register) unjudged.push('genre')
  else if (!spec.genre_cells.has(`${span.mode}|${span.register}`)) code = 'genre_mismatch'
  const req = spec?.structure_req ?? []
  if (req.length) {
    if (!span.structure) unjudged.push('structure')
    else if (!code && req.some((c) => span.structure.missing.includes(c))) code = 'structure_missing'
  }
  return { pass: !code, code, unjudged }
}

/** 구조 판정 들여오기 한 줄 검사 — 문제 있으면 까닭 문자열 · 없으면 null. row = { item_id, item_type, met[], missing[], unsure[], reason_ko }. */
export function structureRowProblem(row, want, current) {
  if (!row?.item_id || !want.has(row.item_id)) return 'not_in_chunk'
  if (current.get(row.item_id) !== want.get(row.item_id).sha) return 'sha_changed'
  if (row.item_type !== want.get(row.item_id).item_type) return 'type_changed'
  const req = want.get(row.item_id).codes
  const all = [...(row.met ?? []), ...(row.missing ?? []), ...(row.unsure ?? [])]
  if (all.some((c) => !STRUCTURE_CODES.includes(c))) return 'bad_code'
  if (new Set(all).size !== all.length) return 'code_twice'
  if (req.some((c) => !all.includes(c))) return 'code_unanswered'
  if (typeof row.reason_ko !== 'string' || row.reason_ko.trim().length < 8) return 'reason_short'
  return null
}
