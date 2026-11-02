// apps/web/src/test-fixtures/core-learning/__tests__/fixtures.test.ts
// T-0505 — 합성 고정값이 실제 정의(SQL 마이그레이션 · 앱 계약 · 읽기 목표 형식)와 같은 모양인지 스스로 확인한다.
// DB · 네트워크 없음. 실제 앱 검증 함수(keepCentralMeaningRows · readCentralMeaningChoice · isRevision · parseLoad)를 그대로 쓴다.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { keepCentralMeaningRows, readCentralMeaningChoice } from '@/lib/learner/article-practice-contract'
import { isRevision, parseLoad } from '@/lib/learner/reading-goals/validation'

import {
  ARTICLE_ROWS,
  CENTRAL_MEANING_ROWS,
  CHOICE_PAIRS,
  FOREIGN_GOAL_LOAD,
  GOAL_REVISIONS,
  GOAL_SELECTION_EXPECTED,
  GRADE_CORRECT,
  GRADE_CORRECT_PARTIAL,
  GRADE_WRONG,
  INVALID_SUBMITTED_CHOICES,
  OWN_GOAL_LOAD,
  OWNER_ID,
  SOURCES,
  SUBMISSIONS,
} from '..'

const REPO = join(__dirname, '../../../../../..')
const lines = (file: string) => readFileSync(join(REPO, file), 'utf8').replace(/\r\n/g, '\n').split('\n')
const sql = (file: string) => readFileSync(join(REPO, file), 'utf8').replace(/\r\n/g, '\n')

describe('출처 인용 — 가리킨 파일 · 줄에 그 정의가 지금도 있다', () => {
  it.each(Object.entries(SOURCES))('%s', (_name, s) => {
    expect(lines(s.file)[s.line - 1]?.trim().startsWith(s.text)).toBe(true)
  })
})

describe('채점 응답 — grade_dcp_item 반환 모양', () => {
  const src = sql(SOURCES.gradeReturn.file)
  const ret = src.slice(src.indexOf(SOURCES.gradeReturn.text), src.indexOf('ELSE it.answer_key END);') + 30)
  const correctKeys = [...ret.matchAll(/'(\w+)',\s+it\.answer_key->>'(\w+)'/g)].map((m) => m[1])

  it('최상위 키는 correct · attempt_id · answer_key 셋', () => {
    expect([...ret.matchAll(/'(correct|attempt_id|answer_key)'/g)].map((m) => m[1])).toEqual(['correct', 'attempt_id', 'answer_key'])
    for (const g of [GRADE_CORRECT, GRADE_CORRECT_PARTIAL, GRADE_WRONG]) expect(Object.keys(g).sort()).toEqual(['answer_key', 'attempt_id', 'correct'])
  })

  it('정답 answer_key 는 SQL 이 싣는 해설 필드만 · answer 번호 없음', () => {
    expect(correctKeys).toEqual(['explanation_ko', 'explanation_writer', 'rationale_ko'])
    expect(Object.keys(GRADE_CORRECT.answer_key).sort()).toEqual([...correctKeys].sort())
    expect('answer' in GRADE_CORRECT.answer_key).toBe(false)
    expect(ret).toContain('jsonb_strip_nulls')
    expect(Object.keys(GRADE_CORRECT_PARTIAL.answer_key).every((k) => correctKeys.includes(k))).toBe(true)
  })

  it('오답 answer_key 는 전체(answer 1..5 포함)', () => {
    expect(ret).toContain('ELSE it.answer_key END')
    expect(GRADE_WRONG.answer_key.answer).toBeGreaterThanOrEqual(1)
    expect(GRADE_WRONG.answer_key.answer).toBeLessThanOrEqual(5)
    expect(GRADE_WRONG.correct).toBe(false)
  })

  it('제출 쌍 — 정답 제출 번호는 오답 응답이 밝힌 answer 와 같고, 오답 제출은 다르다', () => {
    expect(SUBMISSIONS.correct.choice).toBe(GRADE_WRONG.answer_key.answer)
    expect(SUBMISSIONS.wrong.choice).not.toBe(GRADE_WRONG.answer_key.answer)
    expect(SUBMISSIONS.correct.itemId).toBe(SUBMISSIONS.wrong.itemId)
    expect(GRADE_CORRECT.attempt_id).not.toBe(GRADE_WRONG.attempt_id)
  })
})

describe('기사 제시 — article_practice_items payload · 앱 화면 행', () => {
  it('getter 는 passage · stem_ko · choices · choice_language 만 싣는다 — 고정값도 그 키만', () => {
    const src = sql(SOURCES.articleGetterPayload.file)
    const start = src.indexOf("'passage', d.payload->'passage'")
    const getter = src.slice(start, src.indexOf('FROM reviewed r', start))
    const keys = [...getter.matchAll(/'(\w+)', d\.payload->'\w+'/g)].map((m) => m[1])
    expect(keys).toEqual(['passage', 'stem_ko', 'choices', 'choice_language'])
    for (const r of ARTICLE_ROWS) expect(Object.keys(r.payload).every((k) => keys.includes(k))).toBe(true)
  })

  it('네 유형 각 1행 · 실제 keepCentralMeaningRows 를 그대로 통과(=CENTRAL_MEANING_ROWS)', () => {
    expect(ARTICLE_ROWS.map((r) => r.type)).toEqual(['title', 'topic', 'blank', 'content_match'])
    expect(keepCentralMeaningRows(ARTICLE_ROWS)).toEqual(CENTRAL_MEANING_ROWS)
  })
})

describe('선택 번호 1..5 ↔ 0-based', () => {
  it('SQL 두 곳 모두 1..5 만 받는다', () => {
    expect(SOURCES.gradeChoiceDomain.text).toContain("'^[1-5]$'")
    expect(SOURCES.submitChoiceDomain.text).toContain('p_choice < 1 OR p_choice > 5')
  })
  it('쌍은 다섯 개 · 제출 쪽은 앱 검증 통과 · 0-based 는 choices 색인으로 같은 선택지를 가리킨다', () => {
    expect(CHOICE_PAIRS).toHaveLength(5)
    const choices = ARTICLE_ROWS[1].payload.choices
    for (const [submitted, zero] of CHOICE_PAIRS) {
      expect(readCentralMeaningChoice(submitted)).toBe(submitted)
      expect(zero).toBe(submitted - 1)
      expect(choices[zero]).toBe(choices[submitted - 1])
    }
  })
  it('범위 밖 · 0-based 0 을 그대로 보낸 실수는 앱 검증이 거부한다', () => {
    for (const v of INVALID_SUBMITTED_CHOICES) expect(readCentralMeaningChoice(v)).toBeNull()
  })
})

describe('읽기 목표 개정 C-RD1 v1', () => {
  it('다섯 상태 모두 실제 isRevision 을 통과', () => {
    for (const r of Object.values(GOAL_REVISIONS)) expect(isRevision(r)).toBe(true)
  })
  it('본인 load 는 실제 parseLoad 를 통과 · 다른 주인 load 는 owner_mismatch', () => {
    expect(parseLoad(OWN_GOAL_LOAD, OWNER_ID)).toEqual(OWN_GOAL_LOAD)
    expect(parseLoad(FOREIGN_GOAL_LOAD, OWNER_ID)).toBe('owner_mismatch')
  })
  it('선택 기대값 — 본인 최신 · active 인 것만 고를 수 있다', () => {
    const own = OWN_GOAL_LOAD.state === 'own' ? OWN_GOAL_LOAD.goals : []
    for (const e of GOAL_SELECTION_EXPECTED) {
      const latest = own.find((g) => g.goalId === e.goalId)
      const selectable = !!latest && latest.revision === e.revision && latest.lifecycle === 'active'
      expect([e.name, selectable]).toEqual([e.name, e.selectable])
    }
  })
  it('stale 과 revised 는 같은 목표의 다른 개정, history 는 끊김 없이 이어진다', () => {
    expect(GOAL_REVISIONS.stale.goalId).toBe(GOAL_REVISIONS.revised.goalId)
    const hist = OWN_GOAL_LOAD.state === 'own' ? OWN_GOAL_LOAD.history.filter((h) => h.goalId === GOAL_REVISIONS.revised.goalId) : []
    expect(hist.map((h) => [h.revision, h.previousRevision, h.lifecycle])).toEqual([[1, null, 'active'], [2, 1, 'paused'], [3, 2, 'active']])
  })
})
