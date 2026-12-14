// apps/web/src/test/async-hooks-stub.ts
// 브라우저 묶음 테스트용 `node:async_hooks` 대역 — 서버 전용 요청 맥락(play-api/context)이 묶음에 딸려 와도 빌드가 깨지지 않게 한다.
// 맥락을 열지 않으므로 getStore() 는 늘 undefined(웹 쿠키 경로와 같다).
export class AsyncLocalStorage<T> {
  getStore(): T | undefined { return undefined }
  run<R>(_store: T, fn: () => R): R { return fn() }
}
