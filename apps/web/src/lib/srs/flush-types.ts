// apps/web/src/lib/srs/flush-types.ts
// 세션 종료 flush 의 클라이언트 ↔ 서버 공유 타입.
// ('use server' / 'use client' 디렉티브 파일에서 타입만 import 하기 위한 중립 모듈.)

/** flush 서버 액션 입력 1건 — 평가된 단어 + FSRS grade. */
export interface FlushItem {
  /** 평가된 단어 (vocabularies lookup key). */
  word: string;
  /** FSRS 1~4. */
  rating: number;
  /** ISO timestamp. */
  reviewedAt: string;
  /** learning_records.module enum 값. */
  module: string;
  /** 평가한 계정 id(T-0172). 서버는 로그인한 계정과 같은 항목만 적용한다 — 없거나 다르면 보류(적용 안 함). */
  owner?: string;
}

export type FlushResult =
  | {
      ok: true;
      persisted: number;
      skipped: number;
      /**
       * 이미 DB 에 있어 건너뛴 건수 — **재전송이 정상 동작임을 드러내는 값**이다.
       * 0 이 아니라고 결함이 아니다(탭을 닫으며 보낸 flush 는 응답을 못 받으므로
       * 같은 큐가 다시 올 수 있다). 이 값이 계속 크면 큐를 비우는 쪽이 고장 난 것이다.
       */
      duplicated: number;
      /**
       * skipped 중 module 값이 ModuleId 도 알려진 별칭도 아니어서 적용하지 않은 건수 — 0 이 아니면 생산자 결함이다
       * (조용한 유실이 아니라 보고 대상). ACK 는 된다(그대로 두면 큐가 매번 막힌다).
       */
      unknownModule: number;
      /**
       * 서버가 이 계정 소유로 확인하고 처리를 끝낸 항목 키(`word@reviewedAt@module`) — 클라이언트는 이것만 큐에서 지운다(T-0172).
       * 다른 계정 · 주인 없는 항목은 들어가지 않는다.
       */
      acked: string[];
      /**
       * acked 중 **적용하지 않은** 항목 키(빈 단어 · 학습자 단어장에 없음 · 모르는 모듈) — 큐가 막히지 않게 ACK 는 하지만
       * 저장된 것이 아니다. 중복(duplicated)은 이미 저장돼 있으므로 여기에 들어가지 않는다. 화면은 이 키를 「저장됨」으로 세지 않는다.
       */
      skippedKeys: string[];
    }
  | { ok: false; error: string };

/**
 * 범위를 정한 확인 전송(`flushScopedPending`)의 결과 — 한 학습 화면이 **스스로 만든 평가 키**에 대해서만 말한다(T-0433).
 * 큐에 없음 · beacon 접수 · ACK 없는 HTTP 성공 · 다른 계정 ACK · persisted/duplicated 건수는 저장 확인이 아니다.
 *
 * - `sent`  — 응답을 받았다. `acked` = 보낸 범위 키 중 서버가 ACK **하고 적용한** 키(그 밖은 미확인).
 *             `skipped` = 서버가 큐에서 내리라고 ACK 했지만 적용하지 않은 범위 키(단어장에 없음 등 — 저장 아님 · 연습만).
 * - `failed` — 서버가 ok:false 를 돌려줬거나 전송이 실패했다. 확인된 키 없음.
 * - `nothing-queued` — 범위 키가 지금 계정 큐에 하나도 없다(보낼 원래 평가가 없다). 확인이 아니다.
 * - `identity-unavailable` — 지금 계정을 확인하지 못했거나 기대한 주인과 다르다(로그아웃 · 계정 전환). 보내지 않았다.
 */
export type ScopedFlushOutcome =
  | { status: 'sent'; acked: string[]; missing: string[]; skipped: string[] }
  | { status: 'failed'; acked: []; missing: string[] }
  | { status: 'nothing-queued'; acked: []; missing: string[] }
  | { status: 'identity-unavailable'; acked: []; missing: [] };
