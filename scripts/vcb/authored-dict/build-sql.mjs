// scripts/vcb/authored-dict/build-sql.mjs
// 자체 작성 어휘 콘텐츠 → 적용 SQL(미적용) + 롤백 SQL. DB 에 접속하지 않는다.
//
//   node scripts/vcb/authored-dict/build-sql.mjs [--run run-20261113]
//
// 들어가는 행: chunk-*.out.json 중 skip 아님 · validate 문제 없음 · (검사했다면) 원본과 예문/설명 동일 아님 · review 에서 reject 아님.
// 원본 보존: 표현 열 원본을 _dict_authored_backup_20261113 에 먼저 복사(word 단위, 이미 있으면 덮지 않음).
// 표식: field_provenance.authored = 'vocaflow-authored-20261113'. source 열은 바꾸지 않는다(원 출처 기록 유지).
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { blocking, checkEntry } from './validate.mjs'

const argv = process.argv.slice(2)
const runName = argv.includes('--run') ? argv[argv.indexOf('--run') + 1] : 'run-20261113'
const dir = path.resolve('scripts/vcb/authored-dict', runName)
const MARK = 'vocaflow-authored-20261113'
const BACKUP = 'public._dict_authored_backup_20261113'
const COLS = ['meaning_ko', 'meanings_ko', 'senses', 'example_en', 'example_ko', 'synonyms', 'antonyms', 'collocations', 'korean_learner_note', 'mnemonic_ko', 'field_provenance']

const validation = fs.existsSync(path.join(dir, 'validation.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'validation.json'), 'utf8')) : null
const copied = new Set([...(validation?.overlap_words?.example_identical ?? []), ...(validation?.overlap_words?.note_identical ?? [])])
const rejected = new Set()
const fixes = new Map()
const reviewCounts = { accept: 0, fix: 0, reject: 0 }
for (const f of fs.readdirSync(dir).filter((f) => /^review-(pos-)?\d\d\.json$/.test(f)).sort()) // review-pos-* (품사 보완)가 뒤에 적용된다
  for (const r of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))) {
    reviewCounts[r.verdict] = (reviewCounts[r.verdict] ?? 0) + 1
    if (r.verdict === 'reject') rejected.add(r.word)
    else if (r.verdict === 'fix' && r.fixed && typeof r.fixed === 'object') fixes.set(r.word, r.fixed)
  }

const rows = []
const excluded = { skipped: 0, invalid: 0, copied: 0, rejected: 0 }
for (const f of fs.readdirSync(dir).filter((f) => /^chunk-\d\d\.out\.json$/.test(f)).sort())
  for (const raw of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))) {
    // AI 검수 수정본(검수자가 직접 쓴 필드)을 덮는다 — 원본 사전 값은 어디에도 들어오지 않는다.
    const e = fixes.has(raw.word) ? { ...raw, ...fixes.get(raw.word) } : raw
    if (e.skip_reason) { excluded.skipped++; continue }
    if (blocking(checkEntry(e)).length) { excluded.invalid++; continue }
    if (copied.has(e.word)) { excluded.copied++; continue }
    if (rejected.has(e.word)) { excluded.rejected++; continue }
    rows.push({
      word: e.word,
      meaning_ko: e.meaning_ko,
      // 앱이 읽는 meanings_ko 형태: [{pos, meaning, example}]
      meanings_ko: e.senses.map((s) => ({ pos: s.pos ?? e.primary_pos ?? null, meaning: s.meaning_ko, example: s.example_en ?? null, example_ko: s.example_ko ?? null })),
      example_en: e.example_en,
      example_ko: e.example_ko,
      synonyms: e.synonyms?.length ? e.synonyms : null,
      collocations: e.collocations?.length ? e.collocations : null,
      korean_learner_note: e.korean_learner_note ?? null,
    })
  }

const payload = JSON.stringify(rows).replace(/'/g, "''")
const words = rows.map((r) => r.word)
const header = `-- scripts/vcb/authored-dict/${runName}/apply.sql — NOT APPLIED. 사용자 승인(전문·SHA-256) 뒤 한 번의 execute_sql 로 적용.
-- 대상: shared_dictionary 의 source in ('imported','kice-orphan') 이고 아직 authored 표식이 없는 행 중 아래 ${rows.length} 낱말.
-- 바뀌는 열: ${COLS.slice(0, -1).join(', ')} (antonyms·mnemonic_ko 는 자체 작성이 없어 NULL 로 비운다) + field_provenance.authored.
-- 바꾸지 않는 것: source · 표제어·발음·품사·수준·빈도 열 · shared_words(이미 만든 단어장 행) · 학습 기록 · 구독 · 개인 단어장.
-- 원본 보존: ${BACKUP}(word, original jsonb) — 표현 열 원본 그대로. 롤백: rollback.sql.
-- 제외: ${JSON.stringify(excluded)} · AI 검수(ai_review, 사람 검수 아님): ${JSON.stringify(reviewCounts)}
`

const apply = `${header}
begin;
create table if not exists ${BACKUP} (word text primary key, original jsonb not null, backed_up_at timestamptz not null default now());
alter table ${BACKUP} enable row level security;
revoke all on ${BACKUP} from anon, authenticated;

do $$
declare n int; expected int := ${rows.length};
begin
  create temp table _authored on commit drop as
    select * from jsonb_to_recordset('${payload}'::jsonb)
      as x(word text, meaning_ko text, meanings_ko jsonb, example_en text, example_ko text, synonyms text[], collocations text[], korean_learner_note text);

  select count(*) into n from public.shared_dictionary d join _authored a using (word)
   where d.source in ('imported','kice-orphan') and not coalesce(d.field_provenance ? 'authored', false);
  if n <> expected then raise exception 'target rows: expected %, got %', expected, n; end if;

  insert into ${BACKUP} (word, original)
  select d.word, jsonb_build_object(${COLS.map((c) => `'${c}', to_jsonb(d.${c})`).join(', ')}, 'source', d.source)
    from public.shared_dictionary d join _authored a using (word)
  on conflict (word) do nothing;

  update public.shared_dictionary d set
    meaning_ko = a.meaning_ko,
    meanings_ko = a.meanings_ko,
    senses = '[]'::jsonb,
    example_en = a.example_en,
    example_ko = a.example_ko,
    synonyms = a.synonyms,
    antonyms = null,
    collocations = a.collocations,
    korean_learner_note = a.korean_learner_note,
    mnemonic_ko = null,
    field_provenance = coalesce(d.field_provenance, '{}'::jsonb) || jsonb_build_object('authored', '${MARK}'),
    updated_at = now()
  from _authored a
  where d.word = a.word and d.source in ('imported','kice-orphan') and not coalesce(d.field_provenance ? 'authored', false);
  get diagnostics n = row_count;
  if n <> expected then raise exception 'updated rows: expected %, got %', expected, n; end if;
end $$;
commit;
`

const rollback = `-- scripts/vcb/authored-dict/${runName}/rollback.sql — apply.sql 되돌리기(백업에서 표현 열 원복 · authored 표식 제거).
begin;
update public.shared_dictionary d set
${COLS.map((c) => `  ${c} = ${c === 'field_provenance' ? `(b.original->'field_provenance')` : `(select x.${c} from jsonb_populate_record(null::public.shared_dictionary, b.original) x)`}`).join(',\n')}
from ${BACKUP} b
where d.word = b.word and d.field_provenance->>'authored' = '${MARK}';
commit;
`

// 2.7MB 단일 SQL 은 MCP 한 호출로 보낼 수 없다 — 적용은 migration 20261113010000 의 RPC + apply.mjs(payload.json 배치).
// apply/rollback 문자열은 같은 규칙의 참고본으로만 남기고 파일로 쓰지 않는다.
void apply
void rollback
fs.writeFileSync(path.join(dir, 'words.json'), JSON.stringify(words) + '\n')
fs.writeFileSync(path.join(dir, 'payload.json'), JSON.stringify(rows) + '\n')
const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')
console.info(JSON.stringify({ rows: rows.length, excluded, review: reviewCounts, payload_sha256: sha(path.join(dir, 'payload.json')) }, null, 2))
