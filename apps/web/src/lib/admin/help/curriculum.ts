// apps/web/src/lib/admin/help/curriculum.ts
// 커리큘럼 영역(/admin/curriculum*) 화면도움말 — 공급 지도 · 단계 정의 · 연령 적합성 판정 · 공개 화면 미리보기.
import type { HelpRegistry } from './types'

export const CURRICULUM_HELP: HelpRegistry = {
  curriculum: {
    title: '커리큘럼 — 공급 지도',
    screen: {
      summary:
        '칸(V0~V11) × 자산(도서·짧은 글·단어장·만화·교재 문항)의 발행 수 / 후보 수와 칸별 준비 상태. 숫자는 RPC curriculum_supply() 를 열 때마다 다시 읽은 값이다.',
      fields: [
        { label: 'Play 섬·과정 공급', detail: '현재 활성 발행 꾸러미의 유닛·5일 코스·활동 수와 최근 수정 초안 최대 50건을 같은 섬·위치 ID로 대조한다. 발행 유닛이 없는 위치는 공급 부족이다. 위치는 V-Level에 연결된 콘텐츠 주소이며 별도 숙달 등급이 아니다. 조회 실패는 0건으로 세지 않는다.' },
        { label: '구간 필터(?band=)', detail: '그 구간의 겹치는 범위 칸만 남긴다(미취학 V0~V2 · 초등 V1~V6 · 중등 V2~V7 · 고등 V3~V9 · 일반 전 칸). 「흔히」 표시는 그 구간 학습자가 흔히 서는 칸.' },
        { label: '발행/후보', detail: '도서·짧은 글은 읽히는 칸(낱말 95%) 기준. 단어장은 RPC 의 단어장 줄 그대로다(학습자 화면용 칸 자 set_learn_v 는 별도 작업).' },
        { label: '준비 상태', detail: '도서 ≥ readable_books_min · 글 ≥ published_articles_min · 단어장 ≥ word_sets_min 이면 열림, 셋 중 하나라도 있으면 부분 열림, 아니면 준비 중. 문턱 키가 없으면 10·30·5.' },
        { label: '가장 모자란 칸', detail: '세 문턱 대비 모자란 비율의 합이 큰 순(같으면 낮은 칸). 소싱·발행 우선순위의 참고값이다.' },
      ],
      cautions: [
        'RPC 를 못 읽으면 표 대신 「집계 준비 중」이 나온다 — 그때 공개 지도도 모든 칸이 「준비 중」이다. 0 으로 바꿔 보이지 않는다.',
        '공개 지도(/curriculum)와 같은 로더(lib/curriculum/load.ts)를 쓴다. 여기 숫자가 이상하면 공개 화면도 같다.',
      ],
      seeAlso: [{ label: '공개 지도', href: '/curriculum' }],
    },
  },
  'curriculum-rungs': {
    title: '커리큘럼 — 단계 정의',
    screen: {
      summary: 'curriculum_rungs(V0~V8)와 vocaflow_levels 새 열(칸 이름·기본 경로·영어유치원 경로·시험 요구선·사전 누적)을 칸별로 본다. 조회 전용.',
      fields: [
        { label: 'Play 위치 정의', detail: 'Play 공급과 같은 활성 꾸러미·초안 ID를 읽는다. 조립 명세의 islandId·levelId·vLevel이 등록 원천이며 여기서 복사본을 만들지 않는다. V-Level 정의를 바꾸려면 기존 승인 SQL 경로를 따른다.' },
        { label: '누적 낱말(정의 / 사전)', detail: '정의 = cumulative_word_count(설계 목표), 사전 = dict_cumulative_count(지금 사전에 그 칸 이하로 분류된 수).' },
        { label: '단계 카드', detail: 'can_do 배열을 보이고, 영역별 열(can_do_by_area)이 적용되면 그것을 먼저 보인다.' },
        { label: '준비 문턱', detail: 'readiness_thresholds 의 키. 없으면 기본값 10·30·5 로 계산한다.' },
      ],
      cautions: [
        '이 화면에는 편집이 없다 — 안전한 쓰기 경로가 아직 없다. 바꿀 내용은 마이그레이션 SQL 로 올리고 승인 뒤 적용한다.',
        '교과서 기준선(kr_public_line)은 학습자 화면에 내지 않는 열이라 여기서도 고르지 않는다.',
      ],
    },
  },
  'curriculum-age-band': {
    title: '커리큘럼 — 연령 적합성 판정',
    screen: {
      summary: '도서·짧은 글·단어장·만화의 age_band 가 비어 있는(미판정) 행 수와 발행분 앞 50건. 탭은 ?asset= 이다. 조회 전용.',
      fields: [
        { label: '미판정 수', detail: '전체 미판정과 그중 발행분. 목록은 발행분만, 낮은 칸부터.' },
      ],
      cautions: [
        '열을 못 읽으면 「컬럼 적용 대기」 — 마이그레이션이 적용되지 않았거나 이름이 바뀐 것이다.',
        '판정 쓰기·대량 판정은 이 화면 범위 밖이다. 발행 게이트(연령대 없으면 발행 불가)는 설정값이며 기본 꺼짐.',
      ],
    },
    tabs: {
      'Play 자산': {
        summary: '최근 수정 Play 초안 최대 50건의 아이 적합성 판정. 판정은 같은 공장 명세에 저장되어 조립·발행에서 다시 확인된다.',
        steps: [
          { title: '실제 자산 확인', detail: '각 초안 링크에서 그림·음성·5일 활동 맥락을 확인한다. 단순 생성 여부나 파일 존재는 적합성 근거가 아니다.' },
          { title: '근거와 판정 저장', detail: '20자 이상 근거를 쓰고 승인 또는 반려한다. 서버가 로그인 관리자·명세 해시·대상 개정을 기록한다. 동시 수정이면 저장이 거절되므로 새로 고친 초안을 확인한다.', done: '현재 명세의 승인 또는 반려 상태와 직전 근거가 표시된다.' },
          { title: '공장에서 이어가기', detail: '승인된 같은 명세만 조립·발행 관문을 통과한다. 명세 변경은 재판정 대상이고 적합성 판정 저장은 기존 AI 검수·미리보기를 무효화한다.' },
        ],
        cautions: ['초안 제작자와 검수자의 로그인 계정은 분리해야 한다. 제작자 본인의 적합성 판정은 서버가 거절한다.', '낱말 kid_safe는 공용 사전 판정을 재사용한다. 여기서 사전 판정을 덮어쓰지 않는다. 반려는 데이터 삭제가 아니며 새 근거로 재판정할 수 있다.'],
      },
    },
  },
  'curriculum-public': {
    title: '커리큘럼 — 공개 화면 미리보기',
    screen: {
      summary: '공개 커리큘럼 화면(대문·지도·구간 다섯·기준과 실측)으로 가는 링크와, 공개 지도가 지금 그리는 사다리.',
      cautions: ['미리보기 사다리의 칸을 누르면 curriculum_rung_opened(from=admin) 이벤트가 남는다.'],
      seeAlso: [
        { label: '커리큘럼 지도', href: '/curriculum' },
        { label: '기준과 실측', href: '/standards' },
      ],
    },
  },
}
