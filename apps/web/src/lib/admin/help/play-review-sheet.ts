// apps/web/src/lib/admin/help/play-review-sheet.ts
//
// 「검수 한 장」(/admin/play/review-sheet) 화면도움말. 선택 로직 정본: lib/play-factory/review-sheet.ts.

import type { HelpRegistry } from './types'

export const PLAY_REVIEW_SHEET_HELP: HelpRegistry = {
  'play-review-sheet': {
    title: '검수 한 장',
    screen: {
      summary:
        '개발 발행(elements.release dev)된 이끎 꾸러미마다 사람이 3분에 볼 것만 한 장으로 모읍니다: 근거 쪽 그림과 주석 수, AI 검수가 짚은 곳과 고친 칸, 들어야 할 소리 셋(첫 쪽 · 연출 문장 · 이름). 읽기만 하며 사람 검수를 대신하지 않습니다.',
      when: '운영 발행 전 사람 쪽 주석 확정·사람 검수·사람 듣기를 할 때.',
      steps: [
        { title: '근거 쪽을 본다', detail: '그림 위 셀 것·찾을 것이 주석 수와 맞는지 봅니다. 「AI 확정만」이면 사람 확정이 아직 없습니다.' },
        { title: '짚은 곳을 읽는다', detail: 'AI 검수(ai_review)가 고침 요청하거나 메모·고친 칸을 남긴 기록, 쪽 주석 확인의 거부·메모가 나옵니다. 「옛 개정」은 이미 고쳤을 수 있습니다.' },
        { title: '소리 셋을 듣는다', detail: '꾸러미 narration_v2 의 클립(이야기 벌 우선, 없으면 또렷한 벌)입니다. 「아직 없음」은 낭독 판 2가 아직 꾸러미에 없거나 그런 문장이 없다는 뜻입니다.' },
        { title: '확정·검수는 편집기에서', detail: '이 화면에는 저장 버튼이 없습니다. 사람 확정·검수 저장은 이끎 편집기(/admin/play/guide)에서 계정 분리 규칙대로 합니다.', done: '사람 확정·검수가 저장되면 운영 관문이 다시 판정합니다.' },
      ],
      fields: [
        { label: '대상', detail: '판 없는 책 꾸러미 중 책마다 최신 개정이고 release 가 dev 인 것만. 시범 12권 뒤 새로 개발 발행된 책도 자동으로 더해집니다.' },
        { label: '연출 문장', detail: '연출표에서 낭독자가 아닌 인물의 첫 문장, 없으면 문장별 연출(style)이 붙은 첫 문장.' },
        { label: '이름', detail: '연출표 인물 이름이나 guide.names 가 든 첫 문장. 없으면 문장 첫 낱말이 아닌 대문자 낱말로 추정하고 「(추정)」을 붙입니다.' },
      ],
      cautions: [
        'AI 확정·AI 검수는 사람 확정·사람 검수로 세지 않습니다. 이 화면의 숫자는 판정이 아니라 볼 곳 안내입니다.',
      ],
    },
  },
}
