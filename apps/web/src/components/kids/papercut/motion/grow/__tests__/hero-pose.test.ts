import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { gameAsset } from '../../../game-art/context'
import { PIP_POSE } from '../../../game-art/registry'
import fits from '../../cast/hero-fit.json'
import { heroArt, heroMapPip, HERO_POSES, heroPoseUrl } from '../../cast/hero-pose'
import { WHOS } from '../cast'
import { setGrowth } from '../growth'
import { paperOnly } from '../../rig/__tests__/paper'

paperOnly()

afterEach(() => setGrowth({ islandsDone: 0, levelsDone: 0 }))
describe('멈춘 핍 자리에 지금의 「나」', () => {
  it('열둘 × 열다섯 자세의 그림이 모두 있다', () => { for (const w of WHOS) for (const p of HERO_POSES) expect(existsSync(join(process.cwd(), 'public', heroPoseUrl(w, p))), `${w} ${p}`).toBe(true) })
  it('앱이 쓰는 자세는 하나도 핍으로 남지 않는다', () => { for (const key of Object.values(PIP_POSE)) expect(heroArt(gameAsset(key), 'ren')?.src).toContain('/hero/ren-') })
  it('핍이면 그대로, 핍 아닌 그림도 그대로', () => {
    const a = gameAsset('pip-pose-idle'), b = gameAsset('home-piphouse'); expect(heroArt(a)).toBe(a)
    setGrowth({ islandsDone: 3, levelsDone: 15, picks: { 2: 'kol' } }); expect(heroArt(a)?.src).toBe(heroPoseUrl('kol', 'idle')); expect(heroArt(b)).toBe(b)
  })
  it('입힌 그림이 설 자리가 자세마다 있고 틀 안이다', () => { for (const w of WHOS) if (w !== 'pip') for (const p of HERO_POSES) { const [tall, x, y] = (fits as unknown as Record<string, Record<string, number[]>>)[w][p]; expect(tall).toBeGreaterThan(300); expect(x).toBeGreaterThan(90); expect(x).toBeLessThan(390); expect(y).toBeGreaterThan(560); expect(y).toBeLessThanOrEqual(640) } })
  it('섬 지도: 핍은 걷기 시트 그대로, 다른 주인공은 제 자세로 시트 없이', () => { const pip = { idle: 'a', walkA: 'b', walkB: 'c', sheet: {} }; expect(heroMapPip(pip)).toBe(pip); const m = heroMapPip(pip, 'wim'); expect(m.sheet).toBeUndefined(); expect(m.walkA).toContain('wim-walk-a') })
})
