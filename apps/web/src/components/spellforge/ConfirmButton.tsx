// apps/web/src/components/spellforge/ConfirmButton.tsx

'use client'

interface ConfirmButtonProps {
  visible: boolean
  disabled: boolean
  onClick: () => void
}

export function ConfirmButton({ visible, disabled, onClick }: ConfirmButtonProps) {
  return (
    <button
      onClick={onClick}
      // 숨은 상태(realtime)에서는 Tab 정지점도 낭독 대상도 아니다 — 보이지 않는 단추에 초점이 사라지지 않게.
      disabled={disabled || !visible}
      tabIndex={visible ? undefined : -1}
      aria-hidden={visible ? undefined : true}
      className={`mt-4 inline-flex min-h-[44px] cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] items-center gap-2 rounded-[var(--r-md)] border-none px-6 py-3 font-display text-[13px] font-[700] text-[var(--on-p)] shadow-[0_4px_12px_color-mix(in_srgb,var(--p)_25%,transparent)] transition-all duration-[var(--dur-normal)] ${
        visible
          ? 'pointer-events-auto translate-y-0 opacity-100'
          : 'pointer-events-none -translate-y-1 opacity-0'
      } ${
        !visible
          ? ''
          : disabled
          ? 'cursor-not-allowed !opacity-40'
          : 'hover:-translate-y-0.5 hover:shadow-[0_8px_20px_color-mix(in_srgb,var(--p)_35%,transparent)]'
      } `}
      style={{
        background: 'linear-gradient(135deg, var(--p) 0%, var(--p-dark) 100%)',
      }}
    >
      <span>정답 확인</span>
      <kbd className="rounded bg-white/20 px-2 py-1 font-mono text-[10px] font-[700]">
        Enter
      </kbd>
    </button>
  )
}
