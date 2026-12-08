# everyEn Play · 소리 섬 생산

`apps/web/src/lib/play-content/island-one.ts`의 주제·대조·5일 활동 명세를 `/admin/play`와 같은 `assemblePlayUnit` / `appendFactoryUnit`으로 조립한다. 기존 네 유닛·20코스의 본문과 순서는 보존한다. 다섯 묶음은 V0 안의 콘텐츠 위치이며 별도 숙달 등급이 아니다.

## 재생성

저장소 루트에서 실행한다. 모두 로컬 파일 작업이며 DB를 적용하지 않는다.

```powershell
node scripts/kids/expansion/build.cjs
python scripts/kids/expansion/encode-images.py
powershell -NoProfile -File scripts/kids/expansion/generate-audio.ps1
node scripts/kids/expansion/build-seed.cjs
```

- `build.cjs`: 실제 30유닛·150코스 JSON, 유닛 명세와 음성 대본을 다시 만든다. 같은 명세면 같은 결과이며 누락 자산 수를 출력한다.
- `encode-images.py`: 기록한 image_gen 원본을 무손실 WebP로 변환한다. 같은 바이트는 재사용하고 기존 경로의 다른 바이트는 쓰기 전에 거절한다. 새 그림은 새 개정 경로를 사용한다. 원본 경로가 없으면 생성 도구 원본을 다시 연결한다. 프롬프트는 `*-image-prompts.json`과 `image-prompts.json`에 있다.
- `generate-audio.ps1`: 설치된 Heami/Zira로 미리 녹음한다. 등록한 해시와 기존 바이트가 같으면 재사용하며, 변조·등록 파일의 `-ForceClip` 덮어쓰기는 거절한다. 새 음성은 새 개정 경로를 사용한다. `-ForceClip`은 해시 등록 전 개발 파일에만 쓴다. 생성은 임시 파일에서 검증한 뒤 옮기므로 실패해도 원본을 덮지 않는다. 학습·평가 화자는 다르며 공개 평가 파일명은 문항 주소다. 정답 낱말을 파일명에 넣지 않는다.
- `build-seed.cjs`: 실제 조립 결과와 내용 해시에 결속한 검토 가능한 SQL만 만든다. DB 연결·적용 기능이 없다. 이미 같은 개정이 발행돼 있으면 동일 본문만 허용하며 다른 현재 발행을 덮지 않는다.

## 발행 관문

1. 실제 `dictionary_kid_core` V0와 `shared_dictionary.kid_safe=true`를 확인한다. 로컬 낱말 정의는 DB 승인으로 간주하지 않는다.
2. 원화·다른 평가 그림·녹음 대본·실제 파일 해시·정답의 유일성과 위치 분산을 검토한다. 결과는 AI 검토로 표시한다.
3. `/admin/play`에서 명세 → 조립 → AI 검토 → iPad WebKit 두 방향 미리보기 → 발행을 진행한다. 바뀐 미디어·개정·검토 해시는 다시 확인한다. 미리보기는 학습 영수증을 만들지 않는다.
4. 진행 중 코스는 시작한 개정으로 마친다. 새 개정은 다음 코스부터 쓰며 과거 발행은 수정하지 않는다.

신규 개발 DB SQL은 중앙 정책에 따라 전문·SHA 승인 후 적용한다. 전후 체크포인트는 `checkpoints.sql`을 사용한다. `PLAY_BUNDLES_ENABLED`는 DB 적용과 수용을 마친 환경에서만 켠다.

게임·챈트·그림 이야기·책 재생은 노출이다. 말하기 점수와 녹음 서버 보관은 없다. 보호자가 켠 기기 보관만 자녀별 IndexedDB에 최대 10개 남긴다. 실제 어린이·물리 iPad·교육 효과 검증은 자동 테스트와 구분한다.

## 개발 DB·실제 로그인 수용

승인된 마이그레이션 적용 뒤 격리된 로컬 Next 서버에 `PLAY_BUNDLES_ENABLED=1`, `KIDS_CURRICULUM_ENABLED=1`, `KIDS_REWARDS_ENABLED=1`, `DEV_ADMIN_BYPASS=0`을 설정한다. 기본 드라이버 주소는 `http://localhost:3230`이다.

- `node scripts/kids/expansion/live-acceptance.cjs --run-dev-write`: 실제 개발 계정·소유권·저장·채점·배치→승급을 검증한다. 합성 자녀의 완료 시각만 서로 다른 과거 날짜로 옮겨 날짜 경계를 확인한다. 실제 하루 경과 검증은 아니다.
- `node scripts/kids/expansion/live-admin-acceptance.cjs`: 실제 제작·검수 계정을 분리해 같은 초안의 공용 어드민 관문과 WebKit 두 방향 미리보기를 확인한다. 기본 발행을 바꾸지 않고 초안을 남긴다.
- `node scripts/kids/expansion/live-learner-ui.cjs --run-dev-write`: 정상 로그인·보호자 입력·배치·실제 활동·새 탭 이어하기를 Chrome과 WebKit 두 방향에서 확인한다.

계정 값은 중앙 비공개 개발 설정에서만 읽으며 출력·추적 파일·브라우저 인증 파일에 남기지 않는다. 합성 프로필·영수증·초안은 삭제하지 않는다. 드라이버 재실행은 합성 기록을 추가하므로 읽기 전용이 아니다. 인증 정리는 현재 세션에 한정한다.
