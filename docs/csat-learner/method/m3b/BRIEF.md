# M3 공통 지침 v2 — 기준 v2 (M1b 기준 · 모든 기준조가 따른다)

> 앞 판 `method/m3/`(첫 M1 의 item-design.json 기준)은 쓰지 않는다. 이 지침과 아래 자료만 근거로 삼는다.

## 근거(읽는 순서)
1. `docs/csat-learner/CSAT_LEARNER_TASK_11_METHOD.md` §M3 · §5.1 · §5.3
2. `docs/csat-learner/INBOX.md` 「즉시 14:55」 6항(재료 지정) · 「즉시 12:30」(동작 낱말 · 들머리 · 지운 이유)
3. `docs/csat-learner/method/M2_ROOTS.md`(뿌리 R1~R4 · 유형 조건 · 통념 반박)
4. `scripts/csat/method/m1b/m1b-matrix.json` — 문항별 굵은 갈래(`entry`=settle · `must_do` · `how` · `signal` · `lures` 선지별 · 받침 1|2 · `two_path`) · `matrix`(유형 × 갈래) · `band`(번호대)
5. `scripts/csat/method/m1b/union-m1b.json` — 문항별 **잔 낱말**(두 조 합집합 · 받침 수). 「이 문항에서는」 내용과 조건의 재료
6. `scripts/csat/method/m1b/coarse-final.json`(굵은 갈래 정의) · `vocab-m1b-v2.json`(잔 낱말 정의 · 받침 id)
7. `scripts/csat/method/m1b/why3/why3-result.json` `asks` — 제3 판정조가 적은 오답 거르는 물음 120개
8. `docs/csat-learner/method/m2b/myths.md` — 반박된 통념(기준에 넣지 않는다)
9. 옛 기준(v1): `apps/web/src/lib/csat/takeaway.ts` — 나란히 적기만 하고 고치지 않는다

## 지킬 것
- 분포는 `m1b-matrix.json` 의 553문항만 센다(2차 예비 `2023`·`M2409`·`2018` · 도표 미확인은 이미 빠짐). 1차 holdout `2026`·`M2706`·`M2609`·`2019`·`M2106` 은 어떤 파일도 열지 않는다.
- 지문을 봐야 하면 `scripts/csat/method/m1b/in/<회차>.json`(허용 회차만). 강의 영어 인용은 6단어 이하 · 원문 8단어 연속 일치 0 · 정답 · 점수 · 정답률 비노출.
- 코드 · 화면 · DB · 커밋 금지. 실존 강사 이름 · 구호 금지. 학습 효과 주장 금지. **조건 없는 단정(요령 · 찍기 규칙) 금지** — 「~면 답」이 아니라 「~를 보고 ~를 가른다, 단 ~」.
- 걸음은 **동작**이다: 「무엇을 보고(대상) · 무엇을 가르는가(판단)」 두 부분. 지문을 바꿔도 그 문장이 성립해야 한다(12:30 1항).

## 재료 지정(14:55 6항)
- **방법 걸음** = 그 유형 `entry` 최빈 → `must_do` 굵은 갈래 상위(받침 문항 수와 함께). R2(관계)는 다른 뿌리 안에 끼는 「방향 먼저 정하기」 걸음으로 쓴다.
- **깨지는 경우** = 그 유형의 소수 갈래 · 번호대 차이 · M2 반례(`m2b/roots-final.json` `counterexamples.ids`).
- **오답 거르는 물음** = `lures` 굵은 갈래 상위를 물음꼴로 · `asks` 를 다듬어 쓴다. `two_path` 선지가 많은 유형은 「한 오답을 두 물음으로 거를 수 있다」를 적는다.
- **예시 문항 id** — 걸음 · 조건 · 물음마다 1~3개.

## 유형 한 개의 꼴 (`method/m3b/criteria-<조>.json` 의 값)
```
"<type_id>": {
  "n": 문항 수(553 기준 · 형제 합친 경우 적음),
  "essence": { "text": "이 유형에서 출제자가 하는 일 — 한 문장", "basis": "굵은 갈래와 비율(예: how 합치고 올려 한 말로 14/23)" },
  "entry": { "text": "정답을 모르는 사람이 맨 처음 볼 곳과 거기서 정할 것", "basis": "entry 최빈 · 비율" },
  "method": [ { "step": "동작 문장", "group": "must_do 굵은 갈래", "n": 받침 문항 수, "ids": ["예시"] } ],   // 2~3걸음
  "conditions": [ { "when": "이 꼴이면", "n": 0, "pct": 0.0, "then": "그때는 …", "ids": [] } ],          // 소수 갈래 · 번호대에서
  "neighbor": { "types": ["옆 유형"], "split": "선지에서 갈리는 자리" },
  "lure_questions": [ { "ask": "물음(동작)", "group": "lures 굵은 갈래", "n": 0, "ids": [] } ],          // 1~2개 (+ two_path 메모)
  "roots": ["R1"], "branch": "A|B|C|D",
  "v1": { "core": "…", "method": "…", "but": "…" },
  "why_changed": "v1 과 다른 점 · 분포 근거 한 줄",
  "weak": "받침이 약한 곳(표본 적음 · 관문 M1b 미통과 칸 · 두 조 경계) 또는 「없음」"
}
```
- 숫자는 모두 `m1b-matrix.json` / `union-m1b.json` 에서 다시 셀 수 있어야 한다. 쓴 계산은 `method/m3b/criteria-<조>.mjs`(읽기만 · 재실행 안전)에 남긴다.
- 학생이 읽는 문장(essence.text · entry.text · step · then · ask)은 한국어 평서문, 한 문장 40자 안팎, 전문어 대신 손 동작.
- 관문 M1b 미통과 유형(`scripts/csat/method/m1b/gate-m1b-final.result.json` `summary.fail`)은 그 칸을 `weak` 에 적는다.

## 조 편성
| 조 | 유형 |
|---|---|
| g1 A 축 | R-PURPOSE · R-CLAIM · R-GIST · R-TOPIC · R-TITLE · X-TITLE · R-IMPLY |
| g2 A 빈칸 · 압축 · 장면 | R-BLANK · R-BLANK2 · X-BLANK · X-BLANK2 · R-SUMMARY · R-MOOD |
| g3 B 이음 | R-ORDER · R-INSERT · R-IRRELEVANT · X-ORDER |
| g4 C 맞댐 | R-FACT · X-FACT · R-NOTICE · R-CHART · R-GRAMMAR · R-REFER · X-REFER |
| g5 D 관계 | R-VOCAB · X-VOCAB |

X-BLANK2 는 553 안에 문항이 없다 — 형제(R-BLANK2 · X-BLANK)에서 쓰고 `weak` 에 「표본 0」.
