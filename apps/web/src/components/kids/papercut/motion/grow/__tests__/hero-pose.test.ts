import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { gameAsset } from '../../../game-art/context'
import { PIP_POSE } from '../../../game-art/registry'
import { heroArt, HERO_POSES, heroPoseUrl } from '../../cast/hero-pose'
import { WHOS } from '../cast'
import { setGrowth } from '../growth'

afterEach(() => setGrowth({ islandsDone: 0, levelsDone: 0 }))
describe('멈춘 핍 자리에 지금의 「나」', () => {
  it('열둘 × 열네 자세의 그림이 모두 있다', () => { for (const w of WHOS) for (const p of HERO_POSES) expect(existsSync(join(process.cwd(), 'public', heroPoseUrl(w, p))), `${w} ${p}`).toBe(true) })
  it('앱이 쓰는 자세는 하나도 핍으로 남지 않는다', () => { for (const key of Object.values(PIP_POSE)) expect(heroArt(gameAsset(key), 'ren')?.src).toContain('/hero/ren-') })
  it('핍이면 그대로, 핍 아닌 그림도 그대로', () => {
    const a = gameAsset('pip-pose-idle'), b = gameAsset('pip-eyes-closed'); expect(heroArt(a)).toBe(a)
    setGrowth({ islandsDone: 3, levelsDone: 15, picks: { 2: 'kol' } }); expect(heroArt(a)?.src).toBe(heroPoseUrl('kol', 'idle')); expect(heroArt(b)).toBe(b)
  })
})
