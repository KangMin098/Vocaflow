<!-- scripts/lcp/sourcing/runs/20261206-wikisource-refresh/README.md -->
# Wikisource 갱신 누락 카탈로그 준비

2026-12-06 개발 DB를 SELECT로 확인했다. `library_seed_catalog`의 wikisource 행은 0, 해당 source CHECK 허용은 false, `library_books` source CHECK 허용은 true였다. 코드도 `BOOK_BODY_SOURCES`와 실제 `ingest/wikisource.ts`는 있고 seed 허용 목록·목록 수확기는 없었다. 이번 작업에서는 CHECK·DB·기존 발행본을 바꾸지 않았다.

`node scripts/lcp/sourcing/runs/20261206-wikisource-refresh/harvest.mjs`는 새 목록 `wikisource.jsonl`을 만든다. `existing-source-ids.json`은 위 SELECT 시점의 빈 목록이다. 실제 DB가 변한 뒤 다시 갱신하려면 현재 source_id 목록으로 이 스냅샷을 새로 준비해야 한다. 오래된 빈 목록으로 재실행한 것을 실시간 누락 검사라고 부르지 않는다.

결과는 갱신 누락 분류 12개·고유 1,261페이지에서 확인한 소설 후보 195행이다. 비소설/장르 미확인/시·영화·만화 등 1,046행, 확인된 발행연도 1931–1963 밖 10행, 번역/비영어 원작 10행을 제외했다. 연도 확인 164, 원작 언어 영어 명시 113, 저자명 확인 145다. 미확인 값을 지어내지 않았으며 195행 모두 권리 hold 사유를 유지한다. 500건을 채우려고 장르·연도 미확인 자료를 끼워 넣지 않았다.

## API·재사용 근거

1. [Wikimedia 이용약관 §12](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use#12._API_Terms)는 공개 API 사용에 User-Agent·Robot 정책·API Etiquette 준수를 요구한다.
2. [API Etiquette](https://www.mediawiki.org/wiki/API:Etiquette)에 따라 연락 경로가 있는 식별 UA, GET, 요청 직렬화, 1.2초 간격, `maxlag=5`, 성공 응답 캐시를 사용한다. 인증·차단 우회와 병렬 요청은 하지 않는다.
3. 페이지의 `info/categories/pageprops/revisions(ids,timestamp)`와 Wikidata 구조화 데이터만 읽었다. `parse`, `extracts`, revision content, 이미지, 스캔본, XML 본문 덤프는 받지 않았다.
4. [Wikidata 구조화 데이터는 CC0](https://www.wikidata.org/wiki/Wikidata:Licensing)다. 위키 사이트 전체의 CC BY-SA 바닥글을 원작 라이선스로 쓰지 않았다.
5. [PD-US-no-renewal 템플릿](https://en.wikisource.org/wiki/Template:PD-US-no-renewal)은 미국에서 1964년 이전에 출판되고 갱신되지 않은 저작물의 미국 PD 근거다. 한국 PD·최초 발행국·저자/번역자의 국적·해외 권리까지 증명하지 않는다. 항목별 현재 분류와 revision ID를 보존하고 추가 확인 전 hold로 둔다.

## 인기·본문 경로·중복

Wikimedia Analytics의 2026-11 월간 top-1,000 조회수에서 후보 2개가 확인됐다: Dream-Quest 503, Shadow Over Innsmouth 369. 나머지 193개는 미확인이지 0이 아니다. 누락 신호에 임의 순위를 주지 않았다. `audit.json`의 `popularityError=null`은 API 성공을 뜻하며 모든 후보의 인기가 측정됐다는 뜻은 아니다.

현재 본문 ingester의 식별자 문자 검사를 통과한 경로는 193개다. 나머지 2개는 `body_source=null`과 `ingest_hold_reason`으로 표시했다. 경로 존재가 다운로드·처리 성공을 뜻하지 않는다. 본문 실행은 하지 않았다.

로컬 수확 스냅샷들과 제목이 일치한 후보는 43개, 제목·저자가 함께 일치한 후보는 26개다. `dedupe_candidates`는 병합 준비 자료이며 DB 병합을 실행하지 않았다. 제목만 같은 행은 `title_only_unverified`로 두었다. SE 우선 등 기존 대표 규칙을 적용하는 최종 dedupe는 적재 담당자에게 남아 있다.

검증: `node --test scripts/lcp/sourcing/runs/20261206-wikisource-refresh/harvest.test.mjs` 5개 통과. `node --check .../harvest.mjs` 통과. 캐시 재실행은 외부 호출 0이며 동일 날짜·입력에서 출력 변경 0이다. 본문·이미지 다운로드, DB 쓰기·발행은 모두 0이다.
