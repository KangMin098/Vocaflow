<!-- scripts/lcp/sourcing/runs/20261206-scp-series/README.md -->
# SCP 연작 카탈로그 준비

2026-12-06, 목록만 확보. 본문·이미지 내려받기, DB 쓰기, 발행은 하지 않았다.

- 수집: `node scripts/lcp/sourcing/runs/20261206-scp-series/harvest.mjs`
- 검증: `node --test scripts/lcp/sourcing/runs/20261206-scp-series/harvest.test.mjs`
- 소개 검증: `pnpm exec tsx scripts/lcp/sourcing/runs/20261206-scp-series/validate.ts`
- 출력: `scp-series.jsonl` 60행. 전체 허브 색인 331개 중 평점순으로 검사하며, 부적합 구성글 37개 연작·번역 2개 연작·구성글 관계 부족 39개 연작을 제외했다. 한 연작 안에서 위험한 글만 빼고 완전한 연작인 것처럼 표시하지 않는다.

[Series Hub](https://scp-wiki.wikidot.com/series-archive)는 SCP·Tale·GoI 문서가 연작에 함께 들어갈 수 있다고 설명한다. [Canon Hub](https://scp-wiki.wikidot.com/canon-hub)는 공유 세계관을 별도로 묶는다. 두 종류의 `series-hub`/`canon-hub` 태그를 Crom 공개 GraphQL 색인에서 조회했다. 원 Wikidot HTML을 자동 수집하지 않는다. API의 `source`·`textContent`·이미지 필드는 요청하지 않는다.

[공식 Licensing Guide](https://scp-wiki.wikidot.com/licensing-guide)는 원작·위키·저자 귀속과 CC BY-SA 배포를 요구한다. 각 허브와 구성글의 저자 귀속(전체 595개 관계, 이름 누락 0)을 보존했지만, 색인의 `_licensebox` 표시는 실제 라이선스 상자 검증을 대신하지 않는다. 항목별 예외 및 다른 라이선스 버전은 미확인이다. 따라서 60행 모두 `item_license_verified=false`와 `rights_hold_reason`을 유지한다. 이미지와 제3자 자료는 대상에서 제외한다.

구성글 목록은 `wikidotInfo.children`의 부모 관계로 확인한 범위다. 모든 관련 글을 담았다는 보장이 없으므로 `complete=false`, 공식 읽는 순서는 `reading_order=null`로 둔다. 생성일·평점·API 배열 순서를 읽는 순서로 바꾸지 않는다. 허가된 공식 목차 경로가 있어야 이 부분을 확정할 수 있다.

기존 카탈로그 병합 준비는 `series.existing_item_links`에 `scp_wiki/source_id` 관계로 저장했다. 개별 이야기를 같은 작품의 다른 판본으로 합치지 않는다. 로컬 수확 스냅샷(`runs/catalog/scp_wiki.jsonl`)과 일치한 구성글 관계는 5개다. 이는 실시간 DB 대조 결과가 아니므로 적재 담당자가 현재 행과 다시 맞춰야 한다.

`Antimemetics Division`은 구성글 2편의 `body-horror` 태그 때문에 대상에서 빠졌다. 요청 예시라는 이유로 청소년 부적합 제외 규칙을 완화하지 않았다. API의 번역 연결도 보수적으로 제외했으며, 근거는 `audit.json`에 남겼다.

재실행은 캐시를 재사용한다. 같은 날짜·같은 입력·같은 편집 값이면 외부 호출 0·출력 변경 0이다. 캐시는 본문이 없는 메타데이터만 포함한다. 캐시를 지우면 최신 색인을 다시 읽지만 기존 DB에는 여전히 쓰지 않는다.
