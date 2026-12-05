# LCP 소싱 P3 — 기사형 콘텐츠 자리 (제안)

> 상태: **제안**(구현하지 않음). ⑧(2026-12-05)에서 기사형 소스의 **목록만** 카탈로그에 넣었다. 발행할 자리가 없어 적재·발행은 하지 않는다.

## 지금 있는 것
- 카탈로그 `library_seed_catalog` 에 `curation_meta.content_type = 'article' | 'chapter'` 행이 있다:
  SCP 위키(CC BY-SA 3.0) · Simple English Wikipedia(CC BY-SA 4.0) · Wikinews(CC BY 2.5/4.0) · Global Voices(CC BY 3.0) · Our World in Data(CC BY 4.0) · OpenStax·Open Textbook Library(장 단위) · NASA·VOA(미국 정부물 — hold).
- 주문은 `kind: 'article'` 로 이 행만 고른다(도서 주문에 섞이지 않는다). `after: candidates_only` 로 후보 제시까지만 된다.
- 동일조건(SA) 행은 `rights.share_alike=true`, 행마다 `attribution_text` 가 있다.

## 왜 도서 화면에 넣지 않는가
- 도서 리더는 장(chapter) 구조·표지·챕터 단어장(`trg_lb_publish_word_sets`)을 전제로 한다. 500–2,000단어 한 편짜리 글을 책으로 넣으면 1장짜리 책이 수백 권 생기고 서가가 망가진다.
- 이미 `library_articles`(ACP 수집 — 95,600행)가 짧은 글을 담는다. 같은 성격의 글은 그쪽으로 가는 것이 맞다.

## 제안
1. **적재 대상**: 도서가 아니라 `library_articles`. 필요한 열·키:
   - `source` CHECK 에 새 기사 소스 추가(ACP 소스 목록과 별도 — 마이그레이션 필요).
   - 출처 표시 의무 키: `attribution`(원문 URL·저자/기여자·라이선스 명칭·라이선스 URL·「변경함」 표시) · `derived_license`(SA 면 원 라이선스와 같은 값) · `share_alike`.
2. **화면**: 기존 짧은 글 리더 하단에 출처 표시 블록(위 키를 그대로 출력). SA 글의 수준별 개작본에도 같은 블록 + 「CC BY-SA — 개작본도 같은 라이선스」.
3. **분리**: 퀴즈·단어장·해설은 지금처럼 본문과 다른 레코드에 둔다(확인만 — 본문 jsonb 에 섞지 않는다).
4. **주문 경로**: `request.mjs commit` 의 `kind=article` 분기가 `library_articles` 로 넣도록(지금은 도서 표로만 간다 → article 은 candidates_only 로 막아 둠).

## 사람이 정할 것
- 기사형을 도서 서가와 같은 「라이브러리」에 보일지, 별도 「읽을거리」 탭으로 둘지.
- SCP 위키처럼 공포 소재가 많은 소스의 연령 기준(지금은 gore·adult·sexual 태그만 제외).
