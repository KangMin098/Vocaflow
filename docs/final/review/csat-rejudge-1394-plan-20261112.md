# 낡은 미차단 적격 1,394행 재판정 계획 (2026-11-12 · 사용자 결정 ③ · dry-run만)

대상(read-only 실측): `csat_source_eligibility` × `library_articles` status ready/published · policy_version 4 · `source_input_hash` NULL이고 `source_updated_at ≠ updated_at`(timestamp 기준 낡음) · blockers ⊆ {cefr_above_band} → **1,394행**. 지문이 있는 27,999행은 이 범위 밖.

절차: id 목록 `.agent-logs/rejudge-20261112/ids-00..13`(100개씩, `--ids-file` 상한) → 정본 `source-policy-refresh.mjs --ids-file` 투영 14회 → `proj-all.jsonl`(1,394행, UUID 정렬 확인) → `--plan --limit 100 --all`.

## plan 결과 (runId 2026-11-12T06-34-10-524Z · 쓰기 0)

| 전이 | 행 |
|---|---|
| usable → usable | 1,272 |
| blocked → blocked | 96 |
| blocked → usable | 21 |
| usable → blocked | 5 (새 blocker 모두 `cefr_above_band`) |

- 재판정 후 usable 1,293 · blocked 101. 등급이 바뀌는 26행에 연결된 문항(linked_items) 합 1,921 — 적용 후 해당 문항 노출 영향 확인 권장.
- 변경 필드: source_updated_at 1,394 · input/result 1,061 · quality_flags 196. 건너뜀 0.
- 적용 시 트리거가 `source_input_hash`를 기록해 이후 지문 기준 신선도로 판정된다.

## 적용 명령 (Team Lead · 승인 후)

```bash
pnpm exec tsx scripts/textbook/source-policy-refresh.mjs --commit .agent-logs/rejudge-20261112/proj-all.jsonl --limit 100 --all
```

- 100행 배치마다 before 백업(`proj-all.jsonl.batch-<offset>-<runId>.before.json`)·manifest 기록, 적용 직전 현재 원문 입력과 투영을 대조해 다르면 중단한다. 중단 시 `--offset <nextOffset>`로 재개, 원문이 바뀐 행은 투영을 다시 만든다.
- 롤백: 각 배치 before 백업의 `previous` 행을 upsert.
