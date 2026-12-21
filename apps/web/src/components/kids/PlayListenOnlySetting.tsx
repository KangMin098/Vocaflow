// apps/web/src/components/kids/PlayListenOnlySetting.tsx
'use client'
/**
 * 보호자 화면: 듣기만(PLAY_METHOD_ALIGNMENT_DESIGN §3.6) 켜고 끄기와 잠자리 타이머(15·30분). 기본 끔, 이 기기에만 저장한다.
 * 켜면 아이 홈의 내 책장에 「듣기만」 단추가 생긴다 — 이미 읽고 이 기기에 보관된 책의 이야기 낭독만 튼다(새 합성 없음).
 */
import { Headphones } from 'lucide-react'
import { useListenOnly, type ListenOnlyMinutes } from '@/lib/play-device/listen-only'

const MINUTES: readonly ListenOnlyMinutes[] = [15, 30]

export function PlayListenOnlySetting() {
  const [setting, setSetting] = useListenOnly()
  return <fieldset className="play-listen-only-setting" style={{ display: 'grid', gap: 8, border: 0, padding: 0, margin: 0 }}>
    <legend style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}><Headphones size={22} aria-hidden />듣기만(잠자리·이동 중)</legend>
    <p className="break-keep" style={{ margin: 0 }}>읽은 책의 이야기 낭독을 화면 없이 이어서 들려줘요. 이 기기에 보관된 책만 틀고, 들은 시간은 주간 리포트에 들어가요(읽은 책 수에는 넣지 않아요).</p>
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 44 }}>
      <input type="checkbox" checked={setting.on} onChange={event => setSetting({ on: event.currentTarget.checked, minutes: setting.minutes })} />
      이 기기에서 듣기만 켜기
    </label>
    <div role="radiogroup" aria-label="듣기만 타이머" style={{ display: 'flex', gap: 12 }}>
      {MINUTES.map(minutes => <label key={minutes} style={{ display: 'flex', alignItems: 'center', gap: 6, minHeight: 44 }}>
        <input type="radio" name="play-listen-only-minutes" value={minutes} checked={setting.minutes === minutes} disabled={!setting.on}
          onChange={() => setSetting({ on: true, minutes })} />{minutes}분 뒤 멈춤
      </label>)}
    </div>
  </fieldset>
}
