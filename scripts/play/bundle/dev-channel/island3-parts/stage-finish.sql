-- 조각 4 개를 이어 꾸러미 phonics-island-release@1 을 넣고 dev 를 그 꾸러미로 고친다. sha 가 다르면 아무것도 바꾸지 않는다.
do $vf_finish$
declare
  n integer;
  body text;
begin
  select count(*), string_agg(p.body, '' order by p.part) into n, body
    from public.play_bundle_upload_parts p where p.bundle_id = 'phonics-island-release' and p.bundle_revision = '1';
  if n <> 4 then raise exception 'parts % of 4', n; end if;
  if encode(sha256(convert_to(body, 'UTF8')), 'hex') <> 'e1ff9f495ed8fc6a65c84e3e8c73c41fb046c35f5abfdd02360cf04687f4d2da' then raise exception 'manifest sha mismatch'; end if;
  insert into public.play_content_bundles (id, revision, status, manifest, manifest_sha256, review)
  values ('phonics-island-release', '1', 'published', body::jsonb, 'e1ff9f495ed8fc6a65c84e3e8c73c41fb046c35f5abfdd02360cf04687f4d2da', $vf_part${"kind":"automated_checks","manifest_sha256":"e1ff9f495ed8fc6a65c84e3e8c73c41fb046c35f5abfdd02360cf04687f4d2da","independent_review":"pending","checks":{"schema":true,"unique_answers":true,"choice_order_shuffled":true,"child_screen_no_korean":true,"no_pronunciation_score":true,"island1_unchanged":true},"evidence":"자동 검사 대체(PLAY_RUN_ORDER 2026-12-27): phonics-island 생성기 · build-release(섬 1·2 앞부분 본문 그대로 · 단독 생성과 같음 · 10.4 확인) · island3-dev-walk · choice-order · no-pronunciation-score · 소리 빠짐은 media_missing — 화면은 파일이 다 선 코스만","media_missing":735}$vf_part$::jsonb)
  on conflict (id, revision) do nothing;
  insert into public.play_bundle_releases (channel, bundle_id, bundle_revision) values ('dev', 'phonics-island-release', '1')
  on conflict (channel) do update set bundle_id = excluded.bundle_id, bundle_revision = excluded.bundle_revision;
end $vf_finish$;
