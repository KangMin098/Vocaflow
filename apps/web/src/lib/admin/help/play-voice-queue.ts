// apps/web/src/lib/admin/help/play-voice-queue.ts
//
// 「음성 대기열」(/admin/play/voice-queue) 화면도움말. 정본: docs/vocaflow-2.0/PLAY_TTS_QUOTA_DESIGN.md · 도구 scripts/kids/voice/queue/.

import type { HelpRegistry } from './types'

export const PLAY_VOICE_QUEUE_HELP: HelpRegistry = {
  'play-voice-queue': {
    title: '음성 대기열',
    screen: {
      summary: 'Gemini TTS 하루 100회 한도 안에서 책 낭독 두 벌·수 클립·이끎 영어 클립을 요청 하나에 여러 조각씩 담아 만드는 대기열의 현황판입니다. 이 화면은 읽기와 「대기열에 넣기」 요청만 하고, 소리는 만들지 않습니다.',
      when: '날마다 한도가 다시 찬 뒤(한국 17시) 대기열을 돌리기 전후, 책 낭독을 새로 만들고 싶을 때.',
      steps: [
        { title: '책을 대기열에 넣어 달라고 한다', detail: '책 줄의 「대기열에 넣기」가 scripts/kids/voice/queue/inbox.json 에 책·벌(또렷한·이야기)을 적습니다. 시범 도서와 STEM 제작 도서의 연출표를 함께 조회합니다. 같은 책의 열린 요청이 있으면 벌만 합칩니다. 재실행 안전.', done: '책 줄에 「넣기 요청됨」이 보입니다.' },
        { title: '세션이 담는다', detail: '`node scripts/kids/voice/queue/cli.mjs enqueue --inbox-only` 가 글 검사(무료)를 거쳐 목소리·말투별 요청으로 묶어 queue.json 에 넣습니다. 이미 만든 글+목소리+말투+모델(해시 장부)은 다시 만들지 않습니다. 재실행 안전(같은 요청 id 는 건너뜀).' },
        { title: '범위를 승인받는다', detail: '`cli.mjs plan` 의 요청 수·분·금액·범위 sha 를 사용자에게 보이고 승인되면 `cli.mjs approve --confirm-sha <sha>`. 승인 뒤 범위가 바뀌면 sha 가 달라 거부됩니다.' },
        { title: '돌린다', detail: '한국 17시 뒤 `VOICE_GEN_APPROVED=1 cli.mjs run`. 승인 항목만, 길마다 그날 몫만, 7초 간격으로 보냅니다.', done: '진행 기록 줄에 그날 한 줄(요청·초·통과·실패·예상 끝나는 날)이 더해집니다.' },
      ],
      fields: [
        { label: '오늘 쓴 요청·남은 몫', detail: '한도 날(한국 17시에 바뀜) 기준 생산 70·고침 20·시험 10(출발값). 시험은 시험 몫만 씁니다 — 생산 몫을 쓰지 못합니다. 요청 수는 실제 TTS 호출 직전에 한 번씩 셉니다. 받아 적기 호출은 일반 대화 모델이라 따로 셉니다.' },
        { label: '대기열', detail: '우선순위 1 앱이 막힌 것(또렷한 낭독·수·빠진 이끎 영어) · 2 이야기 낭독 · 3 소리 확인 남은 것(시험) · 4 이야기 낱말 · 5 발행 그림책 전체. 요청 하나는 3분·문장 14개 이하(2026-12-19 20→14: 15~20문장 요청은 무음 자르기가 꼭 맞는 비율 33%, 11~14문장은 75% — 어긋나면 조각 경계가 밀려 남의 문장이 됩니다), 목소리는 둘까지. 하루 요청 몫은 그대로라 같은 책에 요청이 조금 더 듭니다.' },
        { label: '책별 상태', detail: '두 벌 각각 통과해 장부에 든 문장 수 / 책 문장 수. 되풀이 구절은 첫 문장 소리를 다시 쓰므로 0 이 아닙니다.' },
        { label: '실패와 고침', detail: 'fix = 조각 일부가 검증(받아 적기·길이·크기·흔들림·낱말 끝 올림)에 걸려 고침 묶음으로 다시 들어감 · failed = 조각 하나짜리 요청도 실패 · blocked = 한국어·글자 낱소리·챈트라 보내지 않음.' },
        { label: '받아 적기 판정(transcript_mismatch)', detail: '문장부호·띄어쓰기·대소문자에 더해 같은 소리를 다르게 적은 표기는 같은 말로 봅니다(2026-12-19): 축약형(What’s↔What is, you’re↔you are, don’t↔do not)·둥근 따옴표, 영·미 철자(cosy/cozy·centre/center·colour/color·-ise/-ize 목록), 늘인 글자(shhh/shh), 수(three/3·twenty-one/21). 그 요청 대본에서 문장 첫머리가 아닌 자리에 대문자로만 나오는 낱말(이름)만 자음 뼈대로 견줍니다(Saroeun↔Sarun 통과, Socheat↔Soji 실패). 일반 낱말은 한 글자만 달라도 실패입니다.' },
        { label: '흔들림(drift_*)', detail: '같은 요청 안 같은 목소리의 다른 통과 조각 중앙값과 크기 3dB·높이 3반음·낱말당 길이 1.35배를 넘으면 실패입니다. 낭독자와 인물처럼 목소리가 다른 조각끼리는 견주지 않습니다(2026-12-19). 문턱은 바꾸지 않았습니다.' },
      ],
      cautions: [
        '429를 받으면 그날은 멈춥니다(「멈춤 429」). 다시 두드리지 않습니다 — 다음 한도 날에 이어집니다.',
        '검증을 통과하지 못한 조각은 파일·장부·꾸러미 어디에도 들어가지 않습니다. 저장 전 cli.mjs publish --book <도서 ID>로 통과한 쪽과 문장 수를 확인하세요. 일괄 저장도 STEM 연출표를 함께 읽습니다. 저장 후에도 독립 검수와 발행 승인이 필요합니다.',
        '끝 잡음(tail_noise): 2026-12-19 전에 만든 요청은 응답 뒤 바이트까지 소리로 읽혀 요청의 마지막 조각 끝에 약 0.18초 잡음이 붙었습니다. 받아 적기 검증은 통과하므로 장부에는 들어 있지만, 마지막 20ms 가 시끄러운 클립과 그 클립을 이은 쪽은 publish 가 「빠짐 tail_noise」로 저장하지 않습니다. 이미 꾸러미에 들어간 끝 잡음 소리는 그대로 남으니 다시 만들거나 잘라 낸 뒤 바꿔야 합니다.',
        '「대기열에 넣기」는 저장소 파일을 고치므로 로컬 개발 서버에서만 됩니다(배포 서버는 거부).',
        '결제·등급·한도 신청은 사용자 결정입니다. 이 화면과 세션은 하지 않습니다.',
      ],
      seeAlso: [
        { label: '낭독 재생 미리보기', href: '/admin/play/narration' },
        { label: '한도 대응 설계', doc: 'docs/vocaflow-2.0/PLAY_TTS_QUOTA_DESIGN.md' },
      ],
    },
  },
}
