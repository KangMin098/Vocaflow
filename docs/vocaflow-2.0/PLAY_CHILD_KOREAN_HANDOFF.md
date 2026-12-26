# 아이 화면 보이는 한국어 — 아트 디렉션 세션 넘김 목록 (3차 §5, 2026-12-22)

하루의 길 다섯 화면(홈·코스 활동·책·하루 마침·영어 나무) 밖에 남은 **보이는 한국어**와 **남은 수·재촉 문구**의 소스 위치다. 이 세션은 고치지 않았다(화면 전체를 `feat/play-papercut` 이 다시 만든다). 위치는 `apps/web/src/` 기준, 3차 커밋 시점 줄 번호. 꼴: `파일:줄 [종류] 문자열` — JSXTEXT 는 JSX 글, child 는 식으로 그리는 글.

## 남은 수·재촉 문구 (먼저)

```
components/kids/PlaySeasonTrack.tsx:412 [child] '오늘이 마지막 날이에요'
components/kids/PlaySeasonTrack.tsx:412 [child] `${left}일 남았어요`
components/kids/PlaySeasonTrack.tsx:509 [child] `${unitWord(tier.unit, left)} 더`
components/kids/PlaySeasonTrack.tsx:518 [child] `미션 셋을 다 하면 열려요 · ${missionsLeft}개 남음`
components/kids/PlaySeasonTrack.tsx:741 [child] '오늘이 시즌 마지막 날이에요'
components/kids/PlaySeasonTrack.tsx:741 [child] `시즌이 ${daysLeft}일 남았어요`
components/kids/PlayMuseum.tsx:176 [child] '첫 답이 다시 만나기 기록에 남았어요.'
components/kids/PlayMarket.tsx:287 [child] '오늘까지'
components/kids/PlayMarket.tsx:287 [child] `${daysLeft}일 남음`
components/kids/PlayMarket.tsx:340 [child] `정원에서 기르기 · ${daysLeft}일 남음`
components/kids/PlayMarket.tsx:418 [child] `${good.price - balance}개 더`
components/kids/PlayMarket.tsx:623 [child] `${featured.price - balance}개 더`
```

## 전체 (605줄)

```
components/kids/PlaySeasonTrack.tsx:389 [JSXTEXT] 이벤트 모험
components/kids/PlaySeasonTrack.tsx:410 [JSXTEXT] 주째 · 모두 
components/kids/PlaySeasonTrack.tsx:410 [JSXTEXT] 주 · 주마다 새 보상이 열려요
components/kids/PlaySeasonTrack.tsx:412 [child] '오늘이 마지막 날이에요'
components/kids/PlaySeasonTrack.tsx:412 [child] `${left}일 남았어요`
components/kids/PlaySeasonTrack.tsx:413 [JSXTEXT] 금화 
components/kids/PlaySeasonTrack.tsx:414 [JSXTEXT] 옷장 
components/kids/PlaySeasonTrack.tsx:415 [JSXTEXT] 모은 
components/kids/PlaySeasonTrack.tsx:415 [JSXTEXT] 도장 
components/kids/PlaySeasonTrack.tsx:415 [JSXTEXT] 개
components/kids/PlaySeasonTrack.tsx:416 [JSXTEXT] 스티커 
components/kids/PlaySeasonTrack.tsx:417 [JSXTEXT] 공연 등급 
components/kids/PlaySeasonTrack.tsx:422 [JSXTEXT] 지난 주에 받을 보상이 
components/kids/PlaySeasonTrack.tsx:422 [JSXTEXT] 개 기다려요 · 
components/kids/PlaySeasonTrack.tsx:422 [JSXTEXT] 주 보기 
components/kids/PlaySeasonTrack.tsx:427 [child] '이번 주'
components/kids/PlaySeasonTrack.tsx:427 [child] `${week.week}주`
components/kids/PlaySeasonTrack.tsx:480 [JSXTEXT] 축제 주간 · 4단에서 시즌 낱말 챈트가 열려요
components/kids/PlaySeasonTrack.tsx:481 [JSXTEXT] 지난 4주 내 기록에 맞춘 목표예요
components/kids/PlaySeasonTrack.tsx:488 [JSXTEXT] 논 날
components/kids/PlaySeasonTrack.tsx:502 [JSXTEXT] 놀기
components/kids/PlaySeasonTrack.tsx:505 [JSXTEXT] 받음
components/kids/PlaySeasonTrack.tsx:507 [JSXTEXT] 받기
components/kids/PlaySeasonTrack.tsx:509 [child] `${unitWord(tier.unit, left)} 더`
components/kids/PlaySeasonTrack.tsx:509 [child] '지나간 단'
components/kids/PlaySeasonTrack.tsx:509 [JSXTEXT] 잠김
components/kids/PlaySeasonTrack.tsx:517 [JSXTEXT] 보너스 단 · 
components/kids/PlaySeasonTrack.tsx:518 [child] '그 주 미션 셋을 다 하면 열려요'
components/kids/PlaySeasonTrack.tsx:518 [child] '미션 셋을 다 했어요'
components/kids/PlaySeasonTrack.tsx:518 [child] `미션 셋을 다 하면 열려요 · ${missionsLeft}개 남음`
components/kids/PlaySeasonTrack.tsx:518 [child] '그 주 미션 셋을 다 하지 못했어요'
components/kids/PlaySeasonTrack.tsx:521 [JSXTEXT] 받음
components/kids/PlaySeasonTrack.tsx:523 [JSXTEXT] 받기
components/kids/PlaySeasonTrack.tsx:524 [JSXTEXT] 잠김
components/kids/PlaySeasonTrack.tsx:530 [child] '완료'
components/kids/PlaySeasonTrack.tsx:556 [JSXTEXT] 도장 교환소
components/kids/PlaySeasonTrack.tsx:557 [JSXTEXT] 쓸 수 있는 도장 
components/kids/PlaySeasonTrack.tsx:557 [JSXTEXT] 개
components/kids/PlaySeasonTrack.tsx:557 [JSXTEXT] · 모은 도장 
components/kids/PlaySeasonTrack.tsx:557 [JSXTEXT] 개 · 큰 도장은 
components/kids/PlaySeasonTrack.tsx:557 [JSXTEXT] 개로 세요
components/kids/PlaySeasonTrack.tsx:569 [JSXTEXT] 도장 
components/kids/PlaySeasonTrack.tsx:569 [JSXTEXT] 개
components/kids/PlaySeasonTrack.tsx:573 [JSXTEXT] 바꿨어요
components/kids/PlaySeasonTrack.tsx:575 [JSXTEXT] 다 가졌어요
components/kids/PlaySeasonTrack.tsx:579 [JSXTEXT] 바꾸기
components/kids/PlaySeasonTrack.tsx:580 [JSXTEXT] 그만
components/kids/PlaySeasonTrack.tsx:582 [JSXTEXT] 도장 
components/kids/PlaySeasonTrack.tsx:582 [JSXTEXT] 개로 바꾸기
components/kids/PlaySeasonTrack.tsx:583 [JSXTEXT] 개 더 모으면
components/kids/PlaySeasonTrack.tsx:585 [JSXTEXT] 도장 
components/kids/PlaySeasonTrack.tsx:585 [JSXTEXT] 개를 써요. 바꾼 것은 사라지지 않아요
components/kids/PlaySeasonTrack.tsx:592 [JSXTEXT] 시즌 끝 큰 선물
components/kids/PlaySeasonTrack.tsx:593 [JSXTEXT] 칭호 「
components/kids/PlaySeasonTrack.tsx:594 [JSXTEXT] 도장을 
components/kids/PlaySeasonTrack.tsx:594 [JSXTEXT] 개 모으면 받아요 · 바꿔 써도 모은 수는 줄지 않아요
components/kids/PlaySeasonTrack.tsx:601 [JSXTEXT] 받음
components/kids/PlaySeasonTrack.tsx:603 [JSXTEXT] 받기
components/kids/PlaySeasonTrack.tsx:604 [JSXTEXT] 개 더
components/kids/PlaySeasonTrack.tsx:620 [JSXTEXT] 스티커 앨범
components/kids/PlaySeasonTrack.tsx:621 [child] '앨범을 다 채웠어요! 이제 보상 길 1·3단은 금화로 받아요'
components/kids/PlaySeasonTrack.tsx:621 [child] '2주부터 보상 길 1·3단과 기억한 시즌 낱말에서 스티커를 받아요 · 붙인 스티커를 누르면 영어로 들려줘요'
components/kids/PlaySeasonTrack.tsx:622 [JSXTEXT] 지금까지 모은 시즌 스티커 
components/kids/PlaySeasonTrack.tsx:622 [JSXTEXT] 장 · 지난 시즌 것도 줄지 않아요
components/kids/PlaySeasonTrack.tsx:637 [JSXTEXT] 번 칸
components/kids/PlaySeasonTrack.tsx:652 [JSXTEXT] 이번 시즌 내가 기억한 낱말
components/kids/PlaySeasonTrack.tsx:653 [JSXTEXT] 시즌 낱말 
components/kids/PlaySeasonTrack.tsx:653 [JSXTEXT] 개 중 · 낱말 기록에서 와요 · 기억한 낱말마다 시즌 스티커 한 장
components/kids/PlaySeasonTrack.tsx:666 [JSXTEXT] 받음
components/kids/PlaySeasonTrack.tsx:668 [JSXTEXT] 스티커 받기
components/kids/PlaySeasonTrack.tsx:669 [JSXTEXT] 기억했어요
components/kids/PlaySeasonTrack.tsx:669 [child] '아직 연습 중'
components/kids/PlaySeasonTrack.tsx:697 [JSXTEXT] 시즌 공연 무대
components/kids/PlaySeasonTrack.tsx:698 [JSXTEXT] 새로 기억한 낱말 
components/kids/PlaySeasonTrack.tsx:698 [JSXTEXT] 개
components/kids/PlaySeasonTrack.tsx:700 [child] '낱말 기록이 생기면, 이번 시즌에 새로 기억한 낱말로 무대가 열려요'
components/kids/PlaySeasonTrack.tsx:700 [child] '놀이 시간이나 들른 날이 아니라, 이번 시즌에 새로 기억한 낱말로만 올라가요'
components/kids/PlaySeasonTrack.tsx:701 [child] ' · 내 기억 속도에 맞춘 목표예요'
components/kids/PlaySeasonTrack.tsx:714 [JSXTEXT] 등급 · 
components/kids/PlaySeasonTrack.tsx:715 [JSXTEXT] 새로 기억한 낱말 
components/kids/PlaySeasonTrack.tsx:715 [JSXTEXT] 개 · 
components/kids/PlaySeasonTrack.tsx:718 [JSXTEXT] 받음
components/kids/PlaySeasonTrack.tsx:720 [JSXTEXT] 받기
components/kids/PlaySeasonTrack.tsx:722 [child] `${tier.at - count}개 더 기억하면`
components/kids/PlaySeasonTrack.tsx:722 [JSXTEXT] 잠김
components/kids/PlaySeasonTrack.tsx:740 [JSXTEXT] 돌아보기
components/kids/PlaySeasonTrack.tsx:741 [child] '오늘이 시즌 마지막 날이에요'
components/kids/PlaySeasonTrack.tsx:741 [child] `시즌이 ${daysLeft}일 남았어요`
components/kids/PlaySeasonTrack.tsx:741 [JSXTEXT] · 붙인 스티커를 누르면 영어로 들려줘요
components/kids/PlaySeasonTrack.tsx:744 [JSXTEXT] 이번 시즌 새로 기억한 낱말 
components/kids/PlaySeasonTrack.tsx:744 [JSXTEXT] 개
components/kids/PlaySeasonTrack.tsx:744 [JSXTEXT] 새 낱말은 다음 시즌에 함께 키워요
components/kids/PlaySeasonTrack.tsx:754 [JSXTEXT] 스티커는 다음 시즌 앨범에서 함께 모아요
components/kids/PlaySeasonTrack.tsx:756 [JSXTEXT] 스티커 
components/kids/PlaySeasonTrack.tsx:756 [JSXTEXT] 장
components/kids/PlaySeasonTrack.tsx:757 [JSXTEXT] 도장 
components/kids/PlaySeasonTrack.tsx:757 [JSXTEXT] 개
components/kids/PlaySeasonTrack.tsx:758 [child] `공연 등급 ${STAGE_LABEL(stage.grade)}`
components/kids/PlaySeasonTrack.tsx:758 [child] '다음 무대를 기다려요'
components/kids/PlaySeasonTrack.tsx:835 [JSXTEXT] 시즌 낱말 챈트
components/kids/PlaySeasonTrack.tsx:836 [child] '축제 주간이에요! 이번 주 보상 길 4단을 받으면 열려요'
components/kids/PlaySeasonTrack.tsx:836 [child] `마지막 주(${chant.week}주) 축제 주간에 보상 길 4단을 받으면 열려요`
components/kids/PlaySeasonTrack.tsx:842 [JSXTEXT] 시즌 낱말 챈트
components/kids/PlaySeasonTrack.tsx:843 [JSXTEXT] 박자에 맞춰 듣고 따라 말해요 · 노래한 뒤 방금 부른 낱말을 한 번 골라요
components/kids/PlaySeasonTrack.tsx:857 [JSXTEXT] 멈추기
components/kids/PlaySeasonTrack.tsx:858 [JSXTEXT] 박자 맞춰 듣기
components/kids/PlaySeasonTrack.tsx:861 [JSXTEXT] 따라 말해요: 
components/kids/PlaySeasonTrack.tsx:863 [JSXTEXT] 방금 노래한 낱말 고르기
components/kids/PlaySeasonTrack.tsx:866 [JSXTEXT] 맞았어요! 방금 노래한 낱말 
components/kids/PlaySeasonTrack.tsx:866 [child] '다시 들어 볼까요? 다른 그림이에요'
components/kids/PlaySeasonTrack.tsx:866 [child] '방금 노래한 낱말이에요. 소리를 듣고 맞는 그림을 골라요'
components/kids/PlaySeasonTrack.tsx:869 [JSXTEXT] 다시 듣기
components/kids/PlaySeasonTrack.tsx:876 [JSXTEXT] 처음 고른 답을 낱말 기록에 남겼어요
components/kids/PlaySeasonTrack.tsx:928 [JSXTEXT] 주째 시즌 낱말
components/kids/PlaySeasonTrack.tsx:929 [JSXTEXT] 기억해요 
components/kids/PlaySeasonTrack.tsx:930 [child] '「기억해요」는 낱말 기록에서 와요'
components/kids/PlaySeasonTrack.tsx:930 [child] '낱말 3개를 듣고 그림을 골라요'
components/kids/PlaySeasonTrack.tsx:930 [child] '낱말마다 처음 고른 답이 낱말 기록에 남아요'
components/kids/PlaySeasonTrack.tsx:930 [child] '연습이라 기록에 넣지 않아요'
components/kids/PlaySeasonTrack.tsx:930 [JSXTEXT] · 다음 주에 새 낱말로 바뀌어요
components/kids/PlaySeasonTrack.tsx:937 [JSXTEXT] 기억해요
components/kids/PlaySeasonTrack.tsx:937 [child] '아직 연습 중'
components/kids/PlaySeasonTrack.tsx:941 [JSXTEXT] 듣고 시작하기
components/kids/PlaySeasonTrack.tsx:943 [child] '다시 들어 볼까요? 다른 그림이에요'
components/kids/PlaySeasonTrack.tsx:943 [child] '소리를 듣고 맞는 그림을 골라요'
components/kids/PlaySeasonTrack.tsx:945 [JSXTEXT] 다시 듣기
components/kids/PlaySeasonTrack.tsx:946 [JSXTEXT] 소리가 나지 않았어요. 다시 듣기를 눌러 주세요
components/kids/PlaySeasonTrack.tsx:955 [JSXTEXT] 다 들었어요! 이번 주 시즌 낱말
components/kids/PlaySeasonTrack.tsx:957 [JSXTEXT] 기록됨
components/kids/PlaySeasonTrack.tsx:959 [JSXTEXT] 한 번 더
components/kids/PlayMuseum.tsx:79 [JSXTEXT] 기증을 기다려요
components/kids/PlayMuseum.tsx:91 [JSXTEXT] 빛이 바랜 전시물
components/kids/PlayMuseum.tsx:93 [JSXTEXT] 기억 기록
components/kids/PlayMuseum.tsx:93 [JSXTEXT] 다시 반짝여요
components/kids/PlayMuseum.tsx:95 [JSXTEXT] 기억한 낱말
components/kids/PlayMuseum.tsx:96 [child] '아직 못 만난 낱말'
components/kids/PlayMuseum.tsx:96 [child] '빈 받침대'
components/kids/PlayMuseum.tsx:106 [JSXTEXT] 예문 듣기
components/kids/PlayMuseum.tsx:152 [JSXTEXT] 빛이 바랜 전시물
components/kids/PlayMuseum.tsx:153 [child] '오랜만이라 흐려졌을 뿐, 전시물은 그대로예요. 소리를 듣고 이 진열품을 찾아 주면 다시 반짝여요.'
components/kids/PlayMuseum.tsx:155 [child] '오랜만이라 흐려졌을 뿐, 전시물은 그대로예요. 낱말을 읽고 맞는 그림을 찾아 주면 다시 반짝여요.'
components/kids/PlayMuseum.tsx:156 [child] '오랜만이라 흐려졌을 뿐, 전시물은 그대로예요. 놀이에서 이 낱말을 다시 만나면 반짝여요.'
components/kids/PlayMuseum.tsx:157 [JSXTEXT] 다시 듣기
components/kids/PlayMuseum.tsx:158 [JSXTEXT] 닫기
components/kids/PlayMuseum.tsx:172 [child] '기억하고 있었네요! '
components/kids/PlayMuseum.tsx:172 [child] '다시 반짝여요! '
components/kids/PlayMuseum.tsx:172 [JSXTEXT] — 오늘 하루 불이 켜져 있어요.
components/kids/PlayMuseum.tsx:173 [child] '괜찮아요, 전시물은 그대로예요. 한 번 더 들어 보고 골라 봐요.'
components/kids/PlayMuseum.tsx:173 [child] '다시 들어 보고 골라 봐요.'
components/kids/PlayMuseum.tsx:175 [child] '기억 기록'
components/kids/PlayMuseum.tsx:175 [child] '기록됨'
components/kids/PlayMuseum.tsx:176 [child] '첫 답이 다시 만나기 기록에 남았어요.'
components/kids/PlayMuseum.tsx:176 [child] '첫 답을 다시 만나기 기록에 남겼어요. 틀려도 잃는 건 없어요.'
components/kids/PlayMuseum.tsx:178 [JSXTEXT] 진열품 살펴보기
components/kids/PlayMuseum.tsx:179 [JSXTEXT] 연습이라 성장 기록·금화에는 들어가지 않아요.
components/kids/PlayMuseum.tsx:193 [JSXTEXT] 듣기
components/kids/PlayMuseum.tsx:194 [JSXTEXT] 닫기
components/kids/PlayMuseum.tsx:197 [child] ' — 이 낱말이 속한 무리를 보여 주는 표시예요'
components/kids/PlayMuseum.tsx:199 [JSXTEXT] 무슨 뜻일까요? 
components/kids/PlayMuseum.tsx:199 [JSXTEXT] (연습이에요 — 점수에 들어가지 않아요)
components/kids/PlayMuseum.tsx:203 [child] `맞아요! ${word}는 「${quiz.answer}」예요.`
components/kids/PlayMuseum.tsx:203 [child] '다시 골라 봐요. 소리를 한 번 더 들어도 좋아요.'
components/kids/PlayMuseum.tsx:234 [JSXTEXT] 문장에서 이 진열품 낱말을 찾아 눌러요
components/kids/PlayMuseum.tsx:235 [JSXTEXT] 문장 듣기
components/kids/PlayMuseum.tsx:240 [JSXTEXT] 찾았어요! 
components/kids/PlayMuseum.tsx:240 [child] '그림을 다시 보고 찾아봐요.'
components/kids/PlayMuseum.tsx:332 [child] '새 받침대에 불이 켜졌어요'
components/kids/PlayMuseum.tsx:332 [child] '새 진열품 기증'
components/kids/PlayMuseum.tsx:332 [JSXTEXT] 낱말 
components/kids/PlayMuseum.tsx:332 [JSXTEXT] 개
components/kids/PlayMuseum.tsx:335 [JSXTEXT] 관장 부엉이
components/kids/PlayMuseum.tsx:365 [JSXTEXT] 빈 받침대
components/kids/PlayMuseum.tsx:370 [child] `외 ${more}개 낱말도 전시실에 놓였어요`
components/kids/PlayMuseum.tsx:370 [child] `외 ${more}개 낱말은 카드를 다 놓으면 함께 진열돼요`
components/kids/PlayMuseum.tsx:373 [JSXTEXT] 따라 말해 봐요: 
components/kids/PlayMuseum.tsx:375 [JSXTEXT] 다시 듣기
components/kids/PlayMuseum.tsx:377 [JSXTEXT] 전시실 둘러보기
components/kids/PlayMuseum.tsx:378 [JSXTEXT] 나중에 놓기
components/kids/PlayMuseum.tsx:407 [JSXTEXT] 투어 끝! 한 번에 맞힌 진열품 
components/kids/PlayMuseum.tsx:408 [JSXTEXT] 연습이라 성장 기록에는 들어가지 않아요.
components/kids/PlayMuseum.tsx:410 [JSXTEXT] 투어 다시 하기
components/kids/PlayMuseum.tsx:411 [JSXTEXT] 전시실로 돌아가기
components/kids/PlayMuseum.tsx:418 [JSXTEXT] 관람 투어 
components/kids/PlayMuseum.tsx:418 [JSXTEXT] 부엉이가 말한 진열품을 골라요
components/kids/PlayMuseum.tsx:419 [JSXTEXT] 다시 듣기
components/kids/PlayMuseum.tsx:431 [JSXTEXT] 맞아요! 
components/kids/PlayMuseum.tsx:431 [child] '다시 들어 보고 골라 봐요.'
components/kids/PlayMuseum.tsx:433 [JSXTEXT] 다음 진열품 
components/kids/PlayMuseum.tsx:433 [child] '투어 마치기'
components/kids/PlayMuseum.tsx:434 [JSXTEXT] 그만하기
components/kids/PlayMuseum.tsx:448 [JSXTEXT] 관장 부엉이
components/kids/PlayMuseum.tsx:448 [JSXTEXT] 켜진 받침대 
components/kids/PlayMuseum.tsx:452 [JSXTEXT] 관장 부엉이
components/kids/PlayMuseum.tsx:452 [child] `기증 카드 ${awaiting}장을`
components/kids/PlayMuseum.tsx:452 [child] '기증 카드를'
components/kids/PlayMuseum.tsx:452 [JSXTEXT] 받침대에 놓으면 이 전시실이 완성돼요. 그때 영어로 소개하고 관람 투어를 열어 줄게요.
components/kids/PlayMuseum.tsx:453 [JSXTEXT] 기증 카드 놓기
components/kids/PlayMuseum.tsx:459 [JSXTEXT] 관장 부엉이
components/kids/PlayMuseum.tsx:459 [JSXTEXT] 받침대 
components/kids/PlayMuseum.tsx:459 [JSXTEXT] 개를 더 채우면 이 전시실을 영어로 소개하고 관람 투어를 열어 줄게요.
components/kids/PlayMuseum.tsx:468 [JSXTEXT] 해설 듣기
components/kids/PlayMuseum.tsx:469 [JSXTEXT] 관람 투어 (3문제)
components/kids/PlayMuseum.tsx:508 [JSXTEXT] 」 흉내를 내요
components/kids/PlayMuseum.tsx:510 [JSXTEXT] 진열품을 같이 구경해요
components/kids/PlayMuseum.tsx:511 [JSXTEXT] 함께 관람해요. 진열품을 누르면 따라 해요
components/kids/PlayMuseum.tsx:740 [JSXTEXT] 낱말 박물관
components/kids/PlayMuseum.tsx:743 [JSXTEXT] 가까운 목표
components/kids/PlayMuseum.tsx:745 [JSXTEXT] 가 보기 
components/kids/PlayMuseum.tsx:746 [JSXTEXT] 기증 카드 놓기 
components/kids/PlayMuseum.tsx:748 [child] `켜진 받침대 ${museum.donated}/${museum.total}`
components/kids/PlayMuseum.tsx:748 [child] `기증 ${museum.donated}/${museum.total} · 완성 ${badges.done}/${badges.total}`
components/kids/PlayMuseum.tsx:754 [JSXTEXT] 기증 카드 
components/kids/PlayMuseum.tsx:754 [JSXTEXT] 장이 기다려요 — 받침대에 놓기
components/kids/PlayMuseum.tsx:757 [JSXTEXT] 오늘 새로 기증 
components/kids/PlayMuseum.tsx:757 [JSXTEXT] 개 중 
components/kids/PlayMuseum.tsx:757 [JSXTEXT] 개
components/kids/PlayMuseum.tsx:765 [JSXTEXT] 관장 인증
components/kids/PlayMuseum.tsx:771 [child] '다음 전시실 보기'
components/kids/PlayMuseum.tsx:771 [child] '전시실 둘러보기'
components/kids/PlayMuseum.tsx:779 [child] '완성'
components/kids/PlayMuseum.tsx:802 [JSXTEXT] 이 전시실에는 빈 받침대가 
components/kids/PlayMuseum.tsx:802 [JSXTEXT] 개 더 있어요. 새 낱말을 기억할 때마다 하나씩 채워져요.
components/kids/PlayMuseum.tsx:803 [JSXTEXT] 빛이 바랜 전시물 
components/kids/PlayMuseum.tsx:803 [JSXTEXT] 개 — 오랜만이라 흐려졌을 뿐, 전시물은 그대로 내 것이에요. 눌러서 듣고 찾으면 오늘 다시 반짝여요.
components/kids/PlayMuseum.tsx:811 [child] '다른 놀이에서 만난 낱말 중 표본실 분류에 없는 낱말을 기억하면 여기에 진열돼요. 그림이 없는 낱말은 낱말 카드나 색·수 견본으로 놓여요.'
components/kids/PlayMuseum.tsx:812 [child] `다른 놀이에서 만난 ${current.name.replace(/ 표본실$/, '')} 낱말을 기억하면 여기에 진열돼요. 이 표본실 받침대는 모두 ${current.slots.length}개예요.`
components/kids/PlayMuseum.tsx:813 [JSXTEXT] 불이 켜진 진열품
components/kids/PlayMuseum.tsx:813 [JSXTEXT] 은 내가 기억한 낱말이에요. 
components/kids/PlayMuseum.tsx:813 [JSXTEXT] 그림자만 보이는 받침대
components/kids/PlayMuseum.tsx:813 [JSXTEXT] 는 아직 못 만난 낱말 — 놀이에서 만나 기억하면 불이 켜져요.
components/kids/PlayMuseum.tsx:814 [JSXTEXT] 불이 켜진 받침대 수는 내가 기억한 낱말 수예요. 어떤 낱말인지 알려 주는 낱말 기록이 아직 없어서 진열품에 이름을 붙이지 않았어요.
components/kids/PlayMuseum.tsx:823 [JSXTEXT] 다음 전시실: 
components/kids/PlayMuseum.tsx:823 [JSXTEXT] 아직 닫혀 있어요. 낱말을 
components/kids/PlayMuseum.tsx:823 [JSXTEXT] 개 더 기억하면 문이 열려요.
components/kids/PlayMarket.tsx:108 [JSXTEXT] 아직 없어요.
components/kids/PlayMarket.tsx:130 [JSXTEXT] 이번 주 가장 많이 번 곳: 
components/kids/PlayMarket.tsx:131 [JSXTEXT] 이번 주는 아직 번 금화가 없어요. 놀이 한 판이면 금화 
components/kids/PlayMarket.tsx:131 [JSXTEXT] 개!
components/kids/PlayMarket.tsx:139 [JSXTEXT] 영어 놀이·논 날·낱말 
components/kids/PlayMarket.tsx:140 [JSXTEXT] 장터·주문·보상 
components/kids/PlayMarket.tsx:180 [JSXTEXT] 부엉이 추천
components/kids/PlayMarket.tsx:180 [child] '지금 바로 살 수 있어요.'
components/kids/PlayMarket.tsx:180 [child] '조금만 더 모으면 살 수 있어요.'
components/kids/PlayMarket.tsx:189 [child] '살 수 있어요'
components/kids/PlayMarket.tsx:191 [child] '금화를 벌써 다 모았어요!'
components/kids/PlayMarket.tsx:191 [child] '놀이를 하면 금화가 모여요.'
components/kids/PlayMarket.tsx:191 [child] `금화 ${progress.left}개 더 · 하루 ${perDay}개쯤이면 약 ${days}일`
components/kids/PlayMarket.tsx:198 [JSXTEXT] 목표 풀기
components/kids/PlayMarket.tsx:200 [JSXTEXT] 이걸로 정하기
components/kids/PlayMarket.tsx:284 [child] '큰 주문'
components/kids/PlayMarket.tsx:284 [child] '쉬운 주문'
components/kids/PlayMarket.tsx:285 [child] '사흘 동안 받아요'
components/kids/PlayMarket.tsx:285 [child] '지금 가진 것으로 채워요'
components/kids/PlayMarket.tsx:287 [child] '오늘까지'
components/kids/PlayMarket.tsx:287 [child] `${daysLeft}일 남음`
components/kids/PlayMarket.tsx:296 [JSXTEXT] 납품 완료!
components/kids/PlayMarket.tsx:303 [JSXTEXT] 꽃병 
components/kids/PlayMarket.tsx:308 [JSXTEXT] 몇 송이?
components/kids/PlayMarket.tsx:320 [child] '기념품'
components/kids/PlayMarket.tsx:326 [JSXTEXT] 몇 개?
components/kids/PlayMarket.tsx:329 [JSXTEXT] 가진 기념품이 없어요. 탐험에서 가져오면 납품할 수 있어요.
components/kids/PlayMarket.tsx:332 [JSXTEXT] 납품하기
components/kids/PlayMarket.tsx:334 [child] '꽃과 몇 송이인지 고르면 납품할 수 있어요.'
components/kids/PlayMarket.tsx:334 [child] '기념품과 몇 개인지 고르면 납품할 수 있어요.'
components/kids/PlayMarket.tsx:334 [child] '기념품을 하나 고르면 납품할 수 있어요.'
components/kids/PlayMarket.tsx:337 [JSXTEXT] 주문 다시 듣기
components/kids/PlayMarket.tsx:340 [child] `정원에서 기르기 · ${daysLeft}일 남음`
components/kids/PlayMarket.tsx:340 [child] '정원에서 기르기'
components/kids/PlayMarket.tsx:340 [child] '탐험 가기'
components/kids/PlayMarket.tsx:352 [JSXTEXT] 쉬운 주문
components/kids/PlayMarket.tsx:353 [JSXTEXT] 지금 가진 것으로 채워요
components/kids/PlayMarket.tsx:357 [child] '지금 가진 것은 큰 주문과 같은 종류예요. 큰 주문에 내 보고, 다른 꽃이나 기념품이 생기면 쉬운 주문이 와요.'
components/kids/PlayMarket.tsx:358 [child] '꽃이나 기념품이 하나 생기면 부엉이가 쉬운 주문을 보내요. 정원·탐험 가는 길은 아래 「팔 것 만들기」에 있어요.'
components/kids/PlayMarket.tsx:376 [child] `${good.step}쪽`
components/kids/PlayMarket.tsx:381 [child] '뜻 닫기'
components/kids/PlayMarket.tsx:381 [child] '뜻 보기'
components/kids/PlayMarket.tsx:395 [JSXTEXT] 배움 가게
components/kids/PlayMarket.tsx:396 [JSXTEXT] 모은 금화로 영어 그림책 한 쪽, 동료에게 가르칠 영어 재주를 열어요. 연 것은 언제든 다시 들어요.
components/kids/PlayMarket.tsx:410 [JSXTEXT] 열었어요
components/kids/PlayMarket.tsx:414 [JSXTEXT] 다음: 
components/kids/PlayMarket.tsx:418 [child] '열기'
components/kids/PlayMarket.tsx:418 [child] `${good.price - balance}개 더`
components/kids/PlayMarket.tsx:422 [child] '목표 풀기'
components/kids/PlayMarket.tsx:422 [child] '목표로'
components/kids/PlayMarket.tsx:565 [JSXTEXT] 지금 열기
components/kids/PlayMarket.tsx:567 [JSXTEXT] 집 상점에서 사기
components/kids/PlayMarket.tsx:569 [JSXTEXT] 이번 주 특가 — 동료 상점에서 사기
components/kids/PlayMarket.tsx:570 [JSXTEXT] 지금 사기
components/kids/PlayMarket.tsx:584 [JSXTEXT] 부엉이 장터
components/kids/PlayMarket.tsx:585 [child] `고마워요! 금화 ${arc.amount}개 드릴게요.`
components/kids/PlayMarket.tsx:600 [JSXTEXT] 부엉이 주문서
components/kids/PlayMarket.tsx:613 [JSXTEXT] 오늘의 가판대
components/kids/PlayMarket.tsx:623 [child] '사기'
components/kids/PlayMarket.tsx:623 [child] `${featured.price - balance}개 더`
components/kids/PlayMarket.tsx:627 [child] '목표 풀기'
components/kids/PlayMarket.tsx:627 [child] '목표로'
components/kids/PlayMarket.tsx:633 [JSXTEXT] 남은 꾸미기는 모두 이번 주 특가예요. 동료 상점에서 살 수 있어요.
components/kids/PlayMarket.tsx:634 [JSXTEXT] 동료 상점 가기
components/kids/PlayMarket.tsx:636 [JSXTEXT] 상점의 꾸미기를 모두 모았어요.
components/kids/PlayMarket.tsx:639 [JSXTEXT] 샀어요! 동료 탭에서 달아 줄 수 있어요.
components/kids/PlayMarket.tsx:652 [JSXTEXT] 팔기 · 선물하기
components/kids/PlayMarket.tsx:657 [JSXTEXT] 송이
components/kids/PlayMarket.tsx:660 [JSXTEXT] 팔기
components/kids/PlayMarket.tsx:663 [JSXTEXT] 선물
components/kids/PlayMarket.tsx:672 [JSXTEXT] 개
components/kids/PlayMarket.tsx:675 [JSXTEXT] 팔기
components/kids/PlayMarket.tsx:682 [child] `${iga(companionName)} 꽃을 받고 기뻐해요.`
components/kids/PlayMarket.tsx:682 [child] `${companionName}에게 꽃을 주면 기분이 좋아져요.`
components/kids/PlayMarket.tsx:682 [JSXTEXT] 오늘 받은 꽃 
components/kids/PlayMarket.tsx:682 [JSXTEXT] 송이 
components/kids/PlayMarket.tsx:685 [JSXTEXT] 팔 것 만들기
components/kids/PlayMarket.tsx:686 [JSXTEXT] 꽃이나 기념품이 생기면 여기서 팔아요.
components/kids/PlayMarket.tsx:688 [JSXTEXT] 정원 가기
components/kids/PlayMarket.tsx:689 [JSXTEXT] 탐험 가기
components/kids/PlayMarket.tsx:696 [JSXTEXT] 열었어요! 배움 가게에서 영어로 들어 봐요.
components/kids/PlayMarket.tsx:701 [JSXTEXT] 저금 목표
components/kids/PlayMarket.tsx:702 [JSXTEXT] 두 목표는 같은 지갑으로 모아요. 작은 것부터 사도 돼요.
components/kids/PlayMarket.tsx:711 [JSXTEXT] 금화 장부
components/kids/PlayMarket.tsx:714 [JSXTEXT] 들어온 
components/kids/PlayMarket.tsx:715 [JSXTEXT] 쓴 
components/kids/PlayMarket.tsx:716 [JSXTEXT] 지금 
components/kids/PlayMarket.tsx:722 [JSXTEXT] 막대는 같은 칸 안에서만 비교해요. 날짜 기록이 없는 낱말·판매·보상은 아래 칸에 있어요.
components/kids/PlayGarden.tsx:647 [JSXTEXT] 물뿌리개
components/kids/PlayGarden.tsx:669 [JSXTEXT] 씨앗 가게
components/kids/PlayGarden.tsx:685 [JSXTEXT] 일
components/kids/PlayGarden.tsx:695 [JSXTEXT] 나의 정원
components/kids/PlayGarden.tsx:698 [JSXTEXT] 오늘 물 준 밭 
components/kids/PlayGarden.tsx:699 [child] '심으면 줄 수 있어요'
components/kids/PlayGarden.tsx:699 [child] '내일 또 만나요'
components/kids/PlayGarden.tsx:699 [child] '오늘 주면 꽃 별이 늘어요'
components/kids/PlayGarden.tsx:699 [child] '언제 줘도 괜찮아요'
components/kids/PlayGarden.tsx:702 [JSXTEXT] 밭 
components/kids/PlayGarden.tsx:702 [JSXTEXT] 칸
components/kids/PlayGarden.tsx:704 [JSXTEXT] 영어로 논 날 
components/kids/PlayGarden.tsx:704 [JSXTEXT] 일 더 놀면 밭이 
components/kids/PlayGarden.tsx:704 [JSXTEXT] 칸으로 늘어요 
components/kids/PlayGarden.tsx:705 [JSXTEXT] 밭이 모두 열렸어요
components/kids/PlayGarden.tsx:708 [JSXTEXT] 기록됨
components/kids/PlayGarden.tsx:776 [child] '로 자라요'
components/kids/PlayGarden.tsx:780 [JSXTEXT] 새 색
components/kids/PlayGarden.tsx:781 [JSXTEXT] 짝
components/kids/PlayGarden.tsx:791 [child] '도감 +1'
components/kids/PlayGarden.tsx:800 [child] '촉촉해요'
components/kids/PlayGarden.tsx:800 [child] '팻말 듣기'
components/kids/PlayGarden.tsx:800 [child] '물 주기'
components/kids/PlayGarden.tsx:803 [JSXTEXT] 심기
components/kids/PlayGarden.tsx:804 [child] '다음 논 날 새 색 꽃'
components/kids/PlayGarden.tsx:804 [child] '눌러서 거두기'
components/kids/PlayGarden.tsx:804 [child] '새 색 꽃 자리'
components/kids/PlayGarden.tsx:804 [child] '눌러서 심기'
components/kids/PlayGarden.tsx:804 [child] '빈 밭'
components/kids/PlayGarden.tsx:812 [JSXTEXT] 거두기 전에 들어 봐요
components/kids/PlayGarden.tsx:812 [JSXTEXT] 이 꽃의 영어 이름을 듣고 맞는 그림을 골라요 
components/kids/PlayGarden.tsx:812 [JSXTEXT] (연습이에요 — 틀려도 잃는 것 없어요)
components/kids/PlayGarden.tsx:827 [child] `그건 ${flowerOf(lastWrong).flower}(${flowerOf(lastWrong).english})예요. 한 번 더 들어 봐요`
components/kids/PlayGarden.tsx:827 [child] '이 꽃은 옆 꽃과 짝이에요. 다음 논 날까지 두면 새 색 꽃이 돋아요'
components/kids/PlayGarden.tsx:828 [JSXTEXT] 나중에 거두기
components/kids/PlayGarden.tsx:831 [JSXTEXT] 팻말 낱말을 듣고 물 주기
components/kids/PlayGarden.tsx:831 [child] '팻말 낱말을 듣고 맞는 그림을 골라요'
components/kids/PlayGarden.tsx:831 [child] '이 꽃의 영어 이름을 듣고 맞는 그림을 골라요'
components/kids/PlayGarden.tsx:831 [JSXTEXT] (처음 고른 답으로 물을 줘요 — 틀려도 물은 줘요)
components/kids/PlayGarden.tsx:851 [child] `물은 줬어요. ${signQuiz.speak}${signKo(signQuiz.mine, signQuiz.answer) ? ` — 「${signKo(signQuiz.mine, signQuiz.ans
components/kids/PlayGarden.tsx:851 [child] ` — 「${signKo(signQuiz.mine, signQuiz.answer)}」 그림이에요`
components/kids/PlayGarden.tsx:853 [JSXTEXT] 알겠어요
components/kids/PlayGarden.tsx:853 [JSXTEXT] 나중에 주기
components/kids/PlayGarden.tsx:860 [JSXTEXT] 오늘 날씨
components/kids/PlayGarden.tsx:861 [child] `${weatherInfo.name} — 오늘 자라는 밭은 물이 저절로 뿌려져요`
components/kids/PlayGarden.tsx:861 [child] '영어를 듣고 맞는 날씨 그림을 고르면 오늘 물 주기가 저절로 돼요'
components/kids/PlayGarden.tsx:868 [JSXTEXT] 물 자동
components/kids/PlayGarden.tsx:881 [child] `그건 ${WEATHER[lastWeatherWrong].name}(${WEATHER[lastWeatherWrong].english})예요. 한 번 더 들어 봐요`
components/kids/PlayGarden.tsx:885 [JSXTEXT] 네 화단 
components/kids/PlayGarden.tsx:885 [JSXTEXT] 이번 주 영어 놀이
components/kids/PlayGarden.tsx:896 [JSXTEXT] 번
components/kids/PlayGarden.tsx:896 [JSXTEXT] 오늘 +
components/kids/PlayGarden.tsx:897 [child] '더 키울 화단'
components/kids/PlayGarden.tsx:897 [child] `꽃 ${bed.planted}송이`
components/kids/PlayGarden.tsx:904 [JSXTEXT] 놓을 밭 둘레 칸을 눌러요 
components/kids/PlayGarden.tsx:904 [JSXTEXT] 그만 들기
components/kids/PlayGarden.tsx:904 [child] '정원 꾸미기: 아이템을 골라 밭 둘레 풀밭에 놓아요'
components/kids/PlayGarden.tsx:904 [child] '밭 둘레에 놓은 아이템을 누르면 다시 들어요'
components/kids/PlayGarden.tsx:911 [JSXTEXT] 꽃 도감 
components/kids/PlayGarden.tsx:912 [JSXTEXT] 별 3 꽃 두 송이를 이웃 밭에 나란히 피우면, 다음 논 날 옆 빈 밭에 새 색 꽃 새싹이 돋아요. 짝마다 색이 정해져 있어요.
components/kids/PlayGarden.tsx:921 [JSXTEXT] 송이
components/kids/PlayGarden.tsx:936 [JSXTEXT] 꽃병 
components/kids/PlayGarden.tsx:936 [JSXTEXT] 송이
components/kids/PlayGarden.tsx:946 [JSXTEXT] 아직 빈 꽃병이에요. 꽃이 다 피면 밭을 눌러 거두면 여기에 꽂혀요
components/kids/PlayCompanions.tsx:539 [JSXTEXT] 변신했어요!
components/kids/PlayCompanions.tsx:560 [JSXTEXT] 단계
components/kids/PlayCompanions.tsx:560 [JSXTEXT] 새로 배운 말 
components/kids/PlayCompanions.tsx:560 [JSXTEXT] 다음: 
components/kids/PlayCompanions.tsx:560 [JSXTEXT] 마지막 단계까지 자랐어요!
components/kids/PlayCompanions.tsx:561 [JSXTEXT] 건너뛰기
components/kids/PlayCompanions.tsx:597 [child] '알을 기다려요'
components/kids/PlayCompanions.tsx:597 [child] '곧 만나요'
components/kids/PlayCompanions.tsx:599 [child] '개'
components/kids/PlayCompanions.tsx:599 [child] '번'
components/kids/PlayCompanions.tsx:599 [JSXTEXT] · 오늘 +
components/kids/PlayCompanions.tsx:602 [JSXTEXT] 함께하는 중
components/kids/PlayCompanions.tsx:652 [JSXTEXT] 주간 응원 상자 
components/kids/PlayCompanions.tsx:652 [JSXTEXT] 카드 
components/kids/PlayCompanions.tsx:657 [JSXTEXT] · 두 번째 앨범
components/kids/PlayCompanions.tsx:657 [JSXTEXT] 첫 앨범 완성! 다음 주부터 두 번째 앨범이 시작돼요
components/kids/PlayCompanions.tsx:663 [JSXTEXT] 열어 보기
components/kids/PlayCompanions.tsx:663 [JSXTEXT] 이번 주 
components/kids/PlayCompanions.tsx:663 [JSXTEXT] 일 더 놀면 열려요
components/kids/PlayCompanions.tsx:693 [JSXTEXT] 모험 일지 
components/kids/PlayCompanions.tsx:693 [JSXTEXT] 논 날 
components/kids/PlayCompanions.tsx:693 [JSXTEXT] 일
components/kids/PlayCompanions.tsx:697 [JSXTEXT] 일
components/kids/PlayCompanions.tsx:700 [child] `다음 도장 「${next.name}」 — 쉬어도 줄지 않아요`
components/kids/PlayCompanions.tsx:700 [child] '모든 도장을 모았어요!'
components/kids/PlayCompanions.tsx:713 [JSXTEXT] 받았어요! 
components/kids/PlayHome.tsx:58 [child] '벽에 걸기'
components/kids/PlayHome.tsx:58 [child] '바닥에 깔기'
components/kids/PlayHome.tsx:58 [child] '바닥에 놓기'
components/kids/PlayHome.tsx:139 [child] ` · 논 날 ${shot.played}일째`
components/kids/PlayHome.tsx:148 [JSXTEXT] 아이가 꾸민 집 사진
components/kids/PlayHome.tsx:151 [JSXTEXT] 아직 찍은 집 사진이 없어요. 아이가 동료의 집에서 「사진 찍기」를 누르면 최근 
components/kids/PlayHome.tsx:151 [JSXTEXT] 장이 여기에 보여요.
components/kids/PlayHome.tsx:152 [JSXTEXT] 사진은 가구 배치 기록으로 다시 그린 그림이에요. 얼굴·목소리 같은 개인 정보는 담지 않고, 다른 아이와 견주거나 바깥으로 공유하지 않아요.
components/kids/PlayHome.tsx:500 [child] `${companion.companion.name}의 집`
components/kids/PlayHome.tsx:500 [child] '동료의 집'
components/kids/PlayHome.tsx:525 [JSXTEXT] 이면 열려요
components/kids/PlayHome.tsx:547 [JSXTEXT] 가방에 
components/kids/PlayHome.tsx:547 [JSXTEXT] 개가 기다려요. 하나 골라 놓아 볼까요?
components/kids/PlayHome.tsx:556 [JSXTEXT] 미션 완성! 
components/kids/PlayHome.tsx:556 [JSXTEXT] 배웠어요 
components/kids/PlayHome.tsx:559 [JSXTEXT] 완성! 아늑함 +
components/kids/PlayHome.tsx:568 [JSXTEXT] 색칠하기
components/kids/PlayHome.tsx:586 [JSXTEXT] 뒤집기
components/kids/PlayHome.tsx:587 [JSXTEXT] 들기
components/kids/PlayHome.tsx:592 [JSXTEXT] 처음 색
components/kids/PlayHome.tsx:599 [JSXTEXT] 새
components/kids/PlayHome.tsx:603 [child] '새 색을 모았어요! '
components/kids/PlayHome.tsx:603 [JSXTEXT] 색 도감 
components/kids/PlayHome.tsx:611 [child] `${eun(homeItemName(holding))} 바닥에 깔아요. 가구가 있는 칸에도 그 아래에 깔 수 있어요`
components/kids/PlayHome.tsx:612 [child] `${eun(homeItemName(holding))} ${SURFACE_LABEL[homeItemSurface(holding)]} 칸에 놓아요. 밝은 칸을 눌러요`
components/kids/PlayHome.tsx:612 [JSXTEXT] 그만 들기
components/kids/PlayHome.tsx:614 [child] `가방에 ${inBag.length}개가 기다려요. 끌어 칸에 놓거나, 눌러 든 뒤 칸을 눌러요. 벽걸이는 벽에, 가구는 바닥에, 러그는 가구 아래에도 깔아요`
components/kids/PlayHome.tsx:615 [child] `가구를 누르면 영어 이름을 듣고${visitor ? ` ${iga(petName)} 그 가구로 놀러 가요.` : '.'} 등·창문·수족관은 누를 때마다 켜고 꺼요. 러그가 깔린 칸은 한 번 더 누
components/kids/PlayHome.tsx:615 [child] ` ${iga(petName)} 그 가구로 놀러 가요.`
components/kids/PlayHome.tsx:619 [JSXTEXT] 가방
components/kids/PlayHome.tsx:635 [JSXTEXT] 손님 
components/kids/PlayHome.tsx:635 [JSXTEXT] 의 주문
components/kids/PlayHome.tsx:635 [child] ` — 또 왔어요(스티커 ${request.returning}장)`
components/kids/PlayHome.tsx:637 [child] '어디에 놓을지 듣는 자리 주문'
components/kids/PlayHome.tsx:637 [child] `${VISITOR_LEVEL_LABEL[request.level]} 주문`
components/kids/PlayHome.tsx:637 [JSXTEXT] · 기억한 낱말이 늘면 주문이 길어져요
components/kids/PlayHome.tsx:641 [JSXTEXT] — 들어줬어요! 손님 스티커를 받았어요
components/kids/PlayHome.tsx:644 [JSXTEXT] 손님이 영어로 가구 자리를 말해요. 듣고 
components/kids/PlayHome.tsx:644 [JSXTEXT] 의 그 자리에 놓아 주세요
components/kids/PlayHome.tsx:645 [JSXTEXT] 손님이 영어로 주문해요. 듣고 맞는 가구를 
components/kids/PlayHome.tsx:645 [JSXTEXT] 에 놓아 주세요
components/kids/PlayHome.tsx:648 [JSXTEXT] 벌써 그 자리에 있어요! 들어서 그 자리에 다시 놓아 손님에게 보여 주세요
components/kids/PlayHome.tsx:649 [JSXTEXT] 들은 자리에 가구를 놓아 주세요 — 끌거나, 눌러 든 뒤 칸을 눌러요
components/kids/PlayHome.tsx:651 [JSXTEXT] 주문한 가구가 다 있어요! 그 가구를 눌러 손님에게 보여 주세요
components/kids/PlayHome.tsx:652 [JSXTEXT] 들은 가구를 
components/kids/PlayHome.tsx:652 [JSXTEXT] 에 놓아 주세요
components/kids/PlayHome.tsx:652 [child] '. 들은 색으로 칠해야 하는 것도 있어요'
components/kids/PlayHome.tsx:668 [child] '다시 듣기'
components/kids/PlayHome.tsx:668 [child] '주문 듣기'
components/kids/PlayHome.tsx:671 [JSXTEXT] 글자 보기
components/kids/PlayHome.tsx:676 [JSXTEXT] 손님 스티커 +1 · 아늑함 +1 
components/kids/PlayHome.tsx:684 [JSXTEXT] 미션
components/kids/PlayHome.tsx:695 [JSXTEXT] 완성! 
components/kids/PlayHome.tsx:695 [JSXTEXT] 보여 줘요 — 
components/kids/PlayHome.tsx:696 [JSXTEXT] 셋을 모두 놓으면 
components/kids/PlayHome.tsx:696 [JSXTEXT] 새 동작으로 
components/kids/PlayHome.tsx:696 [JSXTEXT] 배워요
components/kids/PlayHome.tsx:700 [JSXTEXT] 아늑함 
components/kids/PlayHome.tsx:705 [JSXTEXT] 가구를 놓을수록, 귀한 가구일수록, 세트를 모을수록, 손님 주문을 들어줄수록 올라가요
components/kids/PlayHome.tsx:715 [JSXTEXT] 색 도감
components/kids/PlayHome.tsx:726 [child] '상점에서 사면 열려요'
components/kids/PlayHome.tsx:738 [JSXTEXT] 집 사진 
components/kids/PlayHome.tsx:744 [JSXTEXT] 손님 스티커 
components/kids/PlayHome.tsx:744 [JSXTEXT] 장
components/kids/PlayHome.tsx:756 [JSXTEXT] 가구 상점
components/kids/PlayHome.tsx:765 [JSXTEXT] 가구를 사서 놓은 뒤 누르면 영어 색 이름으로 색칠할 수 있어요
components/kids/PlayHome.tsx:772 [child] '벽지'
components/kids/PlayHome.tsx:772 [child] '바닥재'
components/kids/PlayHome.tsx:775 [JSXTEXT] 기본
components/kids/PlaySpaces.tsx:217 [JSXTEXT] 듣고 찾기
components/kids/PlaySpaces.tsx:218 [JSXTEXT] 다 찾았어요!
components/kids/PlaySpaces.tsx:218 [JSXTEXT] 한 번 더!
components/kids/PlaySpaces.tsx:219 [JSXTEXT] 배운 낱말 
components/kids/PlaySpaces.tsx:259 [JSXTEXT] 유닛을 끝내면 스티커가 생겨요
components/kids/PlaySpaces.tsx:261 [JSXTEXT] 놀이를 끝내면 칭찬 편지가 여기로 와요
components/kids/PlaySpaces.tsx:308 [JSXTEXT] 다 찾았어요!
components/kids/PlaySpaces.tsx:310 [JSXTEXT] 한 번 더!
components/kids/PlayChantLibrary.tsx:31 [JSXTEXT] 노래
components/kids/PlayChantLibrary.tsx:67 [JSXTEXT] 다른 노래
components/kids/PlayChantLibrary.tsx:68 [JSXTEXT] 그림을 누르거나 
components/kids/PlayChantLibrary.tsx:68 [JSXTEXT] 단추로 박자에 맞춰 낱말을 들어요
components/kids/PlayFreeChoice.tsx:69 [child] '골라서 해 봐요'
components/kids/PlayFreeChoice.tsx:69 [child] '세 번 해 볼까요?'
components/kids/PlayFreeChoice.tsx:72 [JSXTEXT] 세 가지 연습을 해냈어요
components/kids/PlayFreeChoice.tsx:72 [JSXTEXT] 다시 해도 좋아요.
components/kids/PlayFreeChoice.tsx:73 [JSXTEXT] 유닛
components/kids/PlayFreeChoice.tsx:73 [JSXTEXT] 모든 유닛
components/kids/PlayFreeChoice.tsx:74 [JSXTEXT] 준비된 활동이 없어요. 홈에서 다른 놀이를 골라 주세요.
components/kids/PetPlay.tsx:270 [JSXTEXT] 그만 놀기
components/kids/PetPlay.tsx:332 [JSXTEXT] 별 
components/kids/PetPlay.tsx:334 [JSXTEXT] · 시간 제한 없이 천천히 놀아요. 다 놀면 「그만 놀기」를 눌러요
components/kids/PetPlay.tsx:522 [JSXTEXT] 영어 재주
components/kids/PetPlay.tsx:525 [JSXTEXT] 새 재주를 배웠어요!
components/kids/PetPlay.tsx:525 [JSXTEXT] · 말하기 
components/kids/PetPlay.tsx:525 [JSXTEXT] 번을 해서 배웠어요
components/kids/PetPlay.tsx:526 [JSXTEXT] 보여 줘
components/kids/PetPlay.tsx:529 [JSXTEXT] 내가 부르기
components/kids/PetPlay.tsx:530 [child] '듣고 맞히기'
components/kids/PetPlay.tsx:530 [child] `듣고 맞히기 · 재주 ${LISTEN_MIN_TRICKS}개부터`
components/kids/PetPlay.tsx:534 [JSXTEXT] 다시 듣기
components/kids/PetPlay.tsx:536 [JSXTEXT] 맞았어요! 
components/kids/PetPlay.tsx:536 [JSXTEXT] 해요. 다음 말을 들어 보세요
components/kids/PetPlay.tsx:537 [child] '다시 들어 볼까요? 천천히 들려줄게요'
components/kids/PetPlay.tsx:537 [child] '무슨 말인지 듣고 카드를 골라요'
components/kids/PetPlay.tsx:541 [JSXTEXT] 카드를 누르면 영어로 들려줘요. 「말해서 부르기」를 누르고 카드의 영어를 직접 말하면 
components/kids/PetPlay.tsx:541 [JSXTEXT] 듣고 움직여요
components/kids/PetPlay.tsx:542 [JSXTEXT] 카드를 누르면 영어로 불러요. 
components/kids/PetPlay.tsx:542 [JSXTEXT] 듣고 움직여요
components/kids/PetPlay.tsx:545 [child] '그만 듣기'
components/kids/PetPlay.tsx:545 [child] '말해서 부르기'
components/kids/PetPlay.tsx:551 [JSXTEXT] 들리는 말 
components/kids/PetPlay.tsx:551 [JSXTEXT] 듣고 있어요. 카드의 영어를 크게 말해 보세요
components/kids/PetPlay.tsx:553 [JSXTEXT] 알아들었어요!
components/kids/PetPlay.tsx:555 [JSXTEXT] 귀를 쫑긋 세웠어요. 한 번 더 말하거나 카드를 눌러 불러요
components/kids/PetPlay.tsx:556 [JSXTEXT] 지금은 카드를 눌러서 불러요
components/kids/PetPlay.tsx:572 [JSXTEXT] 이건 아니에요
components/kids/PetPlay.tsx:583 [JSXTEXT] 말하기 놀이를 할수록 
components/kids/PetPlay.tsx:583 [JSXTEXT] 새 재주를 배워요. 다음 재주는 
components/kids/PetPlay.tsx:584 [JSXTEXT] 재주를 모두 배웠어요! 
components/kids/PetPlay.tsx:584 [JSXTEXT] 부르기 놀이는 기분·성장에 더해지지 않아요. 말한 소리는 저장하지 않아요.
components/kids/PetPlay.tsx:657 [JSXTEXT] 기억 놀이
components/kids/PetPlay.tsx:665 [JSXTEXT] 」 흉내를 내요
components/kids/PetPlay.tsx:666 [child] `${subject} 몸짓으로 힌트를 줘요. 잘 보고 다시 골라 줘`
components/kids/PetPlay.tsx:666 [child] `${subject} 물어요 · 한 번 기억했던 낱말이에요. 뜻을 골라 줘`
components/kids/PetPlay.tsx:685 [JSXTEXT] 이건 아니에요
components/kids/PetPlay.tsx:692 [JSXTEXT] 맞아요! 
components/kids/PetPlay.tsx:692 [JSXTEXT] 」. 다시 떠올렸어요
components/kids/PetPlay.tsx:693 [child] '다시 골라 볼까요? 잃는 건 없어요'
components/kids/PetPlay.tsx:693 [child] '그림이나 뜻을 보고 골라요'
components/kids/PetPlay.tsx:694 [JSXTEXT] 기억 기록
components/kids/PetPlay.tsx:696 [JSXTEXT] 다음 낱말
components/kids/PetPlay.tsx:698 [child] '처음 고른 답은 다시 만나기처럼 기억 기록에 남아요. 금화는 더해지지 않아요.'
components/kids/PetPlay.tsx:699 [child] '기억 놀이는 연습이라 성장·금화에 더해지지 않아요.'
components/kids/guide/StemJourney.tsx:186 [JSXTEXT] 이 쪽
components/kids/guide/StemJourney.tsx:198 [JSXTEXT] 그림과 함께 가져갈 문장을 골라 봐.
components/kids/guide/StemJourney.tsx:208 [JSXTEXT] 내 선택 
components/kids/guide/StemJourney.tsx:209 [child] '선택으로 돌아가기'
components/kids/guide/StemJourney.tsx:209 [child] '쓰기로 돌아가기'
components/kids/guide/StemJourney.tsx:245 [child] '책에서 찾은 단서'
components/kids/guide/StemJourney.tsx:248 [JSXTEXT] 이전 선택 
components/kids/guide/StemJourney.tsx:254 [JSXTEXT] 책 다시 보기 
components/kids/guide/StemJourney.tsx:259 [child] '먼저 떠오르는 걸 골라 봐. 나중에 바꿔도 돼.'
components/kids/guide/StemJourney.tsx:259 [child] '순서대로 골라 봐. 다시 누르면 뺄 수 있어.'
components/kids/guide/StemJourney.tsx:259 [child] '생각을 뒷받침하는 장면을 골라 봐.'
components/kids/guide/StemJourney.tsx:272 [JSXTEXT] 녹음 취소
components/kids/guide/StemJourney.tsx:272 [JSXTEXT] 녹음 끝내기
components/kids/guide/StemJourney.tsx:272 [JSXTEXT] 말해 보기
components/kids/guide/StemJourney.tsx:275 [JSXTEXT] 멈추기
components/kids/guide/StemJourney.tsx:275 [JSXTEXT] 내 목소리
components/kids/guide/StemJourney.tsx:277 [JSXTEXT] 마이크를 쓸 수 없어. 소리 내어 말한 뒤 써 봐.
components/kids/guide/StemJourney.tsx:281 [JSXTEXT] 쪽 · 
components/kids/guide/StemJourney.tsx:281 [JSXTEXT] 번째 문장
components/kids/guide/StemJourney.tsx:286 [JSXTEXT] 멈추기
components/kids/guide/StemJourney.tsx:286 [JSXTEXT] 책 소리
components/kids/guide/StemJourney.tsx:298 [JSXTEXT] 책 → 나
components/kids/guide/StemJourney.tsx:307 [JSXTEXT] 문장 
components/kids/guide/StemJourney.tsx:325 [JSXTEXT] 책 이야기만 써 줘. 녹음은 이 기기에서만 들을 수 있어.
components/kids/guide/StemJourney.tsx:327 [JSXTEXT] 확인하지 못했어. 연결을 확인하고 다시 눌러 봐.
components/kids/guide/StemJourney.tsx:328 [child] '확인 중'
components/kids/guide/StemJourney.tsx:328 [child] '내 생각 확인하기'
components/kids/guide/StemJourney.tsx:340 [child] '책에서 찾은 단서와 일치해.'
components/kids/guide/StemJourney.tsx:340 [child] '내 선택과 아래 단서를 비교해 봐.'
components/kids/guide/StemJourney.tsx:342 [child] '책에서 연습한 표현을 썼어.'
components/kids/guide/StemJourney.tsx:342 [child] '준비된 표현과 다르게 썼어. 그림과 네 문장을 함께 읽어 봐.'
components/kids/guide/StemJourney.tsx:344 [JSXTEXT] 책장으로
components/kids/guide/StemEvidence.tsx:107 [JSXTEXT] 따라 말하기
components/kids/guide/StemEvidence.tsx:112 [JSXTEXT] 멈추기
components/kids/guide/StemEvidence.tsx:113 [JSXTEXT] 다 말했어요
components/kids/guide/StemEvidence.tsx:114 [child] '책 소리'
components/kids/guide/StemEvidence.tsx:114 [child] '내 목소리'
components/kids/guide/StemEvidence.tsx:114 [JSXTEXT] 멈추기
components/kids/guide/StemEvidence.tsx:115 [JSXTEXT] 책 소리
components/kids/guide/StemEvidence.tsx:116 [JSXTEXT] 번 따라 말하기
components/kids/guide/StemEvidence.tsx:118 [JSXTEXT] 내 목소리
components/kids/guide/StemEvidence.tsx:120 [JSXTEXT] 이어 듣기 
components/kids/guide/StemEvidence.tsx:128 [JSXTEXT] 녹음 취소
components/kids/guide/StemEvidence.tsx:128 [JSXTEXT] 녹음 끝내기
components/kids/guide/StemEvidence.tsx:128 [JSXTEXT] 녹음하기
components/kids/guide/StemEvidence.tsx:131 [child] `${repeat.round} / ${rounds} · ${repeat.advance ? '이제 소리 내어 말해 봐.' : '책 소리를 들어 봐.'}`
components/kids/guide/StemEvidence.tsx:131 [child] '이제 소리 내어 말해 봐.'
components/kids/guide/StemEvidence.tsx:131 [child] '책 소리를 들어 봐.'
components/kids/guide/StemEvidence.tsx:131 [child] '재생하지 못했어. 다시 들어 봐.'
components/kids/guide/StemEvidence.tsx:131 [child] '마이크 없이 소리 내어 말해 봐.'
components/kids/guide/StemEvidence.tsx:131 [child] '녹음은 이 기기에서만 들을 수 있고 연습을 닫으면 지워져.'
components/kids/guide/StemEvidence.tsx:151 [JSXTEXT] 쪽
components/kids/guide/StemEvidence.tsx:160 [JSXTEXT] 내 선택
components/kids/guide/StemEvidence.tsx:163 [JSXTEXT] 쪽 
components/kids/guide/StemEvidence.tsx:252 [JSXTEXT] 쪽 펼치기
components/kids/guide/StemEvidence.tsx:252 [JSXTEXT] 쪽
components/kids/guide/StemEvidence.tsx:255 [child] '멈추기'
components/kids/guide/StemEvidence.tsx:255 [child] '한 쪽 듣기'
components/kids/guide/StemEvidence.tsx:286 [JSXTEXT] 따라 말하기
components/kids/guide/StemEvidence.tsx:293 [JSXTEXT] 소리를 불러오지 못했어. 그림과 글에서 단서를 찾아보자.
```
