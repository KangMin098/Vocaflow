// output/claude-team/video-player-focus/capture/stubs/analytics.ts — harness stand-in: records events locally, no network
export const track = (e: unknown) => { (window as unknown as { __events: unknown[] }).__events = [...((window as unknown as { __events?: unknown[] }).__events ?? []), e] }
