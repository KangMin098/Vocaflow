// apps/web/src/lib/library/__tests__/wordset-republish-20261112.pglite.test.ts
// @vitest-environment node
// R0 Cycle 7 — docs/final/review/wordset-republish-20261112.sql 배치를 PGlite(dev DB 아님) 픽스처에서 증명한다.
//   새 행 run_ref·parent_version_id · 옛 행 비공개+superseded 표식 · 재실행 멱등 · 빈 선택/게이트 FAIL skip · 롤백(삭제 0).
//   트리거는 실제 마이그레이션(20261112160000_review_fixes.sql F3)의 본문을 그대로 쓴다.
import fs from 'node:fs'
import path from 'node:path'

import { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'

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

const B_OK = '00000000-0000-4000-8000-0000000000b1'
const B_GATE = '00000000-0000-4000-8000-0000000000b2'
const A_OK = '00000000-0000-4000-8000-0000000000a1'
const A_ARCH = '00000000-0000-4000-8000-0000000000a2'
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
      description text, category text not null default 'themed', cefr_level text, word_count int,
      is_published boolean default false, cover_emoji text, source_run_id bigint, version int not null default 1,
      source_attributions jsonb default '[]'::jsonb, slug text not null default gen_random_uuid()::text,
      auto_curated boolean not null default false, curation_query jsonb,
      parent_version_id uuid references shared_word_sets(id) on delete set null);
    create unique index idx_shared_word_sets_slug_version on shared_word_sets (slug, version);
    create table shared_words (set_id uuid references shared_word_sets(id) on delete cascade, word text, lemma text,
      meaning_ko text, cefr_level text, v_level smallint, sort_order int, library_book_vocabulary_id uuid,
      source_sentence text, part_of_speech text, example_en text, ipa text);
    create table user_word_set_subscriptions (user_id uuid, set_id uuid references shared_word_sets(id) on delete cascade);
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
      ('10000000-0000-4000-8000-000000000001', 'Book — Ch.1', 'library_book', true, 'book-${B_OK}-ch-1', 3, 9,
        ${MARK} || '{"book_id":"${B_OK}","chapter_idx":1,"cap":null}'),
      ('10000000-0000-4000-8000-000000000002', 'Book — Ch.2', 'library_book', true, 'book-${B_OK}-ch-2', 3, 9,
        ${MARK} || '{"book_id":"${B_OK}","chapter_idx":2,"cap":2}'),
      ('10000000-0000-4000-8000-000000000003', 'Book — Ch.3', 'library_book', true, 'book-${B_OK}-ch-3', 3, 9,
        ${MARK} || '{"book_id":"${B_OK}","chapter_idx":3,"cap":null}'),
      ('10000000-0000-4000-8000-000000000004', 'Gated — Ch.1', 'library_book', true, 'book-${B_GATE}-ch-1', 3, 9,
        ${MARK} || '{"book_id":"${B_GATE}","chapter_idx":1,"cap":null}'),
      ('20000000-0000-4000-8000-000000000001', 'Art', 'library_article', true, 'article-${A_OK}', 1, 40,
        ${MARK} || '{"article_id":"${A_OK}","cap":null}'),
      ('20000000-0000-4000-8000-000000000002', 'Arch', 'library_article', true, 'article-${A_ARCH}', 1, 40,
        ${MARK} || '{"article_id":"${A_ARCH}","cap":40}'),
      ('30000000-0000-4000-8000-000000000001', 'Themed', 'themed', true, 'cat-x', 1, 5, ${MARK});
    insert into shared_words (set_id, word) values ('10000000-0000-4000-8000-000000000001', 'old');
    insert into user_word_set_subscriptions values (gen_random_uuid(), '10000000-0000-4000-8000-000000000001');
    alter table shared_word_sets enable trigger trg_sws_lineage_forward_required;
  `)
  return db
}

const rows = async <T,>(db: PGlite, q: string) => (await db.query<T>(q)).rows
const one = async <T,>(db: PGlite, q: string) => (await rows<T>(db, q))[0]
const snapshot = (db: PGlite) =>
  rows(db, `select id, is_published, curation_query, word_count, version, slug from shared_word_sets order by slug, version`)

describe('wordset-republish-20261112', () => {
  let db: PGlite
  beforeEach(async () => {
    db = await boot()
  })

  it('표식 없는 새 공개 INSERT 는 트리거가 막는다(전제)', async () => {
    await expect(db.exec(`insert into shared_word_sets (slug, is_published) values ('bad', true)`)).rejects.toThrow(/계보 run 참조 없음/)
  })

  it('배치: 새 버전은 run_ref·출처·parent 를 갖고, 옛 행은 비공개+superseded, 빈 선택·게이트 FAIL 은 skip', async () => {
    await db.exec(block('book_batch'))
    await db.exec(block('article_batch'))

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
    expect((await one<{ ipa: string }>(db, `select ipa from shared_words where word = 'w1_1' and set_id <> '10000000-0000-4000-8000-000000000001'`)).ipa).toBe('/w/')

    const old = await rows<{ id: string; is_published: boolean; sup: string | null; skip: string | null; um: string }>(db, `
      select id, is_published, curation_query->>'superseded_by' sup, curation_query->'c7_republish_skip'->>'reason' skip,
             curation_query->'lineage'->>'underivable_marked' um
        from shared_word_sets where curation_query->>'republish_marker' is null order by id`)
    expect(old.map((r) => [r.id.slice(0, 2) + r.id.slice(-1), r.is_published, !!r.sup, r.skip, r.um])).toEqual([
      ['101', false, true, null, '20261112'],
      ['102', false, true, null, '20261112'],
      ['103', true, false, 'empty_selection', '20261112'],
      ['104', true, false, 'content_gate_fail', '20261112'],
      ['201', false, true, null, '20261112'],
      ['202', true, false, 'content_gate_fail', '20261112'],
      ['301', true, false, null, '20261112'],
    ])
    // 학습자 데이터 보존
    expect((await one<{ n: number }>(db, `select count(*)::int n from user_word_set_subscriptions where set_id = '10000000-0000-4000-8000-000000000001'`)).n).toBe(1)
    expect((await one<{ n: number }>(db, `select count(*)::int n from shared_words where set_id = '10000000-0000-4000-8000-000000000001'`)).n).toBe(1)
  })

  it('재실행은 멱등(변경 0)', async () => {
    await db.exec(block('book_batch'))
    await db.exec(block('article_batch'))
    const before = await snapshot(db)
    const words = await one<{ n: number }>(db, `select count(*)::int n from shared_words`)
    await db.exec(block('book_batch'))
    await db.exec(block('article_batch'))
    expect(await snapshot(db)).toEqual(before)
    expect(await one<{ n: number }>(db, `select count(*)::int n from shared_words`)).toEqual(words)
  })

  it('롤백: 새 버전 비공개 · 옛 세트 재공개(트리거 통과) · skip 표식 제거 · 삭제 0', async () => {
    const pre = await rows<{ id: string; is_published: boolean; cq: unknown }>(db, `select id, is_published, curation_query cq from shared_word_sets order by id`)
    await db.exec(block('book_batch'))
    await db.exec(block('article_batch'))
    const total = (await one<{ n: number }>(db, `select count(*)::int n from shared_word_sets`)).n
    await db.exec(block('rollback'))
    expect((await one<{ n: number }>(db, `select count(*)::int n from shared_word_sets`)).n).toBe(total)
    expect((await one<{ n: number }>(db, `select count(*)::int n from shared_word_sets where curation_query->>'republish_marker' is not null and is_published`)).n).toBe(0)
    const post = await rows<{ id: string; is_published: boolean; cq: unknown }>(db, `
      select id, is_published, curation_query cq from shared_word_sets where curation_query->>'republish_marker' is null order by id`)
    expect(post).toEqual(pre)
    // 롤백 뒤 재실행해도 새 버전 번호로 다시 만든다(슬러그 충돌 없음)
    await db.exec(block('book_batch'))
    expect((await one<{ v: number }>(db, `select max(version)::int v from shared_word_sets where slug = 'book-${B_OK}-ch-1'`)).v).toBe(5)
  })
})
