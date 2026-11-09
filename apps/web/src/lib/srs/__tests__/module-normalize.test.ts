// apps/web/src/lib/srs/__tests__/module-normalize.test.ts
//
// SRS 큐 생산자가 보내는 module 값이 전부 ModuleId 로 풀리는가 — 풀리지 않으면 flush 가 그 평가를 건너뛴다(unknownModule).
// 생산자: FlashcardSession(result.log.module='flashcard') · SpellForge · PairFlipGameScreen · WordVault StudyMode · dictation/persist.
import { describe, expect, it } from 'vitest'
import { MODULE_IDS, normalizeModule } from '../types'

describe('normalizeModule', () => {
  it('실제 생산자 값은 그대로 ModuleId', () => {
    for (const m of ['flashcard', 'spellforge', 'pairflip', 'wordvault', 'dictation']) expect(normalizeModule(m)).toBe(m)
  })
  it('모든 MODULE_IDS 는 자기 자신', () => {
    for (const m of MODULE_IDS) expect(normalizeModule(m)).toBe(m)
  })
  it('예전 enum 이름 pirate_quest 는 pirate-quest', () => {
    expect(normalizeModule('pirate_quest')).toBe('pirate-quest')
  })
  it('모르는 값 · 문자열 아님 · 프로토타입 키는 null', () => {
    for (const v of ['not-a-module', 'library', '', 'toString', '__proto__', null, undefined, 3]) expect(normalizeModule(v)).toBeNull()
  })
})
