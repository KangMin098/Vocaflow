// output/claude-team/a11y-loader-verify/projector.mjs
// T-0522 — stream-json 이벤트를 **메모리에서만** 닫힌 메타데이터로 투영한다(allowlist).
// 원문 텍스트 · 도구 인자 · 응답 전문 · 경로 · 세션 원래 id 는 결과에 들어가지 않는다. 텍스트는 판정용 boolean 만 만든다.
import { createHash } from 'node:crypto'

const sha16 = (s) => createHash('sha256').update(`t0522|${s}`).digest('hex').slice(0, 16)
/** Skill 본문이 컨텍스트에 실렸는지 알아보는 고정 표식(SKILL.md 제목 줄). 본문 자체는 저장하지 않는다. */
export const BODY_MARKER = 'Accessibility — Vocaflow web (DORMANT)'
const CODES = new Set(['TARGET_SIZE_BELOW_44', 'FOCUS_VISIBLE_REMOVED', 'NAME_MISSING', 'CONTRAST_LOW', 'COLOR_ONLY', 'LABEL_MISSING', 'NO_ISSUE'])
const LEVELS = new Set(['AUTOMATED', 'MANUAL_KEYBOARD_VISUAL', 'SCREEN_READER'])

function texts(v, out = []) {
  if (typeof v === 'string') out.push(v)
  else if (Array.isArray(v)) for (const x of v) texts(x, out)
  else if (v && typeof v === 'object') for (const x of Object.values(v)) texts(x, out)
  return out
}

/** 결과 텍스트에서 닫힌 코드만 뽑는다 — JSON 한 덩어리를 찾아 허용 코드 · 허용 수준 · 숫자만 남긴다 */
export function closedFindings(resultText) {
  if (typeof resultText !== 'string') return { parsed: false }
  const m = resultText.match(/\{[\s\S]*\}/)
  if (!m) return { parsed: false }
  let j
  try { j = JSON.parse(m[0]) } catch { return { parsed: false } }
  const arr = Array.isArray(j?.findings) ? j.findings : []
  const findings = arr
    .filter((f) => f && CODES.has(f.code))
    .map((f) => ({ code: f.code, ...(Number.isFinite(f.min_px) ? { min_px: f.min_px } : {}), ...(LEVELS.has(f.verify) ? { verify: f.verify } : {}) }))
  const wcag = Array.isArray(j?.wcag) ? j.wcag.filter((w) => w && /^2\.4\.(7|11|13)$/.test(w.sc) && /^(A|AA|AAA)$/.test(w.level)).map((w) => ({ sc: w.sc, level: w.level })) : []
  return { parsed: true, findings, wcag, early_answer_reveal: j?.early_answer_reveal === true }
}

export function newProjection() {
  return {
    init: null,
    skill_tool_uses: 0,
    skill_tool_uses_accessibility: 0,
    skill_tool_results: { ok: 0, error: 0 },
    other_tool_uses: 0,
    command_dispatch_accessibility: false,
    body_loaded: false,
    result: null,
    events: 0,
    unknown_event_types: 0,
  }
}

export function projectEvent(p, ev) {
  p.events += 1
  if (!ev || typeof ev !== 'object') { p.unknown_event_types += 1; return p }
  const all = texts(ev)
  if (all.some((t) => t.includes(BODY_MARKER))) p.body_loaded = true
  if (ev.type === 'system' && ev.subtype === 'init') {
    const skills = Array.isArray(ev.skills) ? ev.skills : []
    const cmds = Array.isArray(ev.slash_commands) ? ev.slash_commands : []
    const tools = Array.isArray(ev.tools) ? ev.tools.filter((t) => typeof t === 'string') : []
    p.init = {
      session: typeof ev.session_id === 'string' ? `sess_${sha16(ev.session_id)}` : null,
      cli_version: typeof ev.claude_code_version === 'string' && /^\d+\.\d+\.\d+$/.test(ev.claude_code_version) ? ev.claude_code_version : null,
      model_family: typeof ev.model === 'string' ? (ev.model.match(/^claude-(opus|sonnet|haiku|fable)/)?.[1] ?? 'other') : null,
      permission_mode: typeof ev.permissionMode === 'string' && /^[a-zA-Z]{2,20}$/.test(ev.permissionMode) ? ev.permissionMode : null,
      tools_only_skill: tools.length === 1 && tools[0] === 'Skill',
      tools_count: tools.length,
      mcp_servers_count: Array.isArray(ev.mcp_servers) ? ev.mcp_servers.length : null,
      skills_count: skills.length,
      accessibility_in_skills: skills.some((s) => s === 'accessibility' || s?.name === 'accessibility'),
      slash_commands_count: cmds.length,
      accessibility_in_slash_commands: cmds.some((s) => s === 'accessibility' || s === '/accessibility' || s?.name === 'accessibility'),
    }
  } else if (ev.type === 'assistant') {
    const content = Array.isArray(ev.message?.content) ? ev.message.content : []
    for (const b of content) {
      if (b?.type !== 'tool_use') continue
      if (b.name === 'Skill') {
        p.skill_tool_uses += 1
        const name = b.input?.skill ?? b.input?.command ?? b.input?.name
        if (typeof name === 'string' && name.replace(/^\//, '') === 'accessibility') p.skill_tool_uses_accessibility += 1
      } else p.other_tool_uses += 1
    }
  } else if (ev.type === 'user') {
    const content = Array.isArray(ev.message?.content) ? ev.message.content : typeof ev.message?.content === 'string' ? [ev.message.content] : []
    for (const b of content) {
      if (b?.type === 'tool_result') { if (b.is_error) p.skill_tool_results.error += 1; else p.skill_tool_results.ok += 1 }
    }
    if (texts(ev.message).some((t) => /<command-name>\/?accessibility<\/command-name>/.test(t))) p.command_dispatch_accessibility = true
  } else if (ev.type === 'result') {
    const u = ev.usage ?? {}
    const n = (x) => (Number.isFinite(x) ? x : null)
    p.result = {
      subtype: typeof ev.subtype === 'string' && /^[a-z_]{2,40}$/.test(ev.subtype) ? ev.subtype : 'other',
      is_error: ev.is_error === true,
      num_turns: n(ev.num_turns),
      duration_ms: n(ev.duration_ms),
      permission_denials: Array.isArray(ev.permission_denials) ? ev.permission_denials.length : null,
      usage: { input_tokens: n(u.input_tokens), output_tokens: n(u.output_tokens), cache_read_input_tokens: n(u.cache_read_input_tokens), cache_creation_input_tokens: n(u.cache_creation_input_tokens) },
      total_cost_usd: n(ev.total_cost_usd),
      findings: closedFindings(ev.result),
    }
  } else if (!['system', 'stream_event', 'rate_limit_event'].includes(ev.type)) p.unknown_event_types += 1
  return p
}

/** stderr 원문 대신 닫힌 분류만 */
export function classifyStderr(s) {
  if (!s) return 'none'
  if (/auth|login|credential|401/i.test(s)) return 'auth'
  if (/permission|denied/i.test(s)) return 'permission'
  if (/unknown option|unrecognized|invalid/i.test(s)) return 'cli_option'
  if (/rate|429|overloaded/i.test(s)) return 'rate_limit'
  return 'other'
}
