// apps/web/tests/e2e/fixtures/play-guardian-account-auth-shim.ts
// Never used by the application. Real revocation/redirect semantics have separate tests.
export async function signOut(returnTo?: string) {
  const fixture = (window as unknown as { guardianAccountFixture: { calls: (string | undefined)[]; ok: boolean } }).guardianAccountFixture
  fixture.calls.push(returnTo)
  return { ok: fixture.ok }
}
