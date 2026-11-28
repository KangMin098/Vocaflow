# 콘텐츠 결함 — 장 본문 첫 줄에 장 표식(제목 + 원문 URL)이 남음

> 기록 2026-10-19 · Claude Code · 발견 경로: 학습자 화면 Tines 감사 S0 눈 확인(`docs/design/learner-tines-audit.md` B19).
> **판정: 출처 표기 자체는 정상 데이터, 본문에 표식 줄이 남은 것은 가공 결함.** DB 는 고치지 않았다(조회만). 출처를 지우지 않는다.

## 증상

읽기 화면(`/text/[id]?mode=read`) 본문 첫 줄이 `CHAPTER 1. Marley's Ghost▮https://standardebooks.org/ebooks/charles-dickens/a-christmas-carol/text/chapter-1` 로 보인다.
`▮` 자리는 제어 문자 U+001E(RECORD SEPARATOR)다. 이 URL 의 「org」 를 누르면 단어 풀이 팝업이 「사전에 없는 단어」로 열린다.

## 재현

| 항목 | 값 |
|---|---|
| 화면 | `/text/859e0b09-6dcc-4c70-97ee-7563341bf8d4?mode=read` (검증 계정 `runtime-test-0705`) |
| texts.id | `859e0b09-6dcc-4c70-97ee-7563341bf8d4` — 「A Christmas Carol — Marley's Ghost」, `content` 는 NULL(본문은 뷰가 채움) |
| library_books.id | `66b084a0-72a1-414a-98ea-3c27308772fc` · source `standard_ebooks` · published |
| 장 | `library_chapters_master` chapter_idx 1 · content_hash `ec39bf90e07d492ead941ecb37f35e093a8e79fd1ba660efb43c83a177e612d1` |
| 본문 앞 160자 | `CHAPTER 1. Marley's Ghost\u001ehttps://standardebooks.org/ebooks/charles-dickens/a-christmas-carol/text/chapter-1\n\nMarley was dead, to begin with. …` |
| 이미 분리된 값 | 같은 행 `chapter_title` = `Marley's Ghost` · `source_href` = 위 URL(정확히 일치) |

조회(읽기 전용, 2026-10-19): `select left(cc.content,160) from library_chapters_master lcm join content_chunks cc on cc.hash = lcm.content_hash where lcm.library_book_id = '66b084a0-…' order by chapter_idx;`

## 가공 경로

1. SE 수집이 장마다 표식 줄 `CHAPTER N. <제목><US><묶음><RS><href>` 를 낸다(`packages/library-pipeline/src/segment/segment.ts` 주석 — `CHAPTER_HREF_SEP = U+001E`).
2. `segment.ts` 의 `splitTitleGroup` 이 표식에서 제목 · 묶음 · `source_href` 를 분리 → `library_chapters_master.chapter_title` · `source_href` 에 저장된다(확인).
3. 그런데 **본문 덩어리(`content_chunks.content`)에는 표식 줄이 그대로 남아** 있다.
4. 뷰 `v_text_content` 가 `COALESCE(t.content, cc.content)` 로 그 본문을 내주고, 읽기 화면(`ReadingUniverse`)이 첫 줄을 문장으로 그린다.

## 범위(2026-10-19 조회)

- 첫 줄에 RS(U+001E)가 있는 장: **10,694 / 11,161** — 전부 엄격한 형식(`CHAPTER 번호. 제목[US 묶음]RS URL` 이 한 줄 전체), 전부 독립된 첫 문단, 끝 URL 전부 `source_href` 와 일치(2026-10-19 재조회). 첫 판의 10,255 는 다른 정규식(공백 기준)으로 센 값이라 정정한다.
- RS 없이 `CHAPTER …` 로 시작하는 첫 줄: **202** — 정상 제목 줄이거나 `CHAPTER 1. ` + US(U+001F) + 묶음 이름(URL 없음, 예: The Divine Comedy · Don Quixote) 변종. **이번 처리 대상이 아니다**(URL 이 없어 출처 분리가 아니고, 정상 첫 줄을 숨기지 않는 쪽이 지시). US 제어 문자가 보일 수 있는 변종은 별도 결함으로 남긴다.
- 본문 앞 400자에 `standardebooks.org` URL 이 있는 도서: **279권**

## 왜 바로 고치지 않았나

- **출처는 남아야 한다** — 원문 장 URL 은 PD 원문의 출처 표기다. 지우는 것이 아니라 본문에서 분리해 출처 자리(장 머리 · 도서 상세의 출처 줄)에 보이는 것이 맞다. 분리된 값은 이미 `source_href` 에 있다.
- **화면에서 첫 줄만 숨기는 것도 위험하다** — `library_chapters_master` 의 `paragraph_offsets` · `sentence_offsets` 가 표식 줄을 포함한 본문 기준으로 계산됐을 수 있다. 렌더에서 줄을 빼면 음성 동기 · 진행률 · 문장 번호(현재 `1 / 402`)가 한 칸씩 어긋날 수 있다. 오프셋 기준을 먼저 확인해야 한다.
- DB 의 1만여 장 본문을 바꾸는 일은 데이터 변경 승인 대상이다.

## 처리 — A안(표시 단계 분리) 적용 · 2026-10-19 사용자 결정

2026-11-28 후속: 《푸른 성》처럼 원천에 장 제목이 없는 `CHAPTER N. <RS><URL>`도 번호·RS·완전한 출처 URL이 갖춰진 한 줄 표식으로 인식한다. 제목은 빈 문자열로 보존한다. DB 원문·해시·문단 오프셋은 변경하지 않으며, 삽화 조판은 표식 뒤 실제 본문에서 시작한다. RS나 유효한 URL이 없는 일반 장 번호 줄은 계속 보존한다.

- 원본 본문 · DB 무변경. B(대량 재적재)는 하지 않는다.
- 판정 `apps/web/src/lib/reader/chapter-marker.ts` — RS 필수 · 한 줄 전체가 형식일 때만 · 첫 문단만. 단위 테스트(정상 첫 줄 보존 9건 포함).
- 읽기 화면: 표식 문단은 **목록에 남기고 문장만 비운다**(문단 번호 = 이어읽기 `current_paragraph_idx` 유지 · 음성 재생 · 낱말 풀이에서 빠짐). 출처는 장 머리 「원문 출처 · standardebooks.org ↗」(새 탭 · noopener · 44px). 문장 수 402 → 400(표식 2문장), 문단 수 174 = 기준선.
- 학습자 도서 미리보기(`BookContentReader` mode=user-preview): 표식 문단 숨김 + 머리 출처 링크. **관리자 검수(admin-review)는 원본 그대로**.
- Echo: 문장 id 를 원래 순번으로 먼저 매긴 뒤 첫 문장의 표식 줄만 걷어냄(기록과 연결된 id 유지). 화면 확인은 음성 모델 내려받기 중이라 문장 표시 **미확인** — 변환은 단위 테스트로 확인.
- 검증 `scripts/design/chapter-marker-check.mjs`(읽기 · 미리보기 2 · Echo).

## 선택지(콘텐츠 · 파이프라인 담당 결정 — 기록용)

| 안 | 내용 | 확인할 것 |
|---|---|---|
| A. 렌더에서 분리 | 첫 줄이 `CHAPTER … U+001E <source_href>` 와 정확히 일치할 때만 장 머리로 그리고 URL 은 출처 링크로 | 오프셋이 표식 줄을 포함하는지 · 문장 번호 · 음성 동기 |
| B. 가공에서 분리 | `segment.ts` 가 본문에서 표식 줄을 빼고 오프셋을 다시 계산 → 재적재 | 재적재 범위(10,255장) · 학습 기록의 문장 위치 호환 |
| C. 유지 | 현 상태 | 학습자가 첫 문장으로 URL 을 읽고 낱말 풀이 대상이 된다 |
