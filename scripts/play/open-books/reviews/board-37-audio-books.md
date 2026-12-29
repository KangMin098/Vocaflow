# 게시판 31·37 음원과 책 확인 (2026-12-27)

대상: 앱·공장 A·C. 이것은 중간 확인이며 전달·발행 승인이나 공개 권리 확인이 아니다. DB와 Storage 쓰기 0, TTS 재생성 0. 검사는 같은 폴더 `inspect-board37.cjs`로 재현하며 main의 현재 장부·대기열과 WAV를 읽는다. 대기열 한 요청 전체의 `fix` 상태와 그 안 개별 조각의 통과를 구분한다.

## 소리 잇기 15개

아래 8개는 장부의 생성 요청에서 개별 음성 판정 pass, `heard_single` 일치, main 실제 WAV SHA 일치를 확인했다. 생성 모델 `gemini-3.8-flash-tts`, 목소리 Sulafat. 앱 코스 경로가 아닌 `/kids/media/voice-g1/word/<낱말>.wav`이며 main의 해당 WAV는 Git 추적이 아니다. 따라서 다른 작업 공간에 실제 파일을 전달하거나 배포한 것이 아니며, 사용 권리의 개별 근거와 실제 앱 경로에서의 재생도 미확인이다. 전달·공개 전에 확인한다. name은 고유 이름 호명 음성이 아니다.

| 낱말 | SHA-256 |
| --- | --- |
| sing | aab91b643eb0da97a2be5a89ef8bf0d058e19c033fb885b0720c86985b90df9b |
| shop | 640328f6ec99a99b93143c541b05a30345283e6a9bab3645dbf2fc618b4a14d6 |
| try | bfb9608e5d9e912b14fdc58aac88ae26315cc0c98b13863d1758beb91965aa53 |
| name | 16f8756dfdfd14548dc590fa18bec877d353f26b8d2910ab5f44484a5baa335b |
| same | cc6cf841e2eb8459e2dc4dba08b8966f6b76878050629eb53e8195a94e25d2f8 |
| fine | 1440f52d18ace574967399a6433e3ea44a63c4d6d5ba4bc5c22c6b3c84820836 |
| line | 4331da63a17dd026b2048df26a0489611fe12415c28953cb853520567e41b8ab |
| cook | ed3d800308ede872c0c4eade7e49973a450109e0ce698ec2914c0d8beb28656d |

- sing 판정 요청 `c8bf90dd9b9c8f4d`, 두 수업 `i3-l11-u4` 3일 및 `i3-l11-u6` 4일. 음원 1개만으로 두 활동의 가용성을 판정하지 않는다. ring은 이 검사에서 `word/ring` 장부가 없었으며 다른 코스 경로는 미확인이다.
- ship·sick은 이미 승인된 대기 요청 `1a8e830ca7d2b4e4`에 있다. pick·dry·dark도 승인된 대기 요청이 있다. 기존 실패 조각을 통과로 취급하지 않는다. hike·fail은 이 검사의 `word/<낱말>` 또는 동일 텍스트 대기 항목에서 찾지 못했다. 다른 ID·자료 검색은 남았다. 재생산·새 요청 없음.
- 이 검사는 뜻과 그림, 코스에서 요청하는 실제 경로, 권리 판단, 청취 수용을 대체하지 않는다.

## 첫 유닛 평가 5개

통합 가지 `scripts/kids/phonics-island/missing-assets.json` 기준 1~5는 각각 push, wish, fresh, ship, wash이며 경로는 `/kids/media/phonics-island/check-i3-l11-u1-<1~5>.wav`. wish·wash는 별도 `word/` 장부와 실제 파일 SHA가 일치한다(각각 `bc3a6a0f45737bb27a2e43fa2b66054c17163486334ccb03b896df1d0f480f5b`, `fd3cbb915e2457b5462126d3d98c59cdfe157f389ff3c6a182ef5bd50cede5d1`). 평가 경로의 파일 확인이나 계약상 재사용 수용은 아직 아니다. fresh·ship은 위 승인 요청에 대기 중이다. push는 이 검사에서 해당 `word/` 장부와 텍스트 대기 항목을 찾지 못했으며 다른 ID는 추가 확인한다.

## 개발 DB: 기존 6편과 신규 9편

개발 프로젝트 `jajenrevcbmrpaliomxv`의 `play_book_bundles`를 책 ID 15개로 재조회했다. 한 권당 한 행, 모두 draft이며 14권은 `release=dev`, `dev_gates=[read_aloud]`, 각 문장의 clear 참조가 전부 있다. 신규 9권의 문장 수는 7+7+7+7+6+6+6+6+8=60이다. 이 조회는 참조 수 확인이며 실제 60개 바이트 재다운로드, R14 기록·원화·영상 권리의 독립 확인은 아니다. 원본 식별자는 공장 A의 `docs/vocaflow-2.0/play-world/story-intake-20261227.json` 및 게시판 §33·35 참조.

my-family: book `6190d0d2-5380-49ac-8a23-82cc6ab38dda`, bundle `f36fe08b-a9d0-4ad4-94cb-1f2e1c19b69a`, revision 2, elements SHA `ea2a4b279a5b2414d8347db245e56162210b76013fb3d67d9258625167243cef`. release와 dev_gates 없음. 6문장 중 4·5쪽 clear 참조가 없어 `narration.clear_all` 차단 이력과 부합한다. 4쪽 장부의 같은 책·문장 음원은 요청 `7282dde1cac636ea` 개별 판정 통과, WAV와 장부 SHA `f78423d6f62fc1ce518f0f45b85244729198c63e17db2a9837f66db19fcd4294` 일치하지만 DB에 반영되지 않았다. 5쪽은 장부에 없고 `6a28427fa5bf7a71-t3` 판정 통과 이력과 이후 실패·대기 `-t5`가 공존한다. 통과 이력만으로 현재 파일의 출처·동일 바이트를 확정할 수 없다. 4쪽만으로 발행하지 않고 5쪽 원본 유실·장부 누락 원인, R14, 영상 사용 원본과 권리를 추가 확인한다.

5쪽의 현재 로컬 파일은 존재하며 SHA `4bc10c090ba341968e2440efc45432d2f059a52e666665b18cc389ff66d072d3`, 272,050바이트다. **44번 후속 정정:** `aside_batch` 기록에서 t3 통과 판정과 이 바이트의 결속을 확인했다. 해당 클립은 책 전체 lane 전환 때 보류한 자료다. 상세 `board-44-audio-books.md`.

새 DB SQL 또는 Storage 적용 계획은 이 중간 확인만으로 확정하지 않는다. DB 변경 0이며 my-family 공개 제외를 유지한다. 14권의 dev 표시가 영상 공개 승인을 뜻하지 않는다.
