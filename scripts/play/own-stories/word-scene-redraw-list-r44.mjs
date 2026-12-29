// scripts/play/own-stories/word-scene-redraw-list-r44.mjs
// 44차 ⑤ 낱말 뜻 장면 가운데 옛 그림으로 남은 112개(main PLAY_MATERIALS.md · 섬 2 52 · 섬 3 60)를 다시 그릴 목록.
//   한 줄 = 낱말 · 뜻 · 그림에 꼭 보여야 할 것. 섬 2 → D1 · 섬 3 → D3. 글자 · 숫자 쓰기는 그림에 넣지 않는다(뜻이 수인 낱말은 셀 수 있는 물건으로).
// 파일 둘 쓰기(재실행 안전). 실행(작업 폴더 뿌리): node scripts/play/own-stories/word-scene-redraw-list-r44.mjs
import fs from 'node:fs'
const I2 = `album|사진첩|펼친 사진첩에 작은 사진 여러 장이 꽂힌 쪽
ball|공|둥근 공 하나가 굴러가거나 튀는 모습
bank|은행|동전 그림 간판 없는 작은 은행 창구와 동전을 내미는 손
bone|뼈|개가 물고 있는 뼈 하나(양 끝이 둥근 모양)
bottle|병|뚜껑 닫힌 물병 하나, 안의 물이 보이게
brush|붓 · 솔|털 끝이 보이는 붓이나 솔로 무언가를 칠하거나 빗는 동작
butter|버터|빵 위에 노란 버터 조각을 바르는 칼
button|단추|옷에 달린 구멍 둘 · 넷 있는 단추 가까이
camera|사진기|사진기를 눈에 대고 찍는 모습, 렌즈가 또렷이
camp|야영|텐트와 모닥불이 있는 숲속 야영지
card|카드|손에 든 두꺼운 종이 카드 한 장(글자 없이 무늬만)
clock|시계|바늘 둘이 보이는 둥근 벽시계(숫자 대신 점)
desk|책상|서랍 달린 책상과 그 위의 공책
fan|선풍기 · 부채|바람에 머리카락이 날리는 선풍기 앞
farm|농장|헛간 · 밭 · 소나 닭이 함께 보이는 농장
fork|포크|갈래가 셋 · 넷 보이는 포크로 음식을 찍는 모습
garden|정원|꽃과 풀이 줄지어 자라는 집 앞 정원
glass|유리컵|투명한 유리컵에 물이 담겨 속이 비치는 모습
gold|금|반짝이는 금덩이나 금빛 동전 더미
hill|언덕|둥글게 솟은 풀 언덕 하나와 그 위의 나무
hospital|병원|침대에 누운 아이와 돌보는 의사 · 간호사(무섭지 않게)
house|집|지붕 · 문 · 창문이 또렷한 집 한 채(바깥에서 본 모습)
key|열쇠|자물쇠 구멍에 꽂는 열쇠 하나
kitchen|부엌|냄비 · 싱크대 · 찬장이 있는 부엌 안
lake|호수|잔잔한 호수(산이나 나무에 둘러싸인 넓은 물)
letter|편지|봉투에서 꺼내는 편지(글자 대신 줄만)
map|지도|길 · 강이 그려진 펼친 지도를 보는 모습
model|모형 · 모델|작은 배나 집 모형을 조립하는 손
mountain|산|뾰족하게 높이 솟은 산, 꼭대기에 눈
newspaper|신문|접힌 신문을 펼쳐 읽는 모습(글자 대신 회색 줄)
notebook|공책|줄 그은 공책을 펼친 모습
paper|종이|하얀 종이 한 장(접거나 들고 있는 손)
park|공원|그네 · 벤치 · 나무가 있는 공원
pen|펜|펜으로 종이에 선을 긋는 손
pencil|연필|깎은 연필 끝과 지우개가 보이는 연필 하나
ring|반지|손가락에 낀 반지 가까이
river|강|구불구불 흐르는 강과 다리
road|길 · 도로|차가 달리는 길, 가운데 선이 보이게
robot|로봇|팔다리가 달린 장난감 로봇 하나
room|방|침대 · 창문이 있는 아이 방 안
rose|장미|빨간 장미 한 송이(가시 줄기)
salt|소금|음식 위에 소금통으로 흰 알갱이를 뿌리는 모습
sea|바다|수평선까지 펼쳐진 파란 바다와 파도
ski|스키|눈 비탈을 스키 두 짝으로 내려오는 모습
soccer|축구|흰 검은 공을 발로 차는 축구
spoon|숟가락|숟가락으로 수프를 뜨는 모습
stone|돌|강가의 둥근 돌 하나를 손에 든 모습
tape|테이프|둥근 테이프를 당겨 상자에 붙이는 모습
tent|텐트|세모 텐트 하나와 열린 입구
tire|타이어|자동차 바퀴의 고무 타이어 하나
toy|장난감|상자에서 꺼낸 여러 장난감(공 · 인형 · 블록)
zoo|동물원|우리 안의 여러 동물을 구경하는 동물원`
const I3 = `airplane|비행기|하늘을 나는 날개 달린 비행기
apartment|아파트|창문이 층층이 있는 높은 아파트 건물
base|기초 · 받침|탑이나 동상 아래 넓은 받침대
bath|목욕|거품 욕조에 앉아 씻는 모습
beef|소고기|접시 위 소고기 조각(옆에 작은 소 그림은 넣지 않는다)
case|상자 · 케이스|안경이나 연필이 들어 있는 닫는 케이스
cash|현금|지폐와 동전을 손에 든 모습
center|가운데|과녁이나 원의 가운데 점을 가리키는 손가락
chair|의자|등받이 있는 의자 하나
child|아이|혼자 서 있는 아이 한 명(어른과 크기 대비)
city|도시|높은 건물이 늘어선 도시 풍경
cloud|구름|파란 하늘의 흰 뭉게구름
college|대학|큰 건물 앞 가방 멘 대학생들
cook|요리하다|냄비에 재료를 넣으며 요리하는 사람
corner|모퉁이|길 모퉁이를 도는 아이(두 길이 만나는 곳)
course|코스 · 길|깃발로 표시된 달리기 코스
cream|크림|케이크 위에 하얀 크림을 짜는 모습
date|날짜 · 약속|달력의 한 칸에 동그라미(숫자 없이 점)
deep|깊은|아주 깊은 물속으로 내려가는 잠수부와 위의 물결
first|첫째|줄 맨 앞에 선 아이와 뒤의 아이들
floor|바닥|방바닥에 앉은 아이(바닥이 넓게 보이게)
fool|바보 · 장난꾸러기|모자를 거꾸로 쓰고 웃기는 표정의 광대
football|미식축구공 · 축구|길쭉한 공을 안고 달리는 모습
form|서류 · 모양|칸이 있는 서류에 연필로 표시하는 손(글자 없음)
glad|기쁜|선물을 받고 활짝 웃는 아이
hour|한 시간|시계 긴바늘이 한 바퀴 도는 화살표
library|도서관|책장에 책이 가득한 도서관에서 책 읽는 아이
line|줄 · 선|줄지어 선 아이들 또는 바닥의 긴 선
marathon|마라톤|번호 없는 조끼를 입고 긴 길을 달리는 사람들
money|돈|동전과 지폐가 담긴 저금통
month|달(한 달)|한 달 칸이 보이는 달력 한 장(숫자 대신 점)
name|이름|가슴에 단 이름표(글자 대신 무늬)를 가리키는 아이
number|수 · 번호|점 세 개 · 다섯 개처럼 셀 수 있는 무더기
pants|바지|빨랫줄에 걸린 바지 한 벌
part|부분|퍼즐 한 조각을 맞추는 손
pay|돈을 내다|가게에서 동전을 건네는 손
point|가리키다|손가락으로 무언가를 가리키는 모습
poor|가난한|헐거운 옷에 빈 그릇을 든 사람(슬프지만 무섭지 않게)
rich|부자인|금화 더미 앞의 사람
sale|할인 판매|가게 앞 가격 인하 표시(글자 없이 아래 화살표)
same|같은|똑같은 사과 두 개를 나란히
sandwich|샌드위치|빵 사이 채소와 햄이 보이는 샌드위치
short|짧은 · 키 작은|키 큰 친구 옆 키 작은 친구
side|옆 · 쪽|상자의 한 옆면을 손으로 짚는 모습
skirt|치마|빙글 돌며 펄럭이는 치마
song|노래|입을 벌려 노래하고 음표가 나오는 아이
sport|운동|공 · 라켓 · 줄넘기로 여러 운동을 하는 아이들
spring|봄|꽃이 피고 새싹이 돋는 봄 들판
story|이야기|그림책을 읽어 주는 사람과 듣는 아이들
telephone|전화기|수화기를 귀에 댄 집 전화기
textbook|교과서|책상 위 두꺼운 교과서(글자 없이 표지 무늬)
thank|고마워하다|선물을 받고 두 손 모아 고개 숙이는 아이
thirty|서른|점 서른 개(다섯씩 여섯 무더기)
time|시간|모래시계나 벽시계 앞에서 기다리는 아이
tooth|이|활짝 웃는 입의 이 하나를 가리키는 칫솔
twenty|스물|점 스무 개(다섯씩 네 무더기)
voice|목소리|입에서 나오는 소리 물결과 귀 기울이는 친구
want|원하다|진열장의 장난감을 바라보며 손을 뻗는 아이
wash|씻다|비누 거품으로 손을 씻는 모습
watermelon|수박|빨간 속과 검은 씨가 보이는 수박 조각`
const parse = (s, isl) => s.split('\n').map((l) => { const [word, meaning_ko, must_show] = l.split('|'); return { word, meaning_ko, must_show, island: isl, to: isl === 2 ? 'D1' : 'D3' } })
const items = [...parse(I2, 2), ...parse(I3, 3)]
if (items.length !== 112 || items.some((i) => !i.must_show)) throw new Error(`개수 ${items.length}`)
fs.writeFileSync('docs/vocaflow-2.0/PLAY_WORD_SCENES_REDRAW_R44.json', JSON.stringify({ made: '2026-12-30 44차 ⑤', source: 'main PLAY_MATERIALS.md 「옛 그림으로 남은 낱말 112개」', rule: '그림에 글자 · 숫자를 쓰지 않는다 · 무섭지 않게 · 뜻이 한눈에 보이게', items }, null, 1) + '\n')
const md = ['# 낱말 뜻 장면 다시 그릴 112개 (44차)', '', '원본: main PLAY_MATERIALS.md · 글자 · 숫자는 그림에 쓰지 않는다.', '']
for (const [isl, who] of [[2, 'D1'], [3, 'D3']]) { md.push(`## 섬 ${isl} → ${who} (${items.filter((i) => i.island === isl).length})`, ''); for (const i of items.filter((x) => x.island === isl)) md.push(`- **${i.word}** · ${i.meaning_ko} · ${i.must_show}`); md.push('') }
fs.writeFileSync('docs/vocaflow-2.0/PLAY_WORD_SCENES_REDRAW_R44.md', md.join('\n'))
console.log(items.length)
