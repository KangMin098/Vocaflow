// apps/web/src/components/csat/goal/v2/GoalFormDialogV2.tsx
'use client'
import { ClipboardList } from 'lucide-react'
import { useId, type ReactNode, type MutableRefObject } from 'react'
import { MapDialog } from '@/components/csat/diagnosis/map/MapDialog'
import map from '@/components/csat/diagnosis/map/map.module.css'
import s from './goal-journey.module.css'
import { useCloseOnBack } from '@/lib/ui/use-close-on-back'

export function GoalFormDialogV2({
  title,
  onClose,
  form,
  busy,
  children,
  kind,
  afterUnwindRef,
  quiet = false,
}: {
  /** 저장 장면이 서 있는 동안 — 창의 저장 단추 줄을 숨긴다(장면이 제 단추를 가진다) */
  quiet?: boolean
  title: string
  onClose: () => void
  form: string
  busy: boolean
  children: ReactNode
  kind: 'sheet' | 'score'
  afterUnwindRef?: MutableRefObject<(() => void) | null>
}) {
  const id = useId()
  useCloseOnBack(true, onClose, { canClose: !busy, afterUnwindRef })
  return (
    <div className={`${map.root} ${s.dialogScope}`} data-goal-form-dialog="">
      <MapDialog
        wide
        testId={`goal-${kind}-dialog`}
        labelledBy={id}
        onClose={() => {
          if (!busy) onClose()
        }}
        head={
          <div className={s.identity}>
            <span className={s.tile}>
              <ClipboardList size={18} aria-hidden="true" />
            </span>
            <div>
              <h2 id={id}>{title}</h2>
              <small>입력 → 확인 → 저장</small>
            </div>
          </div>
        }
        foot={quiet ? null :
          <>
            <span className={s.muted}>저장 전까지 지도는 그대로예요</span>
            <button
              id={kind === 'sheet' ? 'sheet-save' : undefined}
              type="submit"
              form={form}
              disabled={busy}
              className={s.primary}
              data-testid={`${kind}-save`}
            >
              {busy ? '저장 중…' : kind === 'sheet' ? '시험 결과 저장' : '점수 저장'}
            </button>
          </>
        }
      >
        {children}
      </MapDialog>
    </div>
  )
}
