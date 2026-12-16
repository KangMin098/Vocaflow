// apps/web/src/lib/admin/help/play-kid-judge.ts
//
// 「아이용 판정」(/admin/play/kid-judge) 화면도움말. 판정 정본: lib/play-factory/kid-judge.ts · 기준 docs/curriculum/AGE_BAND_CRITERIA.md.

import type { HelpRegistry } from './types'

export const PLAY_KID_JUDGE_HELP: HelpRegistry = {
  'play-kid-judge': {
    title: '아이용 판정',
    screen: {
      summary:
        '그림책 원천(StoryWeaver·African Storybook·Let’s Read·GDL·Book Dash)에서 들어왔지만 연령 판정(age_band)이 비어 있는 책을 모아 사람이 판정하는 곳입니다. 아이용(kids) 판정이 없으면 꾸러미 발행 관문(권리·쓰임)이 막혀 Play 재고가 되지 못합니다.',
      when: 'Play 꾸러미 후보가 모자랄 때, 새 그림책을 들인 뒤, 섬 2(모으기·잇기) 책을 찾을 때.',
      steps: [
        { title: '쪽 글을 본다', detail: '「쪽 글 보기」를 펼쳐 읽습니다. 걸림 낱말이 있는 쪽은 굵게 표시됩니다.' },
        { title: '판정을 고른다', detail: '아이용·누구나·청소년·성인 중 하나를 누릅니다. 다시 누르면 고르기가 풀립니다. 판단이 서지 않으면 고르지 않고 둡니다(미판정 유지).' },
        { title: '저장한다', detail: '「고른 판정 저장」이 고른 책만(최대 50권) 저장합니다.', done: '상태 줄에 저장·건너뜀 수가 나오고 저장된 책은 목록에서 빠집니다.' },
      ],
      fields: [
        { label: '기계 제안(ai_review)', detail: '아동 출판 출처이고 걸림 낱말(폭력·죽음·술·공포·연애·질병)이 없으면 「아이용」을 제안합니다. 규칙 기반 제안일 뿐 판정이 아니며, 저장 때 curation_metadata.kid_judge.suggestion 에 ai_review 로 따로 남습니다.' },
        { label: 'AI 제안 Claude·Codex(ai_review)', detail: '2026-12-16 미판정 CC BY 157권에 대해 Claude 서브에이전트와 Codex CLI 가 쪽 글 전부를 읽고 따로 낸 제안입니다(lib/play-factory/kid-judge-ai-20261216.json). 판정이 아니며 저장되지 않습니다. 「두 AI 같음: 아이용」인 142권만 age_band 쓰기 SQL 이 사용자 승인 대기로 준비돼 있습니다. 다르면 본문을 직접 보세요. 섬 2 후보 중 남았던 1권(Toothpaste)은 같은 방법으로 kid-judge-ai-island2-20261216.json 에 더해 승인 kid-ai-island2-20261216 으로 적용됐습니다. 카탈로그에서 새로 적재한 섬 2 후보 6권(Buttons 등)은 kid-judge-ai-island2b-20261216.json · 승인 kid-ai-island2b-20261216 으로 적용됐습니다. 2026-12-17 열린 바다·Play 500 슬레이트 적재분 등 235권은 kid-judge-ai-open-20261217.json — 두 AI 모두 아이용인 209권만 age_band 를 kids 로 적용했고(미판정 행만), 나머지 26권은 다르거나 보류라 여기서 본문을 보세요.' },
        { label: '제안 채우기', detail: '제안이 있는 책의 고르기만 채웁니다. 저장하지 않습니다 — 사람이 보고 고친 뒤 저장해야 기록됩니다.' },
        { label: '재고 표', detail: 'age_band=kids 이고 CC BY 인 책을 레벨(StoryWeaver 레벨, 없으면 V-Level) × 고리 유형(curation_metadata.play_loop, 초안 포함)으로 셉니다.' },
        { label: '열린 바다 재고', detail: '섬 6 뒤 코스 없는 구역(PLAY_SCOPE_KR_DESIGN §4·§7)의 재고입니다. 레벨이 없어 StoryWeaver 단계 2·3·4 × 고리 유형으로 셉니다. 「쓸 수 있음」= 아이용 + CC BY, 「부족」= 단계마다 최소 90권(출발값 · 석 달 분)과의 차이, 「판정 전 CC BY」= 아이용 판정을 하면 늘 수 있는 몫, 「입고 전(카탈로그)」= library_seed_catalog 에 있으나 아직 들어오지 않은 StoryWeaver 영어 책. 까닭·견주어 말하기·알아보기가 열린 바다 고리라 앞에 둡니다. 세 단계가 모두 90권을 넘으면 「열 수 있음」. 출처에 단계가 없는 책(African Storybook 등)은 세지 않습니다.' },
        { label: '권리 관문 밖', detail: 'CC BY 가 아닌 책(주로 GDL)은 판정해도 꾸러미를 만들 수 없습니다. 목록 뒤쪽에 놓입니다.' },
      ],
      cautions: [
        '저장은 age_band 가 비어 있는 책만 고칩니다 — 이미 판정된 책은 덮지 않고 「건너뜀」으로 셉니다. 잘못 저장한 판정은 이 화면에서 되돌리지 못하며 DB 승인 절차(age_band 를 NULL 로 되돌리는 SQL)가 필요합니다.',
        '판정 기록의 review 는 언제나 human_review 이고 저장한 관리자 계정이 decided_by 로 남습니다. 에이전트가 이 화면으로 대신 판정하지 않습니다.',
      ],
    },
  },
}
