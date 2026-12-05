// apps/web/src/components/csat/goal/v2/__tests__/screen-copy-forbidden-words.test.ts
//
// 학습지도(목표까지) 화면 글 금지 낱말 회귀 — 문구 목록의 스냅숏이 아니라, 소스의 문자열 · JSX 글자에서 금지 낱말만 찾는다.
// 주석 · 식별자는 세지 않는다. 허용: 「빈칸」(문제 유형 이름) · 「입력 칸」. plain('…') 인자는 화면에 나가기 전에 쉬운 말로 바뀌므로 뺀다.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

const SRC = resolve(__dirname, '../../../../..')
const ROOTS = ['components/csat/goal/v2', 'components/csat/goal/scene', 'components/csat/lecture', 'lib/csat/lecture/guide-scripts.ts']

function files(p: string): string[] {
  const abs = join(SRC, p)
  if (statSync(abs).isFile()) return [abs]
  return readdirSync(abs).flatMap((n) => {
    const f = join(abs, n)
    if (statSync(f).isDirectory()) return n === '__tests__' ? [] : files(relative(SRC, f))
    return /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) ? [f] : []
  })
}

/** 주석을 지우고 문자열 · 템플릿 글자 · JSX 글자만 모은다(아주 작은 토크나이저 — 정규식 리터럴은 드물어 무시) */
function screenText(src: string): string[] {
  const out: string[] = []
  let code = ''
  let i = 0
  while (i < src.length) {
    const c = src[i]
    const d = src[i + 1]
    if (c === '/' && d === '/') { while (i < src.length && src[i] !== '\n') i++; continue }
    if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? src.length : e + 2; continue }
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1
      let s = ''
      while (j < src.length && src[j] !== c) {
        if (src[j] === '\\') { s += src[j + 1] ?? ''; j += 2; continue }
        if (c === '`' && src[j] === '$' && src[j + 1] === '{') {
          let depth = 1
          j += 2
          while (j < src.length && depth > 0) { if (src[j] === '{') depth++; else if (src[j] === '}') depth--; j++ }
          s += ' '
          continue
        }
        s += src[j]
        j++
      }
      // plain('…') 인자는 화면에서 쉬운 말로 바뀐다
      if (!/\bplain\(\s*$/.test(code)) out.push(s)
      code += '""'
      i = j + 1
      continue
    }
    code += c
    i++
  }
  // JSX 글자: > 와 < 사이(중괄호 식 제외)
  for (const m of code.matchAll(/>([^<>{}]*[가-힣][^<>{}]*)</g)) out.push(m[1])
  return out
}

const FORBIDDEN: { re: RegExp; why: string }[] = [
  { re: /엔진/, why: '엔진' },
  { re: /여유 판/, why: '여유 판' },
  { re: /필수/, why: '필수' },
  { re: /묶음/, why: '묶음' },
  { re: /약점/, why: '약점' },
  { re: /(?<!빈)(?<!입력 )칸/, why: '칸' },
  { re: /장면\s*\d|\d+\s*번째\s*장면|\d+번\s*장면/, why: '장면 번호' },
  { re: /닿았어요/, why: '「닿았어요」 단정' },
  { re: /예상\s*점수|예측\s*점수|점수가\s*오를/, why: '예상 점수' },
  // 「때문에 틀렸는지는 아직 확인 전」 처럼 단정을 부정하는 안내는 허용 — 「때문에 틀렸어요/다」 만 단정.
  { re: /틀린\s*(까닭|이유)은\s|때문에\s*틀렸(어요|다|습니다)/, why: '오답 원인 단정' },
  { re: /교재[^.]*(더 효과|효과가 더|보다 낫)/, why: '교재 효과 비교' },
]

describe('학습지도 화면 글 — 금지 낱말', () => {
  it('토크나이저: 주석 · plain 인자는 빼고, 빈칸 · 입력 칸은 허용', () => {
    const got = screenText(`// 칸 엔진\nconst a = '빈칸 · 입력 칸'; plain('필요 칸'); /* 묶음 */ const b = <p>남은 칸</p>`)
    const hits = got.filter((s) => FORBIDDEN.some((f) => f.re.test(s)))
    expect(hits).toEqual(['남은 칸'])
  })

  const all = ROOTS.flatMap(files)
  it('검사 대상 파일이 있다', () => { expect(all.length).toBeGreaterThan(10) })

  it.each(all.map((f) => [relative(SRC, f).replace(/\\/g, '/'), f]))('%s', (_name, f) => {
    const bad = screenText(readFileSync(f, 'utf8')).flatMap((s) => FORBIDDEN.filter((x) => x.re.test(s)).map((x) => `${x.why}: ${s.trim()}`))
    expect(bad).toEqual([])
  })
})
