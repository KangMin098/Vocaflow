# #51 OA 출판사 4종 — 권리·접근 조사

2026-12-06 결과: **개별 책 검증 0 · 신규 목록 후보 0 · 받을 수 있는 통과 후보 0.** 네 출판사 전체에 CC BY 도서가 없다는 결론은 아니다. 이번에는 접근 조건과 실제 수신 경로에서 막혔으며, 요청 상한 500권을 확보 수량으로 세지 않았다.

| 출판사 | 실제 robots 요청 | 접근 결론 | 개별 책 검증 / 후보 |
|---|---|---|---:|
| UCL Press | 403 | 즉시 중지 | 0 / 0 |
| SpringerOpen | 404 | 허용이라고 단정하지 않고 도서 메타데이터·본문 호스트 미검증으로 보류 | 0 / 0 |
| Open Book Publishers | 429 | 즉시 중지 | 0 / 0 |
| Ubiquity Press | 200 | 현재 수집기에 적용되는 User-agent:* Disallow:/로 중지 | 0 / 0 |

robots 원문과 실제 응답 상태·사용 UA·redirect 위치는 `robots-observations.json`에 있다. Open Book Publishers의 web 도구 캐시에는 빈 Disallow가 표시됐지만 직접 요청은 429였다. 실제 응답을 우선해 재시도하지 않았다. Ubiquity는 일부 이름 붙은 bot에만 별도 허용 그룹이 있으며 현재 `VocaflowCatalog/1.0 (research)`는 해당하지 않는다. 허용 bot으로 UA를 바꾸거나 다른 호스트·미러·인증으로 우회하지 않았다. `/api/*`·인증·알림 경로도 요청하지 않았다.

## 라이선스·귀속

⑫-보강 원 요청(`docs/proposals/lcp-sourcing-request.inbox.md:330`)은 **책별 CC BY만**, NC·ND 제외, DOAB에 없는 항목 보충이다. 무료 열람·OA 또는 출판사 전체 정책만으로 책을 통과시키지 않는다. CC BY-SA도 이번의 CC BY 한정 범위에는 넣지 않았다.

접근 차단 전에 반환된 [UCL Press 공식 라이선스 안내의 검색 색인](https://uclpress.co.uk/publish-with-us/an-introduction-to-open-access-licensing/)은 책에 CC BY-NC를 권장하고 다른 조건은 개별 협의한다고 설명한다. UCL 대학의 학술논문 정책을 UCL Press 책 전체에 전이할 수 없다.

[Springer Nature의 현재 책 정책](https://www.springernature.com/gp/open-science/policies/book-policies)도 라이선스를 개별 확인해야 한다. 출판사·시점별 안내 차이, 저널 기사와 도서의 구분을 보존했다. 공식 정책의 짧은 색인 근거는 `evidence.json`에 기록했으며 책별 증거로 취급하지 않았다. Open Book Publishers·Ubiquity는 차단/금지 뒤 개별 정책·책을 요청하지 않았고 라이선스를 지어내지 않았다.

실제 책을 확인하게 되면 저자·편집자·기여자 역할, 원문 제목·판·출판사·DOI/ISBN·원문 URL, CC BY 버전·근거 URL, 텍스트·이미지의 별도 제한과 변경 표시를 보존해야 한다. 이미지를 제외해도 제3자 전재 텍스트의 권리가 자동 해결되지는 않는다. 본문·이미지 분리 추출기나 권리 판정을 이번에 구현·실행하지 않았다.

## 실제 CHECK·수신기

연결된 개발 DB의 `pg_constraint`를 SELECT 한 번 조회해 `library_seed_catalog`, `library_article_seed_catalog`, `library_books`, `library_articles`의 네 source CHECK를 확인했다. 네 출판사 키·표기 변형 모두 없다. 결과는 `db-source-checks.json`이다. CHECK를 바꾸거나 다른 소스의 `manual` 값으로 대체하지 않았다.

현재 `seed-fetchers/index.ts`의 seed FETCHERS, `scripts/acp/collect-daily.mjs`의 기사 수집 분기, `BOOK_BODY_SOURCES`, `ARTICLE_BODY_SOURCES`에도 네 출판사 수신기가 없다. 따라서 무료 HTML·PDF·EPUB의 존재를 현재 파이프라인에서 받을 수 있는 경로로 세지 않았다. 개별 본문 응답·영어·DOAB 중복 여부도 이번에 확인하지 않았다.

## 산출물·검증

- `evidence.json`: 네 출판사 근거·제한·수량·보류 사유.
- `robots-observations.json`: 실제 robots 응답. `probe-robots.mjs`는 네 robots만 요청하며 리디렉션을 따르지 않는다. 403·429·금지 관찰 후에는 **현재 실행을 재시도하지 않는다**.
- `db-source-checks.json`: 실제 DB source 제약의 SELECT 결과.
- `candidates.json`: 빈 배열. 개별 책 레코드는 생성하지 않았다.
- `static.test.mjs`: 현재 수신 계약, robots의 UA 그룹, 차단 후 중지와 허용 범위 검사.

검사 명령: `pnpm.cmd exec tsx scripts/lcp/sourcing/runs/20261206-oa-publisher-group/static.test.mjs`.

DB 쓰기·CHECK 변경·본문/PDF/EPUB/이미지 요청·기존 행 변경은 모두 0이다. 차단 해소 전 수확은 보류이며, 이후에도 책별 CC BY·적법 본문 경로·실제 수신기와 DOAB 차집합을 확인해야 한다.
