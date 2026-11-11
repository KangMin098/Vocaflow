// apps/web/src/lib/csat/authored/__tests__/j07-c-bundle.test.ts
// J07 C 묶음 인자 — DB 해시 규약(jsonb::text) 재현을 실제 Postgres(PGlite)와 대조하고, 단계별 행 상한 · 인자 모양을 고정한다.
import { describe, expect, it } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { R5_AUTHORED_SET, registrationArgs } from '@/lib/knowledge/authored/authored-items'
import {
  J07_SCOPE, J07_SET_REVISION, STAGE_CAPS, pgGoldHash, pgJsonbText, pgRevision, scopeItems, stageCalls,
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
