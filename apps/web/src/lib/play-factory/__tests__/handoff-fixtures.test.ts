// apps/web/src/lib/play-factory/__tests__/handoff-fixtures.test.ts
// 앱 세션 인계 견본(PLAY_CONTRACT_HANDOFF 판 1) — 견본이 꾸러미 계약·판정 함수와 맞고 소리 파일이 실재하는지.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { BUNDLE_SCHEMA, type PlayBookBundleElements } from '../book-bundle'
import { bundleRelease } from '../dev-release'
import { CHECK_METHODS, LOOP_RULES, checkAnswerAgainstNotes, loopCoherence } from '../guide-pack'
import { readPremeet } from '../story-words'
import { dragGroupTargets, judgeDragGroup, judgePick, judgeTapCount } from '../loop-check'

const DIR = path.resolve(__dirname, '../__fixtures__/handoff')
const PUBLIC = path.resolve(__dirname, '../../../../public')
const NAMES = ['find-count', 'sort-pattern', 'compare-order'] as const
const load = (n: string) => JSON.parse(fs.readFileSync(path.join(DIR, `${n}.json`), 'utf8')) as { bookId: string; elements: PlayBookBundleElements }

describe('handoff fixtures', () => {
  it('고리 유형 셋이 하나씩', () => {
    expect(NAMES.map((n) => load(n).elements.guide?.loop?.kind)).toEqual(['find_count', 'sort_pattern', 'compare_order'])
  })

  it('판 3: 판 1 견본(premeet·names 칸 없음)이 그대로 읽힌다', () => {
    for (const n of NAMES) {
      const f = load(n)
      expect(f.elements.schema).toBe(BUNDLE_SCHEMA)
      expect(readPremeet(f.elements)).toEqual({ words: [], names: [] })
      expect(f.elements.guide?.names).toBeUndefined()
    }
  })
  it('판 3: premeet 를 너그럽게 읽는다', () => {
    const p = readPremeet({ premeet: { words: [{ word: 'Cone', layer: 'story', page: 2, clips: ['word/cone', 'word/cone@b'] }, { word: 'read', layer: 'x', page: 0, read_as: '/riːd/' }, { nope: 1 }], names: ['Gappu', ''] } })
    expect(p.words).toEqual([{ word: 'cone', layer: 'story', page: 2, clips: ['word/cone', 'word/cone@b'] }, { word: 'read', layer: 'story', page: 1, read_as: '/riːd/' }])
    expect(p.names).toEqual(['Gappu'])
  })

  for (const name of NAMES) {
    describe(name, () => {
      const f = load(name)
      const g = f.elements.guide!
      const loop = g.loop!

      it('꾸러미·고리 계약', () => {
        expect(f.elements.schema).toBe(BUNDLE_SCHEMA)
        expect(CHECK_METHODS).toContain(loop.check.method)
        expect(LOOP_RULES[loop.kind].methods).toContain(loop.check.method)
        expect(loop.estimate_scored).toBe(false)
        expect(loopCoherence(g)).toEqual([])
        expect(bundleRelease(f.elements)).toBe('prod')
        // AI 확정 주석은 운영 관문이 거부한다 — 정답↔주석 대조만 사람 확정으로 바꿔 본다.
        expect(checkAnswerAgainstNotes(loop, g.page_notes)).toBe('page_notes.ai_confirmed_only')
        expect(checkAnswerAgainstNotes(loop, { ...g.page_notes!, confirmed_kind: 'human' })).toBeNull()
      })

      it('정답을 판정 함수에 넣으면 ok', () => {
        const items = g.page_notes!.items
        const a = loop.check.answer
        const v = loop.check.method === 'tap_count' ? judgeTapCount(a, items.map((_, i) => i))
          : loop.check.method === 'drag_group' ? judgeDragGroup(items, a, dragGroupTargets(items, a))
          : judgePick(a, String(a))
        expect(v.ok).toBe(true)
      })

      it('소리 id 는 guide/<bookId>-<순간> 이고 wav 가 실재', () => {
        const ids = Object.values(g.voice ?? {})
        expect(ids.length).toBeGreaterThan(0)
        for (const id of ids) {
          expect(id.startsWith(`guide/${f.bookId}-`)).toBe(true)
          expect(fs.existsSync(path.join(PUBLIC, 'kids/media/voice-g1', `${id}.wav`))).toBe(true)
        }
      })

      it('수업안·교사용 칸이 없다', () => {
        expect(JSON.stringify(f)).not.toMatch(/lesson|teacher/i)
      })
    })
  }
})
