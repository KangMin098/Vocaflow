#!/usr/bin/env node
// scripts/design/ai-slop-scan.mjs
// 「AI 스타일(생성형 기본값) 디자인」 정적 탐지기 — UI 파일(tsx·css)에서 생성 도구가 흔히 내놓는 기본값 패턴을 찾는다.
// 판정이 아니라 신호다: 걸린 줄은 「의도한 것인지」를 묻는 자리이며, 의도라면 줄에 `ai-slop-ok: <이유>` 주석을 단다.
// 기준·고치는 법: .claude/skills/ai-style-check/SKILL.md (정본).
//
// 사용:
//   node scripts/design/ai-slop-scan.mjs <파일...>        — 지정 파일
//   node scripts/design/ai-slop-scan.mjs --changed        — git 변경(작업트리+스테이지) 중 apps/web UI 파일
//   --json  기계용 출력 · --strict  발견 시 exit 1(기본은 경고만, exit 0)

import { execFileSync } from 'node:child_process'
import { readFileSync, existsSync } from 'node:fs'

/** 규칙 — id · 심각도(high: 거의 항상 AI 기본값 / med: 맥락 확인) · 정규식 · 고치는 법 한 줄 */
export const RULES = [
  { id: 'gradient-text', sev: 'high', re: /bg-clip-text[^"'`]*text-transparent|text-transparent[^"'`]*bg-clip-text/, fix: '그라데이션 글자 → 토큰 단색(--t1/--ju). 강조는 굵기·크기·색 한 가지로.' },
  { id: 'ai-gradient', sev: 'high', re: /\bfrom-(?:purple|violet|indigo|fuchsia|pink|blue)-\d{2,3}\b[^"'`]*\bto-(?:purple|violet|indigo|fuchsia|pink|blue|cyan)-\d{2,3}\b/, fix: '보라→분홍/파랑 그라데이션 → 단색 면 또는 토큰 tint 한 가지.' },
  { id: 'default-palette', sev: 'med', re: /\b(?:bg|text|border|ring|from|via|to|fill|stroke)-(?:indigo|violet|purple|fuchsia|slate|zinc|gray|neutral|sky|blue)-\d{2,3}\b/, fix: 'Tailwind 기본 팔레트 → 디자인 토큰 var(--…) (packages/design-tokens).' },
  { id: 'hex-in-class', sev: 'med', re: /\b(?:bg|text|border|from|to|fill|stroke|shadow)-\[#[0-9a-fA-F]{3,8}\]/, fix: '클래스 안 하드코딩 색 → 토큰.' },
  { id: 'glass', sev: 'med', re: /backdrop-blur[^"'`]*bg-white\/\d+|bg-white\/\d+[^"'`]*backdrop-blur/, fix: '유리 효과(반투명+블러) 카드 → 불투명 면 + 얇은 경계선.' },
  { id: 'emoji-ui', sev: 'high', re: /[\u{1F300}-\u{1FAFF}\u{2728}\u{2B50}\u{1F680}]/u, fix: 'UI 안 이모지(✨🚀⭐ 등) → lucide 아이콘 또는 우리 삽화, 아니면 빼기.' },
  { id: 'hype-copy', sev: 'high', re: /\b(?:Unlock|Supercharge|Seamless(?:ly)?|Elevate|Revolutioni[sz]e|Unleash|Game-?changer|Next-?gen|Effortless(?:ly)?|cutting-edge)\b|혁신적인|차세대|손쉽게 한 번에|완벽한 경험/, fix: '과장 문구 → 무엇을 하는지 구체적 동사·숫자(I5: 실측 수치만).' },
  { id: 'decor-anim', sev: 'med', re: /\banimate-(?:bounce|pulse|ping)\b/, fix: '장식 반복 모션 → 상태 변화에만 모션(스켈레톤·실시간 표시는 예외 주석). 로더 animate-spin 은 대상 아님.' },
  { id: 'heavy-shadow', sev: 'med', re: /\bshadow-(?:2xl|\[0_\d+px_\d{3,}px)/, fix: '과한 그림자 → --sh-* 토큰 한 단계.' },
  { id: 'sparkle-icon', sev: 'med', re: /\b(?:Sparkles|Wand2|WandSparkles|Bot|BrainCircuit|Stars)\b(?=[\s,}])/, fix: '「AI 반짝이」 아이콘 → 기능을 말하는 아이콘 또는 제거.' },
]

/** 파일 단위 규칙 — 한 파일 안의 조합으로만 판정 */
export const FILE_RULES = [
  {
    id: 'weight-extremes', sev: 'med',
    test: (src) => /font-(?:\[(?:100|200|300)\]|thin|extralight|light)(?![\w-])/.test(src) && /font-(?:\[(?:800|900)\]|extrabold|black)(?![\w-])/.test(src),
    fix: '가는(≤300)·아주 굵은(≥800) 제목 혼용 → 제목 굵기 한 단계(600) + 색으로 위계.',
  },
  {
    id: 'pill-overload', sev: 'med',
    test: (src) => (src.match(/rounded-full/g) ?? []).length >= 12,
    fix: '알약(rounded-full) 남용 → 주 행동·태그만 알약, 나머지는 평평한 링크/버튼.',
  },
]

const OK = /ai-slop-ok:/

export function scanText(src, file = '<text>') {
  const out = []
  const lines = src.split(/\r?\n/)
  lines.forEach((line, i) => {
    if (OK.test(line) || OK.test(lines[i - 1] ?? '')) return
    const code = file.endsWith('.css') ? line : line.replace(/\/\/.*$/, '').replace(/^\s*\*.*$/, '').replace(/^\s*\/\*.*$/, '')
    for (const r of RULES) {
      if (r.id === 'hype-copy' && /^\s*(?:import|\/\/)/.test(line)) continue
      if (r.re.test(code)) out.push({ file, line: i + 1, rule: r.id, sev: r.sev, fix: r.fix, text: line.trim().slice(0, 140) })
    }
  })
  if (!OK.test(src.split(/\r?\n/).slice(0, 5).join('\n'))) {
    for (const r of FILE_RULES) if (r.test(src)) out.push({ file, line: 0, rule: r.id, sev: r.sev, fix: r.fix, text: '' })
  }
  return out
}

export function isUiFile(p) {
  const n = p.replace(/\\/g, '/')
  return /(?:^|\/)apps\/web\/src\/.+\.(?:tsx|css)$/.test(n) && !/__tests__|\.test\.|\.stories\.|\/admin\//.test(n)
}

function changedFiles() {
  const run = (args) => execFileSync('git', args, { encoding: 'utf8' }).split('\n').filter(Boolean)
  const set = new Set([...run(['diff', '--name-only']), ...run(['diff', '--name-only', '--cached']), ...run(['ls-files', '--others', '--exclude-standard', 'apps/web/src'])])
  return [...set].filter(isUiFile)
}

function main(argv) {
  const json = argv.includes('--json')
  const strict = argv.includes('--strict')
  const files = argv.includes('--changed') ? changedFiles() : argv.filter((a) => !a.startsWith('--'))
  const findings = []
  for (const f of files) if (existsSync(f)) findings.push(...scanText(readFileSync(f, 'utf8'), f.replace(/\\/g, '/')))
  if (json) process.stdout.write(JSON.stringify({ files: files.length, findings }, null, 1) + '\n')
  else if (!findings.length) console.log(`ai-slop-scan: ${files.length}개 파일 — 발견 없음`)
  else {
    console.log(`ai-slop-scan: ${files.length}개 파일 — ${findings.length}건 (high ${findings.filter((f) => f.sev === 'high').length})`)
    for (const f of findings) console.log(`  [${f.sev}] ${f.rule} ${f.file}${f.line ? ':' + f.line : ''}\n      ${f.text ? f.text + '\n      ' : ''}→ ${f.fix}`)
    console.log('  의도라면 그 줄(또는 윗줄)에 `ai-slop-ok: <이유>` 주석. 기준: .claude/skills/ai-style-check/SKILL.md')
  }
  return strict && findings.length ? 1 : 0
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/').replace(/^(?=[A-Za-z]:)/, '/')}` || process.argv[1]?.endsWith('ai-slop-scan.mjs')) {
  process.exitCode = main(process.argv.slice(2))
}
