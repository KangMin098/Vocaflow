// apps/web/src/lib/srs/flush-actions.ts
// 세션 종료 시 sessionStorage SRS 큐 → Supabase 영속화 (server action).
//
// 정책 (§17.4 기억 축):
// - 단어 텍스트로 (user_id, word) vocabularies 조회 — cardId 는 모듈마다 의미가 달라
//   (shared_words.id / vocabularies.id / 정규화 단어) 신뢰 불가 → WordBlitz 패턴 재사용.
// - 서버 권위 재계산: 클라이언트 cardUpdate 무시, 실제 DB row 의 D/S 에 applyReview 적용
//   (scoped 단어는 empty card 로 시작 → 클라 payload 신뢰 시 진행도 리셋됨).
// - 사용자 vocabularies 에 없는 단어(mock/보충) → silent skip.
// - vocabularies.update + learning_records.insert 동시.

'use server';

import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { applyReview } from '@/lib/srs';
import type { RatingValue, SrsCard } from '@/lib/srs';
import { normalizeModule } from './types';
import {
  rowToCard,
  cardToUpdatePayload,
  resultToRecordPayload,
} from '@/lib/srs/supabase-adapter';
import type {
  VocabularyRow,
  LearningRecordPayload,
} from '@/lib/srs/supabase-adapter';
import type { FlushItem, FlushResult } from './flush-types';

const VOCAB_COLS =
  'id, user_id, text_id, word, meaning, example_sentence, pronunciation, difficulty, stability, last_review_at, next_review_at, module_history, review_count, created_at';

/** 카드 쓰기 동시 수 — Supabase 왕복을 직렬로 쌓지 않되 한 요청이 연결을 독점하지 않게. */
const WRITE_CONCURRENCY = 8;

function clampRating(r: number): RatingValue {
  const n = Math.round(r);
  return (n < 1 ? 1 : n > 4 ? 4 : n) as RatingValue;
}

/**
 * 큐에 쌓인 SRS 평가 결과를 DB 로 일괄 영속화. **멱등하다** — 같은 항목을 두 번 보내도
 * 두 번 적용되지 않는다.
 *
 * ── 왜 멱등이어야 하는가 (2026-09-05) ──────────────────────────────────
 * 원래는 멱등하지 않았고, 호출 측이 "성공 응답을 받은 뒤 큐를 비운다" 로 이중 적용을 막았다.
 * 그 전제는 **응답을 받을 수 있을 때만** 성립한다. 탭을 닫거나 화면을 떠나는 순간 보내는
 * flush 는 응답을 못 받으므로, 큐를 미리 비우면 실패 시 유실되고 안 비우면 다음 기회에
 * 두 번 적용된다 — 둘 다 학습자의 기록이 틀어진다.
 *
 * 그래서 서버가 스스로 거른다. 중복 키는 **(vocabulary_id, attempted_at)** 이다.
 * 같은 단어를 같은 밀리초에 두 번 평가하는 일은 사람에게 일어나지 않는다.
 */
export async function flushPendingSrsResults(
  items: FlushItem[],
): Promise<FlushResult> {
  if (!Array.isArray(items) || items.length === 0) {
    return { ok: true, persisted: 0, skipped: 0, duplicated: 0, unknownModule: 0, acked: [], skippedKeys: [] };
  }

  const client = (await createClient()) as unknown as SupabaseClient;
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return { ok: false, error: '로그인이 필요합니다.' };

  // T-0172 공용 기기 — 다른 계정이 남긴(또는 주인을 모르는) 평가를 이 계정의 같은 단어 카드에 적용하지 않는다.
  //   카드는 단어로 찾으므로(아래) 주인을 확인하지 않으면 A 의 평가가 B 카드의 D/S 와 B 의 학습 기록이 된다.
  const foreign = items.filter((i) => i.owner !== user.id).length;
  items = items.filter((i) => i.owner === user.id);

  const words = [
    ...new Set(
      items.map((i) => i.word?.toLowerCase()).filter((w): w is string => !!w),
    ),
  ];
  // ACK — 이 계정 소유로 확인하고 처리를 끝낸 항목의 키(적용 · 중복 · 단어 없음 · 빈 단어). 남의 항목은 넣지 않는다:
  //   클라이언트는 ACK 된 항목만 큐에서 지우므로, 남의 평가는 원 소유자를 위해 기기에 남는다(T-0172 r1 P1-4)
  const acked = items.map((i) => `${i.word}@${i.reviewedAt}@${i.module}`);
  if (words.length === 0)
    return { ok: true, persisted: 0, skipped: foreign + items.length, duplicated: 0, unknownModule: 0, acked, skippedKeys: acked };

  const { data: rowData, error: fetchErr } = await client
    .from('vocabularies')
    .select(VOCAB_COLS)
    .eq('user_id', user.id)
    .in('word', words);
  if (fetchErr) return { ok: false, error: fetchErr.message };

  const byWord = new Map<string, VocabularyRow>();
  for (const r of (rowData ?? []) as VocabularyRow[]) {
    byWord.set(r.word.toLowerCase(), r);
  }

  // 시간순 — 같은 단어를 한 세션에서 여러 번 평가했으면 순서대로 누적 적용.
  const sorted = [...items].sort((a, b) =>
    a.reviewedAt.localeCompare(b.reviewedAt),
  );

  // ── 이미 적재된 평가 찾기 (멱등 가드) ─────────────────────────────────
  // 타임스탬프를 `in()` 으로 나열하지 않고 **구간**으로 조회한다 — 큐가 길면 URL 이
  // 터지고, 터지는 순간 가드가 조용히 사라져 이중 적용이 다시 시작된다.
  const seen = new Set<string>();
  const stamps = sorted
    .map((i) => Date.parse(i.reviewedAt))
    .filter((n) => Number.isFinite(n));
  const vocabIds = [...new Set([...byWord.values()].map((r) => r.id))];
  if (stamps.length > 0 && vocabIds.length > 0) {
    const lo = new Date(Math.min(...stamps)).toISOString();
    const hi = new Date(Math.max(...stamps)).toISOString();
    const { data: already, error: seenErr } = await client
      .from('learning_records')
      .select('vocabulary_id, attempted_at')
      .eq('user_id', user.id)
      .in('vocabulary_id', vocabIds)
      .gte('attempted_at', lo)
      .lte('attempted_at', hi);
    // 가드 조회가 실패하면 적재 여부를 모른다 — 빈 결과로 삼키고 진행하면 재전송된 평가가 D/S 에 두 번 적용된다.
    //   ok:false 로 돌려 큐를 남기고(ACK 없음) 다음 전송에서 다시 판정한다.
    if (seenErr) return { ok: false, error: seenErr.message };
    for (const r of (already ?? []) as {
      vocabulary_id: string;
      attempted_at: string;
    }[]) {
      seen.add(`${r.vocabulary_id}@${Date.parse(r.attempted_at)}`);
    }
  }

  const running = new Map<string, SrsCard>();
  // 카드(단어)별 기록 — 아래에서 그 카드의 update 와 같은 단위로 쓴다
  const recordsByKey = new Map<string, LearningRecordPayload[]>();
  let persisted = 0;
  let skipped = foreign;
  let duplicated = 0;
  let unknownModule = 0;
  // ACK 는 했지만 적용하지 않은 항목(빈 단어 · 학습자 단어장에 없음 · 모르는 모듈) — 저장으로 세면 안 된다
  const skippedKeys: string[] = [];
  const keyOf = (i: FlushItem) => `${i.word}@${i.reviewedAt}@${i.module}`;

  for (const it of sorted) {
    const key = it.word?.toLowerCase();
    if (!key) {
      skipped += 1;
      skippedKeys.push(keyOf(it));
      continue;
    }
    const row = byWord.get(key);
    if (!row) {
      // 사용자 vocabularies 에 없는 단어(mock/챕터 보충) → 적용 없이 ACK · skippedKeys 로 알린다.
      skipped += 1;
      skippedKeys.push(keyOf(it));
      continue;
    }
    // 이미 들어간 평가면 카드에도 적용하지 않는다 — 기록만 건너뛰고 D/S 는 누적하면
    // 표는 맞는데 난이도만 두 번 움직여, 더 찾기 어려운 어긋남이 된다.
    // 모듈은 멱등 가드보다 먼저 정규화한다 — 가드 키(vocabulary_id, attempted_at)와 적재 기록이 같은 정규화된 값을 본다.
    const moduleId = normalizeModule(it.module);
    const dedupeKey = `${row.id}@${Date.parse(it.reviewedAt)}`;
    if (seen.has(dedupeKey)) {
      duplicated += 1;
      continue;
    }
    seen.add(dedupeKey); // 한 요청 안의 중복도 같은 자로 막는다
    // 모르는 모듈 값은 module_history 와 learning_records.module(NOT NULL module_id enum)에 쓸 수 없다.
    //   기록 없이 D/S 만 움직이면 위 멱등 가드(기록 기준)가 재전송을 못 걸러 이중 적용되고, 그대로 insert 하면
    //   enum 오류로 이 flush 전체가 매번 실패해 큐가 막힌다 — 건너뛴 수로 세고 ACK 해 큐에서 내린다.
    if (moduleId === null) {
      skipped += 1;
      unknownModule += 1;
      skippedKeys.push(keyOf(it));
      continue;
    }
    const card = running.get(key) ?? rowToCard(row);
    const result = applyReview({
      card,
      rating: clampRating(it.rating),
      module: moduleId,
      reviewedAt: new Date(it.reviewedAt),
    });
    running.set(key, result.card);
    const recs = recordsByKey.get(key) ?? [];
    recs.push(resultToRecordPayload(result, user.id));
    recordsByKey.set(key, recs);
    persisted += 1;
  }

  // ── 쓰기 — 카드 단위로 update 와 그 카드의 기록 insert 를 붙여 쓴다 ─────────
  // 예전에는 카드 update 를 전부 돌린 뒤 기록을 한 번에 insert 했다. 중간 카드의 update 가 실패하면 앞선 카드는
  // update 만 되고 기록은 없는 채 ok:false 가 나갔고, 큐가 그대로 재전송되면 위 멱등 가드(기록 기준)가 그 카드를
  // 못 걸러 같은 평가가 D/S 에 **두 번** 적용됐다(flush-partial-failure.test.ts). 카드마다 update → 그 기록 insert 로
  // 묶으면 실패 시점까지의 카드는 둘 다 있어 재전송에서 duplicated 로 걸리고, 실패한 카드는 둘 다 없어 다시 적용된다.
  // 기록 insert 만 실패하면 그 카드를 읽었던 값으로 되돌려 「카드는 바뀌었는데 기록은 없다」 상태를 남기지 않는다
  // (되돌리기 자체가 실패하는 경우는 서버 트랜잭션(RPC) 없이는 막을 수 없다 — 그때는 ok:false 만 돌려준다).
  // 카드끼리는 서로 독립이라 **병렬**로 쓴다(2026-11-13 지연 진단: 카드마다 update→insert 두 왕복을 차례로 돌려
  //   20장이면 Supabase 왕복 40번이 직렬로 쌓였다 — /api/srs/flush 가 수 초~20초). 한 카드 안의 update→insert 순서와
  //   실패 시 되돌리기는 그대로다. 동시 수는 WRITE_CONCURRENCY 로 묶는다.
  // ── 동시성 (2026-11-13 독립 리뷰 P1-1 · P1-2) ──────────────────────────────
  // 카드 update 는 **읽었던 값(review_count · last_review_at)이 그대로일 때만** 쓴다(낙관적 잠금). 다른 요청(이탈 전송 ·
  //   확인 전송)이 그 사이 같은 카드를 커밋했으면 0행 → 덮어쓰지 않고 재시도 가능한 실패로 돌려 큐에 남긴다. 다음 전송은
  //   새 카드 값과 그 요청이 넣은 기록(멱등 가드)을 다시 읽어 남은 평가만 적용한다 — 잃어버린 갱신이 없다.
  // 되돌리기도 **우리가 쓴 값이 그대로일 때만** 한다 — 더 새로운 상태 위로 되돌리지 않는다.
  // 기록 insert 가 UNIQUE(user_id, vocabulary_id, attempted_at) 위반(23505)이면 일부 기록이 이미 있다는 뜻이다. 예전에는 묶음
  //   전체를 duplicated 로 ACK 해, 묶음 안의 **아직 없는** 기록(예: [r1] 과 [r1,r2] 경합의 r2)이 DB 에 없는 채 큐에서 지워졌다.
  //   이제 카드를 조건부로 되돌리고 재시도 가능한 실패로 큐에 남긴다 — 다음 전송의 가드가 있는 것만 거르고 나머지를 적용·ACK 한다.
  //   (인덱스는 supabase/migrations/20261113110000_learning_records_event_dedupe.sql)
  const entries = [...running.entries()];
  const results: { key: string; error?: string }[] = [];
  let cursor = 0;
  const worker = async () => {
    while (cursor < entries.length) {
      const [key, card] = entries[cursor++]!;
      const row = byWord.get(key);
      if (!row) continue;
      let upQ = client
        .from('vocabularies')
        .update(cardToUpdatePayload(card))
        .eq('id', row.id)
        .eq('review_count', row.review_count);
      upQ = row.last_review_at == null ? upQ.is('last_review_at', null) : upQ.eq('last_review_at', row.last_review_at);
      const { data: upRows, error: upErr } = await upQ.select('id');
      if (upErr) { results.push({ key, error: upErr.message }); continue; }
      if (!upRows || upRows.length === 0) {
        results.push({ key, error: 'card changed concurrently — retry' });
        continue;
      }
      const recs = recordsByKey.get(key) ?? [];
      const { error: insErr } = await client.from('learning_records').insert(recs);
      if (insErr) {
        // 우리가 쓴 값이 그대로일 때만 되돌린다(그 사이 더 새로운 커밋이 있으면 건드리지 않는다)
        await client
          .from('vocabularies')
          .update(cardToUpdatePayload(rowToCard(row)))
          .eq('id', row.id)
          .eq('review_count', card.reviewCount)
          .eq('last_review_at', card.lastReviewAt?.toISOString() ?? '')
          .select('id');
        const raced = (insErr as { code?: string }).code === '23505';
        results.push({ key, error: raced ? 'learning record raced — retry' : insErr.message });
        continue;
      }
      results.push({ key });
    }
  };
  await Promise.all(Array.from({ length: Math.min(WRITE_CONCURRENCY, entries.length) }, worker));
  const firstErr = results.find((r) => r.error);
  if (firstErr) return { ok: false, error: firstErr.error! };

  // known_word_count 캐시 재계산 (LingQ형 Implicit Progress · stability>=21).
  // 세션당 1회 · 실패해도 flush 결과에 영향 없음(부가 집계).
  if (persisted > 0) {
    try {
      await client.rpc('refresh_user_known_word_count', { p_user_id: user.id });
    } catch {
      /* known-word 캐시 갱신 실패는 학습 영속화를 막지 않음 */
    }
  }

  // 모든 쓰기가 성공한 뒤에만 ACK 를 돌려준다(위의 실패는 ok:false 로 먼저 나간다)
  return { ok: true, persisted, skipped, duplicated, unknownModule, acked, skippedKeys };
}
