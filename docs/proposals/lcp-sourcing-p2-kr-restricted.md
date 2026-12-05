# LCP 소싱 P2 — KR 보호기간 내로 확정된 발행본 (2026-12-04)

> 측정: vocaflow-dev `library_books`, status='published' · license PD 계열 · `author_death_year` > 1962 이고 사망+70 ≥ 2026.
> 사망연도 근거: 사망연도 백필 드레인(`scripts/lcp/death-year`, Wikidata P570) — 각 행 `curation_metadata.death_year_evidence` 에 같은 URL 이 있다.
> 규칙: 한국 저작권 사후 70년(사망 다음 해 1월 1일 기산) → **사망연도+71 년 1월 1일부터 자유 이용**. 1962 이전 사망자는 2013 연장 비소급으로 만료.
> 영향 측정 전체: [lcp-sourcing-p2-impact.md](./lcp-sourcing-p2-impact.md) · 게이트 SQL 초안: [lcp-sourcing-p2-rights-gate.sql](./lcp-sourcing-p2-rights-gate.sql)(문서 전용 · 적용하지 않음).

**발행본 30권 · 저자 19명**(+ 수동 조사로 필명 4권 추가 확인 → 표지 34권). 번역자 때문에 보호기간 내인 발행본은 0권(확인된 번역자 사망연도 최댓값 1961).
아무 책도 내리지 않았다 — 사용자 결정(2026-12-04): 전부 유지하고 표지만 단다.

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

## 수동 확인 19권 — 조사 결과 (2026-12-04)

조사 데이터: `scripts/lcp/rights-review/manual-research.json` · DB 반영: `curation_metadata.death_year_evidence.manual_review`(키 병합) · `author_death_year` 는 null 일 때만 채움(13권). 상태는 바꾸지 않았다.

| 책 | 구분 | 결과 | 사망연도 | 판정 | 근거 |
|---|---|---|---:|---|---|
| The Bungalow Mystery (Carolyn Keene) | 필명 | 채움 | 2002 (Mildred Wirt Benson) | **보호** → keep_takedown_on_request · 2073 | https://en.wikipedia.org/wiki/Mildred_Benson |
| The Secret of the Old Mill (Franklin W. Dixon) | 필명 | 채움 | 1977 (Leslie McFarlane) | **보호** → keep_takedown_on_request · 2048 | https://en.wikipedia.org/wiki/Leslie_McFarlane |
| Hunting for Hidden Gold (Dixon) | 필명 | 채움 | 1977 (McFarlane) | **보호** → keep_takedown_on_request · 2048 | 같음 |
| The Mystery of Cabin Island (Dixon) | 필명 | 채움 | 1977 (McFarlane) | **보호** → keep_takedown_on_request · 2048 | 같음 |
| Erewhon · The Way of All Flesh (Samuel Butler) | 동명이인 | 채움 | 1902 | 만료 | https://en.wikipedia.org/wiki/Samuel_Butler_(novelist) |
| Hudibras (Samuel Butler) | 동명이인 | 채움 | 1680 | 만료 | https://en.wikipedia.org/wiki/Samuel_Butler_(poet) |
| The Confessions of Arsène Lupin · 813 (Leblanc) | 동명이인 | 채움 | 1941 | 만료(번역자 1921) | https://en.wikipedia.org/wiki/Maurice_Leblanc |
| Dialogues (Plato) | 고대 | 채움 | -348 (기원전 348/347) | 만료(번역자 1893) | https://en.wikipedia.org/wiki/Plato |
| The Odyssey (Homer) | 고대 | 근거만 | 미상(열 비움) | 만료(번역자 1878) | https://en.wikipedia.org/wiki/Homer |
| Niels Lyhne (J. P. Jacobsen) | 라벨 불일치 | 채움 | 1885 | 만료(번역자 1945) | https://en.wikipedia.org/wiki/Jens_Peter_Jacobsen |
| The Gadfly (Ethel Voynich) | 라벨 불일치 | 채움 | 1960 | 만료 | https://en.wikipedia.org/wiki/Ethel_Lilian_Voynich |
| The Viaduct Murder (Ronald A. Knox) | 라벨 불일치 | 채움 | 1957 | 만료 | https://en.wikipedia.org/wiki/Ronald_Knox |
| A Yankee in the Trenches (Robert Derby Holmes) | 검색 없음 | **미해결** | — | 판단 보류(1918 출간 보스턴 출신 참전 하사, 생몰년 공개 자료 없음 — 1963 이후 사망 배제 불가) | https://standardebooks.org/ebooks/robert-derby-holmes/a-yankee-in-the-trenches |
| The Golden Ass | 번역자 | 근거만 | Adlington 1574 | 만료 | https://en.wikipedia.org/wiki/William_Adlington |
| The Three Musketeers | 번역자 | 근거만 | Robson 1863 | 만료 | https://en.wikisource.org/wiki/Author:William_Robson_(1785-1863) |
| The Decameron | 번역자 | 근거만 | Payne 1916 | 만료 | https://en.wikipedia.org/wiki/John_Payne_(poet) |
| The Proposal | 번역자 | 근거만(추정) | Julius West 1918 | 만료(추정 일치 — Wikisource 원본 번역자 표기 없음) | https://www.gutenberg.org/ebooks/7986 |

요약: 19권 중 **보호 4**(필명 — 표지 부착) · 만료 확인 14 · **미해결 1**(Holmes).

## 권리 표지 (사용자 결정 2026-12-04 · 적용 완료)

`curation_metadata.rights_review = { kr_protected, action, free_from, evidence, marked_at }` — `scripts/lcp/rights-review/mark.mjs --commit`.
상태·`copyright_safe_in_kr`·화면 노출은 바꾸지 않았다. 관리자 `/admin/curation` 도서 목록에서 「권리 표지」로 거를 수 있다.

- `hide_before_public_launch` **12권** — Agatha Christie 4 · P. G. Wodehouse 6 · Philip K. Dick 1 · T. S. Eliot 1
- `keep_takedown_on_request` **22권** — 위 표의 나머지 18권 + 필명 4권(Keene 1 · Dixon 3)

## 같은 기준의 비발행 행 (참고)

ready 9권 · archived 12권도 보호기간 내다. 권리 게이트 SQL 은 **적용하지 않는다**(사용자 결정 2026-12-04) — 초안은 새 발행에만 적용되는 형태의 문서로만 남겼다.

## ⑧ 재판정 — 한국 기준 + 본국 기준 2축 (2026-12-05)

새 규칙(본국 만료 — 저작권법 제3조 제4항)으로 위 34권을 **재판정만** 했다. 상태·노출·`copyright_safe_in_kr`는 그대로이고, 결과는 각 책 `curation_metadata.rights_review.rejudge_20261205`에만 덧붙였다.
본국이 미국이 확실하지 않으면(영국 저자·런던 초판 등) 이 규칙을 쓰지 않고 사망연도 규칙으로만 본다.

| 재판정 | 권수 | 책 |
|---|---:|---|
| 본국 미국 + 미국 PD → 한국 `pd`(`origin_expired_us`, **법률 확인 필요**) | 20 | A Voice from the South · Black No More · Darkwater · Four-Day Planet · Little Fuzzy · Gentlemen Prefer Blondes · Green Forest Stories · Green Meadow Stories · Hardy Boys 3권(Hunting for Hidden Gold · The Mystery of Cabin Island · The Secret of the Old Mill) · Ralestone Luck · Star Born · Short Fiction 3권(Frank Belknap Long · Philip K. Dick · Robert Sheckley) · The Big Time · The Bungalow Mystery · The Survivors · Triplanetary |
| 본국 미국 아님·불확실 → 한국 `protected` 유지 | 14 | Wodehouse 7권 · Christie 4권 · Futility(Gerhardie) · Lud-in-the-Mist(Mirrlees) · The Poisoned Chocolates Case(Berkeley) · Poetry(T. S. Eliot — 미국 출생·영국 귀화, 런던 초판) |

- Hardy Boys·Nancy Drew 4권은 Stratemeyer Syndicate(미국)의 업무상 저작으로 보았다. 실제 집필자(Leslie McFarlane은 캐나다인)를 저작자로 볼지는 전문가 확인 항목이다.
- `origin_expired_us` 20권은 공개 전에 제3조 제4항 적용을 전문가가 확인해야 한다. 확인 전에는 기존 표지(`hide_before_public_launch`·`keep_takedown_on_request`)를 그대로 따른다.
