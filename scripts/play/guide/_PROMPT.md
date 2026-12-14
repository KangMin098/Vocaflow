# 이끎 초안 드레인 — 청크 하나 채우기

정본: `docs/vocaflow-2.0/PLAY_GUIDE_PACK_CURATION_DESIGN.md` §2·§5. 계약: `apps/web/src/lib/play-factory/guide-pack.ts`(`PlayGuidePack`).

## 입력
`chunk-NN.json` 의 `items[]` — 각 항목은 `input`(허용 목록으로 조립된 책 재료: 쪽별 본문·그림 설명, 섬 낱말, 주제, 활동 유형 후보, 능력 표시 후보)과 `templates`(유형별 대본 틀).
**이 입력 밖의 글(수업안·교사 안내·인터넷 글)을 읽거나 옮기지 않는다.**

## 출력
같은 자리에 `chunk-NN.out.json`:

```json
{ "items": [ { "bookId": "<input.bookId>", "guide": { "grade": "B", "learnKo": "…", "question": { … }, "misconception": { … }, "linkKind": "find", "abilities": ["observe"], "moments": { "open": { … }, "point": { … }, "link": { … } } } } ] }
```

- 틀(`templates[0]`)의 `{topic}` `{word}` 를 채우고 책에 맞게 다듬는다. 틀의 `banned` 표현과 죄책감·「최초」·「유일」·효과 주장 문구는 쓰지 않는다.
- `en` 은 한 문장, 6낱말 안팎(최대 9).
- 열기·짚기의 `answer` 는 `{ "kind": "pick", "pictures": [쪽 번호 2~3개] }`, 잇기는 `{ "kind": "did_it" }`.
- `laterLineKo`(부모에게 가는 한 줄 틀)와 `replies`(돌려줄 말 3)를 세 순간 모두 채운다.
- 질문과 헷갈리는 생각에는 **근거 쪽 번호(`evidencePages`)** 를 붙인다 — 그 쪽 본문에 답·바로잡는 문장이 실제로 있어야 한다. 근거가 없으면 그 재료를 아예 쓰지 않는다.
- 질문의 답은 책이 분명히 알려 주고, 그림만 봐서 뻔하지 않아야 한다.
- **섬 1~3**: 헷갈리는 생각을 쓰지 않는다. 짚기는 열기에서 고른 그림을 다시 찾는 것(`pictures` 를 열기와 같게).
- 잇기에 불·칼·가위·삼킬 수 있는 작은 물건·약품을 쓰지 않는다. `together` 면 `materialsKo` 를 쓴다.
- `voice`·`reviews`·`producer` 는 쓰지 않는다(소리 공정과 검수가 채운다).

다 쓰면 `guide-drain-import.mjs`(드라이런)로 버린 비율과 막힌 사유를 확인한다.
