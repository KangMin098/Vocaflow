// apps/web/src/lib/library/__tests__/wordset-republish-20261112.pglite.test.ts
// @vitest-environment node
// R0 Cycle 7 — docs/final/review/wordset-republish-20261112.sql 배치와 컴포저(themed) SQL 생성기를
// PGlite(dev DB 아님) 픽스처에서 증명한다.
//   새 행 run_ref·parent_version_id · 옛 행 비공개+superseded · 구독 set_id 이전(삭제·중복 없음, 충돌 보고) ·
//   재생산 불가 지문 비공개(c7_unpublish) · 빈 선택/게이트 FAIL 도서 skip · 재실행 멱등 · 롤백(구독 원위치, 삭제 0).
//   트리거는 실제 마이그레이션(20261112160000_review_fixes.sql F3)의 본문을 그대로 쓴다.
import fs from 'node:fs'
import path from 'node:path'

import { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'

import { themedRepublishSql, type RepublishOptions } from '@/lib/vcb/compose/republish-sql'

const ROOT = path.resolve(process.cwd(), '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const SQL = read('docs/final/review/wordset-republish-20261112.sql')
const FIX = read('supabase/migrations/20261112160000_review_fixes.sql')

function block(name: string): string {
  const s = SQL.indexOf(`-- @@BEGIN ${name}`)
  const e = SQL.indexOf(`-- @@END ${name}`)
  if (s < 0 || e < 0) throw new Error(`block not found: ${name}`)
  return SQL.slice(s, e)
}
const TRIGGERS = FIX.slice(FIX.indexOf('-- ── F3.'), FIX.indexOf('-- ── F5 · F8.'))
const HELPERS = block('helpers')
const BOOK_BATCH = HELPERS + block('book_batch')
const ARTICLE_BATCH = HELPERS + block('article_batch')

const B_OK = '00000000-0000-4000-8000-0000000000b1'
const B_GATE = '00000000-0000-4000-8000-0000000000b2'
const A_OK = '00000000-0000-4000-8000-0000000000a1'
const A_ARCH = '00000000-0000-4000-8000-0000000000a2'
const U1 = '11111111-1111-4111-8111-111111111111'
const U2 = '22222222-2222-4222-8222-222222222222'
const OLD_CH1 = '10000000-0000-4000-8000-000000000001'
const OLD_ART = '20000000-0000-4000-8000-000000000001'
const OLD_ARCH = '20000000-0000-4000-8000-000000000002'
const OLD_THEMED = '30000000-0000-4000-8000-000000000001'
const MARK = `'{"lineage":{"source_run_id_status":"underivable","underivable_marked":"20261112"}}'::jsonb`

async function boot(): Promise<PGlite> {
  const db = new PGlite()
  await db.exec(`
    create table library_books (id uuid primary key, title text, source text, source_id text, source_url text,
      license text, status text, source_fetched_at timestamptz, book_v_level smallint, cefr_level text, curation_metadata jsonb);
    create table library_articles (id uuid primary key, title text, cefr_level text, source text, source_id text,
      source_url text, license text, license_class text, content_hash text, status text);
    create table library_article_vocabularies (library_article_id uuid);
    create table shared_dictionary (word text primary key, ipa text);
    create table shared_word_sets (id uuid primary key default gen_random_uuid(), title text not null default 't',
      description text, category text not null default 'themed', subcategory text, cefr_level text, word_count int default 0,
      is_published boolean default false, cover_emoji text, source_run_id bigint, version int not null default 1,
      source_attributions jsonb default '[]'::jsonb, slug text not null default gen_random_uuid()::text,
      auto_curated boolean not null default false, curation_query jsonb, subscriber_count int not null default 0,
      brand_fingerprint text, ladder_step smallint, additional_category_ids text[] not null default '{}',
      parent_version_id uuid references shared_word_sets(id) on delete set null);
    create unique index idx_shared_word_sets_slug_version on shared_word_sets (slug, version);
    create table shared_words (id uuid primary key default gen_random_uuid(),
      set_id uuid not null references shared_word_sets(id) on delete cascade, word text not null, lemma text,
      meaning_ko text not null default '', cefr_level text, v_level smallint, sort_order int default 0,
      library_book_vocabulary_id uuid, source_sentence text, part_of_speech text, example_en text, ipa text,
      pronunciation text, synonyms text[] default '{}', antonyms text[] default '{}', collocations text[] default '{}',
      korean_learner_note text, chapter smallint);
    create table user_word_set_subscriptions (user_id uuid, set_id uuid references shared_word_sets(id) on delete cascade,
      subscribed_at timestamptz default now(), subscription_source text, primary key (user_id, set_id));
    create function tg_count() returns trigger language plpgsql as $f$ begin
      if tg_op = 'INSERT' then update shared_word_sets set subscriber_count = subscriber_count + 1 where id = new.set_id;
      else update shared_word_sets set subscriber_count = greatest(0, subscriber_count - 1) where id = old.set_id; end if;
      return null; end $f$;
    create trigger trg_maintain_set_subscriber_count after insert or delete on user_word_set_subscriptions
      for each row execute function tg_count();
    create table gate_fail (id uuid primary key);
    create function content_gate_publishable(p_scope text, p_id uuid) returns boolean language sql
      as $$ select not exists (select 1 from gate_fail where id = p_id) $$;
    -- 챕터 1·2 만 선택(챕터 3 = 빈 선택)
    create function select_book_chapter_vocab(p uuid) returns table(chapter_idx int, word text, lemma text, meaning_ko text,
      cefr_level text, v_level smallint, sort_order int, library_book_vocabulary_id uuid, first_sentence text, pos text, example_en text)
      language sql as $$ select c, 'w'||c||'_'||k, 'w'||c||'_'||k, '뜻', 'B1', 5::smallint, k, null::uuid, 's', 'noun', 'e'
        from generate_series(1,2) c, generate_series(1,3) k $$;
    create function select_article_vocab(p uuid) returns table(word text, lemma text, meaning_ko text, cefr_level text,
      sort_order int, first_sentence text, pos text, example_en text)
      language sql as $$ select 'a'||k, 'a'||k, '뜻', 'B1', k, 's', 'noun', 'e' from generate_series(1,50) k $$;
    insert into shared_dictionary values ('w1_1', '/w/');
  `)
  await db.exec(TRIGGERS)
  await db.exec(`
    insert into gate_fail values ('${B_GATE}'), ('${A_ARCH}');
    insert into library_books (id, title, source, source_id, source_url, license, status, book_v_level, cefr_level, source_fetched_at) values
      ('${B_OK}', 'Book', 'gutenberg', '11', 'https://x/11', 'PD-US', 'published', 5, 'B1', now()),
      ('${B_GATE}', 'Gated', 'gutenberg', '12', 'https://x/12', 'PD-US', 'published', 5, 'B1', now());
    insert into library_articles values
      ('${A_OK}', 'Art', 'B1', 'voa', 'v1', 'https://v/1', 'PD-US', 'pd', 'h1', 'published'),
      ('${A_ARCH}', 'Arch', 'B1', 'voa', 'v2', 'https://v/2', 'PD-US', 'pd', 'h2', 'archived');
    insert into library_article_vocabularies values ('${A_OK}');
  `)
  // 2026-11-12 표식 기존 공개 행(라이브 상태) — 표식 키는 트리거가 새로 못 붙이므로 픽스처 적재 동안만 트리거를 끈다.
  await db.exec(`
    alter table shared_word_sets disable trigger trg_sws_lineage_forward_required;
    insert into shared_word_sets (id, title, category, is_published, slug, version, word_count, curation_query) values
      ('${OLD_CH1}', 'Book — Ch.1', 'library_book', true, 'book-${B_OK}-ch-1', 3, 9,
        ${MARK} || '{"book_id":"${B_OK}","chapter_idx":1,"cap":null}'),
      ('10000000-0000-4000-8000-000000000002', 'Book — Ch.2', 'library_book', true, 'book-${B_OK}-ch-2', 3, 9,
        ${MARK} || '{"book_id":"${B_OK}","chapter_idx":2,"cap":2}'),
      ('10000000-0000-4000-8000-000000000003', 'Book — Ch.3', 'library_book', true, 'book-${B_OK}-ch-3', 3, 9,
        ${MARK} || '{"book_id":"${B_OK}","chapter_idx":3,"cap":null}'),
      ('10000000-0000-4000-8000-000000000004', 'Gated — Ch.1', 'library_book', true, 'book-${B_GATE}-ch-1', 3, 9,
        ${MARK} || '{"book_id":"${B_GATE}","chapter_idx":1,"cap":null}'),
      ('${OLD_ART}', 'Art', 'library_article', true, 'article-${A_OK}', 1, 40,
        ${MARK} || '{"article_id":"${A_OK}","cap":null}'),
      ('${OLD_ARCH}', 'Arch', 'library_article', true, 'article-${A_ARCH}', 1, 40,
        ${MARK} || '{"article_id":"${A_ARCH}","cap":40}'),
      ('${OLD_THEMED}', 'Themed', 'themed', true, 'cat-x', 1, 5, ${MARK} || '{"blueprint":"unlock"}');
    alter table shared_word_sets enable trigger trg_sws_lineage_forward_required;
    insert into shared_words (set_id, word) values ('${OLD_CH1}', 'old'), ('${OLD_THEMED}', 'oldthemed');
    insert into user_word_set_subscriptions (user_id, set_id, subscription_source) values
      ('${U1}', '${OLD_CH1}', 'manual_choice'), ('${U2}', '${OLD_CH1}', 'book_recommendation'),
      ('${U1}', '${OLD_ART}', 'manual_choice'), ('${U1}', '${OLD_ARCH}', 'manual_choice'),
      ('${U2}', '${OLD_THEMED}', 'manual_choice');
  `)
  return db
}

const rows = async <T,>(db: PGlite, q: string) => (await db.query<T>(q)).rows
const one = async <T,>(db: PGlite, q: string) => (await rows<T>(db, q))[0]
const count = async (db: PGlite, q: string) => (await one<{ n: number }>(db, `select count(*)::int n from (${q}) x`)).n
const snapshot = (db: PGlite) =>
  rows(db, `select id, is_published, curation_query, word_count, version, slug, subscriber_count from shared_word_sets order by slug, version`)
const subs = (db: PGlite) =>
  rows<{ user_id: string; set_id: string; subscription_source: string }>(db,
    `select user_id, set_id, subscription_source from user_word_set_subscriptions order by user_id, set_id`)
const newIdOf = async (db: PGlite, oldId: string) =>
  (await one<{ id: string }>(db, `select id from shared_word_sets where curation_query->>'republish_of' = '${oldId}' and is_published`)).id
// 픽스처의 subscriber_count 는 트리거가 넣은 값 — 이후 변경을 그 기준으로 본다.
const subCount = async (db: PGlite, id: string) =>
  (await one<{ n: number }>(db, `select subscriber_count n from shared_word_sets where id = '${id}'`)).n

function themedSql(nextVersion = 2, opts?: RepublishOptions): string {
  return themedRepublishSql(
    [{
      oldId: OLD_THEMED,
      slug: 'cat-x',
      nextVersion,
      row: {
        slug: 'cat-x', title: 'Themed', description: 'd', category: 'themed', subcategory: 'unique', cefr_level: 'B1',
        cover_emoji: '🔓', auto_curated: true, is_published: false, word_count: 0, version: nextVersion,
        brand_fingerprint: 'fp', ladder_step: 3,
        curation_query: { blueprint: 'unlock', generated_by: 'lib/vcb/compose/publish.ts',
          lineage: { run_ref: `compose:cat-x:v${nextVersion}:2026-11-12T00:00:00.000Z`, producer: 'lib/vcb/compose/publish.ts', recorded_at: '2026-11-12T00:00:00.000Z' } },
      },
      words: [
        { set_id: 'x', word: "it's", meaning_ko: '뜻 $c7t$ $r0$', example_en: null, pronunciation: '/i/', part_of_speech: 'noun',
          cefr_level: 'B1', sort_order: 1, ipa: '/i/', synonyms: ['a', 'b'], antonyms: null, collocations: null,
          korean_learner_note: null, v_level: 3, source_sentence: null, chapter: null },
        { set_id: 'x', word: 'new', meaning_ko: '새', example_en: 'e', pronunciation: null, part_of_speech: null,
          cefr_level: null, sort_order: 2, ipa: null, synonyms: null, antonyms: null, collocations: null,
          korean_learner_note: 'n', v_level: null, source_sentence: 's', chapter: 1 },
      ],
    }],
    HELPERS,
    '-- test header',
    () => opts ?? {},
  )
}

describe('wordset-republish-20261112', () => {
  let db: PGlite
  beforeEach(async () => {
    db = await boot()
  })

  it('표식 없는 새 공개 INSERT 는 트리거가 막는다(전제)', async () => {
    await expect(db.exec(`insert into shared_word_sets (slug, is_published) values ('bad', true)`)).rejects.toThrow(/계보 run 참조 없음/)
  })

  it('배치: 새 버전 run_ref·출처·parent · 옛 행 비공개+superseded · 도서 빈 선택/게이트 skip · 지문 재생산 불가는 비공개', async () => {
    await db.exec(BOOK_BATCH)
    await db.exec(ARTICLE_BATCH)

    const fresh = await rows<{ slug: string; version: number; word_count: number; cq: Record<string, unknown>; attr: unknown[]; parent: string; published: boolean }>(db, `
      select slug, version, word_count, curation_query cq, source_attributions attr, parent_version_id parent, is_published published
        from shared_word_sets where curation_query->>'republish_marker' = 'c7_republish_20261112' order by slug`)
    expect(fresh.map((r) => [r.slug, r.version, r.word_count])).toEqual([
      [`article-${A_OK}`, 2, 40],
      [`book-${B_OK}-ch-1`, 4, 3],
      [`book-${B_OK}-ch-2`, 4, 2],
    ])
    for (const r of fresh) {
      const lin = r.cq.lineage as Record<string, string>
      expect(r.published).toBe(true)
      expect(lin.run_ref).toMatch(/^publish_(book_word_sets|article_word_set):[0-9a-f-]{36}:tx\d+:\d{4}-/)
      expect(lin.underivable_marked).toBeUndefined()
      expect(r.attr).toHaveLength(1)
      expect(r.parent).toBe(r.cq.republish_of)
    }
    expect((fresh[0].cq as { cap: number }).cap).toBe(40)
    expect((await one<{ ipa: string }>(db, `select ipa from shared_words where word = 'w1_1'`)).ipa).toBe('/w/')

    const old = await rows<{ id: string; is_published: boolean; sup: string | null; skip: string | null; unpub: string | null; um: string }>(db, `
      select id, is_published, curation_query->>'superseded_by' sup, curation_query->'c7_republish_skip'->>'reason' skip,
             curation_query->'c7_unpublish'->>'reason' unpub, curation_query->'lineage'->>'underivable_marked' um
        from shared_word_sets where curation_query->>'republish_marker' is null order by id`)
    expect(old.map((r) => [r.id.slice(0, 2) + r.id.slice(-1), r.is_published, !!r.sup, r.skip, r.unpub, r.um])).toEqual([
      ['101', false, true, null, null, '20261112'],
      ['102', false, true, null, null, '20261112'],
      ['103', true, false, 'empty_selection', null, '20261112'],
      ['104', true, false, 'content_gate_fail', null, '20261112'],
      ['201', false, true, null, null, '20261112'],
      ['202', false, false, null, 'content_gate_fail', '20261112'],
      ['301', true, false, null, null, '20261112'],
    ])
    expect((await one<{ m: string }>(db, `select curation_query->'c7_unpublish'->>'marker' m from shared_word_sets where id = '${OLD_ARCH}'`)).m).toBe('c7_unpublish_20261112')
    // 옛 단어 보존
    expect(await count(db, `select 1 from shared_words where set_id = '${OLD_CH1}'`)).toBe(1)
  })

  it('구독 이전: set_id 만 새 버전으로 · 행 수 동일 · 이전 user_id 기록 · subscriber_count 이동 · 비공개 지문 구독은 그대로', async () => {
    const before = await subs(db)
    await db.exec(BOOK_BATCH)
    await db.exec(ARTICLE_BATCH)
    const after = await subs(db)
    expect(after).toHaveLength(before.length)
    const ch1New = await newIdOf(db, OLD_CH1)
    const artNew = await newIdOf(db, OLD_ART)
    expect(after.filter((s) => s.set_id === ch1New).map((s) => [s.user_id, s.subscription_source])).toEqual([
      [U1, 'manual_choice'], [U2, 'book_recommendation'],
    ])
    expect(after.filter((s) => s.set_id === artNew).map((s) => s.user_id)).toEqual([U1])
    expect(after.filter((s) => s.set_id === OLD_CH1 || s.set_id === OLD_ART)).toHaveLength(0)
    expect(after.filter((s) => s.set_id === OLD_ARCH).map((s) => s.user_id)).toEqual([U1])
    expect((await one<{ m: string[]; c: string[] }>(db,
      `select curation_query->'republish_moved_subs' m, curation_query->'republish_sub_conflicts' c from shared_word_sets where id = '${ch1New}'`))).toEqual({ m: [U1, U2], c: [] })
    expect(await subCount(db, ch1New)).toBe(2)
    expect(await subCount(db, OLD_CH1)).toBe(0)
  })

  it('구독 충돌: 같은 사용자가 새 버전을 이미 구독 중이면 옛 구독 행을 지우지 않고 남기고 충돌로 기록', async () => {
    await db.exec(HELPERS)
    // 수동 재현: 새 버전을 먼저 만들고 U1 이 그것을 구독한 상태에서 supersede
    await db.exec(`
      insert into shared_word_sets (id, slug, version, category, is_published, curation_query)
        values ('99999999-9999-4999-8999-999999999999', 'book-${B_OK}-ch-1', 9, 'library_book', true,
                '{"lineage":{"run_ref":"r"},"republish_marker":"c7_republish_20261112","republish_of":"${OLD_CH1}"}');
      insert into user_word_set_subscriptions (user_id, set_id) values ('${U1}', '99999999-9999-4999-8999-999999999999');
    `)
    const moved = await one<{ n: number }>(db, `select pg_temp.c7_supersede('${OLD_CH1}', '99999999-9999-4999-8999-999999999999') n`)
    expect(moved.n).toBe(1)
    const s = await subs(db)
    expect(s.filter((x) => x.user_id === U1 && x.set_id === OLD_CH1)).toHaveLength(1)
    expect(s.filter((x) => x.user_id === U2 && x.set_id === '99999999-9999-4999-8999-999999999999')).toHaveLength(1)
    expect((await one<{ c: string[] }>(db, `select curation_query->'republish_sub_conflicts' c from shared_word_sets where id = '99999999-9999-4999-8999-999999999999'`)).c).toEqual([U1])
  })

  it('재실행은 멱등(변경 0)', async () => {
    await db.exec(BOOK_BATCH)
    await db.exec(ARTICLE_BATCH)
    await db.exec(themedSql())
    const before = await snapshot(db)
    const s = await subs(db)
    const words = await count(db, `select 1 from shared_words`)
    await db.exec(BOOK_BATCH)
    await db.exec(ARTICLE_BATCH)
    await db.exec(themedSql())
    expect(await snapshot(db)).toEqual(before)
    expect(await subs(db)).toEqual(s)
    expect(await count(db, `select 1 from shared_words`)).toBe(words)
  })

  it('컴포저(themed) SQL: 새 버전 INSERT(배열·따옴표·$ 문자열 보존) + 옛 판 비공개 + 구독 이전 · version 이 바뀌면 중단', async () => {
    await expect(db.exec(themedSql(5))).rejects.toThrow(/version 이 2 로 바뀌었다/)
    await db.exec(themedSql())
    const n = await one<{ id: string; version: number; word_count: number; parent: string; run_ref: string; fp: string; step: number }>(db, `
      select id, version, word_count, parent_version_id parent, curation_query->'lineage'->>'run_ref' run_ref, brand_fingerprint fp, ladder_step step
        from shared_word_sets where slug = 'cat-x' and is_published`)
    expect(n).toMatchObject({ version: 2, word_count: 2, parent: OLD_THEMED, run_ref: 'compose:cat-x:v2:2026-11-12T00:00:00.000Z', fp: 'fp', step: 3 })
    const w = await rows<{ word: string; meaning_ko: string; synonyms: string[] | null; chapter: number | null }>(db,
      `select word, meaning_ko, synonyms, chapter from shared_words where set_id = '${n.id}' order by sort_order`)
    expect(w).toEqual([
      { word: "it's", meaning_ko: '뜻 $c7t$ $r0$', synonyms: ['a', 'b'], chapter: null },
      { word: 'new', meaning_ko: '새', synonyms: null, chapter: 1 },
    ])
    expect((await one<{ p: boolean; sup: string }>(db, `select is_published p, curation_query->>'superseded_by' sup from shared_word_sets where id = '${OLD_THEMED}'`)))
      .toEqual({ p: false, sup: n.id })
    expect((await subs(db)).filter((s) => s.user_id === U2 && s.set_id === n.id)).toHaveLength(1)
  })

  it('권리 재공개 SQL: 비공개+표식 옛 판만 대상 · source_attributions 기록 · 구독 이전 · 공개 중 옛 판은 건너뜀', async () => {
    const opts: RepublishOptions = {
      oldGuard: { key: 'c102_unpublished', value: '20261112:no-rights-record' },
      marker: 'rights_republish_20261112',
      sourceAttributions: [{ title: 'NGSL', license: 'CC BY-SA 4.0', rights_status: 'attribution_required_share_alike' }],
    }
    // 옛 판이 아직 공개 중이면(표식 없음) 아무것도 하지 않는다
    await db.exec(themedSql(2, opts))
    expect(await count(db, `select 1 from shared_word_sets where slug = 'cat-x'`)).toBe(1)
    await db.exec(`update shared_word_sets set is_published = false,
      curation_query = coalesce(curation_query, '{}'::jsonb) || '{"c102_unpublished":"20261112:no-rights-record"}'::jsonb
      where id = '${OLD_THEMED}'`)
    await db.exec(themedSql(2, opts))
    const n = await one<{ id: string; sa: unknown; mk: string }>(db, `select id, source_attributions sa, curation_query->>'republish_marker' mk
      from shared_word_sets where slug = 'cat-x' and is_published`)
    expect(n.mk).toBe('rights_republish_20261112')
    expect(n.sa).toEqual(opts.sourceAttributions)
    expect((await subs(db)).filter((s) => s.user_id === U2 && s.set_id === n.id)).toHaveLength(1)
    // 재실행 멱등
    await db.exec(themedSql(3, opts))
    expect(await count(db, `select 1 from shared_word_sets where slug = 'cat-x'`)).toBe(2)
  })

  it('롤백: 구독 원위치 · 새 버전 비공개 · 옛 세트·비공개 지문 재공개(트리거 통과) · 표식 제거 · 삭제 0', async () => {
    const pre = await rows(db, `select id, is_published, curation_query cq, subscriber_count from shared_word_sets order by id`)
    const preSubs = await subs(db)
    await db.exec(BOOK_BATCH)
    await db.exec(ARTICLE_BATCH)
    await db.exec(themedSql())
    const total = await count(db, `select 1 from shared_word_sets`)
    await db.exec(block('rollback'))
    expect(await count(db, `select 1 from shared_word_sets`)).toBe(total)
    expect(await count(db, `select 1 from shared_word_sets where curation_query->>'republish_marker' is not null and is_published`)).toBe(0)
    expect(await rows(db, `select id, is_published, curation_query cq, subscriber_count from shared_word_sets
                             where curation_query->>'republish_marker' is null order by id`)).toEqual(pre)
    expect(await subs(db)).toEqual(preSubs)
    expect(await count(db, `select 1 from shared_word_sets where curation_query->>'republish_marker' is not null and subscriber_count <> 0`)).toBe(0)
    // 롤백 뒤 재실행해도 다음 버전 번호로 다시 만든다(슬러그 충돌 없음)
    await db.exec(BOOK_BATCH)
    expect((await one<{ v: number }>(db, `select max(version)::int v from shared_word_sets where slug = 'book-${B_OK}-ch-1'`)).v).toBe(5)
  })
})
