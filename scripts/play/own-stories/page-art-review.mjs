// scripts/play/own-stories/page-art-review.mjs
// 쪽 그림 바꾸기(swap-pages-r9.mts) — 한 AI 글그림 대조 판정이 한 편의 지금 쪽 그림을 통과시켰는지. 걸린 까닭 목록을 돌려준다(빈 목록 = 통과).
//   쪽 sha 결속(23차~): 판정 쪽에 sha256 이 있으면 manifest 의 그 쪽 webp_sha256 과 같아야 한다 — 다르면 다른 그림을 본 판정이라 그 쪽은 판정 없음.
//   requireSha(--require-sha · 23차부터): sha256 이 없는 쪽도 판정 없음(옛 회차 r9·r11 판정 파일은 sha 가 없어 기본값 false 로 그대로 읽는다).

/**
 * @param {string} who 'claude' | 'codex'
 * @param {{ question_ok: boolean, consistent?: boolean, why?: string, pages: { page: number, match: boolean, extra: boolean, kid_ok: boolean, verdict: string, why?: string, sha256?: string }[] } | undefined} story 판정 파일의 그 편
 * @param {{ page: number, webp_sha256: string }[]} art manifest 의 그 편 쪽들
 * @param {{ requireSha?: boolean }} [opts]
 * @returns {string[]}
 */
export function storyReviewProblems(who, story, art, opts = {}) {
  if (!story) return [`${who} 판정 없음`]
  const why = []
  if (!story.question_ok) why.push(`${who} question_ok 아님: ${story.why ?? ''}`)
  if (story.consistent === false) why.push(`${who} consistent 아님: ${story.why ?? ''}`)
  for (const a of art) {
    const p = story.pages.find((x) => x.page === a.page)
    if (!p) { why.push(`${who} p${a.page} 없음: `); continue }
    if (p.sha256 !== undefined && p.sha256 !== a.webp_sha256) { why.push(`${who} p${a.page} 판정 sha 다름(다른 그림을 봄): 판정 ${String(p.sha256).slice(0, 12)} · 지금 ${a.webp_sha256.slice(0, 12)}`); continue }
    if (p.sha256 === undefined && opts.requireSha) { why.push(`${who} p${a.page} 판정에 sha 없음(--require-sha)`); continue }
    if (p.verdict !== 'pass' || !p.match || p.extra || !p.kid_ok) why.push(`${who} p${a.page} fail: ${p.why ?? ''}`)
  }
  return why
}
