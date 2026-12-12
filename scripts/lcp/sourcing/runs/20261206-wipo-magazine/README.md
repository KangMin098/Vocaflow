# #45 WIPO Magazine — 2026-12-06 메타데이터 조사

**받을 수 있는 통과 후보 0, 신규 목록 후보 0.** WIPO의 공개 라이선스 가능성은 확인했지만 기사별 귀속·예외와 본문 수집 경로가 확인되지 않았고 현재 수집기·DB CHECK도 미지원이므로 수확·적재하지 않았다. 관찰한 호 4개는 권리 근거 조사 자료이며 카탈로그 후보가 아니다.

## 공식 정책과 호별 차이

[WIPO Terms of Use](https://www.wipo.int/en/web/terms-of-use)는 별도 제한 콘텐츠를 예외로 두면서 새 온라인 콘텐츠에 CC BY 4.0을 적용한다. WIPO 출처와 변경 표시가 필요하며, 제3자 콘텐츠와 WIPO 로고·휘장·후원 암시는 별도 취급한다. **이미지를 제외해도 제3자 전재·인용 등 텍스트의 예외가 해결되는 것은 아니다.**

| 호 | 관찰한 라이선스 | 근거·확인 수준 |
|---|---|---|
| [2016년 6호](https://www.wipo.int/publications/en/details.jsp?id=4158&plang=EN) | CC BY 3.0 IGO | 공식 PDF 저작권 안내의 검색 색인. 실제 PDF는 열지 않음 |
| [2021년 1호](https://www.wipo.int/publications/en/details.jsp?id=4544&plang=EN) | CC BY 3.0 IGO | 공식 서지 License 이미지의 대체 텍스트에 명시 |
| [2024년 1호](https://www.wipo.int/publications/en/details.jsp?id=4723&plang=EN) | CC BY 4.0 | 공식 CC BY 4.0 목록 + 검색 색인의 호 저작권 안내. 서지 License 필드는 빈 상태 |
| [2025년 1호](https://www.wipo.int/publications/en/details.jsp?id=4798&plang=EN) | CC BY 4.0 | [공식 CC BY 4.0 목록](https://www.wipo.int/publications/en/creative_commons.jsp?id=101) + 검색 색인의 호 저작권 안내 |

관찰 4개를 전체 호·400기사에 일반화하지 않는다. 일반 정책의 CC BY 4.0으로 과거 CC BY 3.0 IGO 표기를 바꾸지 않는다. 호의 편집자를 모든 기사 저자로 지정하거나, 목록 설명에 등장하는 인터뷰 대상자를 byline으로 간주하지 않는다. 향후 후보에는 실제 저자·공동저자, WIPO 발행처, 원문 URL·제목·호/날짜, 확인한 라이선스 버전·근거, 텍스트 예외·변경 표시가 필요하다. 이번에는 기사 본문을 요청하지 않아 이 확인을 완료하지 않았다.

## robots·접근

[robots.txt](https://www.wipo.int/robots.txt)의 User-agent:* 규칙에서 공개 magazine index/latest·terms·publication details 경로는 금지되지 않았다. `/o/`, `/c/`, `/do/`, `/images/`, `/shared/`, `/publications/*/series/*.html` 등은 금지이며 구체적인 Allow 예외도 있어 단순히 사이트 전체 허용이라고 볼 수 없다. Crawl-delay는 관찰되지 않았다. robots는 저작권 허락이나 무제한 대량 접근 보장이 아니다.

[Magazine 목록](https://www.wipo.int/en/web/wipo-magazine)과 [latest 목록](https://www.wipo.int/en/web/wipo-magazine/latest), 공식 서지 페이지는 도구에서 표시되었다. `tind.wipo.int`의 두 서지 페이지는 도구에서 접근 불가였고 HTTP 상태는 미제공이다. 이를 403·429라고 단정하거나 우회하지 않았다. 이 별도 호스트의 robots는 미확인으로 남긴다. 다운로드 링크가 존재한다는 사실을 본문 응답 검증으로 세지 않는다.

## 실제 수신 경로와 CHECK

연결된 개발 DB에서 `pg_constraint`와 `pg_get_constraintdef`를 **SELECT 한 번** 실행했다. 원문·기사·도서 행은 조회하지 않았고 결과는 `db-source-checks.json`에 저장했다.

| 대상 | 확인 결과 |
|---|---|
| `library_seed_catalog_source_check` | wipo / wipo_magazine 없음 |
| `library_article_seed_catalog_source_check` | 없음 |
| `library_articles_source_check` | 없음 |
| `library_books_source_check` | 없음 |
| `seed-fetchers/index.ts`의 실제 FETCHERS | WIPO 없음 |
| `scripts/acp/collect-daily.mjs`의 수집·ingest 분기 | WIPO 없음 |
| `sourcing/article-commit.ts:16`의 ARTICLE_BODY_SOURCES | WIPO 없음 |
| `sourcing/committable.ts`의 BOOK_BODY_SOURCES | WIPO 없음 |

`manual` 등 다른 소스 키를 대용으로 사용하지 않았다. CHECK 변경·수집기 구현·DB 쓰기는 이번 작업 범위 밖이며 수행하지 않았다.

향후 본문 수집기는 검증된 기사 본문 텍스트와 저자·텍스트 권리 표시를 보존하면서 이미지·표지·로고·사진 크레딧·삽입 미디어를 분리해야 한다. 이미지 URL 자체를 요청·저장하지 않아야 한다. PDF 본문·OCR을 현재 HTML 수집 경로로 가장해서도 안 된다. **이번에 이런 추출기를 구현하거나 본문으로 시험한 것은 아니다.**

## 산출물·검증

`evidence.json`: 정책·robots·호별 관찰과 한계. `db-source-checks.json`: 실제 DB의 source 제약 정의. `status.json`: 0/hold 사유와 미실행 범위. `candidates.json`: 빈 배열.

검사: `pnpm.cmd exec tsx scripts/lcp/sourcing/runs/20261206-wipo-magazine/static.test.mjs`. 본문·PDF·이미지 요청, DB 쓰기, CHECK·기존 행·발행본 변경은 모두 0이다. 실환경 기사 추출과 개별 귀속 확인은 미실행이다.
