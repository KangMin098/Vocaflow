# everyEn Play — Codex 대기 작업

> Codex `image_gen` 이 필요해 미뤄 둔 일. 사용량 한도 해제(2026-12-13 14:37 이후) 뒤 처리하고 끝난 줄은 지운다.
> 한도를 다른 계정·세션으로 우회하지 않는다. 모든 원화는 [PLAY_VISUAL_STYLE](./PLAY_VISUAL_STYLE.md) §5(평면 벡터)와 `D:\temp\디자인` 스타일 기준.

| # | 작업 | 산출물 | 적용 위치 |
|---|---|---|---|
| 1 | 섬 친구 5종 원화 | `apps/web/public/kids/media/friends/friend-sound-1..5.webp` (무손실 + 해시 기록) | `PlayFriendsBook.tsx` (현재 대체 그림) |
| 2 | 핍 평면 벡터 재작업 | 기존 핍 원화 교체본 | 홈 보드·활동 화면 |
| 3 | 장소 6곳 평면 벡터 원화 | 장소 타일·장소 화면 배경 | `PlayExpansionHub.tsx` |
| 4 | 활동 장면 배경(교실·바다·우주·공책 등) | 활동 화면 배경 세트 | 활동 화면 재스타일 |

생성 공정: `scripts/kids/*image-prompts.json` 에 프롬프트 기록 → `codex exec -s workspace-write` → webp·sha256 기록 → 스크린샷으로 참고 장면과 비교.
