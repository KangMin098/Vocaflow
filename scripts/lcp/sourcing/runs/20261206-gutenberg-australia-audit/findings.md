# #2 Project Gutenberg Australia — ⑭ 읽기 전용 조사

2026-12-06 조사 결론: **기존 700행의 개별 확인 보류를 유지하며 신규 수확은 진행하지 않는다.** 기존 판정을 바꾸거나 본문 경로를 부여한 작업이 아니다.

## 공식 경로와 확인 범위

- [공식 저자 색인](https://gutenberg.net.au/plusfifty.html)은 A–M/N–Z 목록을 제공한다. [A–M 목록](https://gutenberg.net.au/plusfifty-a-m.html)은 표시되었지만 [N–Z 목록](https://gutenberg.net.au/plusfifty-n-z.html)은 `One moment, please...` 도전 페이지였다. HTTP 상태는 미제공이므로 403·429로 단정하지 않았다. 이후 추가 요청을 중지했다.
- [robots.txt](https://gutenberg.net.au/robots.txt)는 web 도구에서 접근 불가였다. 지시문·상태를 확인하지 못했으므로 허용으로 판단하지 않는다. 다른 클라이언트·미러·인증으로 재시도하지 않았다.
- [공식 라이선스](https://gutenberg.net.au/licence.html)는 호주 PD 외 별도 허락본과 개별 헤더 제한을 구분한다. 국외 이용의 권리 확인을 요구하며, 상업 이용·개작에는 PGA 헤더·표지·부가 소개·상표 관련 조건이 있다. 사이트 진술만으로 한국·미국 또는 개별 항목의 통과를 추정할 수 없다.
- [도움말](https://gutenberg.net.au/help.html)은 작품별 Text/HTML/EPUB/MOBI/PDF 링크를 설명하며 일부 외부 소장처도 있음을 밝힌다. PDF는 페이지 이미지다. **링크의 존재와 개별 파일의 현재 접근 가능성·권리·영어·수집기 지원은 서로 다른 조건이다.** 개별 전자책 GET/HEAD나 다운로드는 하지 않았다.
- [홈페이지](https://gutenberg.net.au/)는 2025-01-01부터 신규 전자책 등록을 중단했다고 안내한다. 이번에 별도 API·대량 이용 허가·공식 요청 간격은 확인하지 못했다.

## ⑫에서 이미 보류였는가

**이미 보류였다.** 과거 인계 파일의 초기 상태보다 최종 진행 기록과 판정 근거를 우선했다.

| 저장소 근거 | 확인 내용 |
|---|---|
| `docs/proposals/lcp-sourcing-request.inbox.md:225` | ⑫ 원 요청부터 호주 기준을 그대로 통과시키지 말고 한국 기준으로 재판정하도록 지시 |
| 같은 파일 `:354` | ⑭ 선행 조건에 PGA·RGL 개별 확인 보류를 명시하고 ⑫ 결과를 덮지 말라고 지시 |
| 같은 파일 `:390` | ⑫ 완료 기록에서 Futurity/PGA/RGL의 사이트·표본 근거를 보류로 기록 |
| `docs/LIBRARY_PIPELINE.md:156` | PGA 700행 = pass 0 / hold 700 / reject 0, 개별 확인 전 보류 |
| `scripts/lcp/sourcing/RUNBOOK.md:110` | 사이트·표본 근거를 개별 항목 통과 근거로 쓰지 않는 정본 설명 |
| `scripts/lcp/sourcing/tools/harvest-pga-rgl.mjs:192` | 모든 PGA 항목의 근거를 `Site-level statement, not per item`으로 생성 |
| `apps/web/src/lib/library/catalog/rights-apply.ts:102` | 사이트/표본 근거만 있는 항목을 hold로 내리는 기존 처리 |

원본 `runs/catalog/gutenberg_au.jsonl` **700행 전체**를 읽어 유일 ID 700개, 사이트 수준 근거 700개, `item_license_verified=true` 0개를 확인했다. 기존 수확기는 언어를 일괄 `en`으로 지정하므로 이를 이번의 항목별 영어 검증으로 부르지 않는다. 같은 날 HathiTrust 경로 감사에서 저장한 DB SELECT 메타데이터도 PGA 700행 전부 hold였다. 이번 과업에서는 DB 요청·권리 재계산을 하지 않았다.

## 재실행 전에 확인할 결함

`harvest-pga-rgl.mjs:6`은 robots 허용 경로만 이용한다고 주석을 달지만 실제 파일에는 robots 요청·판정 코드가 없다. `get()`은 기본 redirect 추적 후 응답을 읽으며 접근 도전 페이지를 구별하는 검사도 없다. 하단은 PGA 완료 직후 기존 `gutenberg_au.jsonl`을 덮어쓰고 RGL 수확으로 이어진다. **이번 조사에서 이 수확기는 실행하지 않았다.** 소유 범위 밖이라 수정하지 않았으며 재개 시 robots·도전 페이지 중지·기존 결과 보호가 필요하다는 발견만 전달했다.

현재 `BOOK_BODY_SOURCES`에는 `gutenberg_au`가 없어 CHECK 허용과 별개로 도서 본문 commit 대상이 아니다. 권리·개별 영어·접근 조건까지 미확인이므로 ⑭의 **받을 수 있는 통과 후보는 0**으로 유지한다.

## 산출물과 검증

`official-evidence.json`은 공식 페이지별 관찰과 한계, `findings.json`은 전량 원본 계수·SHA-256·기존 판정·미실행 범위를 담는다. `inspect-local.mjs`는 로컬 메타데이터만 읽고 이 폴더의 결과만 쓴다. 원본·공유 코드·DB·Git은 수정하지 않았다.

검사 명령: `pnpm.cmd exec tsx scripts/lcp/sourcing/runs/20261206-gutenberg-australia-audit/findings.test.mjs`.

개별 권리 확인·본문 URL 응답 검증·robots 지시문 확인·수집기 구현은 미완료다. 접근 도전 때문에 네트워크 조사는 중지한 상태이며 기존 보류를 해제할 근거는 만들지 않았다.
