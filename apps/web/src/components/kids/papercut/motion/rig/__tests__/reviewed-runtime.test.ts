// apps/web/src/components/kids/papercut/motion/rig/__tests__/reviewed-runtime.test.ts
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ANIMAL_RIGS, animalArt } from '../animal-rig'
import { FRIENDS } from '../friend-rig'
import { BODY_RIG } from '../../body/parts'
import { phonicsIslandWordArt, phonicsIslandFrequentArt } from '@/lib/play-content/phonics-island'
import { GAME_ASSETS } from '../../../game-art/assets.generated'

// 검수 기록(art-src)은 저장소에 커밋된 파일이다. 일부만 받은 작업 폴더에 그 기록이 없을 때만 건너뛴다.
// CI 에서는 건너뛰지 않는다. 기록이 있는데 앱의 그림이 없거나 다르면 어디서나 실패한다.
const RUNTIME = resolve(process.cwd(), '../../art-src/game/runtime-r24.json')
const CARDS = resolve(process.cwd(), '../../art-src/game/judge/codex-r23/input-initial.json')
const absent = (file: string) => !process.env.CI && !existsSync(file)

describe('reviewed runtime media contract', () => {
  it.skipIf(absent(RUNTIME))('ships every runtime output with the bytes recorded by the source-preserving publisher', () => {
    const root = resolve(process.cwd(), '../..')
    const contract = JSON.parse(readFileSync(RUNTIME, 'utf8'))
    expect(contract.accepted_art_commit).toBe('89f05f9a8342d6e1f4bd9e7658fc207e9b1c3b09')
    for (const row of contract.outputs) {
      const bytes = readFileSync(resolve(root, row.file))
      // The shared index grows with later deliveries. Preserve R24's own book binding,
      // while every R24 image and geometry file still requires the exact recorded bytes.
      if (row.file.endsWith('/game-art/assets.generated.ts')) {
        expect(GAME_ASSETS['prop-openbook']).toEqual({src:'/kids/papercut/prop-openbook.webp',w:512,h:512,bytes:readFileSync(resolve(root,'apps/web/public/kids/papercut/prop-openbook.webp')).length})
        continue
      }
      // R42(44d75ee6d) replaced two reviewed story pages with -r42 files. Keep the R24 story set, and require every page to point at a shipped file.
      if (row.file.endsWith('/play-content/reviewed-story-art.generated.json')) {
        const art = JSON.parse(bytes.toString('utf8')) as Record<string, { src: string }[]>
        expect(Object.keys(art)).toContain('unit-fit-first-picnic')
        for (const pages of Object.values(art)) for (const p of pages) expect(existsSync(resolve(root, 'apps/web/public', p.src.slice(1))), p.src).toBe(true)
        continue
      }
      // The island symbol table grows with later islands (play-world 6c289dc08 added key "6"). R24's keys 1–5 must stay byte-exact:
      // cutting the text before the first later key must give the recorded bytes, and every later key must be a whole symbol.
      if (row.file.endsWith('/motion/symbol/symbols.json')) {
        const text = bytes.toString('utf8')
        const at = text.search(/,"6":/)
        const r24 = at < 0 ? text : text.slice(0, at) + text.slice(text.trimEnd().length - 1)
        expect(createHash('sha256').update(r24).digest('hex'), row.file).toBe(row.sha256)
        const table = JSON.parse(text) as Record<string, { name: string; pieces: unknown[] }>
        for (const [k, v] of Object.entries(table)) if (Number(k) > 5) expect(v.name && v.pieces.length > 0, `symbol ${k}`).toBeTruthy()
        continue
      }
      expect(createHash('sha256').update(bytes).digest('hex'), row.file).toBe(row.sha256)
    }
  })
  it('provides all eight complete animal rigs instead of a masked flat photograph', () => {
    expect(Object.keys(ANIMAL_RIGS).sort()).toEqual(['bear', 'bird', 'cat', 'cow', 'dog', 'fish', 'horse', 'mouse'])
    for (const [name, rig] of Object.entries(ANIMAL_RIGS)) {
      expect(existsSync(resolve(process.cwd(), 'public', animalArt(name as keyof typeof ANIMAL_RIGS).slice(1)))).toBe(true)
      expect(rig.height).toBeGreaterThan(0)
      for (const [part, value] of Object.entries(rig.parts)) {
        expect(rig.frames[part], `${name}/${part}`).toBeTruthy()
        if (value.parent) expect(rig.parts[value.parent], `${name}/${part} parent`).toBeTruthy()
      }
    }
  })
  it('uses separate accepted hands and held pencil/book pieces', () => {
    expect(BODY_RIG.parts['hand-l'].parent).toBe('arm-lower-l')
    expect(BODY_RIG.parts['hand-r'].parent).toBe('arm-lower-r')
    expect(FRIENDS.hedgehog.parts['held-pencil'].parent).toBe('arm-lower-r')
    expect(FRIENDS.owl.parts['held-book'].parent).toBe('body')
    expect(FRIENDS.frog.parts.body).toBeTruthy()
  })
  it.skipIf(absent(CARDS))('matches the actual phonics generator sprite coordinates to every delivered sheet cell', () => {
    const input=JSON.parse(readFileSync(CARDS,'utf8'))
    const art={...phonicsIslandWordArt(),...phonicsIslandFrequentArt()}
    for(const cell of input.cards.filter((c:{crop?:number[]})=>c.crop)){
      expect(art[cell.word]?.src,cell.word).toBe('/kids/media/phonics-island/'+cell.image.replace(/\\/g,'/').split('/').pop())
      expect(art[cell.word]?.x,cell.word).toBe(cell.crop[0]/200)
      expect(art[cell.word]?.y,cell.word).toBe(cell.crop[1]/200)
    }
  })
})
