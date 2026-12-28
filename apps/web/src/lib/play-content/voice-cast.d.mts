// apps/web/src/lib/play-content/voice-cast.d.mts
export type CastEntry = { key: string; role?: string | null; source?: { voice?: string } }
export declare const CAST_ROLES: readonly string[]
export declare function isCastRole(role: unknown): boolean
export declare function isNarratorRole(role: unknown): boolean
export declare function narrBookOf(key: string): string | null
export declare function castProblems(entries: CastEntry[]): string[]
export declare function bookRoles(entries: CastEntry[]): Record<string, string>
