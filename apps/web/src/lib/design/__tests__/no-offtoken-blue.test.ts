// apps/web/src/lib/design/__tests__/no-offtoken-blue.test.ts
// 학습자 화면에 토큰 밖 파랑(Tailwind blue-500 · sky-500 · blue-700)이 다시 들어오지 않게 막는다.
// 2026-12-15 PC 실측: 받아쓰기·SpellForge·단어장·리더가 이 값을 직접 써서 앱 주색(--p)과 다른 제품처럼 보였다.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = path.resolve(__dirname, '../../..')
const DIRS = ['components/flashcard', 'components/spellforge', 'components/dictation', 'components/wordvault', 'components/workspace', 'components/recommend', 'components/dashboard', 'components/pairflip', 'app/(main)/practice']
const BANNED = /rgba\(\s*59\s*,\s*130\s*,\s*246|#0EA5E9|#1D4ED8|#3B82F6|#2563EB/i

function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) { if (e.name !== '__tests__') walk(p, out) }
    else if (/\.tsx?$/.test(e.name)) out.push(p)
  }
  return out
}

describe('학습자 화면 토큰 밖 파랑 금지', () => {
  it('지정 영역 소스(주석 제외)에 금지 색이 없다', () => {
    const hits: string[] = []
    for (const d of DIRS) for (const f of walk(path.join(SRC, d))) {
      fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
        const code = line.replace(/\/\/.*$/, '')
        if (BANNED.test(code)) hits.push(`${path.relative(SRC, f)}:${i + 1}`)
      })
    }
    expect(hits).toEqual([])
  })
})
