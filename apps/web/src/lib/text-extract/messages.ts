// apps/web/src/lib/text-extract/messages.ts
//
// 단어 추출 패널이 학습자에게 보이는 실패 문구 — 고정 한국어 한 줄씩.
// RPC · DB 가 돌려주는 error.message(PostgREST · PL/pgSQL · 제약 · RLS 원문)는 학습자 문장이 아니다.
// 그대로 role=alert 로 보이면 뜻 모를 영문을 읽고 다음 행동(다시 추출 · 다시 담기)을 놓친다. 원문은 콘솔에만 남긴다.

/** extract_vocabulary_for_user_v2 RPC 실패 — 같은 단추로 다시 추출한다. */
export const EXTRACT_FAILED_MESSAGE = '단어를 추출하지 못했어요. 잠시 뒤 다시 시도해 주세요.'

/** vocabularies upsert 실패 — 고른 단어는 그대로 남고 같은 단추로 다시 담는다. */
export const SAVE_FAILED_MESSAGE = '단어를 담지 못했어요. 고른 단어는 그대로예요. 다시 담기를 눌러 주세요.'
