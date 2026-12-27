// apps/web/tests/e2e/fixtures/play-output-forbidden.ts
// Local browser fixtures must fail if a server confirmation path is invoked.
export async function confirmPlayOutput(): Promise<never> { throw Error('Server output writes forbidden in graphics fixture') }
export async function playOutputConfirmed(): Promise<never> { throw Error('Server output reads forbidden in graphics fixture') }
