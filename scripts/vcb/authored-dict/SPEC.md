# 자체 작성 어휘 콘텐츠 — 작성 지침 (authored-dict, 2026-11-13)

목적: 출처 미확인(`shared_dictionary.source in ('imported','kice-orphan')`) 사전 행을 **독립 자체 작성** 콘텐츠로 대체한다.
1차 대상은 공개 후보 31개 단어장이 쓰는 5,272 낱말(`targets.sql`).

## 독립 작성 규칙 (가장 중요)

- 기존 사전의 뜻·예문·동의어·연어·설명 열을 **조회하지도, 보지도 않는다.** 입력은 표제어·품사·수준뿐이다.
- 다른 사전·웹 자료를 베끼지 않는다. 작성자 자신의 언어 지식으로 쓴다.
- 예문은 새로 지은 문장이다. 유명한 인용·저작물 문장을 쓰지 않는다.

## 입력 (읽기 전용 SELECT — targets.sql 의 열만)

`rn, word, primary_pos, pos_set, cefr_level, v_level`

## 출력: `run-20261113/chunk-NN.out.json` — 배열, 입력 낱말마다 정확히 1개

```json
{
  "word": "abandon",
  "primary_pos": "verb",
  "meaning_ko": "버리다, 포기하다",
  "senses": [
    { "pos": "verb", "meaning_ko": "(사람·장소·물건을) 버리고 떠나다", "example_en": "They had to abandon the car in the snow.", "example_ko": "그들은 눈 속에 차를 버리고 가야 했다." },
    { "pos": "verb", "meaning_ko": "(계획·시도를) 그만두다", "example_en": "We abandoned the plan after the first test failed.", "example_ko": "첫 시험이 실패한 뒤 우리는 그 계획을 그만두었다." }
  ],
  "example_en": "They had to abandon the car in the snow.",
  "example_ko": "그들은 눈 속에 차를 버리고 가야 했다.",
  "synonyms": ["desert", "give up"],
  "collocations": ["abandon a plan", "abandon hope"],
  "korean_learner_note": "'포기하다'의 give up 보다 무겁고 완전히 손을 뗀다는 느낌이다.",
  "confidence": "high"
}
```

- `meaning_ko`: 핵심 뜻 1–3개, 쉼표 구분, 40자 이내. 학습자가 카드 앞뒤로 볼 대표 뜻.
- `senses`: 실제로 흔한 의미만 1–4개. 품사가 둘 이상 흔하면(예: record n./v.) 각각 넣는다.
- 예문: 표제어(또는 그 굴절형)를 반드시 포함, 6–16 단어, 해당 수준 학습자가 읽을 수 있는 어휘.
- `synonyms`·`collocations`: 문맥상 정확한 것만 0–4개. 확신 없으면 빈 배열.
- `korean_learner_note`: 혼동·뉘앙스·용법 한 문장(60자 이내). 쓸 말이 없으면 null.
- `confidence`: high / medium / low — 전문용어·희귀 의미·고유명사성 낱말은 low 로 표시해 검수가 집중되게 한다.
- 고유명사·약어·비단어(입력이 이상한 경우)는 `"skip_reason": "..."` 만 넣고 나머지 필드를 비운다.

## 검수 (WP-C)

`validate.mjs` 가 형식·빈 값·예문 표제어 포함·한글 여부·중복과 **기존 원본과의 문자열 중복**(원본은 검증기만 본다)을 검사한다.
AI 검수(`review-NN.json`)는 low/medium·검증기 경고 항목 위주로 의미·품사·자연스러움을 판정한다. 기록 라벨은 ai_review 이며 사람 검수가 아니다.
