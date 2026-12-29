# 말벗 움직임 그림 납품 — 2026-12-29

30친구 × 두 모습(60벌)의 새 자세 540장, atlas 60장, 검수 합본 60장, 4초 검수 영상 60편을 개발 Storage에 올렸다. 공개 GET으로 720개 전부 원본 SHA-256과 바이트 수를 대조했다. 총 185,104,894바이트다. 기존 객체를 덮거나 삭제하지 않았다.

- 그림 660개: `book-reader-assets/play-motion/friends-motion/20261229-v1/` — 168,667,898바이트.
- 영상 60개: `play-story-anim/play-motion/friends-motion/20261229-v1/` — 16,436,996바이트. 그림 버킷은 MP4를 허용하지 않아 기존 영상 버킷을 사용했다. 버킷 정책은 바꾸지 않았다.
- 각 경로는 `<친구>-<a|b>/<파일명>-<sha256 앞16자리>.<확장자>`다. 자세는 `poses/` 아래에 있다. 파일별 전체 SHA-256·크기·버킷·경로·atlas 좌표·검수 잔여 차이는 `apps/web/src/lib/play-world/motion/friends-motion-bundle.json`에 있다. JSON은 저장소에 두며 이미지 전용 버킷에 거짓 MIME으로 올리지 않는다.
- DB: 이 자산은 기존 `motion-bundle.json`처럼 코드 목록으로 연결된다. 새 DB 표·행·마이그레이션은 필요 없으며 적용하지 않았다. Storage 업로드에 따른 `storage.objects` 메타데이터만 Storage API가 기록했다.

`friendMotionPreview(name, look, storageOrigin, playFriends)`는 `playFriends`를 명시한 개발 검수 호출에서만 주소와 atlas 데이터를 돌려준다. 기본값은 꺼짐이다. `storageOrigin`은 호출 환경에서 전달한다. 기존 `flip-assets.ts`·말벗 시트·학습 코스·운영 스위치는 바꾸지 않았다.

이 그림은 품질 승인 상태가 아니다. `qualityApproved`, 각 벌의 `quality.approved`, `headScaleToleranceVerified`는 모두 false다. 한 번 재작화 뒤에도 걸음 교차·성장 비율·귀/꼬리/무늬/장식 수·자리 차이가 남았으며, rest-blink도 모든 벌에서 원본 자세와 정확히 같지 않다. 머리 크기 ±3%는 전량 확증하지 못했다. 특히 Ren b 일부 걷기의 귀 끝, Lum b 뒤돌기의 감은 눈, Gav의 약한 앉기/뒤돌기와 추가 아래 물결을 기록했다. Gav 일부는 알파 경계 최하단과 몸 최하단이 달라 몸 기준선 조건을 충족하지 않는다. 코드 등록·업로드 성공을 그림 품질 통과로 취급하지 않는다.

제작·재작화·합본·영상 확인 기록과 원본은 저장소 밖 `D:/workspace/projects/vocaflow/play-codex-out/friends-motion/README.md`에 보존한다. `publish.cjs`·`upload-plan.json`·`upload-receipts.json`은 같은 출력 폴더에 있다. 업로더는 입력 해시 확인 → 존재 확인 → 없는 객체만 업로드(`upsert:false`) → 공개 GET 해시 대조 순서로 실행한다. 재실행은 같은 객체를 덮지 않고 원격 바이트를 다시 확인한다. 원격 조회·업로드 실패는 성공으로 세지 않는다.
