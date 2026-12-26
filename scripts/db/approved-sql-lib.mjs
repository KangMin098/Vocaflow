// scripts/db/approved-sql-lib.mjs
//
// 승인 SQL 러너(apply-approved-sql.mjs)의 순수 도우미 — DB 없이 시험한다(2026-12-24 19차).
// ① sha256 ② 도구가 바꿀 수 있는 글자(역슬래시·굽은 따옴표) 찾기 ③ 파일 속 함수 본문과 md5.
// 17차 사고: MCP 도구가 E'’' 의 역슬래시를 풀거나 겹쳐 DB 본문이 파일과 달라졌다.
// 그래서 역슬래시·굽은 따옴표는 실행 코드에 직접 쓰지 않고 달러 인용과 chr(8217) 같은 길로 쓴다.
import crypto from 'node:crypto'

export const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex')
export const md5 = (text) => crypto.createHash('md5').update(text).digest('hex')

// ’ ‘ ʼ “ ” — 도구·편집기가 곧은 따옴표로 바꾸거나 그대로 두는 것이 갈리는 글자
const RISKY_QUOTES = ['‘', '’', 'ʼ', '“', '”']

/**
 * 실행 코드(-- 주석 줄 끝까지는 뺀다)에 역슬래시나 굽은 따옴표가 있으면 줄 번호와 글자를 돌려준다.
 * 빈 배열이면 도구가 바꾸지 않는 SQL 이다.
 */
export function riskyChars(sql) {
  const found = []
  sql.split(/\r?\n/).forEach((line, i) => {
    const code = stripLineComment(line)
    for (const ch of code) {
      if (ch === '\\' || RISKY_QUOTES.includes(ch)) {
        found.push({ line: i + 1, char: ch, code: ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0') })
      }
    }
  })
  return found
}

// 작은따옴표 문자열 밖의 첫 -- 부터 줄 끝까지를 뺀다(달러 인용 안의 -- 도 주석으로 본다 — plpgsql 에서도 주석이다)
function stripLineComment(line) {
  let inStr = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === "'") inStr = !inStr
    else if (!inStr && ch === '-' && line[i + 1] === '-') return line.slice(0, i)
  }
  return line
}

/**
 * 파일 속 CREATE [OR REPLACE] FUNCTION 마다 { schema, name, body, md5 } — body 는 AS $tag$ … $tag$ 사이 그대로
 * (DB pg_proc.prosrc 와 같은 글자). 스키마가 없으면 public.
 */
export function functionBodies(sql) {
  const out = []
  const head = /create\s+(?:or\s+replace\s+)?function\s+((?:"?[A-Za-z_][\w$]*"?\.)?"?[A-Za-z_][\w$]*"?)\s*\(/gi
  let m
  while ((m = head.exec(sql))) {
    const after = sql.slice(m.index + m[0].length)
    const as = /\bAS\s+(\$[A-Za-z_]*\$)/i.exec(after)
    if (!as) continue
    const tag = as[1]
    const start = as.index + as[0].length
    const end = after.indexOf(tag, start)
    if (end < 0) continue
    const body = after.slice(start, end)
    const parts = m[1].replace(/"/g, '').split('.')
    const [schema, name] = parts.length === 2 ? parts : ['public', parts[0]]
    out.push({ schema, name, body, md5: md5(body) })
    head.lastIndex = m.index + m[0].length + end + tag.length
  }
  return out
}

/**
 * 적용 뒤 대조: 파일 함수마다 DB 의 같은 이름 함수(오버로드 포함) md5 가운데 같은 것이 있어야 한다.
 * dbRows = [{ schema, name, md5 }]. 돌려주는 값 = 어긋난 함수 목록(빈 배열이면 일치).
 */
export function bodyMismatches(fileFns, dbRows) {
  return fileFns
    .filter((f) => !dbRows.some((r) => r.schema === f.schema && r.name === f.name && r.md5 === f.md5))
    .map((f) => ({
      fn: `${f.schema}.${f.name}`,
      file: f.md5,
      db: dbRows.filter((r) => r.schema === f.schema && r.name === f.name).map((r) => r.md5),
    }))
}
