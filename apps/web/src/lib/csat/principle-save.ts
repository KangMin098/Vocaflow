// apps/web/src/lib/csat/principle-save.ts
// 원리 보관은 실제 기기 저장 결과로 확정한다. 실패 뒤에는 같은 행동으로 다시 시도할 수 있다.

export async function persistPrinciple({ pending, save, onSaved, onFailed }: {
  pending: { current: boolean }
  save: () => Promise<{ saved: boolean }>
  onSaved: () => void
  onFailed: () => void
}): Promise<void> {
  if (pending.current) return
  pending.current = true
  try {
    const result = await save()
    if (result.saved) onSaved()
    else onFailed()
  } catch {
    onFailed()
  } finally {
    pending.current = false
  }
}
