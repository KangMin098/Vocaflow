// apps/play/tailwind.config.ts
// 웹과 같은 테마. 셸이 실제로 그리는 Play 화면 코드만 훑는다.
import web from '../web/tailwind.config'

export default { ...web, content: ['./app/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}', '../web/src/components/kids/**/*.{ts,tsx}', '../web/src/components/layout/**/*.{ts,tsx}'] }
