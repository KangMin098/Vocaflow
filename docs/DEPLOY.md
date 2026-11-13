# Deploy

| Target | Platform | 비고 |
|--------|----------|------|
| 웹 | Vercel | `apps/web` — main 머지 = Preview(접근 보호) · Production = Actions 수동 실행(target=production) + GitHub Environment `production` 승인 |
| 앱 | EAS Build / Submit | `apps/mobile` — `eas.json` |
| 백엔드 | Supabase | `supabase/migrations` |
| 미디어/큐 (옵션) | Railway | 장기 작업용 |

세부 절차는 추후 보강.
