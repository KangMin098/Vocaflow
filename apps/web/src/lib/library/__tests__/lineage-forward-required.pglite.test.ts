// apps/web/src/lib/library/__tests__/lineage-forward-required.pglite.test.ts
// @vitest-environment node
// 20261112150000_lineage_forward_required + lineage-underivable-markers-20261112.sql 전문을 PGlite(dev DB 아님)에 실행.
//   · 공개 전환 시점에만 계보를 강제(기존 공개 행 UPDATE 는 통과) · 두 DB 생산자가 run_ref·source_attributions 기록
//   · 도출 불가 표식: 값을 지어내지 않음 · 기대 건수 · 표식 행 재공개 허용 · 롤백이 원상 복원
import fs from 'node:fs'
import path from 'node:path'

import { PGlite } from '@electric-sql/pglite'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(process.cwd(), '../..')
const MIGRATION = fs.readFileSync(path.join(ROOT, 'supabase/migrations/20261112150000_lineage_forward_required.sql'), 'utf8')
const MARKERS = fs.readFileSync(path.join(ROOT, 'docs/final/review/lineage-underivable-markers-20261112.sql'), 'utf8')
const FN_ROLLBACK = fs.readFileSync(path.join(ROOT, 'docs/final/review/lineage-forward-required-rollback-20261112.sql'), 'utf8')
const MARKER_ROLLBACK = MARKERS.slice(MARKERS.indexOf('-- ── 롤백'))
  .split(/\r?\n/)
  .filter((l) => l.startsWith('-- ') && !l.startsWith('-- ──'))
  .map((l) => l.slice(3))
  .join('\n')

const BOOK = '00000000-0000-4000-8000-0000000000b1'
const ART = '00000000-0000-4000-8000-0000000000a1'

// 적용 직전 dev 실측 형태(2026-11-12)에서 이 마이그레이션이 닿는 열·함수만.
async function boot(): Promise<PGlite> {
  const db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create table library_books (id uuid primary key default gen_random_uuid(), title text, source text, source_id text,
      source_url text, license text, status text not null default 'queued', source_fetched_at timestamptz,
      book_v_level smallint, cefr_level text, curation_metadata jsonb, updated_at timestamptz default now());
    create table library_articles (id uuid primary key, title text, cefr_level text, source text, source_id text,
      source_url text, license text, license_class text, content_hash text);
    create table library_article_vocabularies (library_article_id uuid);
    create table shared_dictionary (word text primary key, ipa text);
    create table shared_word_sets (id uuid primary key default gen_random_uuid(), title text not null default 't',
      description text, category text not null default 'themed', cefr_level text, word_count int,
      is_published boolean default false, cover_emoji text, source_run_id bigint, version int not null default 1,
      source_attributions jsonb default '[]'::jsonb, slug text not null default gen_random_uuid()::text,
      auto_curated boolean not null default false, curation_query jsonb);
    create table shared_words (set_id uuid, word text, lemma text, meaning_ko text, cefr_level text, v_level smallint,
      sort_order int, library_book_vocabulary_id uuid, source_sentence text, part_of_speech text, example_en text, ipa text);
    create function content_gate_publishable(p_scope text, p_id uuid) returns boolean language sql as $$ select true $$;
    create function _assert_admin_or_service() returns void language sql as $$ select $$;
    create function select_book_chapter_vocab(p uuid) returns table(chapter_idx int, word text, lemma text, meaning_ko text,
      cefr_level text, v_level smallint, sort_order int, library_book_vocabulary_id uuid, first_sentence text, pos text, example_en text)
      language sql as $$ select c, 'w'||c, 'w'||c, '뜻', 'B1', 5::smallint, 1, null::uuid, 's', 'noun', 'e' from generate_series(1,2) c $$;
    create function select_article_vocab(p uuid) returns table(word text, lemma text, meaning_ko text, cefr_level text,
      sort_order int, first_sentence text, pos text, example_en text)
      language sql as $$ select 'a', 'a', '뜻', 'B1', 1, 's', 'noun', 'e' $$;

    insert into library_books (id, title, source, source_id, source_url, license, status, book_v_level, cefr_level) values
      ('${BOOK}', 'Book', 'gutenberg', '11', 'https://x/11', 'PD-US', 'ready', 5, 'B1');
    insert into library_articles values ('${ART}', 'Art', 'B1', 'voa', 'v1', 'https://v/1', 'PD-US', 'pd', 'h1');
    insert into library_article_vocabularies values ('${ART}');
    -- 옛 행(마이그레이션 전): 공개 세트 2 · 비공개 세트 1(curation_query NULL) · 블루프린트 세트 1 · VCB run 세트 1
    insert into shared_word_sets (slug, is_published, curation_query) values
      ('old-pub', true, '{"book_id":"x"}'), ('old-unpub', false, null);
    insert into shared_word_sets (slug, is_published, curation_query) values
      ('bp', true, '{"blueprint":"confusable","generated_by":"lib/vcb/compose/publish.ts","recipe":{"population":{"kind":"dictionary"}}}');
    insert into shared_word_sets (slug, is_published, source_run_id, source_attributions) values ('run', true, 9, '[{"k":1}]');
    -- 옛 도서: 공개(백필 revision_hash 있음) · 보관 · 대기(수집 전)
    insert into library_books (title, status, curation_metadata) values
      ('old-pub', 'published', '{"lineage":{"revision_hash":"h","lineage_backfill":"20261112"}}'),
      ('old-arch', 'archived', null), ('old-queued', 'queued', null);
  `)
  return db
}

async function err(db: PGlite, sql: string): Promise<string> {
  try { await db.exec(sql); return '' } catch (e) { return (e as Error).message }
}

describe('계보 전방 강제 마이그레이션(PGlite)', () => {
  it('기존 공개 행 UPDATE 는 통과, 새 공개 INSERT·공개 전환은 run 참조 없으면 차단', async () => {
    const db = await boot()
    await db.exec(MIGRATION)
    expect(await err(db, `update shared_word_sets set word_count = 3, title='x' where slug='old-pub'`)).toBe('')
    expect(await err(db, `insert into shared_word_sets (slug, is_published) values ('n1', true)`)).toMatch(/계보 run 참조 없음/)
    expect(await err(db, `insert into shared_word_sets (slug, is_published) values ('n2', false)`)).toBe('')
    expect(await err(db, `update shared_word_sets set is_published = true where slug='n2'`)).toMatch(/계보 run 참조 없음/)
    expect(await err(db, `insert into shared_word_sets (slug, is_published, curation_query) values ('n3', true, '{"lineage":{"run_ref":"  "}}')`)).toMatch(/계보/)
    expect(await err(db, `insert into shared_word_sets (slug, is_published, curation_query) values ('n4', true, '{"lineage":{"run_ref":"compose:n4"}}')`)).toBe('')
    expect(await err(db, `insert into shared_word_sets (slug, is_published, source_run_id) values ('n5', true, 3)`)).toBe('')
  })

  it('도서: 비공개 INSERT 는 허용, 공개 전환은 source_fetched_at 없으면 차단 · 기존 공개 행 UPDATE 통과', async () => {
    const db = await boot()
    await db.exec(MIGRATION)
    expect(await err(db, `insert into library_books (title, status) values ('q', 'queued')`)).toBe('')
    expect(await err(db, `update library_books set title='y' where title='old-pub'`)).toBe('')
    expect(await err(db, `update library_books set status='published' where title='old-arch'`)).toMatch(/source_fetched_at/)
    expect(await err(db, `insert into library_books (title, status) values ('p', 'published')`)).toMatch(/source_fetched_at/)
    expect(await err(db, `update library_books set status='published', source_fetched_at=now() where title='q'`)).toBe('')
  })

  it('DB 생산자가 run_ref 와 원천 기반 source_attributions 를 쓴다(트리거 통과)', async () => {
    const db = await boot()
    await db.exec(MIGRATION)
    await db.query(`select * from publish_book_word_sets('${BOOK}')`)
    await db.query(`select publish_article_word_set('${ART}')`)
    const r = await db.query<{ slug: string; run_ref: string; producer: string; attr: { kind: string; license: string; rights_basis: string }[] }>(
      `select slug, curation_query->'lineage'->>'run_ref' run_ref, curation_query->'lineage'->>'producer' producer, source_attributions attr
         from shared_word_sets where slug like 'book-%' or slug like 'article-%' order by slug`)
    expect(r.rows).toHaveLength(3)
    for (const row of r.rows) {
      expect(row.run_ref).toMatch(/^publish_(book_word_sets|article_word_set):.+:tx\d+:\d{4}-\d\d-\d\dT/)
      expect(row.attr).toHaveLength(1)
      expect(row.attr[0]!.license).toBe('PD-US')
    }
    expect(r.rows.map((x) => x.producer)).toEqual(['publish_article_word_set', 'publish_book_word_sets', 'publish_book_word_sets'])
  })

  it('도출 불가 표식: 값 불변 · 기대 건수 · 표식 행 재공개 허용 · 롤백 원상 복원', async () => {
    const db = await boot()
    const before = await db.query(`select slug, curation_query, source_run_id, source_attributions from shared_word_sets order by slug`)
    const booksBefore = await db.query(`select title, curation_metadata, source_fetched_at from library_books order by title`)
    await db.exec(MARKERS)
    await db.exec(MIGRATION)

    const s = await db.query<{ slug: string; st: string | null; attr_st: string | null; tg: unknown; run: string | null }>(
      `select slug, curation_query->'lineage'->>'source_run_id_status' st, curation_query->'lineage'->>'source_attributions_status' attr_st,
              curation_query->'lineage'->'traced_generation' tg, source_run_id::text run from shared_word_sets order by slug`)
    const by = Object.fromEntries(s.rows.map((r) => [r.slug, r]))
    expect(by['old-pub']!.st).toBe('underivable')
    expect(by['old-unpub']!.st).toBe('underivable')
    expect(by['bp']!.attr_st).toBe('underivable')
    expect(by['bp']!.tg).toEqual({ generated_by: 'lib/vcb/compose/publish.ts', blueprint: 'confusable', population: { kind: 'dictionary' } })
    expect(by['old-pub']!.attr_st).toBeNull() // 블루프린트 아님 → 권리 도출 불가 표식 대상 아님
    expect(by['run']!.st).toBeNull()     // source_run_id 있음 → 표식 안 함
    expect(by['run']!.run).toBe('9')

    const b = await db.query<{ title: string; st: string | null; rev: string | null; fetched: string | null }>(
      `select title, curation_metadata->'lineage'->>'source_fetched_at_status' st, curation_metadata->'lineage'->>'revision_hash' rev,
              source_fetched_at::text fetched from library_books order by title`)
    const bb = Object.fromEntries(b.rows.map((r) => [r.title, r]))
    expect(bb['old-pub']).toMatchObject({ st: 'underivable', rev: 'h', fetched: null }) // 백필 revision_hash 보존
    expect(bb['old-arch']!.st).toBe('underivable')
    expect(bb['old-queued']!.st).toBeNull()

    // 재실행 안전: 두 번째 실행은 0행
    await db.exec(MARKERS)
    const again = await db.query<{ n: number }>(`select count(*)::int n from shared_word_sets where curation_query->'lineage'->>'underivable_marked'='20261112'`)
    expect(again.rows[0]!.n).toBe(3)

    // 표식 행은 재공개 가능(도출 불가가 명시됨)
    expect(await err(db, `update shared_word_sets set is_published=true where slug='old-unpub'`)).toBe('')
    expect(await err(db, `update library_books set status='published' where title='old-arch'`)).toBe('')
    await db.exec(`update shared_word_sets set is_published=false where slug='old-unpub'; update library_books set status='archived' where title='old-arch'`)

    // 롤백 — 함수·트리거 먼저, 그다음 표식
    await db.exec(FN_ROLLBACK)
    await db.exec(MARKER_ROLLBACK)
    const after = await db.query(`select slug, curation_query, source_run_id, source_attributions from shared_word_sets order by slug`)
    const booksAfter = await db.query(`select title, curation_metadata, source_fetched_at from library_books order by title`)
    expect(after.rows).toEqual(before.rows)
    expect(booksAfter.rows).toEqual(booksBefore.rows)
    const trg = await db.query<{ n: number }>(`select count(*)::int n from pg_trigger where tgname like '%lineage_forward_required'`)
    expect(trg.rows[0]!.n).toBe(0)
  })
})
