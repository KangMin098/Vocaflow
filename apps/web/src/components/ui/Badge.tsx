// apps/web/src/components/ui/Badge.tsx
// Vocaflow Badge — Parts Kit v06 §Badge 기준
// CLAUDE.md §🆕 추가 컴포넌트 §Badge 완전 구현
// ───────────────────────────────────────────────────
// 색상 변형: blue (기본) · green · gray · yellow · red · purple
// 크기: sm · md · lg
// 아이콘 슬롯 지원

import { type HTMLAttributes, type ReactNode, forwardRef } from "react";
import { cn } from "@/lib/utils/cn";

// ══════════════════════════════════════════════════════════════
// Types
// ══════════════════════════════════════════════════════════════
export type BadgeVariant =
  | "blue"
  | "green"
  | "gray"
  | "yellow"
  | "red"
  | "purple"
  // 2026-12-20 리뉴얼 — 상태 칩: 형광 면 + 먹 글자
  | "highlight"
  | "mint"
  | "amber"
  | "pink"
  | "sky"
  | "neutral";

export type BadgeSize = "sm" | "md" | "lg";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

// ══════════════════════════════════════════════════════════════
// Variants — CLAUDE.md §Badge
// ══════════════════════════════════════════════════════════════
const variantStyles: Record<BadgeVariant, string> = {
  blue: "bg-p-light text-p",
  green: "bg-success-light text-[var(--success-ink)]",
  gray: "bg-bg3 text-t2",
  yellow: "bg-warning-light text-warning",
  red: "bg-error-light text-[var(--error-ink)]",
  purple: "bg-hl-soft text-hl-ink",
  highlight: "bg-hl text-hl-ink",
  mint: "bg-hl-mint text-hl-ink",
  amber: "bg-hl-amber text-hl-ink",
  pink: "bg-hl-pink text-hl-ink",
  sky: "bg-hl-sky text-hl-ink",
  neutral: "bg-bg3 text-t1",
};

const sizeStyles: Record<BadgeSize, string> = {
  sm: "text-fs-12 px-s-2 py-0.5 gap-s-1",
  md: "text-fs-13 px-2.5 py-1 gap-s-1",
  lg: "text-fs-15 px-s-3 py-s-1 gap-s-2",
};

// ══════════════════════════════════════════════════════════════
// Badge
// ══════════════════════════════════════════════════════════════
export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  (
    {
      variant = "blue",
      size = "md",
      leftIcon,
      rightIcon,
      className,
      children,
      ...rest
    },
    ref,
  ) => {
    return (
      <span
        ref={ref}
        className={cn(
          "inline-flex items-center font-body font-semibold",
          "rounded-full whitespace-nowrap",
          variantStyles[variant],
          sizeStyles[size],
          className,
        )}
        {...rest}
      >
        {leftIcon && <span className="inline-flex shrink-0">{leftIcon}</span>}
        {children}
        {rightIcon && <span className="inline-flex shrink-0">{rightIcon}</span>}
      </span>
    );
  },
);

Badge.displayName = "Badge";
