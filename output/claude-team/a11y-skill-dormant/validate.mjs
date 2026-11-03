// output/claude-team/a11y-skill-dormant/validate.mjs
// T-0521 — 정적 검사만(실행·Skill 호출 없음). node validate.mjs <dir> → JSON 결과, 실패 시 exit 1.
//   첫 줄 '---' · 닫는 구분자 · 중복 키 · 필수 필드 · 두 boolean 의 실제 타입 · 금지 키 · LICENSE 원문 일치 · 본문 정책 문구.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

const dir = path.resolve(process.argv[2])
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
const req = createRequire('D:/workspace/Vocaflow-main-serving/node_modules/.pnpm/js-yaml@4.1.1/node_modules/js-yaml/package.json')
const yaml = req('js-yaml')
const sha = (b) => createHash('sha256').update(b).digest('hex')
const checks = []
const ok = (name, pass, detail = null) => checks.push({ name, pass: !!pass, ...(detail === null ? {} : { detail }) })

const skill = fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8')
const lines = skill.split(/\r?\n/)
ok('first_line_delimiter', lines[0] === '---')
const close = lines.indexOf('---', 1)
ok('closing_delimiter', close > 1, close)
ok('no_bom', !skill.startsWith('\uFEFF'))
let fm = null
try {
  // json: false → 중복 키는 예외
  fm = yaml.load(lines.slice(1, close).join('\n'), { schema: yaml.CORE_SCHEMA, json: false })
  ok('yaml_parses_no_duplicate_keys', true)
} catch (e) {
  ok('yaml_parses_no_duplicate_keys', false, String(e.message).slice(0, 200))
}
fm ??= {}
ok('name_accessibility', fm.name === 'accessibility')
ok('description_string', typeof fm.description === 'string' && fm.description.length > 0)
ok('disable_model_invocation_boolean_true', fm['disable-model-invocation'] === true, typeof fm['disable-model-invocation'])
ok('user_invocable_boolean_false', fm['user-invocable'] === false, typeof fm['user-invocable'])
ok('metadata_dormant', fm.metadata?.status === 'dormant' && fm.metadata?.scope === 'vocaflow-web' && fm.metadata?.origin === 'ECC')
const forbidden = ['allowed-tools', 'allowed_tools', 'context', 'agent', 'agents', 'hooks', 'scripts', 'model', 'argument-hint']
ok('no_forbidden_keys', forbidden.every((k) => !(k in fm)), Object.keys(fm))
const body = lines.slice(close + 1).join('\n')
ok('no_dynamic_shell_injection', !/!`[^`]*`/.test(body) && !/\$\(\s*[a-z]/i.test(body))
ok('dormant_notice_first', /^\s*# .*DORMANT[\s\S]{0,200}Dormant\./.test(body))
ok('wcag_numbering', body.includes('2.4.7 Focus Visible (AA)') && body.includes('2.4.11 Focus Not Obscured (Minimum) (AA)') && body.includes('2.4.13 Focus Appearance (AAA)'))
ok('project_44px_canon', /44×44 CSS px/.test(body) && /24px minimum is \*\*not\*\* a substitute/.test(body))
ok('three_verification_levels', /\*\*Automated\*\*/.test(body) && /\*\*Manual keyboard/.test(body) && /\*\*Real screen reader\*\*/.test(body) && /not\*\* "WCAG conformant"/.test(body))
ok('no_native_mobile', !/SwiftUI|Compose|iOS|Android|accessibilityLabel|contentDescription/.test(body))
ok('references_exist', ['AGENTS.md', 'DESIGN.md', 'docs/CONVENTIONS.md', 'apps/web/CLAUDE.md', 'apps/web/tests/e2e/14-learner-quality.spec.ts'].every((f) => fs.existsSync(path.resolve(here, '../../..', f))))

const lic = fs.readFileSync(path.join(dir, 'LICENSE'))
ok('license_upstream_bytes', sha(lic) === '326146379f01bb137c0a5d3c54770c1aa31076705c8b88a7f6b26a460f6221b2' && lic.length === 1071)
const src = fs.readFileSync(path.join(dir, 'SOURCE.md'), 'utf8')
ok('source_records', ['b38be6a7f6350964d59328b52f0624e1d1d552d1', '2762f21d09d199009ed4f95b28c911436b367c30963dc5ddb48b8e1ad7fc1585', '6,546', '326146379f01bb137c0a5d3c54770c1aa31076705c8b88a7f6b26a460f6221b2', '1,071', 'Not approved', 'Rollback'].every((s) => src.includes(s)))
ok('source_no_self_hash', ![sha(fs.readFileSync(path.join(dir, 'SKILL.md'))), sha(Buffer.from(src))].some((h) => src.includes(h)))
ok('exactly_three_files', fs.readdirSync(dir).sort().join(',') === 'LICENSE,SKILL.md,SOURCE.md', fs.readdirSync(dir))

const files = Object.fromEntries(['SKILL.md', 'LICENSE', 'SOURCE.md'].map((f) => { const b = fs.readFileSync(path.join(dir, f)); return [f, { bytes: b.length, sha256: sha(b) }] }))
const pass = checks.every((c) => c.pass)
console.log(JSON.stringify({ dir, pass, checks, files }, null, 2))
process.exit(pass ? 0 : 1)
