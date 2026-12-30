// apps/web/src/components/kids/papercut/game-art/__tests__/island3-layout.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { CURRICULUM_ISLANDS } from '@/lib/play-content/curriculum-plan'
import { ISLAND3_LAYOUT, fitsIsland3Layout } from '../GameMap'
import { GAME_ASSETS } from '../assets.generated'
import { PathFollower } from '../../motion/core'

// 검수 기록(art-src)은 저장소에 커밋된 파일이다. 일부만 받은 작업 폴더에 없을 때만 건너뛰고, CI 에서는 건너뛰지 않는다.
const RECEIPT = resolve(process.cwd(), '../../art-src/game/I3/delivery.json')

describe('Phonics island map', () => {
  it.skipIf(!process.env.CI && !existsSync(RECEIPT))('ships the accepted image byte for byte', () => {
    const receipt = JSON.parse(readFileSync(RECEIPT, 'utf8'))
    const image = receipt.files.find((row: {path:string}) => row.path.endsWith('.webp'))
    const bytes = readFileSync(resolve(process.cwd(), '../../', image.path))
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(image.sha256)
  })
  it('binds the existing accepted image and all thirty curriculum units', () => {
    expect(GAME_ASSETS[ISLAND3_LAYOUT.bg as keyof typeof GAME_ASSETS]).toEqual({src:'/kids/papercut/island3-level-map.webp',w:1536,h:1024,bytes:381424})
    const levels = CURRICULUM_ISLANDS.find(island => island.id === 'phonics-island')!.levels
    expect(fitsIsland3Layout(levels)).toBe(true)
    expect(ISLAND3_LAYOUT.spots.map(row => row.length)).toEqual([6,6,6,6,6])
  })
  it('does not silently clamp missing, duplicate, extra or reordered-capacity units onto shared positions', () => {
    const levels = Array.from({length:5},(_,l)=>({unitIds:Array.from({length:6},(_,u)=>`${l}-${u}`)}))
    expect(fitsIsland3Layout(levels.slice(0,4))).toBe(false)
    expect(fitsIsland3Layout([{unitIds:['only']},...levels.slice(1)])).toBe(false)
    expect(fitsIsland3Layout([...levels,{unitIds:['extra']}])).toBe(false)
    expect(fitsIsland3Layout(levels.map(()=>levels[0]))).toBe(false)
  })
  it('keeps circular 64px hit areas separate at every supported landscape pad size', () => {
    const points=ISLAND3_LAYOUT.spots.flat()
    for(const [width,height] of [[1024,768],[1180,820],[1194,834]]) {
      const stageWidth=Math.max(width,height*1.5),stageHeight=stageWidth/1.5
      const diameter=Math.max(64,stageWidth*.054)
      for(let i=0;i<points.length;i++) {
        const x=(width-stageWidth)/2+points[i][0]/100*stageWidth,y=(height-stageHeight)/2+points[i][1]/100*stageHeight
        expect(x-diameter/2).toBeGreaterThanOrEqual(0);expect(x+diameter/2).toBeLessThanOrEqual(width)
        expect(y-diameter/2).toBeGreaterThanOrEqual(0);expect(y+diameter/2).toBeLessThanOrEqual(height)
        for(let j=i+1;j<points.length;j++)expect(Math.hypot((points[i][0]-points[j][0])/100*stageWidth,(points[i][1]-points[j][1])/100*stageHeight),`${width}: ${i}/${j}`).toBeGreaterThan(diameter)
      }
    }
  })
  it('orders the thirty places along one measured route and keeps them close to that route', () => {
    const route=new PathFollower(ISLAND3_LAYOUT.line.flat().map(([x,y])=>({x:x*15.36,y:y*10.24})))
    const projected=ISLAND3_LAYOUT.spots.flat().map(([x,y])=>route.nearest({x:x*15.36,y:y*10.24}))
    for(let i=0;i<projected.length;i++) {
      if(i)expect(projected[i].t).toBeGreaterThan(projected[i-1].t)
      const p=route.at(projected[i].t),source=ISLAND3_LAYOUT.spots.flat()[i]
      expect(Math.hypot(p.x-source[0]*15.36,p.y-source[1]*10.24)).toBeLessThan(16)
    }
  })
})
