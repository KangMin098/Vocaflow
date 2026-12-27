// apps/web/src/lib/play-factory/model-family.ts
// 모델 계열 — 두 AI 일치 판정이 「서로 다른 모델」인지 본다. 순수(node:crypto 없음 — 화면·관문 공용).

/** 'claude-opus-4' → claude · 'gpt-5-codex'/'codex'/'o3' → openai · 'gemini-…' → google · 그 밖은 첫 토막. 모르면 ''. */
export function modelFamily(model: string | undefined): string {
  const m = (model ?? '').trim().toLowerCase()
  if (!m) return ''
  if (m.includes('claude') || m.includes('anthropic')) return 'claude'
  if (/(^|[^a-z])(gpt|codex|openai|o\d)/.test(m)) return 'openai'
  if (m.includes('gemini') || m.includes('google')) return 'google'
  return m.split(/[^a-z0-9]+/).find(Boolean) ?? ''
}
