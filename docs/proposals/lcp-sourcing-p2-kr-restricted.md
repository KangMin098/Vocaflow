# LCP 소싱 P2 — KR 보호기간 내로 확정된 발행본 (2026-12-04)

> 측정: vocaflow-dev `library_books`, status='published' · license PD 계열 · `author_death_year` > 1962 이고 사망+70 ≥ 2026.
> 사망연도 근거: 사망연도 백필 드레인(`scripts/lcp/death-year`, Wikidata P570) — 각 행 `curation_metadata.death_year_evidence` 에 같은 URL 이 있다.
> 규칙: 한국 저작권 사후 70년(사망 다음 해 1월 1일 기산) → **사망연도+71 년 1월 1일부터 자유 이용**. 1962 이전 사망자는 2013 연장 비소급으로 만료.
> 영향 측정 전체: [lcp-sourcing-p2-impact.md](./lcp-sourcing-p2-impact.md) · 게이트 SQL 초안: [lcp-sourcing-p2-rights-gate.sql](./lcp-sourcing-p2-rights-gate.sql)(미적용).

**발행본 30권 · 저자 19명.** 번역자 때문에 보호기간 내인 발행본은 0권(확인된 번역자 사망연도 최댓값 1961).
이 문서는 목록만 낸다 — 내림·유지는 사용자 결정이며 아무 책도 내리지 않았다.

| 저자 | 사망 | 자유 이용 시작 | 권수 | 제목 | 근거 |
|---|---:|---:|---:|---|---|
| W. E. B. Du Bois | 1963 | 2034-01-01 | 1 | Darkwater | https://www.wikidata.org/wiki/Q158060 |
| Anna Julia Cooper | 1964 | 2035-01-01 | 1 | A Voice from the South | https://www.wikidata.org/wiki/Q977118 |
| H. Beam Piper | 1964 | 2035-01-01 | 2 | Four-Day Planet · Little Fuzzy | https://www.wikidata.org/wiki/Q1364100 |
| T. S. Eliot | 1965 | 2036-01-01 | 1 | Poetry | https://www.wikidata.org/wiki/Q37767 |
| Thornton W. Burgess | 1965 | 2036-01-01 | 2 | Green Forest Stories · Green Meadow Stories | https://www.wikidata.org/wiki/Q7796519 |
| E. E. Smith | 1965 | 2036-01-01 | 1 | Triplanetary | https://www.wikidata.org/wiki/Q144090 |
| Anthony Berkeley | 1971 | 2042-01-01 | 1 | The Poisoned Chocolates Case | https://www.wikidata.org/wiki/Q519357 |
| P. G. Wodehouse | 1975 | 2046-01-01 | 6 | Mike · Piccadilly Jim · Psmith in the City · The Head of Kay’s · The Pothunters · The White Feather | https://www.wikidata.org/wiki/Q207515 |
| Agatha Christie | 1976 | 2047-01-01 | 4 | The Big Four · The Murder of Roger Ackroyd · The Murder on the Links · The Mysterious Affair at Styles | https://www.wikidata.org/wiki/Q35064 |
| George Schuyler | 1977 | 2048-01-01 | 1 | Black No More | https://www.wikidata.org/wiki/Q3101906 |
| William Gerhardie | 1977 | 2048-01-01 | 1 | Futility | https://www.wikidata.org/wiki/Q1769189 |
| Hope Mirrlees | 1978 | 2049-01-01 | 1 | Lud-in-the-Mist | https://www.wikidata.org/wiki/Q4296277 |
| Tom Godwin | 1980 | 2051-01-01 | 1 | The Survivors | https://www.wikidata.org/wiki/Q1171128 |
| Anita Loos | 1981 | 2052-01-01 | 1 | Gentlemen Prefer Blondes | https://www.wikidata.org/wiki/Q272088 |
| Philip K. Dick | 1982 | 2053-01-01 | 1 | Short Fiction | https://www.wikidata.org/wiki/Q171091 |
| Fritz Leiber | 1992 | 2063-01-01 | 1 | The Big Time | https://www.wikidata.org/wiki/Q313185 |
| Frank Belknap Long | 1994 | 2065-01-01 | 1 | Short Fiction | https://www.wikidata.org/wiki/Q975994 |
| Robert Sheckley | 2005 | 2076-01-01 | 1 | Short Fiction | https://www.wikidata.org/wiki/Q333246 |
| Andre Norton | 2005 | 2076-01-01 | 2 | Ralestone Luck · Star Born | https://www.wikidata.org/wiki/Q235899 |

## 확정하지 못한 발행본 (보호기간 판단 보류 · 15권 + 번역자 미확정 4권)

| 저자 | 권수 | 미확정 사유 |
|---|---:|---|
| Carolyn Keene | 1 | 공동 필명(Wikidata 후보 사망 1930·1982·2002 — 실제 집필자 확인 필요, 1963 이후 사망자 포함) |
| Franklin W. Dixon | 3 | 공동 필명(후보 1930·1982) |
| Samuel Butler | 3 | 동명이인 미해소(1902·1680·1839) |
| Maurice Leblanc | 2 | 동명이인 미해소(1941·1923) |
| Homer · Plato | 1 · 1 | 고대 — P570 없음 |
| J. P. Jacobsen · Ethel Voynich · Ronald A. Knox | 1 · 1 · 1 | Wikidata 라벨 불일치·Open Library 사망일 없음 |
| Robert Derby Holmes | 1 | 검색 결과 없음 |
| 번역자 미확정 | 4 | The Golden Ass(Adlington) · The Three Musketeers(Robson) · The Decameron(Payne) · The Proposal(번역자 정보 없음) |

## 같은 기준의 비발행 행 (참고)

ready 9권 · archived 12권도 보호기간 내다. 게이트 SQL 을 적용하면 ready 9권은 발행 전이가 막힌다.

## 사용자 결정

1. 위 30권 처리 — 내림(archived) / 유지(검토 뷰에 남김).
2. 게이트 SQL 적용 여부(적용 시 기존 발행본은 건드리지 않고 새 발행 전이만 차단).
3. 필명 4권(Keene·Dixon)의 실제 집필자 기준 판단.
