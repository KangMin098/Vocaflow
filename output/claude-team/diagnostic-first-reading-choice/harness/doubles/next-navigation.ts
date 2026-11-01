// output/claude-team/diagnostic-first-reading-choice/harness/doubles/next-navigation.ts
declare global { interface Window { __pushes: string[] } }
export function useRouter() { return { push: (u: string) => { window.__pushes.push(u) }, replace() {}, refresh() {}, back() {} } }
