# 소싱 요청 보고 — 2026-12-04 추리 단편 · 고등 · 인기순 3편 (선정까지, DB 적재 안 함)

주문: 「고등학생이 읽을 만한 추리 단편 인기순 3편」
해석: `kind:short_story · genres:[mystery] · audience:teen · rank:popularity · count:3` (request.json)

## 소스

| 소스 | 결과 |
|---|---|
| Standard Ebooks | 120건 — `/subjects/mystery` + `/subjects/shorts` (단편 요청일 때 추가) |
| Project Gutenberg | **오류** HTTP 503 |
| Lit2Go | **오류** HTTP 500 |
| LibriVox | **오류** HTTP 500 |
| Open Library(메타) | 9건 조회 모두 타임아웃 — openlibrary.org 응답 20초+ (같은 날 판타지 주문 때는 7/9 성공) |

이미 보유 29 · 보류 91(SE 는 사망연도를 주지 않음) · 통과 0 · 권리 탈락 0.

### 이 주문으로 고친 것
- P1 은 `kind` 를 점수에 쓰지 않아 단편집과 장편이 같은 fit(0.69)이었다. 이제 단편 요청이면 SE `shorts` 목록을 같이 받아 두 목록에 걸린 책에 단편 표지를 붙이고(fit 0.80), 제목·주제의 short fiction/stories/tales 도 친다.
- 둘째 목록이 첫 목록의 수집 예산에 막혀 불리지 않던 문제(목록마다 예산)도 같이 고쳤다.

## 고른 3편

| 책 | 근거 | 권리 근거 | 주의 |
|---|---|---|---|
| The Adventures of Sherlock Holmes (1892) | 완결형 단편 12편, SE 추리 인기 1위 | Doyle 1930 사망([Q35610](https://www.wikidata.org/wiki/Q35610)) · PD-US · [SE](https://standardebooks.org/ebooks/arthur-conan-doyle/the-adventures-of-sherlock-holmes) | 빅토리아 시대 어휘 |
| Edgar Allan Poe — Short Fiction | 「모르그가의 살인」「도둑맞은 편지」 — 추리의 원형 | Poe 1849 사망([Q16867](https://www.wikidata.org/wiki/Q16867)) · PD-US · [SE](https://standardebooks.org/ebooks/edgar-allan-poe/short-fiction) | 공포 단편 혼재 → 추리만 발췌 |
| The Memoirs of Sherlock Holmes (1894) | 1권과 이어 읽기, 유명 단편 다수 | Doyle 1930 · PD-US · [SE](https://standardebooks.org/ebooks/arthur-conan-doyle/the-memoirs-of-sherlock-holmes) | — |

**점수 순위를 뒤집었다** — 보류 상위의 장편(The Gold Bag·The Green Mummy·The Duke of York's Steps·The Prisoner in the Opal·Hound)을 건너뛰고, 셋째는 점수가 약간 높은 Casebook(1927, 후기작) 대신 Memoirs.
