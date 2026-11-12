// scripts/db/csat-source-input-hash/verify.test.mjs
// PGlite 격리 검증 — 20261112130000_csat_source_eligibility_content_hash.sql
// 성질: ① 태그만 바뀐 UPDATE 는 적격 유지 ② 본문·판정 입력 변경은 부적격 ③ 지문 없는(백필 밖) 행은 예전 timestamp 규칙 그대로
//       ④ 백필은 신선한 행만 ⑤ 작성자가 보낸 지문은 서버 값으로 덮인다 ⑥ 함수 EXECUTE 는 service_role 만.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { before, describe, it } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HERE, '../../..')
const webRequire = createRequire(path.join(REPO, 'apps/web/package.json'))
const { PGlite } = await import(pathToFileURL(webRequire.resolve('@electric-sql/pglite')).href)
const MIGRATION = fs.readFileSync(path.join(REPO, 'supabase/migrations/20261112130000_csat_source_eligibility_content_hash.sql'), 'utf8')

const FRESH = '11111111-1111-1111-1111-111111111111'   // 신선 → 백필됨
const STALE = '22222222-2222-2222-2222-222222222222'   // 이미 낡음 → 백필 안 됨
const BLOCK = '33333333-3333-3333-3333-333333333333'   // 신선하지만 차단 있음

const BASE = `
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
CREATE TABLE public.library_articles (
  id uuid PRIMARY KEY, title text, status text, content text, content_hash text, category_tags text[],
  article_v_level smallint, word_count integer, register text, cefr_level text, syntax_score jsonb,
  display_only boolean, license_class text, copyright_safe_in_kr boolean, csat_fit jsonb,
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp());
CREATE FUNCTION public.set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at := clock_timestamp(); RETURN NEW; END $$;
CREATE TRIGGER trg_la_set_updated_at BEFORE UPDATE ON public.library_articles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TABLE public.csat_dcp_items (id uuid, kind text, ref_id uuid);
CREATE TABLE public.csat_source_eligibility (
  article_id uuid PRIMARY KEY REFERENCES public.library_articles(id), source text, source_updated_at timestamptz NOT NULL,
  policy_version int NOT NULL, input jsonb, result jsonb NOT NULL, measured_at timestamptz NOT NULL DEFAULT now());
CREATE FUNCTION public.enforce_source_eligibility_freshness() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE current_revision timestamptz;
BEGIN
  SELECT updated_at INTO current_revision FROM public.library_articles WHERE id = NEW.article_id FOR SHARE;
  IF NOT FOUND OR NEW.source_updated_at IS DISTINCT FROM current_revision THEN
    RAISE EXCEPTION 'Source revision changed; regenerate eligibility projection' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $f$;
CREATE TRIGGER source_eligibility_freshness BEFORE INSERT OR UPDATE ON public.csat_source_eligibility FOR EACH ROW EXECUTE FUNCTION public.enforce_source_eligibility_freshness();
CREATE FUNCTION public.csat_source_is_gradeable(p_article_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  SELECT EXISTS (SELECT 1 FROM public.csat_source_eligibility e JOIN public.library_articles a ON a.id = e.article_id
    WHERE e.article_id = p_article_id AND e.policy_version = 4 AND e.source_updated_at = a.updated_at
      AND a.status IN ('ready','published')
      AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements_text(e.result->'blockers') AS b(code) WHERE b.code <> 'cefr_above_band'));
$f$;
CREATE FUNCTION public.csat_source_is_eligible(p_article_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$ SELECT false $f$;
REVOKE ALL ON FUNCTION public.csat_source_is_gradeable(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.csat_source_is_eligible(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.csat_source_is_gradeable(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.csat_source_is_eligible(uuid) TO service_role;
`

async function judge(db, id, blockers = []) {
  await db.query(`INSERT INTO public.csat_source_eligibility(article_id, source, source_updated_at, policy_version, input, result)
    SELECT id, 'voa', updated_at, 4, '{}'::jsonb, jsonb_build_object('grade','usable','blockers',$2::jsonb) FROM public.library_articles WHERE id = $1
    ON CONFLICT (article_id) DO UPDATE SET source_updated_at = EXCLUDED.source_updated_at, result = EXCLUDED.result, measured_at = now()`, [id, JSON.stringify(blockers)])
}
const gradeable = async (db, id) => (await db.query('SELECT public.csat_source_is_gradeable($1) AS g', [id])).rows[0].g
const eligible = async (db, id) => (await db.query('SELECT public.csat_source_is_eligible($1) AS g', [id])).rows[0].g
const hashOf = async (db, id) => (await db.query('SELECT source_input_hash h FROM public.csat_source_eligibility WHERE article_id = $1', [id])).rows[0].h

describe('csat_source_eligibility 판정 입력 지문', () => {
  let db
  before(async () => {
    db = new PGlite()
    await db.exec(BASE)
    for (const id of [FRESH, STALE, BLOCK]) {
      await db.query(`INSERT INTO public.library_articles(id,title,status,content,category_tags,cefr_level,word_count,csat_fit)
        VALUES ($1,'A garden','published','Body text.','{a}','B1',150,'{"gate":{"verdict":"use"},"make":{"sents":3}}')`, [id])
    }
    await judge(db, FRESH); await judge(db, STALE); await judge(db, BLOCK, ['license_unknown'])
    await db.query(`UPDATE public.library_articles SET category_tags='{b}' WHERE id=$1`, [STALE])  // 마이그레이션 전에 낡음
    assert.equal(await gradeable(db, FRESH), true)
    assert.equal(await gradeable(db, STALE), false)
    await db.exec(MIGRATION)
  })

  it('백필은 신선한 행만 채운다 — 낡은 행을 되살리지 않는다', async () => {
    assert.match(await hashOf(db, FRESH), /^[0-9a-f]{64}$/)
    assert.match(await hashOf(db, BLOCK), /^[0-9a-f]{64}$/)
    assert.equal(await hashOf(db, STALE), null)
    assert.equal(await gradeable(db, STALE), false)
    assert.equal(await gradeable(db, BLOCK), false)
  })
  it('태그만 바뀐 UPDATE(updated_at 상승)는 적격을 유지한다', async () => {
    assert.equal(await gradeable(db, FRESH), true)
    assert.equal(await eligible(db, FRESH), true)
    await db.query(`UPDATE public.library_articles SET category_tags='{c}', content_hash='x', csat_fit = csat_fit || '{"make":{"sents":4}}'::jsonb WHERE id=$1`, [FRESH])
    // make.sents·content_hash·category_tags 는 판정 입력이 아니다(make 중 windows 만 입력)
    assert.equal(await gradeable(db, FRESH), true)
    assert.equal(await eligible(db, FRESH), true)
  })
  it('본문이 바뀌면 부적격이 된다', async () => {
    await db.query(`UPDATE public.library_articles SET content='Changed body.' WHERE id=$1`, [FRESH])
    assert.equal(await gradeable(db, FRESH), false)
    assert.equal(await eligible(db, FRESH), false)
  })
  it('재판정하면 새 지문으로 다시 적격, 비내용 판정 입력(cefr·gate) 변경은 부적격', async () => {
    await judge(db, FRESH)
    assert.equal(await gradeable(db, FRESH), true)
    await db.query(`UPDATE public.library_articles SET cefr_level='C1' WHERE id=$1`, [FRESH])
    assert.equal(await gradeable(db, FRESH), false)
    await judge(db, FRESH)
    await db.query(`UPDATE public.library_articles SET csat_fit = jsonb_set(csat_fit,'{gate,verdict}','"reject"') WHERE id=$1`, [FRESH])
    assert.equal(await gradeable(db, FRESH), false)
  })
  it('지문 없는 옛 행은 timestamp 규칙 그대로(신선=적격, 갱신=부적격)', async () => {
    await judge(db, STALE)
    await db.query(`ALTER TABLE public.csat_source_eligibility DISABLE TRIGGER source_eligibility_freshness`)
    await db.query(`UPDATE public.csat_source_eligibility SET source_input_hash = NULL WHERE article_id=$1`, [STALE])
    await db.query(`ALTER TABLE public.csat_source_eligibility ENABLE TRIGGER source_eligibility_freshness`)
    assert.equal(await gradeable(db, STALE), true)
    await db.query(`UPDATE public.library_articles SET category_tags='{z}' WHERE id=$1`, [STALE])
    assert.equal(await gradeable(db, STALE), false)
  })
  it('작성자가 보낸 지문은 서버 계산값으로 덮이고, 낡은 revision 쓰기는 거부된다', async () => {
    await judge(db, STALE)
    const real = await hashOf(db, STALE)
    await db.query(`UPDATE public.csat_source_eligibility SET source_input_hash='forged', measured_at=now() WHERE article_id=$1`, [STALE])
    assert.equal(await hashOf(db, STALE), real)
    await assert.rejects(db.query(`UPDATE public.csat_source_eligibility SET source_updated_at='2000-01-01' WHERE article_id=$1`, [STALE]), /Source revision changed/)
  })
  it('EXECUTE 는 service_role 만(anon·authenticated 없음)', async () => {
    const r = await db.query(`SELECT p.proname, has_function_privilege('authenticated', p.oid, 'EXECUTE') au, has_function_privilege('anon', p.oid, 'EXECUTE') an,
      has_function_privilege('service_role', p.oid, 'EXECUTE') sr, p.prosecdef FROM pg_proc p
      WHERE p.proname IN ('csat_source_is_gradeable','csat_source_is_eligible','csat_source_input_fingerprint') ORDER BY 1`)
    for (const row of r.rows) {
      assert.equal(row.au, false, row.proname); assert.equal(row.an, false, row.proname); assert.equal(row.sr, true, row.proname)
    }
    assert.deepEqual(r.rows.map(x => x.prosecdef), [false, true, true])
  })
})
