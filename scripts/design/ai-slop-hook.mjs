#!/usr/bin/env node
// scripts/design/ai-slop-hook.mjs
// Claude Code PostToolUse(Edit|Write|MultiEdit) 훅 — 방금 고친 UI 파일을 ai-slop-scan 으로 검사해 결과를 에이전트 문맥에 넣는다.
// 막지 않는다(경고만). 실패·비UI 파일은 조용히 통과. 기준: .claude/skills/ai-style-check/SKILL.md

import { readFileSync, existsSync } from 'node:fs'
import { scanText, isUiFile } from './ai-slop-scan.mjs'

let input = ''
try { input = readFileSync(0, 'utf8') } catch { process.exit(0) }
let file = ''
try { file = JSON.parse(input)?.tool_input?.file_path ?? '' } catch { process.exit(0) }
if (!file || !isUiFile(file) || !existsSync(file)) process.exit(0)

const findings = scanText(readFileSync(file, 'utf8'), file.replace(/\\/g, '/'))
if (!findings.length) process.exit(0)

const lines = findings.slice(0, 12).map((f) => `- [${f.sev}] ${f.rule}${f.line ? ' L' + f.line : ''}: ${f.fix}${f.text ? ` (\`${f.text.slice(0, 80)}\`)` : ''}`)
const msg = `AI 스타일 검사(ai-slop-scan) — ${file.split(/[\\/]/).pop()} ${findings.length}건. 의도가 아니면 고치고, 의도면 그 줄에 \`ai-slop-ok: <이유>\` 주석. 기준 .claude/skills/ai-style-check/SKILL.md\n${lines.join('\n')}`
process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: msg } }))
