// apps/web/src/lib/csat/authored/__tests__/j07-c-bundle.test.ts
// J07 C 묶음 인자 — DB 해시 규약(jsonb::text) 재현을 실제 Postgres(PGlite)와 대조하고, 단계별 행 상한 · 인자 모양을 고정한다.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { R5_AUTHORED_SET, registrationArgs, type AuthoredSet } from '@/lib/knowledge/authored/authored-items'
import {
  J07_SCOPE, J07_SET_REVISION, J07_TARGETS, STAGE_CAPS, j07Target, fqRoleOk, j07QualificationAxes, pgGoldHash, pgJsonbText, pgRevision, releaseBlockers, sameAxes, scopeItems, stageCalls,
  type Axes,
} from '../j07-c-bundle'

describe('j07 c-bundle', () => {
  it('pgJsonbText = Postgres jsonb::text (팩 8문항 body · gold · 특수 문자)', async () => {
    const db = new PGlite()
    const samples: unknown[] = [{ b: 1, aa: [1, 'x"\\\n\t/한'], a: { z: null, y: true } }, { '\u0001k': 'é', 키: 0.5, k: -3 }]
    for (const s of scopeItems(R5_AUTHORED_SET)) samples.push(s.item.body, s.item.gold)
    for (const v of samples) {
      const r = await db.query<{ t: string }>('select ($1::jsonb)::text t', [JSON.stringify(v)])
      expect(pgJsonbText(v)).toBe(r.rows[0].t)
    }
    const it0 = scopeItems(R5_AUTHORED_SET)[2].item
    const h = await db.query<{ rev: string; gh: string }>(
      `select encode(sha256(convert_to($1::jsonb::text || '|' || $2::jsonb::text, 'UTF8')), 'hex') rev, encode(sha256(convert_to($2::jsonb::text, 'UTF8')), 'hex') gh`,
      [JSON.stringify(it0.body), JSON.stringify(it0.gold)])
    expect(pgRevision(it0)).toBe(h.rows[0].rev)
    expect(pgGoldHash(it0)).toBe(h.rows[0].gh)
    await db.close()
  }, 60000)

  it('범위 8문항(교수 2 · 평가 6) · 세트 revision 결속', () => {
    const items = scopeItems(R5_AUTHORED_SET)
    expect(R5_AUTHORED_SET.set).toBe(J07_SET_REVISION)
    expect(items.map((s) => s.item.id)).toEqual([...J07_SCOPE])
    expect(items.filter((s) => s.assess)).toHaveLength(6)
    expect(() => scopeItems({ ...R5_AUTHORED_SET, set: 'r5-central-meaning.v3' })).toThrow()
  })

  it('단계별 행 수 = 상한 · 인자 모양', () => {
    const items = scopeItems(R5_AUTHORED_SET)
    const n = Object.fromEntries((['register', 'human', 'qualify', 'release'] as const).map((s) => [s, stageCalls(s, items).length]))
    expect(n).toEqual({ register: 8, human: 14, qualify: 8, release: 14 })
    for (const s of ['register', 'human', 'qualify', 'release'] as const) expect(n[s]).toBeLessThanOrEqual(STAGE_CAPS[s].cap)
    expect(stageCalls('register', items)[0].args).toEqual(registrationArgs(R5_AUTHORED_SET, items[0].item))
    const human = stageCalls('human', items)
    for (const c of human) {
      expect(c.args.p_attest).toBe('human-reviewed')
      const s = items.find((x) => x.ref === c.ref)!
      expect(c.args.p_revision).toBe(s.revision)
      expect(c.args.p_subject_hash).toBe(c.args.p_kind === 'gold' ? s.goldHash : s.revision)
    }
    const q = stageCalls('qualify', items, { decisions: { [items[2].ref]: { rights: 'r-id', gold: 'g-id' } } })[2].args
    expect(q).toMatchObject({ p_revision: items[2].revision, p_gold_hash: items[2].goldHash, p_annotation_hash: items[2].goldHash, p_method: 'human_review' })
    expect((q.p_evidence_ids as string[]).slice(0, 2)).toEqual(['human_rights:r-id', 'human_gold:g-id'])
    expect((q.p_axes as Record<string, { state: string }>).H.state).toBe('pass')
  })
})

describe('j07 qualify 축 — fq_role_ok 미러', () => {
  const ROLES = ['source_analysis', 'model_explanation', 'guided_practice', 'independent_check', 'transfer', 'delayed_check']
  const STATES = ['pass', 'unknown', 'not_applicable'] as const

  it('fqRoleOk = 마이그레이션의 public.fq_role_ok (역할 6 × D·E·H 조합)', async () => {
    const sql = readFileSync(resolve(__dirname, '../../../../../../../supabase/migrations/20261017200000_factory_i1_db1_supply_foundation.sql'), 'utf8')
    const defs = [...sql.matchAll(/create or replace function public\.fq_role_ok[\s\S]*?\n\$\$;/g)].map((m) => m[0])
    expect(defs.length).toBeGreaterThan(0)
    const db = new PGlite()
    await db.exec(defs[defs.length - 1])            // 마지막 정의 = 적용된 정의
    for (const role of ROLES) for (const d of STATES) for (const e of STATES) for (const h of ['pass', 'unknown'] as const) {
      const axes = { A: { state: 'pass' }, B: { state: 'pass' }, C: { state: 'pass' }, D: { state: d }, E: { state: e }, F: { state: 'pass' }, G: { state: 'not_applicable' }, H: { state: h } }
      const r = await db.query<{ ok: boolean }>('select public.fq_role_ok($1::jsonb, $2) ok', [JSON.stringify(axes), role])
      expect(fqRoleOk(axes, role), `${role} D=${d} E=${e} H=${h}`).toBe(r.rows[0].ok)
    }
    await db.close()
  }, 60000)

  it('2026-11-12 기록 축(teach-1 D=not_applicable)은 release 에서 거부된다 — 원인 재현', () => {
    const recorded = { A: { state: 'pass' }, B: { state: 'pass' }, C: { state: 'pass' }, D: { state: 'not_applicable' }, E: { state: 'not_applicable' }, F: { state: 'pass' }, G: { state: 'not_applicable' }, H: { state: 'pass' } }
    expect(fqRoleOk(recorded, 'model_explanation')).toBe(false)
  })

  const items = scopeItems(R5_AUTHORED_SET)
  const decisions = Object.fromEntries(items.map((s) => [s.ref, { rights: `r-${s.item.id}`, gold: s.assess ? `g-${s.item.id}` : undefined }]))

  it('근거가 모두 있으면 8행 전부 역할 필수 축 pass', () => {
    const teachingFit = Object.fromEntries(items.filter((s) => !s.assess).map((s) => [s.ref, `review:${s.item.id}`]))
    const calls = stageCalls('qualify', items, { decisions, teachingFit })
    expect(releaseBlockers(calls)).toEqual([])
    for (const c of calls) expect(fqRoleOk(c.args.p_axes as Axes, String(c.args.p_role))).toBe(true)
    const teach = calls.find((c) => c.ref === 'authored:r5-cm-teach-1')!
    expect((teach.args.p_evidence_ids as string[])).toContain('teaching_fit:review:r5-cm-teach-1')
    expect((teach.args.p_axes as Axes).E.state).toBe('not_applicable')
  })

  it('교수 적합성 근거가 없으면 교수 2문항은 D unknown 으로 막히고 평가 6문항만 통과', () => {
    const calls = stageCalls('qualify', items, { decisions })
    expect(releaseBlockers(calls)).toEqual([
      { ref: 'authored:r5-cm-teach-1', role: 'model_explanation', missing: ['D'] },
      { ref: 'authored:r5-cm-guided-1', role: 'guided_practice', missing: ['D'] },
    ])
  })

  it('결정 id 가 없으면 E · F 는 pass 가 아니다(역할만으로 pass 금지)', () => {
    const it0 = items.find((s) => s.assess)!.item
    expect(j07QualificationAxes(it0, true, {})).toMatchObject({ E: { state: 'unknown' }, F: { state: 'unknown' }, D: { state: 'not_applicable' } })
    expect(j07QualificationAxes(it0, false, { rights: 'r', gold: 'g' }).H.state).toBe('unknown')
  })

  it('대체 행은 p_supersedes 로 이전 자격 id 를 싣고 · sameAxes 는 키 순서와 무관', () => {
    const ref = 'authored:r5-cm-ind-1'
    const c = stageCalls('qualify', items, { decisions, supersedes: { [ref]: 'old-q' } }).find((x) => x.ref === ref)!
    expect(c.args.p_supersedes).toBe('old-q')
    const axes = c.args.p_axes as Axes
    const reordered = Object.fromEntries(Object.entries(axes).reverse())
    expect(sameAxes(reordered, axes)).toBe(true)
    expect(sameAxes({ ...axes, D: { state: 'pass' } }, axes)).toBe(false)
  })
})

describe('j07 teach-1 v4.3 교체 보충(--set teach1-v4.3)', () => {
  const T = J07_TARGETS['teach1-v4.3']
  const file = readFileSync(resolve(__dirname, '../../../../../../../', T.packPath))
  const set = JSON.parse(file.toString('utf8')) as AuthoredSet
  it('파일 SHA · 세트 revision 결속 · 새 ref(v4.2 teach-1 과 다름) · 본문 문장 · Gold 는 v4.2 와 같다', () => {
    expect(createHash('sha256').update(file).digest('hex')).toBe(T.fileSha256)
    const items = scopeItems(set, T)
    expect(items.map((s) => s.ref)).toEqual(['authored:r5-cm-teach-1-v43'])
    expect(items[0].ref).not.toBe('authored:r5-cm-teach-1')
    const old = R5_AUTHORED_SET.items.find((i) => i.id === 'r5-cm-teach-1')!
    expect(items[0].item.body.sentences).toEqual(old.body.sentences)
    expect(items[0].item.gold).toEqual(old.gold)
    expect(items[0].revision).not.toBe(pgRevision(old))
    expect(() => scopeItems(R5_AUTHORED_SET, T)).toThrow(/세트 revision/)
    expect(() => j07Target('nope')).toThrow()
    expect(j07Target(undefined).id).toBe('v4.2')
  })
  it('register 1 · human 1(rights 만) · qualify 1(D = ai_review 근거 · method 정직) · release public 1', () => {
    const items = scopeItems(set, T)
    expect(stageCalls('register', items, {}, undefined, T).map((c) => c.rpc)).toEqual(['authored_item_register'])
    const reg = stageCalls('register', items, {}, undefined, T)[0].args
    expect(reg.p_ref).toBe('authored:r5-cm-teach-1-v43')
    expect(reg.p_intended_role).toBe('model_explanation')
    const human = stageCalls('human', items, {}, undefined, T)
    expect(human.map((c) => c.key)).toEqual(['rights:authored:r5-cm-teach-1-v43'])
    expect(String(human[0].args.p_evidence_ref)).toContain('j07-teach1-v43-20261112')
    const fit = 'ai_review:docs/final/review/j07-teach1-v43-20261112#codex-review.c1+claude-review.c1'
    const lk = { decisions: { 'authored:r5-cm-teach-1-v43': { rights: 'dec-r' } }, teachingFit: { 'authored:r5-cm-teach-1-v43': fit } }
    const q = stageCalls('qualify', items, lk, undefined, T)
    expect(q).toHaveLength(1)
    expect((q[0].args.p_axes as Axes).D.state).toBe('pass')
    expect(q[0].args.p_method).not.toBe('human_review')
    expect(q[0].args.p_method).toMatch(/ai_teaching_fit_review/)
    expect(q[0].args.p_evidence_ids).toContain(`teaching_fit:${fit}`)
    expect(releaseBlockers(q)).toEqual([])
    // D 근거가 없으면 release 에서 거부될 행 — 쓰기 전에 막힌다
    expect(releaseBlockers(stageCalls('qualify', items, { decisions: lk.decisions }, undefined, T))[0].missing).toEqual(['D'])
    const rel = stageCalls('release', items, { qualifications: { 'authored:r5-cm-teach-1-v43': 'q1' } }, undefined, T)
    expect(rel.map((c) => [c.rpc, c.args.p_scope])).toEqual([['content_release_approve', 'public']])
  })
})
