// apps/web/src/lib/play-content/voice-cast.d.mts
export type CastEntry = { key: string; role?: string | null; source?: { voice?: string } }
export declare const CAST_ROLES: readonly string[]
export declare function isCastRole(role: unknown): boolean
export declare function isStoryLineKey(key: unknown): boolean
export declare function isNarratorRole(role: unknown): boolean
export declare function narrBookOf(key: string): string | null
export declare function castProblems(entries: CastEntry[]): string[]
export declare function bookRoles(entries: CastEntry[]): Record<string, string>
export declare function assertCast(label: string, entries: CastEntry[]): void
export declare function splitByBase<T extends { url?: string; clip?: string }>(entries: T[], base: string): { inside: T[]; outside: T[] }
