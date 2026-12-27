# 구간 가 권리 표기 결함 4건 — 원 출처 대조와 고침안 (23차-4)

- 대상: `docs/vocaflow-2.0/PLAY_BAND_GA_PROD_CONFIRM.md`의 「권리 표기 원문」 17줄. 이 문서는 고치지 않았다.
- 17줄을 모두 읽은 결과, 결함은 아래 4건이다. 나머지 13줄은 글·그림·펴냄·허락·출처 칸이 다 차 있고 형식도 맞다.
- 대조한 날: 2026-12-25. DB에는 쓰지 않았다(읽기도 하지 않음 — 위치는 코드와 문서 기록으로만 짚었다).
- 결론: 2권은 원 출처로 확인해 고침안을 냈다(Dog's Day, I Like). 2권은 원 출처 페이지에 닿지 않아 **후보에서 뺀다**(Day with my doll 33035, We Play to Learn 9765).

## 1. Dog's Day (GDL `dogs-day` · 책 id `0a567106-bcbe-483a-b62e-4a923ff87783`) — 확인됨, 고침안 있음

- 지금 표기: `“Dog's Day”. Publisher: Pratham Books. Other Credits:. Via Global Digital Library (https://content.digitallibrary.io/en/book/dogs-day/) — CC-BY-4.0`
- 결함: 글·그림 작가가 빠졌다. 빈 「Other Credits:」 조각이 끼어 있다.
- 근거:
  - `https://content.digitallibrary.io/en/book/dogs-day/` 웹 페이지는 스크립트로 그려지는 페이지라 크레디트가 보이지 않았다. 페이지 바닥글에는 「Creative Commons」만 있다.
  - GDL 목록 API `https://content.digitallibrary.io/wp-json/content-api/v1/books/en`의 이 책 항목: postLink는 위 주소, license `CC-BY-4.0`, bookId `gdl-975`.
  - GDL이 직접 내주는 EPUB `https://content.digitallibrary.io/wp-json/epub-generator/v1/book/15530`의 내용:
    - `OEBPS/3.xhtml`: 「Dog's Day Author: Sunando C Illustrator: Sunando C」
    - `package.opf`: `<dc:publisher>Pratham Books</dc:publisher>`, `<dc:contributor>Sunando C</dc:contributor>`
    - 뒤쪽 `19.xhtml`: 「Story Attribution: Other Credits: Images Attributions:」 — 세 칸이 모두 비어 있다.
    - 뒤쪽 `20.xhtml`: 「This book is CC-BY-4.0 licensed」
- 고침안 (`gdl.ts`가 만드는 형식 그대로):
  `“Dog's Day”. Author: Sunando C · Illustrator: Sunando C. Publisher: Pratham Books. Via Global Digital Library (https://content.digitallibrary.io/en/book/dogs-day/) — CC-BY-4.0`
- 확정 표의 「권리 표기」 칸: `그림 Sunando C`로 바꾸고 「⚠ 그림 작가 기록 없음」을 지운다.
- 원인 (코드, `packages/library-pipeline/src/ingest/gdl.ts`):
  1. 크레디트를 `pages[0]`(표지)에서만 읽는다. 이 책은 0~1쪽이 로고와 단계 표시이고, 크레디트는 그다음 쪽(3.xhtml)에 있다. 그래서 작가는 OPF의 contributor로 채워졌지만, 그림 작가는 비고 `credits`도 빈 값이 됐다.
  2. Story Attribution 정규식이 빈 칸일 때 잘못 잘린다. 「Story Attribution: Other Credits: Images…」에서 `\s*`가 공백을 먹고 나면 뒤쪽 조건 `(?=\s+Other Credits)`가 맞지 않는다. 그래서 「Other Credits:」 글자 자체가 storyAttribution으로 들어간다.

## 2. I Like (Let's Read `aad7b0a1-bb09-45fc-a378-d509969c33f8` · 책 id `49b7e962-a0f7-466b-acd3-e7b909994969`) — 확인됨, 고침안 있음

- 지금 표기: `… via Let's Read (The Asia Foundation), https://www.letsreadasia.org/book/aad7b0a1-…?bookLang=4846240843956224, originally published at https://africanstorybook.org/#.`
- 결함: 원 출판 주소가 사이트 첫 화면 자리표시(`/#`)라서 책 주소가 아니다.
- 근거:
  - `https://www.letsreadasia.org/book/aad7b0a1-…` 페이지는 스크립트로 그려져 내용이 비어 있었다.
  - Let's Read API `https://letsreadasia.org/api/v5/book/preview/language/4846240843956224/book/aad7b0a1-bb09-45fc-a378-d509969c33f8`의 내용:
    - AUTHOR = 「Ursula Nafula」
    - ILLUSTRATOR = 「Wiehan de Jager」
    - PUBLISHER = 「African Storybook Initiative」
    - license = 「CC-BY-4.0」
    - `originalUrl` = 「https://africanstorybook.org/#」 — 원천 자료 자체가 이 값이다. 우리가 잘못 읽은 것이 아니다.
  - 그래서 글·그림·펴냄·허락은 원천과 맞는다. 바른 ASb 원 책 주소는 원천 어디에도 없고, africanstorybook.org는 오늘 접속이 거부됐다(ECONNREFUSED). 주소를 지어 넣지 않는다.
- 고침안 (원천에 없는 원 출판 주소 구절만 뺀다 — `lets-read.ts`가 원 출판 주소가 없을 때 만드는 형식):
  `I Like (English), written by Ursula Nafula, illustrated by Wiehan de Jager, published by African Storybook Initiative, under a CC BY 4.0 license, via Let's Read (The Asia Foundation), https://www.letsreadasia.org/book/aad7b0a1-bb09-45fc-a378-d509969c33f8?bookLang=4846240843956224`
- `publication_attribution.sources`에서도 `I Like (original)` → `https://africanstorybook.org/#` 항목을 뺀다. 확정 표의 「⚠ 원 출처 URL…」 줄도 지운다.
- 원인 (코드, `packages/library-pipeline/src/ingest/lets-read.ts` 194행 근처): `httpUrl(originalUrl)`이 경로 없이 `#`만 붙은 사이트 첫 화면 주소를 그대로 통과시킨다. 경로가 `/`뿐이고 해시만 있는 주소는 원 출판 주소로 쓰지 않도록 거르고, 테스트를 하나 더한다.

## 3. Day with my doll (ASb `33035` · 책 id `3c3cb594-cf48-44fc-8283-1bde5e9b83e5`) — 후보에서 뺌

- 지금 표기: `Day with my doll, written by SophyMasimula FikileLekhuleni, illustrated by Natalie Propa, … © African Storybook Initiative 2019, …`
- 결함: 글 작가 이름이 붙어 있다. 몇 사람인지, 이름이 어디서 끊기는지 원문으로 정해야 한다.
- 대조 시도:
  - `https://www.africanstorybook.org/read/readbook.php?id=33035`: WebFetch와 curl 모두 접속 거부·시간 초과(ECONNREFUSED 129.232.178.121:443).
  - Wayback 보관본 없음(`archive.org/wayback/available` → archived_snapshots 비어 있음).
  - 웹 검색에서도 이 책의 크레디트 페이지를 찾지 못했다.
- 저장소에 남은 옛 수집 기록: `scripts/play/sourcing/island1-new-texts-20261221.json`의 license_text. 여기에는 ASb 원문이 「Author - SophyMasimula FikileLekhuleni Illustration - Natalie Propa … © African Storybook Initiative 2019」로 적혀 있다. 원천 표기 자체가 붙어 있었던 것으로 보인다.
- 띄어 쓴 이름(예: 「Sophy Masimula」·「Fikile Lekhuleni」)으로 원 출처에서 확인하지 못했으므로 이름을 추측해 고치지 않는다.
- 처리: **후보에서 뺌**. 이유는 오늘 원 출처 페이지로 작가 이름을 확인할 수 없어서다.
- 다시 넣으려면: ASb 페이지가 열릴 때 readbook 페이지(또는 ASb의 같은 책 PDF·EPUB)에서 작가 칸을 확인하고, 그 표기 그대로 고친다. 같은 제목의 그림 산책 책(#2, ASb 10428)은 이 결함과 관계없다.

## 4. We Play to Learn (ASb `9765` · 책 id `655bb0f3-2072-4b2c-90f0-cd9bcd181d57`) — 후보에서 뺌

- 지금 표기: `We Play to Learn, written by Jacan Oyenya Ismail, illustrated by Wiehan de Jager, Catherine Groenewald, N/A, Felicity Bell, Vusi Malindi, … © Arua Core Ptc 2015, …`
- 결함: 그림 작가 목록에 「N/A」가 한 칸 들어 있다.
- 대조 시도:
  - `https://www.africanstorybook.org/read/readbook.php?id=9765`: 접속 거부(위와 같음).
  - Wayback 보관본 없음. 웹 검색에서도 찾지 못했다.
- 저장소에 남은 옛 수집 기록: `scripts/play/sourcing/import-r4-asb.result.json`과 `island1-new-texts-20261221.json`. 두 곳 모두 ASb 원문이 「Illustration - Wiehan de Jager, Catherine Groenewald, N/A, Felicity Bell and Vusi Malindi」로 적혀 있다. 「N/A」는 원천 표기에서 온 것으로 보인다.
- 「N/A」 자리가 비어 있는 그림 작가인지 단순 입력 흔적인지는 원 출처로만 판단할 수 있다.
- 처리: **후보에서 뺌**. 이유는 오늘 원 출처 페이지로 그림 작가 목록을 확인할 수 없어서다.
- 다시 넣으려면: ASb 페이지가 열릴 때 그림 작가 칸을 확인한다. 「N/A」가 원천 표기 그대로라면, 그 칸만 뺀 고침안을 쓸 수 있다: `illustrated by Wiehan de Jager, Catherine Groenewald, Felicity Bell, Vusi Malindi`. 확정 표 칸은 이미 이렇게 되어 있다. 단 이 고침안은 원천 확인 뒤에만 쓴다.

## 표기가 들어 있는 곳과 바꿀 일 (계획만 · DB 쓰기는 승인 뒤)

- 저장 위치:
  - `library_books.curation_metadata.publication_attribution`(`vocaflow/book-attribution@1`: `credit` · `license` · `sources[]` · `authors` · `illustrators` · `publisher`)
  - `library_books.curation_metadata.attribution`(수집 때의 `attribution` 문자열)
- 이 값을 읽는 곳:
  - `apps/web/src/lib/library/book-attribution.ts`의 `parseBookAttribution`
  - `apps/web/src/lib/play-content/original-books.ts` 56행 — Play 「원작 그림책」이 이 값을 보여 준다.
- 바꿀 일:
  1. Dog's Day(`0a567106-…`): `publication_attribution`을 이렇게 바꾼다.
     - `credit` → 위 고침안
     - `illustrators` → `["Sunando C"]`
     - `authors` → `["Sunando C"]`(그대로인지 확인)
     - `attribution` 문자열도 같은 고침안으로 바꾼다.
  2. I Like(`49b7e962-…`): `publication_attribution`을 이렇게 바꾼다.
     - `credit` → 위 고침안
     - `sources`에서 `(original)` 항목을 뺀다.
     - `attribution` 문자열도 같이 바꾼다.
  3. jsonb 전체를 덮어쓰지 않는다. 기존 값을 읽은 뒤 `publication_attribution`(과 `attribution`) 키만 `jsonb_set`으로 바꾼다. SQL 전문·SHA-256·복구 SQL(기존 값 되돌리기)을 보여 주고 사용자 승인을 받은 뒤 적용한다.
  4. 33035와 9765: DB는 바꾸지 않는다. 운영 확정 후보 목록(`scripts/play/open-books/reviews/r11/prod-candidates-ga.json` 기반 확정 문서)에서만 뺀다. 쓰임 `draft`는 그대로 둔다.
  5. 코드 재발 방지 (별도 커밋):
     - `gdl.ts`: 크레디트를 표지 다음 몇 쪽까지 찾는다. 빈 Story Attribution 정규식을 고친다.
     - `lets-read.ts`: 자리표시 원 출판 주소를 거른다.
     - 두 곳 모두 테스트를 더한다.
     - 다시 수집하면 1·2번은 자동으로 바르게 나오지만, 이미 들어간 행은 3번 절차로만 고쳐진다.
