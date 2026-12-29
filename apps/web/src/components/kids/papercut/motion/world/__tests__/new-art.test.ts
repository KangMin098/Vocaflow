// 새 그림으로 바꾸는 주소와 재료 목록: 이름이 가리키는 파일이 정말 있는지 지킨다
import { existsSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../anime', async orig => ({ ...(await orig<typeof import('../anime')>()), animeNow: () => true }))
import { gameUrl, INKED, inkedUrl, picUrl, wordPic, wordUrl } from '../ground'
import words from '../words-anime.json'
import materials from '../../materials/materials.json'

const PUBLIC = path.resolve(__dirname, '../../../../../../../public')
const there = (url: string) => existsSync(path.join(PUBLIC, url))

describe('새 그림의 주소', () => {
  it('놀이의 옛 그림은 새 그림으로 바뀌고 그 파일이 있다', () => {
    for (const k of ['castle/castle-atlas', 'quality-r56/masonry', 'rail/engine', 'train/cars', 'post/mailparts', 'letters/desk-bg', 'weather/field-snow']) {
      const to = gameUrl(`/kids/papercut/${k}.webp`)
      expect(to).toContain('/anime/game/'); expect(there(to), to).toBe(true)
    }
    expect(gameUrl('/kids/papercut/other.webp')).toBe('/kids/papercut/other.webp')
  })
  it('낱말 장면의 조각도 모두 있다', () => { for (const k of INKED) { const to = inkedUrl(`/kids/papercut/${k}-atlas.webp`); expect(there(to), to).toBe(true) } })
  it('낱말 그림은 목록의 낱말만 바뀌고 모두 있다', () => {
    for (const w of Object.keys(words)) expect(there(wordUrl(w)!), w).toBe(true)
    expect(wordUrl('zzz')).toBeNull(); expect(wordPic('zzz', { src: 'a' })).toEqual({ src: 'a' })
    expect(picUrl('/kids/papercut/words/horse.webp')).toBe(wordUrl('horse')); expect(picUrl('https://x/y.png')).toBe('https://x/y.png')
  })
})

describe('재료 목록', () => {
  it('적힌 파일이 모두 있고 크기가 적혀 있다', () => {
    for (const [n, m] of Object.entries(materials)) { expect(there(`/kids/papercut/anime/${m.file}`), n).toBe(true); expect(Math.min(m.w, m.h), n).toBeGreaterThan(60) }
  })
})
