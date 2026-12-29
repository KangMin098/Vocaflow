-- 조각 7 개를 이어 꾸러미 sentence-island-release@1 을 넣고 dev 를 그 꾸러미로 고친다. sha 가 다르면 아무것도 바꾸지 않는다.
do $vf_finish$
declare
  n integer;
  body text;
begin
  select count(*), string_agg(p.body, '' order by p.part) into n, body
    from public.play_bundle_upload_parts p where p.bundle_id = 'sentence-island-release' and p.bundle_revision = '1';
  if n <> 7 then raise exception 'parts % of 7', n; end if;
  if encode(sha256(convert_to(body, 'UTF8')), 'hex') <> 'f5839b3726e4b673a96eba36c2f27c396c8c8e074d270db93b36547182ae5598' then raise exception 'manifest sha mismatch'; end if;
  insert into public.play_content_bundles (id, revision, status, manifest, manifest_sha256, review)
  values ('sentence-island-release', '1', 'published', body::jsonb, 'f5839b3726e4b673a96eba36c2f27c396c8c8e074d270db93b36547182ae5598', $vf_part${"kind":"automated_checks","manifest_sha256":"f5839b3726e4b673a96eba36c2f27c396c8c8e074d270db93b36547182ae5598","independent_review":"pending","checks":{"schema":true,"unique_answers":true,"choice_order_shuffled":true,"child_screen_no_korean":true,"no_pronunciation_score":true,"island1_unchanged":true},"evidence":"M5 섬 5: sentence-island-draft 8/8 · build-release 기존 꾸러미 불변 · 단독 생성 일치 · island5-dev-walk PGlite","media_missing":2193}$vf_part$::jsonb)
  on conflict (id, revision) do nothing;
  insert into public.play_bundle_releases (channel, bundle_id, bundle_revision) values ('dev', 'sentence-island-release', '1')
  on conflict (channel) do update set bundle_id = excluded.bundle_id, bundle_revision = excluded.bundle_revision;
end $vf_finish$;
