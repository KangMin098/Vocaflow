// scripts/play/bundle/dev-channel/split-release.mjs
// 50차: 관리 API 는 3 MB 남짓을 넘는 요청을 413 으로 거절한다(섬 3 release 3.7 MB). 같은 내용을 나눠 올리는 파일을 만든다(적용하지 않는다).
//   stage-ddl.sql      올림 조각 표 play_bundle_upload_parts(RLS 켬 · 권한 없음)
//   stage-part-N.sql   승인된 release-island3.sql 안의 manifest 원문(키 정렬 JSON)을 1 MB 아래 조각으로
//   stage-finish.sql   조각을 이어 sha256 이 manifest_sha256 과 같을 때만 꾸러미 행을 넣고 dev 출시 행을 고친다(release.sql 과 같은 두 문장)
// 사용: node split-release.mjs <release.sql> <out-dir>
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const [, , releasePath, outDir] = process.argv
if (!releasePath || !outDir) { console.error('사용: node split-release.mjs <release.sql> <out-dir>'); process.exit(64) }
const sql = readFileSync(resolve(releasePath), 'utf8')
const tag = '$vf_release$'
const bodies = sql.split(tag)
if (bodies.length !== 5) throw new Error(`달러 인용 조각 수가 틀리다: ${bodies.length}`)
const manifestText = bodies[1], reviewText = bodies[3]
const manifest = JSON.parse(manifestText), review = JSON.parse(reviewText)
const sha = createHash('sha256').update(manifestText, 'utf8').digest('hex')
if (review.manifest_sha256 !== sha) throw new Error('review.manifest_sha256 이 원문 sha 와 다르다')
const id = manifest.id, revision = String(manifest.revision)
if (!/^[a-z0-9-]+$/.test(id) || revision !== '1') throw new Error(`꾸러미 id/revision 이 이상하다: ${id}@${revision}`)

const ptag = '$vf_part$'
if (manifestText.includes(ptag) || reviewText.includes(ptag)) throw new Error('조각 꾸러미표가 본문에 있다')
mkdirSync(resolve(outDir), { recursive: true })
const files = []
function out(name, text) {
  writeFileSync(resolve(outDir, name), text)
  files.push({ name, sha256: createHash('sha256').update(readFileSync(resolve(outDir, name))).digest('hex'), bytes: Buffer.byteLength(text) })
}

out('stage-ddl.sql', `-- 올림 조각 표(50차) — 큰 꾸러미를 관리 API 한도 아래로 나눠 올린다. 앱은 읽지 않는다.
create table if not exists public.play_bundle_upload_parts (
  bundle_id text not null,
  bundle_revision text not null,
  part integer not null,
  body text not null,
  created_at timestamptz not null default now(),
  primary key (bundle_id, bundle_revision, part)
);
alter table public.play_bundle_upload_parts enable row level security;
revoke all on public.play_bundle_upload_parts from public, anon, authenticated;
`)

const SIZE = 900_000
const parts = []
for (let i = 0; i < manifestText.length; i += SIZE) parts.push(manifestText.slice(i, i + SIZE))
if (parts.join('') !== manifestText) throw new Error('조각을 이으면 원문과 다르다')
parts.forEach((body, i) => out(`stage-part-${i + 1}.sql`, `insert into public.play_bundle_upload_parts (bundle_id, bundle_revision, part, body)
values ('${id}', '${revision}', ${i + 1}, ${ptag}${body}${ptag})
on conflict (bundle_id, bundle_revision, part) do nothing;
`))

out('stage-finish.sql', `-- 조각 ${parts.length} 개를 이어 꾸러미 ${id}@${revision} 을 넣고 dev 를 그 꾸러미로 고친다. sha 가 다르면 아무것도 바꾸지 않는다.
do $vf_finish$
declare
  n integer;
  body text;
begin
  select count(*), string_agg(p.body, '' order by p.part) into n, body
    from public.play_bundle_upload_parts p where p.bundle_id = '${id}' and p.bundle_revision = '${revision}';
  if n <> ${parts.length} then raise exception 'parts % of ${parts.length}', n; end if;
  if encode(sha256(convert_to(body, 'UTF8')), 'hex') <> '${sha}' then raise exception 'manifest sha mismatch'; end if;
  insert into public.play_content_bundles (id, revision, status, manifest, manifest_sha256, review)
  values ('${id}', '${revision}', 'published', body::jsonb, '${sha}', ${ptag}${reviewText}${ptag}::jsonb)
  on conflict (id, revision) do nothing;
  insert into public.play_bundle_releases (channel, bundle_id, bundle_revision) values ('dev', '${id}', '${revision}')
  on conflict (channel) do update set bundle_id = excluded.bundle_id, bundle_revision = excluded.bundle_revision;
end $vf_finish$;
`)
console.log(JSON.stringify({ manifest_sha256: sha, release_sql_sha256: createHash('sha256').update(readFileSync(resolve(releasePath))).digest('hex'), files }, null, 1))
