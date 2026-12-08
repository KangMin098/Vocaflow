// apps/web/src/lib/admin/help/play-platform.ts
import type { HelpRegistry } from './types'
export const PLAY_PLATFORM_HELP: HelpRegistry = {
  'play-platform': {title:'Play 공용 공정 연결',screen:{summary:'Play 유닛 초안과 연결한 원천 ID를 함께 조회합니다. 원천의 본문·미디어를 복제하지 않습니다.',steps:[{title:'원천을 판정·발행한다',detail:'현재 공정의 기존 검수·권리·아이 적합성 판정을 완료합니다. 조회 실패와 미판정은 통과가 아닙니다.'},{title:'유닛에 ID를 연결한다',detail:'유닛 제목에서 Play 조립 화면을 열고 원천 종류와 ID를 저장합니다. 다시 조립하면 이전 검수·미리보기는 무효가 됩니다.'},{title:'조립 결과를 다시 검수한다',detail:'조립·검수·발행 때 원천 상태를 다시 읽습니다. 원천의 발행 취소나 판정 변경은 다음 발행을 막으며 이미 발행한 개정의 기록은 보존합니다.'}]}}
}
