// packages/design-tokens/src/typography.ts
// 폰트 역할 매핑. 절대 사용 금지: Inter, Roboto, Arial.

export const fontFamily = {
  display: ['"Plus Jakarta Sans"', 'sans-serif'],
  body: ['"DM Sans"', 'sans-serif'],
  english: ['"Lora"', 'serif'],
  mono: ['"JetBrains Mono"', 'monospace'],
} as const;

// React Native 용 Expo Google Fonts 식별자
export const fontFamilyNative = {
  display: {
    regular: 'PlusJakartaSans_400Regular',
    semibold: 'PlusJakartaSans_600SemiBold',
    bold: 'PlusJakartaSans_700Bold',
    extrabold: 'PlusJakartaSans_800ExtraBold',
  },
  body: {
    regular: 'DMSans_400Regular',
    medium: 'DMSans_500Medium',
    semibold: 'DMSans_600SemiBold',
  },
  english: {
    regular: 'Lora_400Regular',
    semibold: 'Lora_600SemiBold',
    bold: 'Lora_700Bold',
  },
  mono: {
    regular: 'JetBrainsMono_400Regular',
    bold: 'JetBrainsMono_700Bold',
  },
} as const;

export const breakpoints = {
  mobile: 390,
  tablet: 768,
  desktop: 1280,
} as const;

// 타입 스케일 — tokens.css 의 --fs-* 와 같은 값(DESIGN.md §0 · 2026-12-14).
// 한국어 글자는 13 미만 금지(12 는 영문 대문자·숫자 라벨).
export const fontSize = {
  12: 12,
  13: 13,
  15: 15,
  17: 17,
  20: 20,
  24: 24,
  32: 32,
  44: 44,
} as const;
