// apps/web/src/components/ui/ProgressBar.tsx
// Vocaflow ProgressBar — Parts Kit v06 §Progress Bar 기준
// CLAUDE.md §🆕 추가 컴포넌트 §Progress Bar 완전 구현
// ───────────────────────────────────────────────────
// 선형 진행바 + 색상 변형 + 텍스트 표시
// 사용처: 학습 진행률, 게임 점수, 업로드 진행 등

"use client";

import { type HTMLAttributes, forwardRef } from "react";
import { cn } from "@/lib/utils/cn";

// ══════════════════════════════════════════════════════════════
// Types
// ══════════════════════════════════════════════════════════════
export type ProgressColor = "primary" | "success" | "error" | "warning" | "highlight";
export type ProgressSize = "xs" | "sm" | "md" | "lg";

export interface ProgressBarProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "color"> {
  /** 0 ~ max (기본 100) */
  value: number;
  max?: number;
  color?: ProgressColor;
  size?: ProgressSize;
  /** 상단에 "{current} / {total}" 표시 */
  showLabel?: boolean;
  /** 라벨 좌측 텍스트 */
  label?: string;
  /** "x / y" 대신 퍼센트 표시 */
  showPercent?: boolean;
  /** 줄무늬 애니메이션 (진행 중) */
  animated?: boolean;
  /** 2026-12-20 리뉴얼 — 처음 보일 때 왼쪽에서 찬다(grow). 줄이기에서는 그냥 찬 상태. */
  grow?: boolean;
  /** 트랙 면 — 형광 면 위에서는 그 면의 짙은 짝(bg-hl-mint-rest 등)을 준다 */
  trackClassName?: string;
}

// ══════════════════════════════════════════════════════════════
// Variants
// ══════════════════════════════════════════════════════════════
const colorStyles: Record<ProgressColor, string> = {
  // 2026-12-20 리뉴얼 — 진행은 먹(형광 면 위에서도). 어두운 면 위 진행은 형광(highlight).
  primary: "bg-t1",
  highlight: "bg-hl",
  success: "bg-success",
  error: "bg-error",
  warning: "bg-warning",
};

const sizeStyles: Record<ProgressSize, string> = {
  xs: "h-1",
  sm: "h-1.5",
  md: "h-2",
  lg: "h-2.5", // 시안의 10px 막대
};

// ══════════════════════════════════════════════════════════════
// ProgressBar
// ══════════════════════════════════════════════════════════════
export const ProgressBar = forwardRef<HTMLDivElement, ProgressBarProps>(
  (
    {
      value,
      max = 100,
      color = "primary",
      size = "sm",
      showLabel = false,
      label,
      showPercent = false,
      animated = false,
      grow = false,
      trackClassName,
      className,
      ...rest
    },
    ref,
  ) => {
    const clamped = Math.max(0, Math.min(value, max));
    const percent = max > 0 ? (clamped / max) * 100 : 0;

    return (
      <div ref={ref} className={cn("w-full", className)} {...rest}>
        {/* 라벨 영역 */}
        {showLabel && (
          <div className="flex items-baseline justify-between mb-s-2">
            <span className="font-body text-sm text-t2">
              {label ?? "진행률"}
            </span>
            <span className="font-mono text-sm text-t1 font-semibold">
              {showPercent
                ? `${Math.round(percent)}%`
                : `${clamped} / ${max}`}
            </span>
          </div>
        )}

        {/* 트랙 */}
        <div
          role="progressbar"
          aria-valuenow={clamped}
          aria-valuemin={0}
          aria-valuemax={max}
          aria-label={label ?? "진행률"}
          className={cn(
            "w-full bg-bg3 rounded-full overflow-hidden",
            sizeStyles[size],
            trackClassName,
          )}
        >
          {/* 채워진 부분 */}
          <div
            className={cn(
              "h-full rounded-full",
              "transition-[width] duration-slow ease-out",
              colorStyles[color],
              // ai-slop-ok: 업로드처럼 실제로 진행 중일 때만 켜는 상태 표시(장식 반복 아님)
              animated && "animate-pulse",
              grow && "hl-grow",
            )}
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>
    );
  },
);

ProgressBar.displayName = "ProgressBar";

// ══════════════════════════════════════════════════════════════
// SegmentBar — 칸형 진행(이번 주 할 일 n/m · 카드 n/m · 주간 7칸).
// 칸 하나 = 할 일 하나. 끝낸 칸은 먹, 남은 칸은 트랙 색, 「지금」 칸은 형광 + 점선 테.
// 색만으로 말하지 않는다 — 스크린리더에는 「n/m」 문장이 간다.
// ══════════════════════════════════════════════════════════════
export interface SegmentBarProps extends Omit<HTMLAttributes<HTMLDivElement>, "color"> {
  done: number;
  total: number;
  /** 지금 칸(0부터) — 없으면 표시하지 않는다 */
  current?: number;
  /** 남은 칸의 면(형광 면 위: bg-hl-amber-rest 등) */
  restClassName?: string;
  label: string;
  size?: "sm" | "md";
}

export function SegmentBar({
  done,
  total,
  current,
  restClassName = "bg-bg3",
  label,
  size = "md",
  className,
  ...rest
}: SegmentBarProps) {
  const n = Math.max(0, total);
  return (
    <div
      role="img"
      aria-label={`${label} ${Math.min(done, n)}/${n}`}
      className={cn("flex gap-1.5", className)}
      {...rest}
    >
      {Array.from({ length: n }, (_, i) => (
        <span
          key={i}
          aria-hidden="true"
          className={cn(
            "flex-1 rounded-full",
            size === "md" ? "h-2.5" : "h-1.5",
            i < done ? "bg-t1" : i === current ? "bg-hl outline-dashed outline-2 -outline-offset-2 outline-[var(--hl-ink)]" : restClassName,
          )}
        />
      ))}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// StackBar — 나눠 찬 막대 하나(기억 네 상태 분포 · 읽은/남은).
// ══════════════════════════════════════════════════════════════
export function StackBar({
  parts,
  label,
  className,
}: {
  parts: { value: number; className: string; name: string }[];
  label: string;
  className?: string;
}) {
  const sum = parts.reduce((a, p) => a + Math.max(0, p.value), 0);
  return (
    <div
      role="img"
      aria-label={`${label} — ${parts.map((p) => `${p.name} ${p.value}`).join(", ")}`}
      className={cn("flex h-2.5 gap-1", className)}
    >
      {sum > 0 &&
        parts
          .filter((p) => p.value > 0)
          .map((p) => (
            <span
              key={p.name}
              aria-hidden="true"
              className={cn("rounded-full hl-grow", p.className)}
              style={{ flexGrow: p.value, flexBasis: 0 }}
            />
          ))}
    </div>
  );
}
