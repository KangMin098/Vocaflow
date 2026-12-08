// apps/web/src/components/kids/guardian-account.ts
import { PRIVACY_CONTACT_EMAIL } from '@/lib/legal/contacts'
import { PLAY_APP_PATH } from '@/lib/brand'
import { RETURN_PARAM } from '@/lib/auth/redirect'

export type PlayDeletionScope = 'child' | 'account'
export const PLAY_PASSWORD_PATH = `/reset-password?mode=update&${RETURN_PARAM}=${encodeURIComponent(PLAY_APP_PATH)}`
/** A guardian-reviewed draft only: no child names, identifiers, recordings or tokens. */
export function playDeletionDraft(scope: PlayDeletionScope): { subject: string; body: string; mailto: string } {
  if (scope !== 'child' && scope !== 'account') throw new Error('요청 대상을 선택해 주세요.')
  const subject = `everyEn Play ${scope === 'child' ? '아이 프로필·기록' : '보호자 계정·연결된 기록'} 삭제 요청`
  const body = [subject, '', '보호자 계정의 가입 이메일로 보내는 요청입니다.', scope === 'child' ? '아이 프로필과 해당 아이의 기록에 관한 삭제 절차를 안내해 주세요. 대상 프로필은 본인 확인 과정에서 확인하겠습니다.' : '보호자 계정과 연결된 아이 프로필·기록에 관한 삭제 절차를 안내해 주세요.', '본인과 요청 대상 확인 방법, 처리 범위와 결과 안내를 부탁드립니다.', '', '이 초안을 열거나 보관하는 것만으로 요청이 접수되거나 기록이 삭제되지는 않습니다.'].join('\n')
  return { subject, body, mailto: `mailto:${PRIVACY_CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` }
}
