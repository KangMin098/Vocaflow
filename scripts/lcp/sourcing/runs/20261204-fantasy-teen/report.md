# 소싱 요청 보고 — 2026-12-04 판타지 · 청소년 · 인기순 3권

주문: 「학생들이 좋아하는 판타지 도서 인기순위로 3개 소스get, 큐레이션해줘」
해석: `genres:[fantasy] · audience:teen · rank:popularity · count:3 · rights KR+US/상업/변경 · after:enqueue` (request.json)

## 소스

| 소스 | 결과 |
|---|---|
| Standard Ebooks | 60건 (`/subjects/fantasy?sort=popularity`) |
| Project Gutenberg | **오류** — gutenberg.org 전체 503, Gutendex 타임아웃(당일 장애) |
| Lit2Go | **오류** — 장르 목록 HTTP 500 |
| LibriVox · StoryWeaver · Wikibooks · Simple Wikipedia · Pressbooks | 판타지 매핑 없음 — 건너뜀 |

이미 보유 21작품 제외(Peter and Wendy · The Princess and the Goblin · The Story of the Amulet 등). 권리 탈락 0. SE 는 사망연도를 주지 않아 39작품 전부 보류 → S5 에서 Wikidata 로 확인.

## 고른 3권 (LCP 상태 `ready` — 관리자 검수 대기)

| 책 | 한 줄 근거 | 권리 근거 | 주의 | LCP |
|---|---|---|---|---|
| A Princess of Mars (Burroughs, 1912) | 바숨 시리즈 1권 — 행성 모험 판타지의 원조, 인기 3위 | 저자 1950 사망([Q148234](https://www.wikidata.org/wiki/Q148234)) · PD-US · [SE](https://standardebooks.org/ebooks/edgar-rice-burroughs/a-princess-of-mars) | 원주민·인종 묘사, 폭력 | ready · 28장 · 66,095낱말 · V8 · B2 |
| The Lost World (Doyle, 1912) | 공룡 고원 탐험 — 높은 인지도, 인기 2위, 읽기 쉬움 70 | 저자 1930 사망([Q35610](https://www.wikidata.org/wiki/Q35610)) · PD-US · [SE](https://standardebooks.org/ebooks/arthur-conan-doyle/the-lost-world) | 식민지 시대 표현 | ready · 16장 · 75,989낱말 · V8 · B2 |
| Five Children and It (Nesbit, 1902) | 모래 요정 소원 판타지 — 발행된 후속작(Amulet)의 1권, 후보 중 가장 쉬움(81) | 저자 1924 사망([Q231708](https://www.wikidata.org/wiki/Q231708)) · PD-US · [SE](https://standardebooks.org/ebooks/e-nesbit/five-children-and-it) | 원주민 장면 고정관념 | ready · 11장 · 53,111낱말 · V7 · B1 |

**점수 순위를 뒤집었다.** 1위 A Fighting Man of Mars 는 시리즈 7권이라 1권으로 바꿨고, 4–8위를 건너뛰고 9위 Five Children and It 을 골랐다.

## 차점작과 사유

- A Fighting Man of Mars — 시리즈 7권
- Of One Blood — 무거운 성인 주제
- E. M. Forster Short Fiction — 저자 1970 사망, 한국 2041 까지 보호
- The King of Elfland’s Daughter — 의고체 산문이 어려움(다음 묶음 후보)

## 다음에 할 일

- 관리자 검수 → 발행(dev 는 `ready` 에서 멈춘다).
- PG·Lit2Go 복구 후 같은 주문을 `--refresh` 로 다시 돌리면 다운로드 수 신호가 더해진다.
