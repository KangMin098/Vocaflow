// apps/web/src/lib/play-content/__tests__/word-anime.test.ts
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import raw from '../word-anime.generated.json'
import { flatArt, setWordAnime, wordAnimeArt } from '../flat-art'
import { closedArt, nextBlinkAfter, setFriendBlink } from '@/components/kids/papercut/motion/rig/sheet-buddy'
import { BUDDY_ORDER } from '@/components/kids/papercut/motion/rig/sheet-buddy'

const map = (raw as { map: Record<string, string> }).map
const pub = join(__dirname, '../../../../public')

afterEach(() => { setWordAnime(false); setFriendBlink(false) })

describe('64차 4B 낱말 그림 애니 결', () => {
  it('표 503장 · 옛 그림과 새 그림 파일이 둘 다 있다 · red 는 옛 그림', () => {
    expect(Object.keys(map)).toHaveLength(503)
    for (const [o, n] of Object.entries(map)) { expect(existsSync(join(pub, o))).toBe(true); expect(existsSync(join(pub, n))).toBe(true) }
    expect(map['/kids/papercut/words/red.webp']).toBeUndefined()
  })
  it('스위치 꺼짐 → 옛 그림 · 켬 → 새 그림 · 표에 없으면 옛 그림', () => {
    expect(flatArt('/kids/papercut/words/cat.webp')).toBe('/kids/papercut/words/cat.webp')
    setWordAnime(true)
    expect(flatArt('/kids/papercut/words/cat.webp')).toBe('/kids/papercut/words-anime/cat.webp')
    expect(flatArt('/kids/media/word-island/pics/alien.webp')).toBe('/kids/papercut/words-anime/word-island/alien.webp')
    expect(flatArt('/kids/papercut/words/red.webp')).toBe('/kids/papercut/words/red.webp')
    expect(flatArt('/kids/media/curriculum/objects.webp')).toBe('/kids/media/curriculum/objects.svg')
    expect(wordAnimeArt('/x.webp', true)).toBe('/x.webp')
  })
})

describe('64차 4B 친구 깜박임', () => {
  it('서른 친구 × 두 모습의 눈 감은 낱장이 있다', () => {
    for (const n of BUDDY_ORDER) for (const f of ['a', 'b'] as const) expect(existsSync(join(pub, closedArt({ friend: n, form: f })))).toBe(true)
  })
  it('다음 깜박임은 2.8~5초 뒤', () => {
    for (let t = 0; t < 50; t += 3.7) { const d = nextBlinkAfter(t, 5) - t; expect(d).toBeGreaterThanOrEqual(2.8); expect(d).toBeLessThanOrEqual(5) }
  })
})
