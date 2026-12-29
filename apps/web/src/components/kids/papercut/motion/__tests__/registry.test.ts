import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MOVE_WORDS } from '../life/parts'
import type { PuppetSpec } from '../thing/parts'
import { ACTS } from '../thing/puppet-scene'
import { gamesFor, meaningEntry, MOTIONS, motionsOf } from '../registry'

const here = join(process.cwd(), 'src/components/kids/papercut/motion')
describe('움직임 등록표', () => {
  it('id 와 낱말은 하나씩이고 길이가 있다(놀이만 없다)', () => {
    expect(new Set(MOTIONS.map(e => e.id)).size).toBe(MOTIONS.length)
    const words = motionsOf('meaning').map(e => e.word); expect(new Set(words).size).toBe(words.length)
    for (const e of MOTIONS) if (e.kind === 'game') expect(e.ms, e.id).toBeNull(); else expect(e.ms, e.id).toBeGreaterThan(0)
  })
  it('부품 파일이 있고, 그 파일이 그 이름을 내놓고, 읽는 표에도 있다', () => {
    const reader = readFileSync(join(here, 'registry.ts'), 'utf8')
    for (const part of new Set(MOTIONS.map(e => e.part))) {
      const [file, name] = part.split('#'), path = join(here, `${file}.tsx`)
      expect(existsSync(path), part).toBe(true); expect(readFileSync(path, 'utf8'), part).toMatch(new RegExp(`export (function|const) ${name}\\b`)); expect(reader).toContain(`import('./${file}')`)
    }
  })
  it('끼우는 낱말에는 틀과 그림이 있고, 탈것 · 동물 · 입는 것에는 몸짓이 있다', () => {
    for (const e of motionsOf('meaning').filter(x => x.scene === 'slot')) { expect(e.template, e.id).toBeTruthy(); expect(e.picture === 'word' || /^\/kids\/.+\.webp$/.test(e.picture ?? ''), e.id).toBe(true); if (['ride', 'beast', 'wear', 'puppet'].includes(e.template!)) expect(e.spec, e.id).toBeTruthy() }
    expect(meaningEntry('House')?.template).toBe('place'); expect(meaningEntry('queen')).toBeNull()
  })
  it('몸짓 틀의 낱말은 모두 등록돼 있고, 등록된 몸짓은 모두 자세가 있다', () => { expect(motionsOf('meaning').filter(e => e.scene === 'move').map(e => e.word).sort()).toEqual([...MOVE_WORDS].sort()) })
  it('인형극의 짓은 모두 있는 것이고, 0 에서 시작한다', () => { for (const e of motionsOf('meaning').filter(x => x.template === 'puppet')) expect(Object.keys(ACTS), e.id).toContain((e.spec as PuppetSpec).act); for (const [name, a] of Object.entries(ACTS) as [string, { bend?: (k: number, n: number, t: number) => (u: number, h: number, H: number) => readonly number[] }][]) for (const v of a.bend?.(0, 1, 0)(0.2, 0, 400) ?? []) expect(Math.abs(v), name).toBeLessThan(8) })
  it('유닛에서 고를 수 있는 놀이', () => {
    expect(gamesFor('i2-l07-u1').map(g => g.offer)).toEqual(['Stamp']); expect(gamesFor('i3-l12-u4').map(g => g.offer)).toEqual(['Mill']); expect(gamesFor('i4-l16-u3').map(g => g.offer)).toEqual(['Room']); expect(gamesFor('colors').map(g => g.offer)).toEqual(['Bridge', 'Harbor']); expect(gamesFor('i5-l21-u1').map(g => g.offer)).toEqual(['Train']); expect(gamesFor('i6-l26-u1').map(g => g.offer)).toEqual(['Theatre'])
  })
})
