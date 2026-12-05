# O5(읽히는 칸 일치) FAIL 분석 — csat_korean 교재 원작 (2026-12-05, 읽기 전용)

## O5 가 쓰는 「목표 칸」
- `scripts/compose/original-gates-core.mjs` `checkO5`: `readable_from_v − Number(composed_spec.target_v_level) ≤ 1` (RUNG_TOLERANCE=1).
- 목표는 **글마다 `library_articles.composed_spec.target_v_level`** (배치 밴드 아님). 같은 객체에 작성자 자기 추정 `predicted_v_level` 도 있다.
- csat_korean spec 에는 범위형 목표(V2~V5)가 없다. `at_band_min/max`(12~14)는 별개 축이고 O5 가 읽지 않는다. → 척도 혼동·범위 최솟값 저장의 흔적 없음. 값은 V 칸 그대로다.

## 분포 (csat_korean 원작 전체 625편, DB 기준 — publish-plan 306편은 이 부분집합)
| target | 편수 | O5 FAIL(rv−t>1) | 평균 rv | 평균 predicted |
|---|---|---|---|---|
| V2 | 153 | 105 | 4.24 | 2.19 |
| V3 | 239 | 183 | 5.27 | 3.30 |
| V4 | 68 | 26 | 5.37 | 4.00 |
| V5 | 98 | 33 | 6.31 | 5.00 |
| V6 | 34 | 5 | 6.65 | 6.00 |
| V7 | 33 | 3 | 7.24 | 7.00 |

rv 세부(t=2): rv2 4 · rv3 44 · rv4 44 · rv5 43 · rv6 11 · rv7 4 · rv8 3. (t=3): rv3 13 · rv4 43 · rv5 84 · rv6 72 · rv7 21 · rv8 4 · rv9 2.
→ 목표·predicted 는 서로 일치하고, DB 자만 낮은 목표에서 +2, 높은 목표에서 +0~1 위에 있다. 일정한 상수 오프셋이 아니어서 「목표 기록이 다른 척도」로 설명되지 않는다. 작성자의 자기 추정이 낮은 칸에서 낙관적이었다.

## 막는 낱말 (calc 칸 = coverage_calc_v(word, v_level, cefrj_wordlist_band) > target+1)
FAIL 글 전체 최다: abandoned(41편, V5·B2) · flaw(32, V6·B2) · fixed(26, V5) · found(26, V5) · plain(24, V5·B1) · conclude(23) · rarely(22) · humble(18, V6) · steady(17) · observation(15) · humid · beneath(V7) · bare · hidden · dominate · shallow · dull · solid · abandon · depth …
대부분 실제 B1/B2 어휘다. 예외: `found`·`fixed` 는 굴절형이 사전의 동형 표제어(found=설립하다 B2, fixed 형용사)에 직접 맞아 V5 로 잡힌 **사전 매칭 인공물**이다(find·fix 는 저칸). 이 둘만 고쳐도 일부 글이 통과할 수 있으나 소수다.

## 예시 5편
| id | 제목 | t / pred / rv | 막는 낱말(calc 칸) |
|---|---|---|---|
| 85524196-f5da-46ff-9876-5ffb714a2831 | Two Weeks with the Rabbit | 2/2/8 | hutch(10), scooped(10), latch(8), pellet(8), hay(8), sawdust(6), found(5), straw(5), tin(5), distant(5) |
| 7c6dd685-647d-44e3-9b00-4aa77d86aaf8 | The Room Dug Into the Hill | 2/2/8 | pit(8), rot(8), spoil(7), hidden(5) |
| 00ecb757-41c3-4408-a646-1f73e81c5740 | What Children Play | 3/3/5 | identical(6), borrowing(5), authority(5), unequal(5), stable(5), possess(5) |
| 02e42540-eccb-488b-a5fa-b4d32825fe9c | Reading an Ache Instead of Silencing It | 3/4/5 | rebuilt(5), joint(5), sore(5), sharp(5) |
| 197bfbc7-f005-4ae5-9260-a37ee4bdee11 | The Grey Cat on the Back Stair | 5/5/7 | flap(9), stall(7), crate(7), dusk(7), pretended(7), sill(7) |

## FAIL 글당 막는 낱말 종류 수 (355편)
1–3개 74 · 4–6개 170 · 7–10개 84 · 11개 이상 27.

## 결론·권고
- 목표 기록은 낡지도 척도가 어긋나지도 않았다. **글이 실제로 목표보다 어렵다**(구체 명사·B1/B2 어휘). → **(b) 다시 쓰기**.
- (a) 목표를 rv 로 올리는 것은 O5 를 무의미하게 만들므로 권하지 않는다. 다만 목표 칸 자체를 바꾸는 편이 제품상 맞다고 판단되면(예: 이 글들을 V4~V5 서가로 재배치) `composed_spec` 에 `target_v_level` 덮어쓰기 대신 `retargeted_v_level`+사유를 **추가**하고 checkO5 가 그것을 우선 읽게 하는 방식이 가산적이다 — 제품 결정이 필요.
- 실행 순서: ① 사전 인공물(found/fixed 등 굴절형 동형 표제어) 확인 후 재계산 → 통과분 제외 ② 막는 낱말 1–3개 74편은 낱말 치환만 ③ 4–10개 254편은 문단 다시 쓰기 ④ 11개+ 27편(주로 t=2 구체 장면 글)은 폐기 또는 목표 V4+로 재배치 검토.
- 수치는 DB 전체 csat_korean 원작 기준이다. publish-plan 306편 부분집합의 FAIL 166은 같은 경향이다(본 분석에서 부분집합 재집계는 하지 않음).
