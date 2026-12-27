# 36차 ② — 맞춤 판정 덧말 (기준은 r35/_FIT_JUDGE_R35_PROMPT.md 그대로)

입력 `i1|i3|i6-chunk-N.json` 은 r35 와 꼴이 조금 다르다:
- 이야기마다 `question` = `{prompt_ko, choices(쪽 자리 0부터 · 0 = 1쪽), answer(choices 안의 자리), evidence{quote, illustration(정답 쪽 자리)}}`. `draw_request` 는 없다 — 글과 그림만 견준다.
- `pages[].image` 가 png 또는 webp. `null` 이면 그 쪽은 아직 그림이 없다 → 열지 않고 `page_issues` 에 `{page, kind:"no_picture"}` 하나만 적는다(`pages_seen` 에 넣지 않는다).
- 섬 1(`i1-*`)은 발행된 코스다 — 물음을 고치지 않는다. 판정만 적는다(고칠 안은 `why` 에 한 줄).
- 판정 파일 `actor` = `claude-fit-judge-r36`.
- 그림은 D1(종이 오림 공개 그림)·D3(world-b) 몫이 섞여 있다. 그린 사람은 `drawn_by` 에 있다 — 판정에는 쓰지 않는다.
