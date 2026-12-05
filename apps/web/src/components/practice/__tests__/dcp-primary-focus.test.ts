// apps/web/src/components/practice/__tests__/dcp-primary-focus.test.ts
//
// S55(작업 F B-W18) — 꼭지 화면의 채운 주 단추 「제출」 · 「다음」/「마치기」/「요약으로」 · 완료 뒤 돌아가기 링크의 키보드 초점.
// 전에는 초점 링이 단추와 같은 색(var(--ju))이었다 — 수능 화면 스킨은 --ju 를 검은 조작색으로 바꾸므로 링이 단추에 묻혀 보이지 않았다.
// 이제 단추 밖 2px 띄운 테두리를 글자색(var(--t1))으로 그린다: 테두리가 놓이는 바탕(밝음 · 어두움)에 늘 대비된다.
import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

const primaryFocusClass = ['focus-visible:outline', 'focus-visible:outline-2', 'focus-visible:outline-offset-2', 'focus-visible:outline-[var(--t1)]']

const read = (f: string) => fs.readFileSync(path.resolve(__dirname, '..', f), 'utf8')
/** 주어진 표지 글자를 담은 요소의 className 을 찾는다(그 요소 여는 태그 안의 className="…") */
function classNear(src: string, marker: string): string {
  const at = src.indexOf(marker)
  expect(at, marker).toBeGreaterThan(0)
  const open = src.lastIndexOf('<', at)
  const m = /className="([^"]+)"/.exec(src.slice(open, at))
  expect(m, marker).not.toBeNull()
  return m![1]
}

/** 완료 화면의 돌아가기 링크(BackLink · S56)의 className */
function linkClass(src: string): string {
  const at = src.indexOf('export function BackLink')
  expect(at).toBeGreaterThan(0)
  return /const className = '([^']+)'/.exec(src.slice(at))![1]
}

describe('꼭지 주 단추의 초점 테두리', () => {
  const items = read('DcpItems.tsx')
  const player = read('DcpPlayer.tsx')
  const targets = {
    제출: classNear(items, '\n      제출\n'),
    // 「다음」/「마치기」/「요약으로」 단추는 NextButton 하나(기본 피드백 · 단계 재생 공용) — 그 안의 {label}
    '다음 · 마치기': classNear(player.slice(player.indexOf('function NextButton')), '\n      {label}\n'),
    '돌아가기 링크': linkClass(player),
  }
  for (const [name, cls] of Object.entries(targets)) {
    it(`${name}: 채운 단추(bg-[var(--ju)]) · 초점은 바깥 글자색 테두리 · 단추색 링 없음`, () => {
      expect(cls).toContain('bg-[var(--ju)]')
      for (const c of primaryFocusClass) expect(cls).toContain(c)
      expect(cls).not.toContain('ring-[var(--ju)]')
      expect(cls).not.toContain('focus-visible:outline-none')
    })
  }
})
