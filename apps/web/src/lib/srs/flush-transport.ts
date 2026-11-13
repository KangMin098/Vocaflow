// apps/web/src/lib/srs/flush-transport.ts
//
// 확인 전송(응답을 기다리는 flush)의 전송 수단 — `/api/srs/flush` 에 keepalive fetch.
//
// 왜 server action 이 아닌가(2026-11-13 실측): 클라이언트의 server action 호출은 Next 라우터 action 큐에서 **한 번에 하나씩**
//   나간다. 완료 화면이 마운트 때 부른 추천 action 이 느리면 저장 action 은 큐에서 기다리고, 그 사이 탭을 닫으면 요청이
//   **나가지도 못한 채** 사라졌다. 이 경로는 즉시 나가고(큐 없음) keepalive 라 문서가 버려져도 완주한다.
//   서버 쪽 로직 · 인증 · 멱등 가드는 같은 `flushPendingSrsResults` 다(route 가 그대로 부른다).

import type { FlushItem, FlushResult } from './flush-types';

/** 브라우저 keepalive 본문 상한(64 KiB 합계)보다 넉넉히 낮게 — 넘으면 일반 fetch 로 보낸다(언로드 생존만 포기). */
export const KEEPALIVE_BODY_LIMIT = 60_000;
/** route 의 한 번 상한(MAX_ITEMS)과 같다 — 넘는 큐는 나눠 보낸다(잘리면 그 뒤 항목이 조용히 빠진다). */
export const ROUTE_MAX_ITEMS = 500;

async function postOnce(items: FlushItem[]): Promise<FlushResult> {
  const body = JSON.stringify({ items });
  const res = await fetch('/api/srs/flush', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
    keepalive: body.length <= KEEPALIVE_BODY_LIMIT,
    credentials: 'same-origin',
  });
  const json = (await res.json()) as FlushResult;
  return json;
}

/**
 * 항목을 보내고 서버 결과를 돌려준다. 상한을 넘으면 나눠 보내 결과를 합친다 — 하나라도 실패면 실패(ACK 는 성공한 묶음 것만 남긴다).
 * 이 함수가 반환하기 전에 요청은 이미 네트워크로 나가 있다(fetch 호출 시점).
 */
export async function postFlushItems(items: FlushItem[]): Promise<FlushResult> {
  const chunks: FlushItem[][] = [];
  for (let i = 0; i < items.length; i += ROUTE_MAX_ITEMS) chunks.push(items.slice(i, i + ROUTE_MAX_ITEMS));
  const results = await Promise.all(chunks.map(postOnce));
  const failed = results.find((r) => !r.ok);
  if (failed) return failed;
  const merged = { ok: true as const, persisted: 0, skipped: 0, duplicated: 0, unknownModule: 0, acked: [] as string[], skippedKeys: [] as string[] };
  for (const r of results) {
    if (!r.ok) continue;
    merged.persisted += r.persisted;
    merged.skipped += r.skipped;
    merged.duplicated += r.duplicated;
    merged.unknownModule += r.unknownModule ?? 0;
    merged.acked.push(...(r.acked ?? []));
    merged.skippedKeys.push(...(r.skippedKeys ?? []));
  }
  return merged;
}
