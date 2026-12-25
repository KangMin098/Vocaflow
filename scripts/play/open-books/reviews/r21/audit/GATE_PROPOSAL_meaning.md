# 제안 — 개발 발행 관문에 「뜻이 바뀌는 어긋남 0」 더하기 (21차 · 2026-12-25)

상태: **수락·적용**(2026-12-25 사용자 결정) — 계약 판 16(PLAY_CONTRACT_HANDOFF §40~42) · `narration-audit.ts` · 도구 `narration-audit.mts`. 기록은 꾸러미 밖 파일 `audit-records/<bundle_id>.json` 으로 정했다(elements 에 넣지 않음). 아래는 제안 원문.

## 왜

- 20차 표본 점검(8권 132문장)에서 한 문장이 뜻이 뒤집혔다. The Elephant and Me p07s1 「He can sleep.」 → 다른 두 모델 모두 「He can't sleep.」.
- 21차 전수 점검(85권)에서 clear 958클립과 story 82클립을 모두 들었더니 뜻이 바뀐 클립이 8개 나왔다(책 3권). 모두 러너의 자체 받아 적기를 통과해 발행된 것이다.
  - 다른 문장이 실림(이웃 문장으로 밀림): Gappu 4 · Angry Akku 1 · Cube Cat 1
  - 수 · 낱말이 바뀜: Cube Cat 「PYRAMID 5.」 → 「Cube」, 「RHOMBUS kite」 → 「square board」
- 러너는 만든 모델(flash)로 스스로 받아 적어 통과시킨다. 같은 모델은 같은 실수를 놓친다(can/can't).

## 관문 조건(제안)

개발 발행(`setDevRelease release`) 전에 그 꾸러미의 **듣기 판정 기록**이 있어야 하고, 아래를 모두 만족해야 한다.

1. **같은 내용인지**: 기록의 `elements_sha256`이 지금 꾸러미와 같고, 들은 클립 sha가 꾸러미의 `clear.sha256`·`story.sha256`과 모두 같다(`clips_sha` = 정렬한 (id, set, sha256) 목록의 sha256).
2. **다른 모델이 들었는지**: 받아 적은 모델이 러너 모델(`gemini-3.8-flash`, 별칭 `flash-latest` 포함)이 아니다.
3. **전수인지**: 클립이 있는 모든 문장(clear·story 두 벌)을 들었다. 표본이면 통과가 아니다.
4. **뜻이 바뀐 어긋남이 0인지**: 아래 중 하나라도 있으면 실패한다.
   - 부정어 수가 다름(not/no/never…, n't를 풀어 셈)
   - 수가 다름(숫자·수 낱말을 여럿 모음으로 비교)
   - 다른 문장(글 낱말 중 받아 적기에 있는 비율 < 0.5)
   - 내려받기 실패 · sha 불일치
5. 이름만 어긋난 것(표기 차이: Gapu/Gappu 등)과 그 밖의 작은 차이는 실패로 치지 않고 기록만 한다.

## 관문 입력 = 판정 기록

기록은 꾸러미 밖 파일 또는 `elements.audit`(키 하나 추가 · 마이그레이션 불필요)에 둔다. 꾸러미에 쓰는 것은 DB 쓰기라 따로 승인이 필요하다.

```json
{ "schema": "narration-audit/1", "model": "gemini-3.7-flash", "runner_model": "gemini-3.8-flash-tts",
  "elements_sha256": "…", "clips_sha": "…", "sets": ["clear", "story"], "clips": 40, "heard": 40,
  "meaning_changes": [], "name_only": [], "at": "2026-12-25T…Z", "tool": "reviews/r21/audit/full-audit.mjs + meaning.mjs" }
```

## 클립 없는 문장(no_clip)은 이 관문의 사유가 아니다

- 지금 개발 열린 책 중 읽어 줄 책이 아닌 12권에 clear 195 · story 326 문장이 클립이 없다. 이 책들은 옛 쪽 낭독과 문장 낭독이 섞여 있다.
- 제품은 이미 이를 `narrationMissing`·`clearMissing`으로 표시하고, 섬 1~2 아이에게는 「듣기」로 열지 않는다(계약 §12, `guide-server.ts`).
- 그래서 no_clip은 내리기 사유가 아니라 낭독 범위의 빈칸으로 따로 센다. 채울지는 별도 결정이다.

## 적용하면 바뀌는 것

- `read-aloud-release-r6.mts`의 관문 단계에 판정 기록 검사를 더한다. 기록이 없거나 조건을 못 채우면 후보에서 뺀다.
- 일일 순서는 publish → 듣기 판정(다른 모델) → 관문 → 발행이 된다. 판정 비용은 문장 10개당 받아 적기 1회, 어긋난 것만 하나씩 다시 듣는다(85권 전수 약 150회).
