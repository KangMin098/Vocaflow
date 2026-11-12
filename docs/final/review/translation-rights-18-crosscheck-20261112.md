# 번역서 18권 권리 교차검증 (2026-11-12 · ai_review — 법적·사람 결정 아님)

Claude(서브에이전트, 웹 대조)와 Codex(gpt-6.1, 독립, 원본 [JSON](./translation-rights-18-codex-20261112.json))가 서로의 결과를 보지 않고 조사. 다수결로 적격을 확정하지 않는다. 「위험」은 공개 유지 시 침해 가능성이지 위반 확정이 아니다.

| 책 | Claude | Codex | 대조 |
|---|---|---|---|
| Short Fiction (Bunin) | 보호 위험(Woolf 1969 · Guerney 1979) | 보호 위험(같은 근거) | **일치 — 위험** |
| Heidi · Cornelli | unknown · 높음(Stork 생몰 미상) | 보호 위험(Stork 1968 사망) | **위험 방향 일치** — Codex 가 사망연도 근거 추가 |
| Dr. Mabuse | unknown · 높음 | unknown · 높음 | **일치 — 판단 불가(위험)** |
| Arsène Lupin vs Herlock Sholmes | unknown · 중간 | unknown · 높음 | **일치 — 판단 불가** |
| The Adventures of Pinocchio | 보호 위험(Carol Della Chiesa 1972 · PG 500 대본) | unknown · 중간(Mary Alice Murray 귀속, 대본 무기명) | **충돌 — 번역자 귀속이 다름** |
| Twenty Years After (#1259) | 만료 추정(익명 · 출판 기준) · 중간 | unknown · 높음 | **충돌 — 판본 미특정** |
| Pan Tadeusz · Fables · Genealogy of Morals · Noli Me Tangere · Metamorphoses · Seneca | 만료 추정 | 만료 추정(같은 사망연도) | 일치 |
| After the Divorce · Simplicissimus · Discourses on Livy | 만료 추정(추론) | 만료 추정 — Lansdale 1945 · Goodrick 1914 · Thomson 1921 근거 | 일치 · Codex 가 입증 근거 추가 |
| Against the Grain · Five Weeks in a Balloon | 만료 추정(익명/가명, 출판 기준) | 같음 | 일치 |

## 공용 단어장 노출 (152 + 신규)

- RLS(일반 사용자): 원천 도서 published · copyright_safe 일 때만 — 비공개 4권 파생 152개 안 보임(재시험 안 함).
- 서버 권한 경로 1곳 노출 → 수정(`api/vocab/[setId]/spread` — 원천 비공개면 404, fail-closed · main b0656f35d).
- 학습자 실행 SECURITY DEFINER 함수: 원천 필터 있음(deliver_chapter_vocab · enroll · recommend · subscribe_article 등). commit_chapter_vocab 세트 id 조회만 필터 없음(내용은 deliver 가 막음) — 이중 방어 마이그레이션은 선택 제안.

## 적용 기록 (2026-11-12 · 사용자 승인 「일치 위험 5권」 · 「비공개 도서 것 모두 false」)

- ① 도서 5권 published→ready: Short Fiction(Bunin) · Heidi · Cornelli · Dr. Mabuse · Arsène Lupin (RETURNING 5행 · 학습자 사본 0). Pinocchio · Twenty Years After 는 충돌 판정이라 **공개 유지**(사용자 선택).
- ② 파생 공용 단어장 is_published true→false **242행** = 앞선 4권 152 + 이번 5권 90. 적용 후 9권의 library_book 세트 전체 242개가 모두 false(적용 전 전부 true 였음 — 조건 되돌리기가 정확히 같은 행).
- 되돌리기:
  - 도서: `UPDATE library_books SET status='published' WHERE id IN ('af9a93ce-928c-41bb-ab64-9f0ab22473a3','f7c5e965-311c-4459-b5c9-d5b630a46b09','c91e577b-c1fa-4a8f-b25c-34e274237463','ed25f0d5-9fe1-4b6a-b043-9567416dbfe3','4d3d763a-dafe-4f7d-bd18-29769f086447');` (published 전환 시 트리거가 단어장 게시를 다시 부른다)
  - 단어장: `UPDATE shared_word_sets SET is_published=true WHERE category='library_book' AND curation_query->>'book_id' IN (위 9권 id);`
- 삭제 0 · 학습자 데이터 무변경.

## 판본 대조 (2026-11-12 · ai_review — 본문 첫 문장 대조)

| 책 | 일치 판본 | 근거 | 신뢰도 | KR | 조치 |
|---|---|---|---|---|---|
| Pinocchio | Gutenberg #16865 = Mary Alice Murray 역(T. Fisher Unwin 1892) — **Della Chiesa(#500) 아님** | SE 콜로폰 원천 = #16865 제작진 · 1장 첫 문장 동일, #500 첫 문장 전혀 다름 | 판본 high · 번역자 Murray medium(#16865 무기명) | unknown(Murray 사망연도 미상, fl. 1911 → 만료 쪽으로 기움) | 공개 유지 · 적격 확정 아님 — Claude 의 「Della Chiesa 1972 보호 위험」은 **틀렸다** |
| Twenty Years After | Estes & Lauriat(Boston, 1888–93경) 무기명 판 | #1259 1장 첫 문장 = SE Estes & Lauriat 판 | 판본 계열 high · 번역자 low | kr_expired_likely(무기명 · 공표 70년 경과; Robson 이어도 같음) | 공개 유지 · 적격 확정 아님 |

- 두 권 모두 비공개 결정 요청 불필요(현재 근거로 보호 위험 신호 없음). Murray 사망연도가 1963 이후로 확인되면 재검토.

## C1-02 예외(사용자 결정 2026-11-12)

아래 13권은 사용자 결정으로 **공개 유지**한다. 기록 문구: **위험 신호 없음(risk signal none) · 권리 미확정(rights NOT confirmed) · C1-02 충족(MET)으로 세지 않는다.** 법적·사람 권리 확인이 아니며, 새 근거(번역자 사망연도 등)가 나오면 재검토한다. (2026-11-12 DB 상태 published 13권 확인)

| id | 제목 |
|---|---|
| e478cc59-6ee8-4fdf-af0a-470faeaf3350 | After the Divorce |
| 150df447-93bd-4725-8dcf-9e75a1684b0b | Against the Grain |
| ba3267f4-744c-49d5-9dec-2fdb7522190a | Dialogues (Seneca) |
| 7471d3e4-e64d-4b79-82f6-d0c5b92516a4 | Discourses on Livy |
| 350250ca-2e05-4e2e-96d4-051032abf78b | Fables |
| a353ff94-a59b-4a24-aff4-b6eb07b8a792 | Five Weeks in a Balloon |
| fa1bdfa3-dd9d-4bcb-ab1f-4f3e8db15483 | Metamorphoses |
| b0dd02f8-d17c-406c-b6d2-fe03d0a54834 | Noli Me Tangere |
| 3d588592-a18a-494d-94fe-67a07dfe066b | Pan Tadeusz |
| e29ca9b8-f15c-423c-8161-cd15798b66cf | The Adventures of Pinocchio |
| e9b6c98d-93ea-4333-8fd3-c1299ec8b5db | The Adventurous Simplicissimus |
| a55f616f-0205-49d7-bfea-a73e19347da5 | The Genealogy of Morals |
| 9124af41-6254-4b6e-b921-3c7a74cc4b97 | Twenty Years After |
