// apps/web/tests/e2e/fixtures/play-server-actions.ts
// No live writes or simulated successful receipts in component-only browser tests.
async function unavailable(): Promise<never> { throw new Error('Server action unavailable in the UI fixture') }
export {
  unavailable as loadGuardianGuideLines, unavailable as sendGuideReply,
  unavailable as loadGuardianScope, unavailable as exportPlayCarryOver, unavailable as saveChildGrade,
  unavailable as confirmPlayOutput, unavailable as playOutputConfirmed, unavailable as readMonthlyCollection,
  unavailable as checkTodayBookAnswer, unavailable as recordTodayBookRead,
}
