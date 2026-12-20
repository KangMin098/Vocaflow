// apps/web/src/components/layout/menu-now.ts
//
// 패널 ① 「지금」 — 칸마다 내 상태 한 장(SPEC §4 「칸별 ①」). 순수 함수: 셸 값(`ShellNow`)만 읽는다.
//
// 규칙
//   · 눈썹 · 제목 한 줄 · 설명 한 줄 · 막대 하나 · 주 버튼 하나. 그 이상을 얹지 않는다.
//   · 값이 없으면(비로그인 · 첫날 · 진단 전) **첫 행동**을 말한다 — 0 이나 빈 고리를 그리지 않는다.
//   · 주소는 `sidebar-config.ts` 가 정본이다(칸의 대표 주소 · `SHELL_ACTIONS`). 여기서 새로 적지 않는다.

import { MEMORY_LABEL as L } from '@/lib/framework/memory-labels'
import type { MemoryState } from '@/lib/srs/types'
import { memoryTotal, type ShellNow } from '@/lib/learner/shell-now'
import type { AudienceBand } from '@/lib/learner/audience'

import { BAND_LABEL, COURSE_BY_BAND, SHELL_ACTIONS, type SlotKey } from './sidebar-config'

export type NowBar =
  | { kind: 'cells'; cells: boolean[]; label: string }
  | { kind: 'stack'; parts: Array<{ state: MemoryState; value: number }>; label: string }
  | { kind: 'progress'; percent: number; label: string }

export interface NowCard {
  eyebrow: string
  title: string
  sub: string
  bar: NowBar | null
  cta: { label: string; href: string }
}

const stackOf = (m: ShellNow['memory']): NowBar => ({
  kind: 'stack',
  label: `기억 상태 — ${L.stable.label} ${m.stable} · ${L.shaky.label} ${m.shaky} · ${L.risk.label} ${m.risk} · ${L.new.label} ${m.fresh}`,
  parts: [
    { state: 'stable', value: m.stable },
    { state: 'shaky', value: m.shaky },
    { state: 'risk', value: m.risk },
    { state: 'new', value: m.fresh },
  ],
})

/**
 * 칸 하나의 「지금」. 오늘 칸(패널 없음)이면 null.
 * @param home 그 칸의 대표 주소(막대 칸이 가리키는 곳) — 「내 단어 보기」 같은 버튼이 쓴다
 */
export function nowCard(key: SlotKey, now: ShellNow | null, band: AudienceBand | null, home: string): NowCard | null {
  switch (key) {
    case 'today':
      return null

    case 'course': {
      const course = band && band !== 'preschool' ? COURSE_BY_BAND[band] : null
      const t = now?.today
      if (course && t && t.total > 0) {
        return {
          eyebrow: `${BAND_LABEL[band!]} 과정 · ${course.label}`,
          title: t.done > 0 ? `오늘 할 일 ${t.total}개 중 ${t.done}개를 끝냈어요` : `오늘 할 일이 ${t.total}개 있어요`,
          sub: '과정 화면에서 이어 가요.',
          bar: { kind: 'cells', cells: Array.from({ length: t.total }, (_, i) => i < t.done), label: `오늘 할 일 ${t.done}/${t.total}` },
          cta: { label: `${course.label} 열기`, href: course.href },
        }
      }
      return {
        eyebrow: course ? `${BAND_LABEL[band!]} 과정 · ${course.label}` : '과정',
        title: '5분 단계 점검부터',
        sub: '지금 칸을 알면 오늘 할 일이 맞춰져요.',
        bar: null,
        cta: { label: '단계 점검', href: SHELL_ACTIONS.checkup },
      }
    }

    case 'library': {
      const r = now?.reading
      if (r) {
        return {
          eyebrow: '읽던 글',
          title: r.title,
          sub: r.percent > 0 ? `${r.percent}% 읽었어요.` : '막 펼친 글이에요.',
          bar: { kind: 'progress', percent: r.percent, label: `${r.percent}% 읽음` },
          cta: { label: '이어 읽기', href: r.href },
        }
      }
      return {
        eyebrow: '서재',
        title: '첫 책 고르기',
        sub: '지금 수준에 맞는 책부터 골라 드려요.',
        bar: null,
        cta: { label: '책 고르기', href: SHELL_ACTIONS.firstBook },
      }
    }

    case 'words': {
      const m = now?.memory
      const total = m ? memoryTotal(m) : 0
      if (m && (now?.due ?? 0) > 0) {
        return {
          eyebrow: '오늘 다시 볼 단어',
          title: `${now!.due}개가 기다리고 있어요`,
          sub: '굵어진 단어는 다음에 더 늦게 만나요.',
          bar: stackOf(m),
          cta: { label: '복습 시작', href: SHELL_ACTIONS.review },
        }
      }
      if (m && total > 0) {
        return {
          eyebrow: '내 단어',
          title: `모은 단어 ${total}개`,
          sub: now?.due === 0 ? '오늘 다시 볼 단어는 없어요.' : '기억 상태별로 골라 볼 수 있어요.',
          bar: stackOf(m),
          cta: { label: '내 단어 보기', href: home },
        }
      }
      return {
        eyebrow: '내 단어',
        title: '첫 단어 모으기',
        sub: '읽다가 모르는 단어를 누르면 여기 모여요.',
        bar: null,
        cta: { label: '책 고르기', href: SHELL_ACTIONS.firstBook },
      }
    }

    case 'practice': {
      const m = now?.memory
      const weak = m ? m.risk + m.shaky : 0
      if (m && weak > 0) {
        return {
          eyebrow: '추천 연습',
          title: '흔들리는 단어 다시 잡기',
          sub: `${L.risk.label} · ${L.shaky.label} 단어가 ${weak}개 있어요.`,
          bar: {
            kind: 'stack',
            label: `${L.risk.label} ${m.risk} · ${L.shaky.label} ${m.shaky}`,
            parts: [
              { state: 'risk', value: m.risk },
              { state: 'shaky', value: m.shaky },
            ],
          },
          cta: { label: '연습 시작', href: home },
        }
      }
      return {
        eyebrow: '연습',
        title: '약한 쪽부터 골라요',
        sub: '카드 · 철자 · 짝 맞추기 중 하나로 5분.',
        bar: null,
        cta: { label: '연습 고르기', href: home },
      }
    }

    case 'records': {
      const w = now?.week
      const n = w ? w.filter(Boolean).length : 0
      if (w && n > 0) {
        return {
          eyebrow: '이번 주',
          title: `7일 중 ${n}일 공부했어요`,
          sub: '단어 · 읽기 · 리듬을 한 화면에서 봐요.',
          bar: { kind: 'cells', cells: w, label: `최근 7일 중 ${n}일` },
          cta: { label: '기록 보기', href: home },
        }
      }
      return {
        eyebrow: '이번 주',
        title: '오늘이 첫 칸이에요',
        sub: '5분만 해도 기록이 시작돼요.',
        bar: null,
        cta: { label: '5분 단계 점검', href: SHELL_ACTIONS.checkup },
      }
    }
  }
}
