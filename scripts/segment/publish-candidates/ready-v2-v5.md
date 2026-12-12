# ready 글 V2~V5 발행 후보 (⑪-2 · 2026-12-05 · 읽기 전용)

대상: `library_articles` status='ready' · readable_from_v 2~5 — **313편**. 상태 변경 없음(발행은 승인 대기).

## 칸별
| 칸 | 편수 | 통과 | 탈락 |
|---|---|---|---|
| V2 | 3 | 3 | 0 |
| V3 | 5 | 5 | 0 |
| V4 | 87 | 84 | 3 |
| V5 | 218 | 214 | 4 |

## 출처별
| 출처 | 편수 | 통과 |
|---|---|---|
| original (Vocaflow 자작 · CC0-1.0) | 313 | 306 |

전부 자작 글이다 — 외부 출처(VOA 등) 글은 이 칸에 ready 로 없다. 그래서 VOA 오디오 게이트는 해당 없음.

## 기준과 결과
| 기준 | 근거 | 탈락 |
|---|---|---|
| 권리 copyright_safe_in_kr + 라이선스 | force-publish route | 0 |
| 출처·라이선스 표기, display_only 아님 | ACP_SOURCE_REDESIGN | 0 |
| 길이 100~2,000어 | 검수 기준(최소 읽을 거리) | 0 (최소 108어) |
| lexical_noise ≤ 0.08 | 단어세트 발행 트리거 | 0 |
| 본문 해시 중복 없음 | — | 0 |
| 제목·주제 근접 중복 | 제목 판단 | 7 |
| 연령(어린이 적합) | 제목 판단 · age_band 전부 NULL | 0 |

**합계: 통과 306 · 탈락 7**

## 탈락 사유
- V4 The Day Off That Does the Work (`8ba79af6`) — 중복 의심: The Day Off That Does the Work 와 같은 제목(da0cd152)
- V4 The Day Off That Earned Its Place (`8dd6346b`) — 중복 의심: The Day Off That Does the Work(da0cd152)와 같은 주제
- V4 Two Ways to Mix a Colour (`0431b42e`) — 중복 의심: Two Kinds of Mixing(04779ab4)와 같은 주제
- V5 The Route You Cannot Draw (`6bf45716`) — 중복 의심: The Route a Passenger Could Not Draw(c01498c5)와 같은 주제
- V5 The Wider Road That Filled Up (`bbe5efb8`) — 중복 의심: The Wider Road That Filled Itself(07718bf6)와 같은 주제
- V5 When Every Town Kept Its Own Noon (`21e2b67d`) — 중복 의심: When Every Town Kept Its Own Clock(bc95c643)와 같은 주제
- V5 Why New Roads Fill Up (`56242b82`) — 중복 의심: The Wider Road That Filled Itself(07718bf6)와 같은 주제

## 남은 것 · 주의
- age_band 가 전부 NULL 이다. 연령대 게이트(설정값)가 켜져 있으면 발행 전에 age_band 적재가 먼저다 — 제안값 'all'(제목상 생활·자연·과학 설명 글).
- 연령 판단은 제목만 봤다. 본문 표본 검토는 하지 않았다.
- `content_gate_publishable` 은 volatile 이라 호출하지 않았다 — 발행 시 트리거가 다시 막을 수 있다.
