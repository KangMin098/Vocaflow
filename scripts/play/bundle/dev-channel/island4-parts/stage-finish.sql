-- 조각 6 개를 이어 꾸러미 word-island-release@1 을 넣고 dev 를 그 꾸러미로 고친다. sha 가 다르면 아무것도 바꾸지 않는다.
do $vf_finish$
declare
  n integer;
  body text;
begin
  select count(*), string_agg(p.body, '' order by p.part) into n, body
    from public.play_bundle_upload_parts p where p.bundle_id = 'word-island-release' and p.bundle_revision = '1';
  if n <> 6 then raise exception 'parts % of 6', n; end if;
  if encode(sha256(convert_to(body, 'UTF8')), 'hex') <> '2c4e5d27363acb161dffc7b1a924aabba420d8433e945b9185c4a7958a461305' then raise exception 'manifest sha mismatch'; end if;
  insert into public.play_content_bundles (id, revision, status, manifest, manifest_sha256, review)
  values ('word-island-release', '1', 'published', body::jsonb, '2c4e5d27363acb161dffc7b1a924aabba420d8433e945b9185c4a7958a461305', $vf_part${"kind":"automated_checks","manifest_sha256":"2c4e5d27363acb161dffc7b1a924aabba420d8433e945b9185c4a7958a461305","independent_review":"pending","checks":{"schema":true,"unique_answers":true,"choice_order_shuffled":true,"child_screen_no_korean":true,"no_pronunciation_score":true,"island1_unchanged":true},"evidence":"50차 섬 4: 공장 조립 30유닛 · 기존 섬 1~3 본문 불변 · 낱말 관문 283 통과 · PGlite 걷기 시험","media_missing":1441}$vf_part$::jsonb)
  on conflict (id, revision) do nothing;
  insert into public.play_bundle_releases (channel, bundle_id, bundle_revision) values ('dev', 'word-island-release', '1')
  on conflict (channel) do update set bundle_id = excluded.bundle_id, bundle_revision = excluded.bundle_revision;
end $vf_finish$;
