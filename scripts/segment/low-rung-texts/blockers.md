# 낮은 칸 글 — 막는 낱말(2026-12-05 · CEFR-J 상한 재계산 뒤)

대상: DB `readable_from_v` 가 목표 칸보다 2 이상 높은 글(V0 은 V1 로 잰다). 자는 고치지 않고 글을 고친다.
막는 낱말 = `library_article_vocabularies` 토큰 중 계산 칸 `coverage_calc_v(word, v_level, cefrj_wordlist_band)`
(해석은 `article_coverage_from_words` 와 같음: 표면형 → `en_inflection_bases`)이 목표 칸보다 높은 것. 표기 `낱말(V칸×빈도)`.

| source_id | 제목 | 목표 | DB 칸 | 막는 낱말 | 고친 문구 |
|---|---|---|---|---|---|
| original:v0-lr2 | Bath Time | V0(V1) | V2 | bath(V2×1), face(V2×1) | time for my bath → time to get clean · my face → my head |
| original:v0-lr4 | Rain Day | V0(V1) | V2 | wet(V2×1) | My feet are wet → cold |
| original:v0-lr5 | My Big Box | V0(V1) | V2 | sail(V2×1) | I sail on the sea → I go on the sea |
| original:v0-lr6 | Cake for Mom | V0(V1) | V2 | candles(V2×1) | five red candles → five red flowers on top |
| original:v0-lr8 | Night Night | V0(V1) | V2 | moon(V2×1) | the moon → the night sky |
| original:v0-lr10 | Snow | V0(V1) | V2 | nose(V2×1), snowman(V2×1) | 끝 두 줄 → a big ball of snow · play in the snow all day |
| original:v1-lr5 | Hide and Seek | V1 | V5 | closet(V5×2), breath(V3×1), seek(V3×1), count(V2×2), hide(V2×3) | closet → big clothes box · hold my breath → am very quiet · hide/count/seek → get under / says the numbers / look for her |
| original:v1-lr7 | The Fish Tank | V1 | V3 | tank(V5×1), plant(V3×1), feed(V2×1), orange(V2×1) | fish tank → big glass box of fish · orange → red · feed → give them food · behind a green plant → at the back of the glass |
| original:v2-lr7 | The New Kitten | V2 | V5 | lap(V7×1), kitten(V5×2), motor(V5×1), soft(V3×1) | kitten → little cat · into my lap → onto my legs · soft sound like a little motor → small, happy sound like a little car |

V0 의 V1/V2 경계 1칸 차이 글(V1 4편 외), V1→V2 5편, V2→V2 9편은 대상 아님. 제목은 측정 밖이라 그대로 둔다.

## 고친 뒤 기대 칸(같은 함수로 토큰 배열을 SELECT 해 잼)

| 글 | cov@1 | cov@2 | 기대 칸 |
|---|---|---|---|
| Bath Time · Rain Day · My Big Box · Night Night · Snow | 100 | 100 | V1 |
| Cake for Mom | 97.4 | 100 | V1(97.4 는 `Mom's` 의 `s` 를 따로 센 검증 토크나이저 탓 — DB 토큰화에선 기존 막는 낱말이 candles 뿐) |
| Hide and Seek · The Fish Tank | 100 | 100 | V1 |
| The New Kitten | 93.9 | 100 | V2 |
