// apps/web/src/components/kids/__tests__/no-browser-speech.test.ts
// @vitest-environment node
// R64(검수 04) — 아이 화면은 브라우저 즉석 음성(speechSynthesis · SpeechSynthesisUtterance)을 쓰지 않는다.
// 소리는 검수 녹음 클립만(lib/play-content/speak.ts · voice.ts). 이 가드는 components/kids 와 그 공용 소리 모듈을 훑는다.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = resolve(__dirname, '../../..')
const ROOTS = ['components/kids', 'lib/play-world', 'lib/play-content/speak.ts', 'lib/play-content/sfx.ts']
const CALL = /\b(speechSynthesis|SpeechSynthesisUtterance)\b/

function files(path: string): string[] {
  if (statSync(path).isFile()) return [path]
  return readdirSync(path).flatMap(name => name === '__tests__' || name === 'node_modules' ? [] : files(join(path, name)))
}
/** 주석은 뺀다(설명 글에 이름이 나오는 것은 괜찮다). */
const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1')

describe('child screens never call browser speech synthesis', () => {
  it('no speechSynthesis or SpeechSynthesisUtterance in child screen code', () => {
    const scanned = ROOTS.flatMap(root => files(resolve(SRC, root))).filter(file => /\.(ts|tsx)$/.test(file))
    expect(scanned.length).toBeGreaterThan(50)
    const hits = scanned.filter(file => CALL.test(code(readFileSync(file, 'utf8')))).map(file => relative(SRC, file).replace(/\\/g, '/'))
    expect(hits).toEqual([])
  })
})
