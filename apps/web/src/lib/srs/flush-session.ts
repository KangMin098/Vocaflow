// apps/web/src/lib/srs/flush-session.ts
// 세션 종료 시 sessionStorage SRS 큐를 DB 로 flush 하는 클라이언트 헬퍼.
// 각 학습 모듈(Flashcard / SpellForge / Dictation)의 완료 지점에서 1회 호출.
//
// T-0172 공용 기기 — 큐는 계정별로 표시된다(`session-storage.ts` owner). 여기서는 **지금 계정의 항목만**
// 보내고 지운다. 다른 계정 · 주인 없는 항목은 보류로 남는다(원 소유자가 다시 로그인하면 그때 간다).

'use client';

import {
  getPendingResults,
  removeAckedResults,
  setSrsQueueOwner,
  getSrsQueueOwner,
  getSrsOwnerVersion,
  pendingKey,
  type PendingSrsResult,
} from './session-storage';
import { postFlushItems } from './flush-transport';
import type { FlushItem, ScopedFlushOutcome } from './flush-types';

let subscribed = false;

/** 같은 이탈에서 겹쳐 불린 전송을 한 번으로 묶는 창(ms) — flushOnLeave 참조 */
const LEAVE_DEDUPE_MS = 5000;
/** 이탈 전송으로 최근에 보낸 항목 → 보낸 시각. 키는 평가 하나(주인·낱말·평가 시각·등급)라 서로 다른 평가는 절대 합쳐지지 않는다. */
const recentLeaveSent = new Map<string, number>();

function leaveKey(i: FlushItem): string {
  return JSON.stringify([i.owner ?? null, i.word, i.reviewedAt, i.rating]);
}

/**
 * 확인 전송(server action)이 지금 보내고 있는 항목 → 겹친 전송 수. 완주 전송이 끝나기 전에 학습자가 바로 떠나면
 * 이탈 전송이 같은 평가를 동시에 보내 서버 멱등 가드(읽고-쓰기)를 경합으로 통과한다 — 이탈 전송은 이 항목을 뺀다.
 * 확인 전송이 실패하면 항목은 큐에 남아 다음 진입에 다시 간다.
 * 표시는 요청이 **실제로 나가는 순간**과 같은 동기 구간에서 한다 — 확인 전송은 keepalive fetch(`flush-transport`)라 큐 대기 없이
 * 즉시 나가고 탭을 닫아도 완주한다(server action 은 라우터 큐에서 대기하다 탭 닫기와 함께 사라졌다 — 2026-11-13 실측).
 */
const confirmInFlight = new Map<string, number>();

async function sendConfirmed(items: FlushItem[]) {
  const keys = items.map(leaveKey);
  for (const k of keys) confirmInFlight.set(k, (confirmInFlight.get(k) ?? 0) + 1);
  try {
    return await postFlushItems(items);
  } finally {
    for (const k of keys) {
      const n = (confirmInFlight.get(k) ?? 1) - 1;
      if (n <= 0) confirmInFlight.delete(k);
      else confirmInFlight.set(k, n);
    }
  }
}

/**
 * 지금 로그인한 계정을 브라우저 세션(쿠키)에서 읽어 큐 주인으로 두고, 계정 전환(다른 탭 로그인 · 로그아웃)을 구독해
 * 늘 지금 값으로 유지한다. 읽지 못하면 주인을 비운다(보류) — 이전 주인을 쓰지 않는다(T-0172 r1 P1-3).
 */
export async function resolveSrsQueueOwner(): Promise<string | null> {
  const version = getSrsOwnerVersion();
  try {
    const { createClient } = await import('@/lib/supabase/client');
    const auth = createClient().auth;
    if (!subscribed) {
      subscribed = true;
      auth.onAuthStateChange((_event, session) => setSrsQueueOwner(session?.user?.id ?? null));
    }
    const { data } = await auth.getSession();
    // 기다리는 사이 인증 이벤트가 주인을 바꿨으면 이 응답은 낡았다 — 버린다(T-0172 r2 P1-2)
    if (getSrsOwnerVersion() === version) setSrsQueueOwner(data.session?.user?.id ?? null);
  } catch {
    if (getSrsOwnerVersion() === version) setSrsQueueOwner(null);
  }
  return getSrsQueueOwner();
}

/** 큐 → 전송 항목. 두 경로(확인 전송 · 이탈 전송)가 같은 자를 쓰게 한다. */
function toItems(pending: PendingSrsResult[]): FlushItem[] {
  return pending
    .filter((p) => typeof p.word === 'string' && p.word.length > 0)
    .map((p) => ({
      word: p.word,
      rating: p.rating,
      reviewedAt: p.reviewedAt,
      module: p.module,
      owner: p.owner,
    }));
}

/**
 * 큐를 읽어 서버로 flush. **서버가 확인(ACK)한 항목만** 비운다 — 실패 · 미확인 · 거절 항목은 남아 다음 기회에 다시 간다.
 * 다시 가도 이중 적용은 없다: 이미 적재된 평가는 서버가 (vocabulary_id, attempted_at) 로 걸러 duplicated 로 ACK 한다.
 * 빈 큐면 no-op. word 가 없는 레거시 항목은 제외.
 *
 * **응답을 기다릴 수 있을 때** 쓴다(완주 · 화면 진입). 떠나는 순간에는 `flushOnLeave()`.
 */
export async function flushPendingSession(now: number = Date.now()): Promise<void> {
  const owner = await resolveSrsQueueOwner();
  if (!owner) return;
  // 이미 다른 확인 전송이 보내고 있는 항목은 빼다 — 재진입 이중 마운트(StrictMode) · 완주 전송과 진입 전송이 겹치면 같은 평가가
  //   동시에 두 번 가 서버의 읽고-쓰기 가드를 경합으로 통과했다(Team A 실측 2026-11-13: 3평가 → 6행). 표시는 sendConfirmed 가 동기로 한다.
  const items = toItems(getPendingResults()).filter((i) => !confirmInFlight.has(leaveKey(i)));
  if (items.length === 0) return;
  // 자동 재전송 물러서기 — 직전 자동 전송이 실패했으면 정해진 시각 전에는 다시 두드리지 않는다(큐는 그대로 남는다).
  //   학습자가 누른 확인 전송(`flushScopedPending`)은 이 창을 보지 않는다.
  const backoff = readBackoff();
  if (backoff && now < backoff.until && now >= backoff.until - BACKOFF_MAX_MS) return;

  try {
    const res = await sendConfirmed(items);
    if (!res.ok) noteFailure(now, backoff);
    else clearBackoff();
    if (res.ok) {
      removeAckedResults(owner, res.acked ?? []);
      // 모르는 module 값으로 적용되지 못한 평가 — 생산자 결함이므로 조용히 삼키지 않고 드러낸다.
      if ((res.unknownModule ?? 0) > 0) console.warn(`[srs] module 값을 알 수 없어 적용하지 않은 평가 ${res.unknownModule}건`);
    }
  } catch {
    // 네트워크/서버 오류 — 큐 보존(다음 완료 또는 재진입 시 재시도, 물러서기 창 뒤). 학습 흐름은 끊지 않는다.
    noteFailure(now, backoff);
  }
}

/** 자동 재전송 물러서기 — 실패마다 두 배(5초 → 최대 5분). 탭을 다시 열어도 이어지게 localStorage 에 둔다. */
const BACKOFF_KEY = 'vf_srs_flush_backoff';
const BACKOFF_BASE_MS = 5_000;
const BACKOFF_MAX_MS = 5 * 60_000;
type Backoff = { failures: number; until: number };
function readBackoff(): Backoff | null {
  try {
    const raw = localStorage.getItem(BACKOFF_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Backoff;
    return Number.isFinite(v?.failures) && Number.isFinite(v?.until) ? v : null;
  } catch {
    return null;
  }
}
function noteFailure(now: number, prev: Backoff | null): void {
  const failures = (prev?.failures ?? 0) + 1;
  const wait = Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * 2 ** (failures - 1));
  try {
    localStorage.setItem(BACKOFF_KEY, JSON.stringify({ failures, until: now + wait }));
  } catch {
    /* 저장소가 막혀도 큐 보존은 그대로 — 물러서기만 잃는다 */
  }
}
function clearBackoff(): void {
  try {
    localStorage.removeItem(BACKOFF_KEY);
  } catch {
    /* noop */
  }
}

/**
 * **범위를 정한** 확인 전송(T-0433) — 한 학습 화면이 만든 평가 키(`pendingKey`)만 두고 결과를 말한다.
 * `flushPendingSession` 은 그대로다(다른 모듈 · 진입 전송은 결과 없이 쓴다).
 *
 * - 보내기 직전에 지금 계정을 다시 읽는다. 없거나 `owner` 와 다르면 보내지 않는다(`identity-unavailable`).
 * - 보낼 것은 **큐에 남아 있는 원래 항목**뿐이다 — 새 평가 · 새 시각을 만들지 않는다. 큐에 없는 범위 키는 `missing` 으로
 *   돌려준다(확인된 것으로 치지 않고, 다시 만들지도 않는다).
 * - `includeUnscoped` 면 지금 계정의 나머지 대기 항목도 함께 보낸다(완주 시 기존 동작 유지). 결과는 범위 키만 센다.
 * - ACK 로 비우는 것은 기존과 같다: `owner` 의 항목 중 서버가 ACK 한 키만(`removeAckedResults`) — 다른 계정 항목은 건드리지 않는다.
 */
export async function flushScopedPending(
  owner: string,
  keys: readonly string[],
  opts: { includeUnscoped?: boolean } = {},
): Promise<ScopedFlushOutcome> {
  const resolved = await resolveSrsQueueOwner();
  if (!resolved || resolved !== owner) return { status: 'identity-unavailable', acked: [], missing: [] };
  const scope = new Set(keys);
  const queued = getPendingResults().filter((p) => p.owner === owner);
  const inScope = queued.filter((p) => scope.has(pendingKey(p)));
  const present = new Set(inScope.map((p) => pendingKey(p)));
  const missing = keys.filter((k) => !present.has(k));
  if (inScope.length === 0) return { status: 'nothing-queued', acked: [], missing };
  // 다른 확인 전송이 보내고 있는 항목은 다시 보내지 않는다(위 flushPendingSession 과 같은 이유). 범위 항목이 전부 전송 중이면
  //   이번에는 확인할 것이 없다 — failed 로 돌려 화면은 「미확인 · 다시 시도」로 남기고 큐는 그 전송의 ACK 가 정리한다.
  const items = toItems(opts.includeUnscoped ? queued : inScope).filter((i) => !confirmInFlight.has(leaveKey(i)));
  if (!items.some((i) => present.has(pendingKey(i)))) return { status: 'failed', acked: [], missing };
  try {
    const res = await sendConfirmed(items);
    if (!res.ok) return { status: 'failed', acked: [], missing };
    clearBackoff(); // 확인 전송이 성공했으면 자동 재전송 물러서기 창도 푼다
    // 이번에 **실제로 보낸** 항목의 ACK 만 쓴다(T-0433 F01) — 보내지 않은 대기 항목은 응답에 그 키가 들어 있어도 지우지 않는다.
    const sentKeys = new Set(items.map((i) => pendingKey(i)));
    const acked = (res.acked ?? []).filter((k) => sentKeys.has(k));
    // 원 주인의 큐에서 원 주인의 ACK 키만 지운다(기존 동작). 다른 계정 항목은 남는다.
    removeAckedResults(owner, acked);
    // 적용하지 않고 ACK 만 한 키는 「저장됨」이 아니다 — 큐에서는 내리되(위) 화면에는 skipped 로 따로 돌려준다.
    const skippedSet = new Set(res.skippedKeys ?? []);
    const ackedSet = new Set(acked);
    const inScopeAcked = [...present].filter((k) => ackedSet.has(k));
    return {
      status: 'sent',
      acked: inScopeAcked.filter((k) => !skippedSet.has(k)),
      missing,
      skipped: inScopeAcked.filter((k) => skippedSet.has(k)),
    };
  } catch {
    return { status: 'failed', acked: [], missing };
  }
}

/**
 * **떠나는 순간** 큐를 보낸다 — 동기적으로 시작하고 응답을 기다리지 않는다.
 *
 * `pagehide` · 탭 숨김 · 세션 화면 언마운트(SPA 이동)에서 부른다. 그 순간에는 server action
 * 이 완주한다는 보장이 없어서(문서가 버려지면 진행 중 요청도 버려진다) `sendBeacon` 을 쓴다.
 *
 * 보낸 뒤 **큐를 지우지 않는다**(T-0172 r1 P1-4). beacon 의 true 는 전송 예약일 뿐 저장 확인이 아니다 —
 * 지우면 네트워크 실패 · 401 · 500 · 다른 계정 skip 에서 기록을 잃는다. 남은 항목은 다음 진입의 확인 전송
 * (`flushPendingSession`)이 다시 보내고 서버 ACK 로 지운다. 그 사이 이 전송이 이미 적재했으면 서버가
 * (vocabulary_id, attempted_at) 로 걸러 duplicated 로 ACK 한다 — 이중 적용은 없다(`lib/srs/flush-actions.ts`).
 * 동기 경로라 주인은 이미 정해진 값(`flushPendingSession` 이 진입 때 정함)을 쓴다 — 모르면 보내지 않는다.
 */
export function flushOnLeave(now: number = Date.now()): void {
  if (typeof window === 'undefined') return;
  if (!getSrsQueueOwner()) return;
  const items = toItems(getPendingResults());
  if (items.length === 0) return;
  // 한 번 떠날 때 이 함수는 여러 번 불린다(언마운트 · visibilitychange hidden · pagehide 가 같은 순간에 겹친다).
  //   같은 평가를 동시에 두 번 보내면 서버의 멱등 가드(읽고-쓰기)가 경합으로 둘 다 통과해 learning_records 가 두 줄 생겼다
  //   (E03 합성 코호트 실측 2026-11-13: 전체 이동으로 떠난 2장 → 4줄). 짧은 창 안에서 이미 보낸 **항목**은 다음 본문에서 뺀다 —
  //   본문 통째 비교는 [A] 뒤 [A,B] 에서 A 를 다시 보냈다. 새 평가는 그대로 간다.
  //   큐는 여전히 지우지 않으므로, 이 전송이 실패해도 다음 진입의 확인 전송이 다시 보낸다.
  for (const [k, at] of recentLeaveSent) {
    if (now - at >= LEAVE_DEDUPE_MS || now < at) recentLeaveSent.delete(k);
  }
  const fresh = items.filter((i) => !recentLeaveSent.has(leaveKey(i)) && !confirmInFlight.has(leaveKey(i)));
  if (fresh.length === 0) return;
  for (const i of fresh) recentLeaveSent.set(leaveKey(i), now);
  const body = JSON.stringify({ items: fresh });

  let sent = false;
  try {
    sent = navigator.sendBeacon(
      '/api/srs/flush',
      new Blob([body], { type: 'application/json' }),
    );
  } catch {
    sent = false;
  }
  if (!sent) {
    // beacon 이 막힌 환경(용량 초과 · 정책) — keepalive fetch 로 한 번 더.
    try {
      void fetch('/api/srs/flush', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body,
        keepalive: true,
      });
    } catch {
      /* 보낼 길이 없다 — 큐는 남아 다음 진입에 간다 */
    }
  }
}
