<!-- scripts/lcp/sourcing/runs/20261206-horizon/README.md -->
# Horizon 적격성·목록 준비

2026-12-06: 공개 목록 2페이지에서 고유 기사 후보 51행을 `horizon.jsonl`에 준비했다. 다음 목록 요청은 HTTP 429여서 즉시 중단했고 재시도하지 않았다(`access-stop.json`). 이후 처리는 캐시만 사용했다. 800행 목표를 달성했다고 하지 않는다. 본문·이미지 다운로드, DB 쓰기·발행은 모두 0이다.

[공식 재게시 지침](https://projects.research-and-innovation.ec.europa.eu/en/horizon-magazine/republish-our-stories)은 Horizon 기사에 CC BY 4.0을 명시한다. 원저자 이름, 원문 연결, Horizon 출처, 변경 표시를 유지해야 한다. 번역도 허용한다. 공식 임베드에 포함된 조회수 카운터를 삭제하지 말아 달라는 별도 요청도 있다. 이를 현재 리더에서 처리하는 방식은 미검증이다. 사진은 캡션별 조건이 달라 전부 제외한다.

[공식 About](https://projects.research-and-innovation.ec.europa.eu/en/horizon-magazine/about-horizon)은 영어로 발행하는 일반 독자용 과학 기사임을 확인해 준다. 특정 아동 연령·학년·CEFR·Lexile 표기는 확인되지 않았다. 중학생 수준이라고 자동 지정하지 않았다. 기사별 본문 길이·난이도는 이번 범위에서 측정하지 않았다.

[robots.txt](https://projects.research-and-innovation.ec.europa.eu/robots.txt)는 공개 Horizon 목록을 금지하지 않는다. 렌더링 자원을 제외한 core/profiles 및 admin/search/user 등 기술 경로는 차단돼 있다. 공개 페이지의 `?page=` 목록만 사용했다. 공식 지침에서 RSS와 재게시 버튼을 안내하지만, 기사 HTML을 담을 수 있는 RSS·`/en/article/modal/...`은 본문 금지 범위 때문에 요청하지 않았다. `/jsonapi`와 `/sitemap.xml` 탐색은 각각 404였다. 이를 성공한 API나 본문 수집기로 표시하지 않았다.

현재 후보 51행 중 원저자·공식 인기순위가 확인된 것은 같은 5행이다. 인기 숫자는 중복된 이미지/제목 링크를 각각 세지 않고 공식 상위 5기사 순서를 유지했다. 나머지 인기와 원저자는 미확인이다. 개별 기사 발행일도 미확인으로 null을 보존했다. 사이트가 2013년에 시작했다는 사실을 각 기사의 발행연도로 쓰지 않았다.

51행 전부 `item_license_verified=false`, `rights_hold_reason`, `body_source=null`을 유지한다. 사이트 정책을 확인한 것과 항목별 라이선스·귀속·날짜를 확인한 것을 구분한다. 개발 DB SELECT 결과 seed/article source CHECK에 horizon은 없다. 저장소에도 등록된 목록·본문 수집기는 없었다. 적재 전 항목별 확인, source 등록과 승인된 CHECK 확장, 원저자/변경표시/출처/카운터 처리 계약이 필요하다.

검증: `node --test scripts/lcp/sourcing/runs/20261206-horizon/harvest.test.mjs` 3개 통과, `node --check .../harvest.mjs` 통과. `node .../harvest.mjs --offline`은 외부 요청 0이며 동일 입력에서 출력 변경 0이다. 접근 제한 이후에는 오프라인 처리를 유지한다.
