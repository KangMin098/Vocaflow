# 낮은 칸 읽기 글 파일럿 30편 (segment-design.inbox 판정 §3)

- `draft.mjs`: 원고 정본(V0·V1·V2 각 10편). `texts.json`: 자로 잰 결과(title, rung, body, word_count, coverage, coverage_strict, unknown_words, pass).
- `measure.mjs`: 읽기 전용 측정기. 해석은 `article_coverage_from_words`와 같다(표면형, 없으면 `en_inflection_bases`). 칸 이하이거나 kid-core 독립 목록(371어)에 든 토큰을 아는 낱말로 센다. 사전에는 V0이 없으므로(최저 V1) V0 글은 V1에서 잰다. `coverage_strict`는 해석되지 않는 토큰(이름 등)을 모르는 낱말로 센다. 대명사 굴절형은 자와 똑같이 분모에서 뺀다. 게이트는 두 값이 모두 95% 이상이고 분량이 범위 안일 때다.
- 다시 재는 법: `node measure.mjs words` → `words.json`의 낱말을 MCP SELECT로 해석(`word=v:base` 공백 구분 텍스트) → `node parse.mjs <파일>` → `node measure.mjs`.

## 넣기 (리드가 실행 — 이 디렉터리는 DB에 쓰지 않았다)

기존 자작 경로는 `scripts/textbook/write-drain-import.mjs`(source='original', license 'CC0-1.0 (Vocaflow Original)', status='ready', 배치 행 + composed_spec)다. 칸마다 청크 파일을 만들어 넣는다.

```bash
node -e "const t=require('./scripts/segment/low-rung-texts/texts.json').texts;const fs=require('fs');for(const r of [0,1,2]){const d='scripts/segment/low-rung-texts/chunks/v'+r;fs.mkdirSync(d,{recursive:true});fs.writeFileSync(d+'/chunk-01.out.json',JSON.stringify(t.filter(x=>x.rung===r).map((x,i)=>({slot:'lr'+(i+1),title:x.title,content:x.body,source_id:'original:lowrung-v'+r+'-'+(i+1)}))))}"
pnpm dlx tsx scripts/textbook/write-drain-import.mjs --band 1 --dir scripts/segment/low-rung-texts/chunks/v1 --min-market 0          # 미리보기
pnpm dlx tsx scripts/textbook/write-drain-import.mjs --band 1 --dir scripts/segment/low-rung-texts/chunks/v1 --min-market 0 --commit
pnpm dlx tsx scripts/acp/reprocess.mjs --missing-vocab --commit    # 어휘·밴드 → 이후 compute_article_coverage 로 lexical_coverage·readable_from_v
```

### 갱신(2026-12-05) — 옵트인 옵션과 미리보기 결과

위 1·3·4는 적재기 옵트인 옵션으로 풀었다(옵션 없으면 기본값 그대로 · `repaginate.mjs` `parseImportOptions` · 테스트 `scripts/textbook/__tests__/import-options.test.mjs`):
`--no-quiz-floor`(또는 `--min-sentences N --min-words N` · 낮추면 `composed_spec.quiz_eligible=false`) · `--track low_rung_reading` · `--slot-prefix lr`(슬롯 접두 강제).
청크는 `node scripts/segment/low-rung-texts/make-import-chunks.mjs`가 texts.json에서 다시 만든다(재실행 안전 · texts.json이 바뀌면 다시 돌리고 미리보기를 다시 본다). 출력은 `import/v0|v1|v2/chunk-01.out.json`(slot `lr1`~`lr10` → source_id `original:v<칸>-lr<n>`)에 있다.

```bash
for r in 0 1 2; do pnpm dlx tsx scripts/textbook/write-drain-import.mjs --band $r --dir scripts/segment/low-rung-texts/import/v$r --min-market 0 --no-quiz-floor --track low_rung_reading --slot-prefix lr; done   # 미리보기 (--commit 붙이면 적재)
```

미리보기(DB 쓰기 없음) 결과 — 30편 전부 넣을 수 있음 · 건너뜀 0 · 이미 있음 0:

| 칸 | 지문 | 넣을 수 있음 | 건너뜀 | 새로 넣을 것 | p75 밴드 적중(참고) |
|---|---|---|---|---|---|
| V0 | 10 | 10 | 0 | 10 | 0/10 (V1×3 · V2×6 · V3×1) |
| V1 | 10 | 10 | 0 | 10 | 5/10 (나머지 V2) |
| V2 | 10 | 10 | 0 | 10 | 5/10 (나머지 V1) |

밴드 적중은 적재기의 p75 예측(사전에 V0 없음 · v11 제외)이라 커버리지 게이트(95%)와 다른 자다. 막지 않으며, 적재 뒤 `compute_article_coverage`의 `readable_from_v`로 확인한다.

먼저 알아 둘 점(경로를 그대로 쓰면 걸리는 것 — 처음 판단 기록):
1. `MIN_SENTENCES=12` · `MIN_WORDS=60`(repaginate.mjs)은 문항 생성용 하한이다. V0 10편(5~8문장 · 31~40어)과 12문장이 안 되는 V1 일부는 건너뛰어진다. 이 경로로 넣으려면 하한을 끄는 옵션이 필요하다(문항 생성 대상이 아니라는 표시를 함께 둔다).
2. 「너무 쉬움」 하한은 `--min-market 0`으로 꺼야 한다.
3. `composed_spec.track`이 `'csat_korean'`으로 고정돼 있다. 이 글들은 `segment_low_rung`(written_by 'claude_code_drain')으로 구분하는 편이 맞다.
4. insert 경로의 source_id는 `original:v<band>-<slot>`이다. 청크의 `source_id`는 `--update-existing`에서만 쓰인다. 슬롯을 `lr1`… 로 주면 기존 교재 슬롯과 겹치지 않는다.
5. 발행은 판정 §4의 원작 게이트 경로가 선 뒤에 한다. 독립 검수(문법·자연스러움·연령 적합성)는 아직 하지 않았다.
