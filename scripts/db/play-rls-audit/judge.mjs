// scripts/db/play-rls-audit/judge.mjs
// Play 표·함수 권한 판정(순수 함수 — 접속하지 않는다). 입력은 query.sql 의 audit jsonb.
//
// 기준(29차 뒤 경계 검사 · 사용자 지시 2026-12-26): play_·kids_ 표는 전부 RLS 가 켜져 있고, anon·authenticated 에 직접 권한이 없어야 한다.
// 아이 자료는 서버(service_role)와 RPC 로만 연다. 그래서 직접 권한은 모두 「발견」이다 — 다만 무게를 나눠 적는다.
//   high   : RLS 꺼짐 · anon/PUBLIC 권한 · authenticated 쓰기(INSERT/UPDATE/DELETE/TRUNCATE) · anon 함수 실행 · anon/PUBLIC 정책
//   medium : authenticated SELECT 인데 SELECT 정책이 소유자 한정이 아님(qual = true 등)
//   low    : authenticated SELECT(소유자·관리자 정책으로 좁혀짐) · REFERENCES/TRIGGER · authenticated 함수 실행
// 발견이 하나도 없을 때만 PASS 다(low 도 기준 위반이다 — 고칠지는 목록을 본 뒤 정한다).

const WRITE = new Set(['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE'])
const OWNER = /^\(?guardian_id = \( ?SELECT auth\.uid\(\) AS uid\)\)?$/
const ADMIN = /FROM user_profiles[\s\S]*user_profiles\.user_id = \( ?SELECT auth\.uid\(\) AS uid\)[\s\S]*role = ANY/

/** SELECT 정책이 모두 소유자 또는 관리자 한정인가(정책이 없으면 RLS 가 다 막는다 = 좁혀짐) */
function readNarrowed(table) {
  const reads = table.policies.filter(p => p.cmd === 'r' || p.cmd === '*')
  return reads.every(p => p.qual && (OWNER.test(p.qual.trim()) || ADMIN.test(p.qual)))
}

export function judge(audit) {
  const findings = []
  const add = (level, rule, target, detail) => findings.push({ level, rule, target, detail })
  for (const t of audit.tables) {
    if (['r', 'p'].includes(t.kind) && !t.rls) add('high', 'rls_off', t.name, 'RLS 꺼짐')
    if (['v', 'm', 'f'].includes(t.kind) && t.grants.length) add('high', 'view_grant', t.name, `보기/외부 표에 직접 권한 ${t.grants.map(g => g.grantee + ':' + g.privilege).join(',')}`)
    for (const g of t.grants) {
      if (g.grantee === 'anon' || g.grantee === 'PUBLIC') add('high', 'anon_grant', t.name, `${g.grantee}:${g.privilege}`)
    }
    const auth = t.grants.filter(g => g.grantee === 'authenticated').map(g => g.privilege)
    const writes = auth.filter(p => WRITE.has(p))
    if (writes.length) add('high', 'auth_write', t.name, `authenticated:${writes.join(',')}`)
    if (auth.includes('SELECT')) {
      if (readNarrowed(t)) add('low', 'auth_read', t.name, 'authenticated:SELECT(소유자·관리자 정책)')
      else add('medium', 'auth_read_open', t.name, `authenticated:SELECT · 정책 ${t.policies.filter(p => p.cmd === 'r' || p.cmd === '*').map(p => `${p.name}=${p.qual}`).join('; ')}`)
    }
    const other = auth.filter(p => !WRITE.has(p) && p !== 'SELECT')
    if (other.length) add('low', 'auth_other', t.name, `authenticated:${other.join(',')}`)
    for (const p of t.policies) {
      if (p.roles.some(r => r === 'anon' || r === 'PUBLIC')) add('high', 'anon_policy', t.name, `${p.name} → ${p.roles.join('|')}`)
    }
  }
  for (const f of audit.functions) {
    const sig = `${f.name}(${f.args})`
    if (f.anon_exec) add('high', 'anon_exec', sig, f.security_definer ? 'SECURITY DEFINER' : 'invoker')
    else if (f.auth_exec) add('low', 'auth_exec', sig, f.security_definer ? 'SECURITY DEFINER' : 'invoker')
  }
  const count = level => findings.filter(x => x.level === level).length
  const tables = audit.tables.length
  return {
    verdict: findings.length ? 'FAIL' : 'PASS',
    summary: {
      tables, functions: audit.functions.length,
      rls_on: audit.tables.filter(t => t.rls).length,
      tables_with_anon: new Set(findings.filter(x => x.rule === 'anon_grant').map(x => x.target)).size,
      tables_with_authenticated: audit.tables.filter(t => t.grants.some(g => g.grantee === 'authenticated')).length,
      tables_with_authenticated_write: findings.filter(x => x.rule === 'auth_write').length,
      high: count('high'), medium: count('medium'), low: count('low'),
    },
    findings,
  }
}
