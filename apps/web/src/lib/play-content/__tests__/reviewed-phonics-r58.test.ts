// apps/web/src/lib/play-content/__tests__/reviewed-phonics-r58.test.ts
// 섬 3 빈 칸 낱말 펠트 그림(r58 · D1 · 두 모델 판정)이 그 낱말 · 그 뜻 · 그 시트 칸에만 붙는다 — 54차.
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import r58 from '../reviewed-phonics-pictures-r58.generated.json'
import { phonicsIslandWord } from '../phonics-island'
import { reviewedPhonicsBinding, reviewedPhonicsWordPicture } from '../reviewed-phonics-pictures'

describe('섬 3 r58 펠트 그림', () => {
  it('60 낱말 모두 원래 시트 칸 · 같은 뜻에서 r58 그림으로 바뀌고 파일이 있다', () => {
    expect(r58).toHaveLength(60)
    for (const row of r58) {
      const word = phonicsIslandWord(row.word)
      expect(reviewedPhonicsBinding(row.word)?.meanings, row.word).toContain(word.ko) // r31 뜻 고침 이름은 같은 그림에 이어진다
      expect(word.picture, row.word).toMatchObject({ src: row.original.src, x: row.original.x, y: row.original.y })
      const shown = reviewedPhonicsWordPicture(word).picture
      expect(shown?.src.startsWith('/kids/media/phonics-island/reviewed-r58/') || shown?.src === row.picture.src, row.word).toBe(true)
      expect(existsSync(join(process.cwd(), 'public', row.picture.src)), row.picture.src).toBe(true)
    }
  })
  it('두 번째 판정에서 떨어진 believe · money 는 싣지 않는다', () => {
    expect(r58.map(r => r.word)).not.toContain('believe')
    expect(r58.map(r => r.word)).not.toContain('money')
  })
  it('뜻이 다르면 바꾸지 않는다', () => {
    const word = phonicsIslandWord(r58[0].word)
    expect(reviewedPhonicsWordPicture({ ...word, ko: '다른 뜻' }).picture).toEqual(word.picture)
  })
})
