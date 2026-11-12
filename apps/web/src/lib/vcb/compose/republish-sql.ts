// apps/web/src/lib/vcb/compose/republish-sql.ts
//
// R0 Cycle 7 — 컴포저(themed) 세트의 「새 버전 재생산」 SQL 생성기(순수 함수, DB 접근 없음).
//
// 컴포저 발행(`publishComposedSet`)은 같은 slug 의 행을 **제자리에서 덮고 단어를 지운다**. 사용자 결정(2026-11-12)은
// 옛 판을 남긴 채 새 버전을 만드는 것이라 그 함수를 쓰지 않는다. 대신 컴포저의 드라이런 결과와
// `composedSetRow`·`toSharedWords` 가 만든 값을 그대로 담아, 승인 후 한 번에 적용할 SQL 을 만든다.
//   · 새 행: slug 동일 · version = 생성 시점 max+1(적용 때 달라졌으면 예외 → 다시 생성) · parent_version_id = 옛 id
//           · curation_query.lineage.run_ref = compose:<slug>:v<version>:<시각>(컴포저와 같은 형식) · republish 표식
//   · 옛 판 비공개·구독 이전: docs/final/review/wordset-republish-20261112.sql 의 H 블록(pg_temp.c7_supersede)과 같은 동작.

export const C7_REPUBLISH_MARKER = 'c7_republish_20261112'

export interface ThemedRepublishEntry {
  oldId: string
  slug: string
  nextVersion: number
  /** composedSetRow(...) 결과 */
  row: Record<string, unknown>
  /** toSharedWords(...) 결과(set_id 는 무시된다) */
  words: Record<string, unknown>[]
}

const SET_COLS = [
  'slug', 'title', 'description', 'category', 'subcategory', 'cefr_level', 'cover_emoji', 'auto_curated',
  'is_published', 'word_count', 'curation_query', 'version', 'brand_fingerprint', 'ladder_step', 'parent_version_id',
] as const

const WORD_COLS = [
  'word', 'meaning_ko', 'example_en', 'pronunciation', 'part_of_speech', 'cefr_level', 'sort_order', 'ipa',
  'synonyms', 'antonyms', 'collocations', 'korean_learner_note', 'v_level', 'source_sentence', 'chapter',
] as const

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** 본문에 나오지 않는 dollar-quote 태그를 고른다. */
function dollar(body: string, base: string): string {
  for (let i = 0; ; i++) {
    const tag = `$${base}${i}$`
    if (!body.includes(tag)) return tag
  }
}

function literal(value: unknown, base: string): string {
  const body = JSON.stringify(value)
  const tag = dollar(body, base)
  return `${tag}${body}${tag}::jsonb`
}

/**
 * 재공개 옵션(2026-11-12 권리 기록 재공개 · `scripts/vcb/rights-republish.mts`).
 *   · oldGuard: 옛 판이 어떤 상태여야 진행하는가. 기본은 「공개 중」(C7). 권리 재공개는 이미 비공개라
 *     `{ key, value }` 표식(curation_query->>key = value)과 비공개를 요구한다.
 *   · sourceAttributions: 새 판의 `source_attributions` — 주면 열에 싣는다.
 *   · marker: curation_query.republish_marker 값.
 */
export interface RepublishOptions {
  oldGuard?: 'published' | { key: string; value: string }
  sourceAttributions?: unknown[]
  marker?: string
}

export function themedRepublishBlock(e: ThemedRepublishEntry, opts: RepublishOptions = {}): string {
  if (!UUID.test(e.oldId)) throw new Error(`oldId 형식 오류: ${e.oldId}`)
  if (!Number.isInteger(e.nextVersion) || e.nextVersion < 1) throw new Error(`nextVersion 오류: ${e.nextVersion}`)
  if (e.words.length === 0) throw new Error(`${e.slug}: 빈 세트는 만들지 않는다`)
  const cq = (e.row.curation_query ?? {}) as Record<string, unknown>
  const lineage = (cq.lineage ?? {}) as Record<string, unknown>
  if (typeof lineage.run_ref !== 'string' || lineage.run_ref.trim() === '') throw new Error(`${e.slug}: run_ref 없음`)
  if (e.row.slug !== e.slug || e.row.version !== e.nextVersion) throw new Error(`${e.slug}: 행 slug/version 불일치`)

  const row = {
    ...e.row,
    is_published: true,
    word_count: e.words.length,
    parent_version_id: e.oldId,
    curation_query: { ...cq, republish_of: e.oldId, republish_marker: opts.marker ?? C7_REPUBLISH_MARKER },
    ...(opts.sourceAttributions ? { source_attributions: opts.sourceAttributions } : {}),
  }
  const guard = opts.oldGuard ?? 'published'
  if (guard !== 'published' && (!/^[a-z0-9_]+$/.test(guard.key) || !/^[0-9A-Za-z:_-]+$/.test(guard.value))) {
    throw new Error(`oldGuard 형식 오류: ${guard.key}=${guard.value}`)
  }
  const guardSql =
    guard === 'published'
      ? 'is_published'
      : `NOT is_published AND curation_query->>'${guard.key}' = '${guard.value}'`
  const words = e.words.map((w) => Object.fromEntries(WORD_COLS.map((c) => [c, w[c] ?? null])))
  const setCols = [...SET_COLS, ...(opts.sourceAttributions ? ['source_attributions'] : [])].join(', ')
  const wordCols = WORD_COLS.join(', ')
  const slugLit = literal(e.slug, 's')

  const body = `
DECLARE v_new uuid; v_ver int; v_moved int;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.shared_word_sets WHERE id = '${e.oldId}' AND ${guardSql}
                   AND NOT (curation_query ? 'superseded_by')) THEN
    RAISE NOTICE 'republish % — 옛 판이 기대 상태가 아니거나 이미 처리됨, 건너뜀', '${e.oldId}';
    RETURN;
  END IF;
  SELECT coalesce(max(version), 0) + 1 INTO v_ver FROM public.shared_word_sets WHERE slug = (${slugLit} #>> '{}');
  IF v_ver <> ${e.nextVersion} THEN
    RAISE EXCEPTION 'c7 themed % — version 이 % 로 바뀌었다(생성 시 ${e.nextVersion}). 스크립트로 다시 생성할 것', (${slugLit} #>> '{}'), v_ver;
  END IF;
  INSERT INTO public.shared_word_sets (${setCols})
  SELECT ${setCols} FROM jsonb_populate_record(NULL::public.shared_word_sets, ${literal(row, 'r')})
  RETURNING id INTO v_new;
  INSERT INTO public.shared_words (set_id, ${wordCols})
  SELECT v_new, ${wordCols} FROM jsonb_populate_recordset(NULL::public.shared_words, ${literal(words, 'w')});
  v_moved := pg_temp.c7_supersede('${e.oldId}', v_new);
  RAISE NOTICE 'c7 themed % → % (subs_moved=%)', '${e.oldId}', v_new, v_moved;
END
`
  // 바깥 DO 태그도 본문(단어 문자열 포함)에 없는 것으로 고른다.
  const outer = dollar(body, 'c7t')
  return `-- ${e.slug} v${e.nextVersion} ← ${e.oldId} (단어 ${words.length})
DO ${outer}${body}${outer};
`
}

/** helpersSql = wordset-republish-20261112.sql 의 H 블록 본문. */
export function themedRepublishSql(
  entries: ThemedRepublishEntry[],
  helpersSql: string,
  header: string,
  optsFor: (e: ThemedRepublishEntry) => RepublishOptions = () => ({}),
): string {
  return [header.trimEnd(), '', helpersSql.trim(), '', ...entries.map((e) => themedRepublishBlock(e, optsFor(e)))].join('\n')
}
