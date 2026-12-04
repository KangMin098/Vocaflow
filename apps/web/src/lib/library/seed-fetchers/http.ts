// apps/web/src/lib/library/seed-fetchers/http.ts
// 신규 소스 fetcher(GDL·Book Dash·Bloom)와 소싱 메타 조회(Open Library)가 같이 쓰는 GET 헬퍼.
// 테스트는 HttpGet 을 주입해 녹화한 응답으로 돈다(네트워크 없음).

export interface HttpResponse {
  status: number
  text: string
  headers: Record<string, string>
}

export type HttpGet = (url: string, opts?: { accept?: string; timeoutMs?: number }) => Promise<HttpResponse>

const UA = 'Vocaflow-Curator/1.0 (https://vocaflow.app)'

export const defaultHttpGet: HttpGet = async (url, opts = {}) => {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 20_000)
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: opts.accept ?? 'application/json' },
      signal: controller.signal,
    })
    const headers: Record<string, string> = {}
    res.headers.forEach((v, k) => {
      headers[k.toLowerCase()] = v
    })
    return { status: res.status, text: await res.text(), headers }
  } finally {
    clearTimeout(timer)
  }
}

export async function getJson<T>(get: HttpGet, url: string, label: string, timeoutMs?: number): Promise<{ body: T; headers: Record<string, string> }> {
  const res = await get(url, { accept: 'application/json', ...(timeoutMs ? { timeoutMs } : {}) })
  if (res.status < 200 || res.status >= 300) throw new Error(`${label} HTTP ${res.status}`)
  return { body: JSON.parse(res.text) as T, headers: res.headers }
}

export function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&hellip;/g, '…')
}

export function stripHtml(s: string): string {
  return decodeEntities(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
}
