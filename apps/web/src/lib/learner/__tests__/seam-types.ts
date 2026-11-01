// apps/web/src/lib/learner/__tests__/seam-types.ts
//
// T-0368 합성 테스트용 구조 타입 — T-0366(f80e92b2) contract · T-0367(83e7f3d5) server 의 쓰는 함수 서명만.
// 이 브랜치에는 두 seam 파일이 없다(병합하지 않는다). 실제 구현은 테스트가 동결 커밋에서 꺼내 동적 import 한다.
// 값은 선언만 있고 실행되지 않는다(declare).

type Binding = {
  draftId: string
  sourceId: string
  excerptId: string
  promptVersion: string
  rubricRevision: string
  viewerContext: string
  attemptId: string
}
type DisplayItem = Omit<Binding, 'viewerContext' | 'attemptId'> & {
  passage: string
  stemKo: string
  choices: [string, string, string, string, string]
}

export declare const contract: {
  toLearnerItem(raw: unknown): DisplayItem | null
  makeBinding(item: DisplayItem, viewerContext: string, attemptId: string): Binding | null
  checkReceipt(raw: unknown, binding: Binding, chosen: number): { kind: 'result'; result: 'met' | 'unmet' } | { kind: 'unknown' } | { kind: 'mismatch' }
}

type Result = { status: string } & Record<string, unknown>

export declare const server: {
  parseR0McSubmit(raw: unknown): unknown
  submitR0SingleMc(raw: unknown, deps: never): Promise<Result>
  readR0SingleMcStatus(raw: unknown, deps: never): Promise<Result>
  listR0SingleMcHistory(deps: never): Promise<Result>
}
