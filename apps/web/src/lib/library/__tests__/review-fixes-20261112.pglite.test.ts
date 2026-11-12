// apps/web/src/lib/library/__tests__/review-fixes-20261112.pglite.test.ts
// @vitest-environment node
// 2026-11-12 Codex 마이그레이션 검토(F1~F8) 조치를 PGlite(dev DB 아님)에서 증명한다.
//   대상: supabase/migrations/20261112160000_review_fixes.sql · docs/final/review/review-fixes-rollback-20261112.sql
//        · article-eligibility-refresh-20261112.sql(F2 복구) · lineage-backfill-20261112.sql(F4 복구)
//   각 결함은 수정 전 마이그레이션에서 재현한 뒤, 수정 후 차단·보존을 확인한다.
import fs from 'node:fs'
import path from 'node:path'

import { PGlite } from '@electric-sql/pglite'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(process.cwd(), '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const M120 = read('supabase/migrations/20261112120000_funnel_events_client_event_id.sql')
const M150 = read('supabase/migrations/20261112150000_lineage_forward_required.sql')
const FIX = read('supabase/migrations/20261112160000_review_fixes.sql')
const FIX_ROLLBACK = read('docs/final/review/review-fixes-rollback-20261112.sql')
const MARKERS = read('docs/final/review/lineage-underivable-markers-20261112.sql')
const REFRESH = read('docs/final/review/article-eligibility-refresh-20261112.sql')
const BACKFILL = read('docs/final/review/lineage-backfill-20261112.sql')

/** 주석 처리된 SQL 블록(`-- ` 접두)에서 start 줄부터 end 를 포함하는 줄까지 꺼낸다. */
function commented(src: string, start: string, end: string): string {
  const lines = src.split(/\r?\n/)
  const i = lines.findIndex((l) => l.startsWith(start))
  const j = lines.findIndex((l, k) => k >= i && l.includes(end))
  if (i < 0 || j < 0) throw new Error(`block not found: ${start}`)
  return lines.slice(i, j + 1).map((l) => l.replace(/^-- ?/, '')).join('\n')
}

const BOOK = '00000000-0000-4000-8000-0000000000b1'
const ART = '00000000-0000-4000-8000-0000000000a1'
const U1 = '11111111-1111-4111-8111-111111111111'
const ELIG_IDS = [
  '267ef969-2a3a-4dc9-b6b7-a85246df543f',
  '62fd54db-ce5d-479a-b897-f0732c0da664',
  '9c168596-028f-4517-a2f1-e97c942590a9',
  '9eb7e569-b9de-40ab-b45d-5e4eb1a77626',
]
const REFRESHED_AT = '2026-11-11 07:29:55.700384+00'

// 적용 직전 dev 실측 형태(2026-11-12) — 이번 수정이 닿는 표·함수만. 표 권한은 Supabase 기본(arwdDxtm) 재현.
async function boot(): Promise<PGlite> {
  const db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create schema extensions;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    insert into auth.users values ('${U1}');

    create table library_books (id uuid primary key default gen_random_uuid(), title text, source text, source_id text,
      source_url text, license text, status text not null default 'queued', source_fetched_at timestamptz,
      book_v_level smallint, cefr_level text, curation_metadata jsonb, updated_at timestamptz default now());
    create table library_chapters_master (library_book_id uuid, chapter_idx int, content_hash text);
    create table library_articles (id uuid primary key, title text, cefr_level text, source text, source_id text,
      source_url text, license text, license_class text, content_hash text, content text,
      updated_at timestamptz not null default now());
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

    create table public.funnel_events (
      id bigint generated always as identity primary key,
      occurred_at timestamptz not null default now(),
      user_id uuid references auth.users(id) on delete set null,
      event text not null, surface text, meta jsonb not null default '{}'::jsonb);
    create function public.record_funnel_event(p_event text, p_surface text default null, p_meta jsonb default '{}'::jsonb)
      returns bigint language plpgsql security definer set search_path to 'public' as $f$
      declare v_uid uuid := auth.uid(); v_id bigint;
      begin if v_uid is null then return null; end if;
        insert into funnel_events (user_id, event, surface, meta) values (v_uid, p_event, p_surface, coalesce(p_meta, '{}'::jsonb)) returning id into v_id;
        return v_id; end; $f$;
    create function public.funnel_summary(p_days integer default 30) returns table(event text, subjects bigint, events bigint)
      language sql stable security definer set search_path to 'public' as $f$
      select e.event, count(distinct e.user_id), count(*) from funnel_events e
      where e.occurred_at > now() - make_interval(days => greatest(p_days, 1)) group by e.event $f$;

    -- csat_source_eligibility + 라이브 freshness/이력 트리거(live-dump-20261112 본문)
    create table csat_source_eligibility (article_id uuid primary key, policy_version int not null,
      source_updated_at timestamptz, source_input_hash text, linked_items int, measured_at timestamptz,
      input jsonb default '{}'::jsonb, result jsonb default '{"blockers":[]}'::jsonb);
    create table csat_source_eligibility_history (article_id uuid, previous jsonb);
    create function csat_source_input_fingerprint(a library_articles) returns text language sql as $$ select md5(coalesce(a.content, '')) $$;
    create function enforce_source_eligibility_freshness() returns trigger language plpgsql security definer set search_path to 'public' as $f$
      declare current_row public.library_articles;
      begin
        select * into current_row from public.library_articles where id = new.article_id for share;
        if not found or new.source_updated_at is distinct from current_row.updated_at then
          raise exception 'Source revision changed; regenerate eligibility projection' using errcode = '23514'; end if;
        if tg_op = 'UPDATE' and (new.policy_version < old.policy_version or (new.source_updated_at = old.source_updated_at
            and new.policy_version = old.policy_version and new.measured_at < old.measured_at)) then
          raise exception 'Newer eligibility projection already exists' using errcode = '23514'; end if;
        new.source_input_hash := public.csat_source_input_fingerprint(current_row);
        return new;
      end $f$;
    create trigger source_eligibility_freshness before insert or update on csat_source_eligibility
      for each row execute function enforce_source_eligibility_freshness();
    create function retain_source_eligibility_history() returns trigger language plpgsql security definer set search_path to 'public' as $f$
      begin
        if (old.source_updated_at, old.policy_version, old.input, old.result) is distinct from
           (new.source_updated_at, new.policy_version, new.input, new.result) then
          insert into public.csat_source_eligibility_history(article_id, previous) values (old.article_id, to_jsonb(old));
        end if;
        return new;
      end $f$;
    create trigger source_eligibility_history before update on csat_source_eligibility
      for each row execute function retain_source_eligibility_history();

    grant all on all tables in schema public to anon, authenticated, service_role;
    revoke all on csat_source_eligibility from anon; -- 라이브: anon 권한 없음

    insert into library_books (id, title, source, source_id, source_url, license, status, book_v_level, cefr_level) values
      ('${BOOK}', 'Book', 'gutenberg', '11', 'https://x/11', 'PD-US', 'ready', 5, 'B1');
    insert into library_articles (id, title, cefr_level, source, source_id, source_url, license, license_class, content_hash, content)
      values ('${ART}', 'Art', 'B1', 'voa', 'v1', 'https://v/1', 'PD-US', 'pd', 'h1', 'body');
    insert into library_article_vocabularies values ('${ART}');
    insert into shared_word_sets (slug, is_published, curation_query) values
      ('old-pub', true, '{"book_id":"x"}'), ('old-unpub', false, null), ('old-unpub2', false, '{"x":1}');
    insert into library_books (title, status, curation_metadata) values
      ('old-pub', 'published', null), ('old-arch', 'archived', null), ('old-queued', 'queued', null);
    insert into library_chapters_master
      select id, c, 'c'||c from library_books, generate_series(1,2) c where title = 'old-pub';
  `)
  await db.exec(`select set_config('test.uid', '${U1}', false)`)
  return db
}

/** 라이브 적용 순서 재현: 120000 → 백필 D → 표식 → 150000. 수정 전 상태. */
async function applied(): Promise<PGlite> {
  const db = await boot()
  await db.exec(M120)
  await db.exec(BACKFILL.slice(BACKFILL.indexOf('-- ── D:'), BACKFILL.indexOf('-- ── 검증')))
  await db.exec(MARKERS.slice(0, MARKERS.indexOf('-- ── 검증')))
  await db.exec(M150)
  return db
}

async function err(db: PGlite, sql: string): Promise<string> {
  try { await db.exec(sql); return '' } catch (e) { return (e as Error).message }
}
async function one<T>(db: PGlite, sql: string): Promise<T> {
  return (await db.query<T>(sql)).rows[0]!
}

describe('F1 · TRUNCATE·불필요 쓰기 권한 회수', () => {
  it('anon/authenticated TRUNCATE 0 · funnel/eligibility 직접 쓰기 회수 · SELECT·ALL 정책 표 쓰기 유지', async () => {
    const db = await applied()
    expect((await one<{ t: boolean }>(db, `select has_table_privilege('anon','public.funnel_events','TRUNCATE') t`)).t).toBe(true)
    await db.exec(FIX)
    const n = await one<{ n: number }>(db, `select count(*)::int n from pg_class c cross join (values ('anon'),('authenticated')) g(r)
      where c.relnamespace='public'::regnamespace and c.relkind in ('r','p') and has_table_privilege(g.r, c.oid, 'TRUNCATE')`)
    expect(n.n).toBe(0)
    const p = await one<Record<string, boolean>>(db, `select
      has_table_privilege('anon','public.funnel_events','INSERT') fe_anon_ins,
      has_table_privilege('authenticated','public.funnel_events','DELETE') fe_auth_del,
      has_table_privilege('authenticated','public.funnel_events','SELECT') fe_auth_sel,
      has_table_privilege('authenticated','public.csat_source_eligibility','UPDATE') el_auth_upd,
      has_table_privilege('authenticated','public.csat_source_eligibility','SELECT') el_auth_sel,
      has_table_privilege('authenticated','public.shared_word_sets','INSERT') sws_auth_ins,
      has_table_privilege('service_role','public.funnel_events','TRUNCATE') svc_trunc`)
    expect(p).toEqual({ fe_anon_ins: false, fe_auth_del: false, fe_auth_sel: true, el_auth_upd: false, el_auth_sel: true, sws_auth_ins: true, svc_trunc: true })
    // 이후 postgres(현재 사용자)가 만드는 표도 기본 TRUNCATE 없음
    const who = await one<{ u: string }>(db, `select current_user u`)
    if (who.u === 'postgres') {
      await db.exec(`create table public.after_fix (x int)`)
      expect((await one<{ t: boolean }>(db, `select has_table_privilege('anon','public.after_fix','TRUNCATE') t`)).t).toBe(false)
    }
    // SECURITY DEFINER 기록 경로는 그대로 동작
    expect((await one<{ id: number | null }>(db, `select public.record_funnel_event('visit') id`)).id).not.toBeNull()
  })
})

describe('F2 · 적격 캐시 복구 SQL', () => {
  async function refreshed(): Promise<PGlite> {
    const db = await boot()
    for (const id of ELIG_IDS) {
      await db.exec(`insert into library_articles (id, content, updated_at) values ('${id}', 'c-${id}', '${REFRESHED_AT}')`)
      await db.exec(`insert into csat_source_eligibility (article_id, policy_version, source_updated_at, linked_items, measured_at)
        values ('${id}', 4, '${REFRESHED_AT}', 5, now())`)
    }
    return db
  }

  it('옛 복구 블록은 freshness 트리거에 거부(재현) · 새 블록은 직전 값·해시 NULL 복원 후 트리거를 다시 켠다', async () => {
    const db = await refreshed()
    const old = `update public.csat_source_eligibility set source_updated_at = '2026-09-07 14:03:41.530044+00' where article_id = '${ELIG_IDS[0]}'`
    expect(await err(db, old)).toMatch(/Source revision changed/)

    await db.exec(commented(REFRESH, '-- BEGIN;', '-- COMMIT;'))
    const rows = await db.query<{ id: string; s: string; h: string | null; l: number }>(
      `select article_id::text id, to_char(source_updated_at at time zone 'UTC','YYYY-MM-DD') s, source_input_hash h, linked_items l
         from csat_source_eligibility order by 1`)
    expect(rows.rows.map((r) => [r.s, r.h])).toEqual(ELIG_IDS.map(() => ['2026-09-07', null]))
    expect(rows.rows.map((r) => r.l)).toEqual([7, 5, 3, 4])
    const trg = await one<{ e: string }>(db, `select tgenabled e from pg_trigger where tgname = 'source_eligibility_freshness'`)
    expect(trg.e).toBe('O')
    const hist = await one<{ n: number }>(db, `select count(*)::int n from csat_source_eligibility_history`)
    expect(hist.n).toBe(4) // refresh 판본은 이력에 남는다
    // 재실행은 0행 → 예외 → 트리거는 켜진 채
    expect(await err(db, commented(REFRESH, '-- BEGIN;', '-- COMMIT;'))).toMatch(/expected 4/)
    await err(db, 'rollback')
    expect((await one<{ e: string }>(db, `select tgenabled e from pg_trigger where tgname = 'source_eligibility_freshness'`)).e).toBe('O')
  })
})

describe('F3 · 도출 불가 예외를 2026-11-12 표식 기존 행에만', () => {
  it('수정 전: 신규 INSERT 에 underivable 문자열만 넣어도 통과(재현)', async () => {
    const db = await applied()
    expect(await err(db, `insert into shared_word_sets (slug, is_published, curation_query) values ('forge', true, '{"lineage":{"source_run_id_status":"underivable"}}')`)).toBe('')
    expect(await err(db, `insert into library_books (title, status, curation_metadata) values ('forge', 'published', '{"lineage":{"source_fetched_at_status":"underivable"}}')`)).toBe('')
  })

  it('수정 후: 신규 INSERT·새 표식·한 문장 위조 차단, 표식 기존 행 재공개·표식 제거는 허용', async () => {
    const db = await applied()
    await db.exec(FIX)
    expect(await err(db, `insert into shared_word_sets (slug, is_published, curation_query) values ('f1', true, '{"lineage":{"source_run_id_status":"underivable"}}')`)).toMatch(/계보 run 참조 없음/)
    expect(await err(db, `insert into shared_word_sets (slug, is_published, curation_query) values ('f2', true, '{"lineage":{"source_run_id_status":"underivable","underivable_marked":"20261112"}}')`)).toMatch(/새로 붙일 수 없음/)
    expect(await err(db, `insert into shared_word_sets (slug, curation_query) values ('f3', '{"lineage":{"underivable_marked":"20261112"}}')`)).toMatch(/새로 붙일 수 없음/)
    // 표식 없는 기존 행에 표식+공개를 한 문장으로
    await db.exec(`insert into shared_word_sets (slug, is_published) values ('fresh', false)`)
    expect(await err(db, `update shared_word_sets set is_published = true, curation_query = '{"lineage":{"source_run_id_status":"underivable"}}' where slug = 'fresh'`)).toMatch(/계보 run 참조 없음/)
    // 정상 경로
    expect(await err(db, `update shared_word_sets set is_published = true where slug = 'old-unpub'`)).toBe('')
    expect(await err(db, `update shared_word_sets set curation_query = curation_query || '{"note":1}' where slug = 'old-unpub2'`)).toBe('')
    expect(await err(db, `insert into shared_word_sets (slug, is_published, curation_query) values ('ok', true, '{"lineage":{"run_ref":"compose:ok"}}')`)).toBe('')

    expect(await err(db, `insert into library_books (title, status, curation_metadata) values ('f', 'published', '{"lineage":{"source_fetched_at_status":"underivable"}}')`)).toMatch(/source_fetched_at/)
    expect(await err(db, `update library_books set curation_metadata = '{"lineage":{"underivable_marked":"20261112","source_fetched_at_status":"underivable"}}' where title = 'old-queued'`)).toMatch(/새로 붙일 수 없음/)
    expect(await err(db, `update library_books set status = 'published' where title = 'old-arch'`)).toBe('')

    // 표식 롤백(제거)은 막지 않는다
    const markerRollback = MARKERS.slice(MARKERS.indexOf('-- ── 롤백')).split(/\r?\n/)
      .filter((l) => l.startsWith('-- ') && !l.startsWith('-- ──')).map((l) => l.slice(3)).join('\n')
    expect(await err(db, markerRollback)).toBe('')
  })
})

describe('F4 · 도서 revision 백필 복구가 후속 표식을 보존', () => {
  it('옛 복구는 표식까지 삭제(재현) · 새 복구는 백필 4키만 제거', async () => {
    const db = await applied()
    const before = await one<{ l: Record<string, unknown> }>(db, `select curation_metadata->'lineage' l from library_books where title = 'old-pub'`)
    expect(before.l).toMatchObject({ lineage_backfill: '20261112', underivable_marked: '20261112', revision_hash: expect.any(String) })

    await db.exec('begin')
    await db.exec(`update library_books set curation_metadata = curation_metadata - 'lineage' where curation_metadata->'lineage'->>'lineage_backfill'='20261112'`)
    expect((await one<{ m: string | null }>(db, `select curation_metadata->'lineage'->>'underivable_marked' m from library_books where title='old-pub'`)).m).toBeNull()
    await db.exec('rollback')

    await db.exec(FIX)
    await db.exec(commented(BACKFILL, '-- UPDATE library_books b', '::int = h.n;'))
    const after = await one<{ l: Record<string, unknown> }>(db, `select curation_metadata->'lineage' l from library_books where title = 'old-pub'`)
    const expected = { ...before.l }
    for (const k of ['revision_hash', 'chapter_count', 'derived_from', 'lineage_backfill']) delete expected[k]
    expect(after.l).toEqual(expected)
    // 표식 기존 행 재공개 예외는 그대로 유지
    await db.exec(`update library_books set status = 'archived' where title = 'old-pub'`)
    expect(await err(db, `update library_books set status = 'published' where title = 'old-pub'`)).toBe('')
  })
})

describe('F5 · 지문 세트 cap 검증과 빈 선택 차단', () => {
  it('수정 전: cap 0 이면 빈 공개 세트(재현) · 수정 후: cap NULL/0/음수·빈 선택 예외, 세트 미생성', async () => {
    const before = await applied()
    await before.query(`select publish_article_word_set('${ART}', 0)`)
    expect((await one<{ n: number }>(before, `select word_count n from shared_word_sets where slug = 'article-${ART}'`)).n).toBe(0)

    const db = await applied()
    await db.exec(FIX)
    for (const cap of ['NULL', '0', '-1']) {
      expect(await err(db, `select publish_article_word_set('${ART}', ${cap})`)).toMatch(/cap .* 1 이상/)
    }
    await db.exec(`create or replace function select_article_vocab(p uuid) returns table(word text, lemma text, meaning_ko text, cefr_level text,
      sort_order int, first_sentence text, pos text, example_en text) language sql as $$ select 'a', 'a', '뜻', 'B1', 50, 's', 'noun', 'e' $$`)
    expect(await err(db, `select publish_article_word_set('${ART}', 40)`)).toMatch(/선택 어휘 0/)
    expect((await one<{ n: number }>(db, `select count(*)::int n from shared_word_sets where slug = 'article-${ART}'`)).n).toBe(0)
    expect(await err(db, `select publish_article_word_set('${ART}', 60)`)).toBe('')
    expect((await one<{ n: number }>(db, `select word_count n from shared_word_sets where slug = 'article-${ART}'`)).n).toBe(1)
    // 도서: NULL = 무제한 유지, 0 은 예외
    expect(await err(db, `select * from publish_book_word_sets('${BOOK}', 0)`)).toMatch(/1 이상이거나 NULL/)
    expect(await err(db, `select * from publish_book_word_sets('${BOOK}')`)).toBe('')
  })
})

describe('F6 · dedup 뷰는 키 없는 행만 접는다', () => {
  it('서로 다른 client_event_id 는 각각 집계 · NULL 정확 중복만 1행', async () => {
    const mk = async (fixed: boolean) => {
      const db = await applied()
      if (fixed) await db.exec(FIX)
      await db.exec(`insert into funnel_events (occurred_at, user_id, event, surface, meta, client_event_id) values
        ('2026-11-12T00:00:00Z', '${U1}', 'visit', 's', '{}', '00000000-0000-4000-8000-00000000000a'),
        ('2026-11-12T00:00:00Z', '${U1}', 'visit', 's', '{}', '00000000-0000-4000-8000-00000000000b'),
        ('2026-11-12T00:00:01Z', '${U1}', 'visit', 's', '{}', null),
        ('2026-11-12T00:00:01Z', '${U1}', 'visit', 's', '{}', null)`)
      return (await one<{ n: number }>(db, `select count(*)::int n from funnel_events_dedup where event = 'visit'`)).n
    }
    expect(await mk(false)).toBe(2) // 재현: 다른 키 2행이 1행으로 접힘
    expect(await mk(true)).toBe(3)
  })
})

describe('F7 · F8 · 임시 스키마 가로채기', () => {
  it('F7: 세션 임시 funnel_events 가 있어도 정본 표에 기록', async () => {
    const db = await applied()
    await db.exec(`create temp table funnel_events (id bigint generated always as identity, occurred_at timestamptz default now(),
      user_id uuid, event text, surface text, meta jsonb, client_event_id uuid unique)`)
    await db.query(`select public.record_funnel_event('hijack-before')`)
    expect((await one<{ n: number }>(db, `select count(*)::int n from public.funnel_events where event = 'hijack-before'`)).n).toBe(0) // 재현
    await db.exec(FIX)
    await db.query(`select public.record_funnel_event('hijack-after')`)
    expect((await one<{ n: number }>(db, `select count(*)::int n from public.funnel_events where event = 'hijack-after'`)).n).toBe(1)
    const cfg = await db.query<{ c: string }>(`select array_to_string(proconfig, ',') c from pg_proc where proname in ('record_funnel_event','funnel_summary')`)
    for (const r of cfg.rows) expect(r.c).toMatch(/pg_temp/)
  })

  it('F8: 같은 이름의 영구 public._sel 을 지우지 않는다', async () => {
    const before = await applied()
    await before.exec(`create table public._sel (keep int); insert into public._sel values (1)`)
    expect(await err(before, `select * from publish_book_word_sets('${BOOK}')`)).toBe('')
    expect((await one<{ r: string | null }>(before, `select to_regclass('public._sel')::text r`)).r).toBeNull() // 재현: 영구 표 삭제

    const db = await applied()
    await db.exec(FIX)
    await db.exec(`create table public._sel (keep int); insert into public._sel values (1)`)
    expect(await err(db, `select * from publish_book_word_sets('${BOOK}')`)).toBe('')
    expect((await one<{ n: number }>(db, `select count(*)::int n from public._sel`)).n).toBe(1)
    expect((await one<{ n: number }>(db, `select count(*)::int n from shared_word_sets where slug like 'book-${BOOK}-ch-%'`)).n).toBe(2)
  })
})

describe('롤백 왕복', () => {
  it('review-fixes-rollback 은 함수·뷰·트리거·권한을 적용 직전으로 되돌린다', async () => {
    const snap = async (db: PGlite) => (await db.query(`
      select 'fn:' || p.proname || ':' || md5(p.prosrc) || ':' || coalesce(array_to_string(p.proconfig, ','), '') k from pg_proc p
        where p.proname in ('record_funnel_event','funnel_summary','publish_book_word_sets','publish_article_word_set',
                            'shared_word_sets_lineage_forward_required','library_books_lineage_forward_required')
      union all select 'view:' || md5(pg_get_viewdef('public.funnel_events_dedup'::regclass))
      union all select 'trg:' || tgname || ':' || md5(pg_get_triggerdef(oid)) from pg_trigger where tgname like '%lineage_forward_required'
      union all select 'acl:' || c.relname || ':' || g.r || ':' || p.priv || ':' || has_table_privilege(g.r, c.oid, p.priv)
        from pg_class c cross join (values ('anon'),('authenticated')) g(r) cross join (values ('TRUNCATE'),('INSERT'),('UPDATE'),('DELETE')) p(priv)
        where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
      order by 1`)).rows
    const db = await applied()
    const before = await snap(db)
    await db.exec(FIX)
    expect(await snap(db)).not.toEqual(before)
    await db.exec(FIX_ROLLBACK)
    expect(await snap(db)).toEqual(before)
  })
})
