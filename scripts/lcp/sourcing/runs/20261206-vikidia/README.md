<!-- scripts/lcp/sourcing/runs/20261206-vikidia/README.md -->
# Vikidia 수확 적격성

2026-12-06: 수확 불가, 카탈로그 0행. 본문·이미지·DB 쓰기 0. 기존 발행본 변경 없음.

1. [실제 robots.txt](https://en.vikidia.org/robots.txt)는 HTTP 200이며 `Disallow: /w/`로 `/w/api.php`도 막는다. `/w/load.php`, resources, skins, extensions 예외는 렌더링 자원용이다. Special·Template 경로도 금지돼 있다. API와 목록 요청을 하지 않았다.
2. 허용 경로인 [Vikidia:Copyrights](https://en.vikidia.org/wiki/Vikidia:Copyrights)를 한 번 요청했으나 HTTP 403, `Just a moment...` 봇 확인 페이지가 반환됐다. 쿠키·참조자·사용자 에이전트 위장이나 다른 경로 우회 없이 중단했다.
3. 영어 호스트는 존재하지만 현행 약관, 본문 CC BY-SA 버전·예외, 변경 표시·귀속 방식, 개별 revision/기여자, 어린이·청소년 실제 읽기 수준은 확인하지 못했다. 검색에 나온 공유 이미지의 CC BY-SA를 본문 라이선스로 적용하지 않았다.
4. 개발 DB `pg_constraint` SELECT 결과 seed와 article source CHECK 모두 vikidia 미허용이다. 저장소 검색에서도 실제 목록·본문 수집기와 지원 source 등록이 없었다. API URL을 단순히 구성할 수 있다는 이유로 본문 지원이라고 표시하지 않았다.

현재 적격성 결과는 `result.json`, robots 원문은 `eligibility.json`, 법률 페이지 응답 상태는 `legal.json`에 있다. `probe.mjs`와 `legal.mjs`는 접근 조건 확인용이며 카탈로그 수확기가 아니다. 재실행은 새 네트워크 확인이므로 승인된 공식 경로가 바뀌기 전에는 반복할 필요가 없다.

승인된 API/덤프 경로와 재사용 조건이 제공되면 그 경로에서 영어 main namespace·항목별 라이선스·revision·기여자·분량/난이도를 먼저 확인한다. 허용 경로 확보 없이 수확기를 추가하지 않는다.

검증: `node --test scripts/lcp/sourcing/runs/20261206-vikidia/eligibility.test.mjs` 3개. `eligibility.mjs` 재실행은 로컬 파일만 읽으며 새 API·본문 요청과 DB 쓰기 0이다.
