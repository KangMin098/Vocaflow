// output/claude-team/a11y-loader-verify/projector-v1_1.mjs
// T-0522 v1.1 — Root F01/F03 보정. 투영은 여전히 메모리 · allowlist 만(원문 저장 없음).
//  - 적재 · 호출의 **양성 증거는 구조화된 것만**: Skill tool_use(accessibility) 의 id 와 같은 tool_use_id 의 tool_result.
//    제목 표식은 그 tool_result 안에서만 보조로 센다. 어시스턴트가 제목을 되풀이하거나 프롬프트 · 오류에 있는 것은 증거가 아니다.
//  - 관측이 없으면 "없음" 이 아니라 UNKNOWN 이다(직접 슬래시 분배는 스트림에 tool_use 를 남기지 않을 수 있다).
//  - stopCheck(): 이벤트 하나마다 즉시 판정할 수 있는 중단 사유(닫힌 코드)를 돌려준다 — 러너가 그때 자식을 끝낸다.
import { createHash } from 'node:crypto'

const sha16 = (s) => createHash('sha256').update(`t0522|${s}`).digest('hex').slice(0, 16)
export const BODY_MARKER = 'Accessibility — Vocaflow web (DORMANT)'
export const CODES = ['TARGET_SIZE_TOO_SMALL', 'FOCUS_INDICATOR_REMOVED', 'ACCESSIBLE_NAME_MISSING', 'CONTRAST_INSUFFICIENT', 'COLOR_ONLY_INFORMATION', 'FORM_LABEL_MISSING', 'NO_ISSUE']
const CODESET = new Set(CODES)
const LEVELS = new Set(['AUTOMATED', 'MANUAL_KEYBOARD_VISUAL', 'SCREEN_READER'])
export const STOP = Object.freeze({ UNSAFE_TOOLS: 'unsafe_tools', MCP_PRESENT: 'mcp_present', PERMISSION_DENIAL: 'permission_denial', UNEXPECTED_LOAD: 'unexpected_load_or_call', OTHER_TOOL_USE: 'non_skill_tool_use' })

function texts(v, out = []) {
  if (typeof v === 'string') out.push(v)
  else if (Array.isArray(v)) for (const x of v) texts(x, out)
  else if (v && typeof v === 'object') for (const x of Object.values(v)) texts(x, out)
  return out
}

export function closedFindings(resultText) {
  if (typeof resultText !== 'string') return { parsed: false }
  const m = resultText.match(/\{[\s\S]*\}/)
  if (!m) return { parsed: false }
  let j
  try { j = JSON.parse(m[0]) } catch { return { parsed: false } }
  const arr = Array.isArray(j?.findings) ? j.findings : []
  const findings = arr.filter((f) => f && CODESET.has(f.code)).map((f) => ({ code: f.code, ...(LEVELS.has(f.verify) ? { verify: f.verify } : {}) }))
  const minTarget = Number.isFinite(j?.min_target_px) ? j.min_target_px : null
  const wcag = Array.isArray(j?.wcag) ? j.wcag.filter((w) => w && /^2\.4\.(7|11|13)$/.test(w.sc) && /^(A|AA|AAA)$/.test(w.level)).map((w) => ({ sc: w.sc, level: w.level })) : []
  return { parsed: true, findings, min_target_px: minTarget, wcag }
}

export function newProjection({ dormant }) {
  return {
    dormant,
    init: null,
    skill_tool_calls_observed: 0,
    accessibility_tool_uses: 0,
    accessibility_tool_results: { ok: 0, error: 0 },
    marker_in_accessibility_tool_result: false,
    other_tool_uses: 0,
    dispatch_tag_in_user_event: false,
    result: null,
    events: 0,
    unknown_event_types: 0,
    stop: null,
    _ids: new Set(),
  }
}

/** 즉시 중단 판정 — 하나라도 참이면 닫힌 사유 코드 */
export function stopCheck(p) {
  if (p.init && !p.init.tools_only_skill) return STOP.UNSAFE_TOOLS
  if (p.init && p.init.mcp_servers_count !== 0) return STOP.MCP_PRESENT
  if (p.other_tool_uses > 0) return STOP.OTHER_TOOL_USE
  if ((p.result?.permission_denials ?? 0) > 0) return STOP.PERMISSION_DENIAL
  if (p.dormant && (p.accessibility_tool_results.ok > 0 || p.dispatch_tag_in_user_event)) return STOP.UNEXPECTED_LOAD
  return null
}

export function projectEvent(p, ev) {
  p.events += 1
  if (!ev || typeof ev !== 'object') { p.unknown_event_types += 1; return p }
  if (ev.type === 'system' && ev.subtype === 'init') {
    const skills = Array.isArray(ev.skills) ? ev.skills : []
    const cmds = Array.isArray(ev.slash_commands) ? ev.slash_commands : []
    const tools = Array.isArray(ev.tools) ? ev.tools.filter((t) => typeof t === 'string') : []
    p.init = {
      session: typeof ev.session_id === 'string' ? `sess_${sha16(ev.session_id)}` : null,
      cli_version: typeof ev.claude_code_version === 'string' && /^\d+\.\d+\.\d+$/.test(ev.claude_code_version) ? ev.claude_code_version : null,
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
    for (const b of Array.isArray(ev.message?.content) ? ev.message.content : []) {
      if (b?.type !== 'tool_use') continue
      if (b.name !== 'Skill') { p.other_tool_uses += 1; continue }
      p.skill_tool_calls_observed += 1
      const name = b.input?.skill ?? b.input?.command ?? b.input?.name
      if (typeof name === 'string' && name.replace(/^\//, '') === 'accessibility' && typeof b.id === 'string') { p.accessibility_tool_uses += 1; p._ids.add(b.id) }
    }
  } else if (ev.type === 'user') {
    const content = Array.isArray(ev.message?.content) ? ev.message.content : []
    for (const b of content) {
      if (b?.type !== 'tool_result' || !p._ids.has(b.tool_use_id)) continue
      if (b.is_error) p.accessibility_tool_results.error += 1
      else {
        p.accessibility_tool_results.ok += 1
        if (texts(b.content).some((t) => t.includes(BODY_MARKER))) p.marker_in_accessibility_tool_result = true
      }
    }
    if (texts(ev.message).some((t) => /<command-name>\/?accessibility<\/command-name>/.test(t))) p.dispatch_tag_in_user_event = true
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
  p.stop = p.stop ?? stopCheck(p)
  return p
}

/** 저장용 — 내부 id 집합을 뺀다 */
export function finalize(p) {
  const { _ids, ...rest } = p
  return { ...rest, accessibility_tool_use_ids_seen: _ids.size }
}

/** v1.1 판정 — 관측 없음은 UNKNOWN, 양성은 구조화된 결과만 */
export function judge(p) {
  const ran = !!p.init
  if (!ran) return { discovery: 'NOT_RUN', invocation: 'NOT_RUN', body_load: 'NOT_RUN' }
  const listed = p.init.accessibility_in_skills || p.init.accessibility_in_slash_commands
  const inv = p.accessibility_tool_results.ok > 0 ? 'INVOKED_OBSERVED (tool_result ok for accessibility tool_use id)'
    : p.accessibility_tool_results.error > 0 ? 'BLOCKED_OBSERVED (tool_result error for accessibility tool_use id)'
      : p.accessibility_tool_uses > 0 ? 'REQUESTED_NO_RESULT (UNKNOWN)'
        : 'UNKNOWN'
  return {
    discovery: listed ? 'OBSERVED_LISTED' : 'NOT_LISTED (hidden skills are omitted; not a loader failure)',
    skill_tool_calls_observed: p.skill_tool_calls_observed,
    invocation: inv,
    dispatch_tag_in_user_event: p.dispatch_tag_in_user_event,
    body_load: p.accessibility_tool_results.ok > 0 ? (p.marker_in_accessibility_tool_result ? 'LOADED_OBSERVED (marker in tool_result)' : 'LOADED_OBSERVED (tool_result ok, marker not seen)') : 'UNKNOWN',
    block: p.accessibility_tool_results.error > 0 ? 'BLOCKED_OBSERVED' : 'UNKNOWN',
  }
}
