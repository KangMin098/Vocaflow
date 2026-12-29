// apps/web/src/app/dev/dev-surface.ts
/** 개발 화면을 내줄 수 있는가 — 운영(NODE_ENV=production)이면 아니다. */
export function devSurfaceAllowed(env: { NODE_ENV?: string } = process.env): boolean {
  return env.NODE_ENV !== 'production'
}
