// apps/web/src/lib/utils/cn.ts
// Vocaflow 공통 className 유틸
// CLAUDE.md v06.2 — 모든 컴포넌트에서 표준으로 사용
// ─────────────────────────────────────────────
// clsx: 조건부 className 병합
// tailwind-merge: Tailwind 클래스 충돌 자동 해결
//
// 사용 예시:
//   cn("px-4 py-2", isLarge && "text-lg", className)
//   cn("bg-bg2", "bg-bg")  → "bg-bg" (뒤가 우선)
//
// 2026-12-20 리뉴얼 — 타입 스케일 `text-fs-*` 를 글자 크기로 알린다. 알리지 않으면 tailwind-merge 가
// 그것을 글자색으로 읽어 뒤에 오는 `text-t1` 이 크기를 지운다.

import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["fs-12", "fs-13", "fs-15", "fs-17", "fs-20", "fs-24", "fs-32", "fs-44", "fs-56", "fs-120"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
