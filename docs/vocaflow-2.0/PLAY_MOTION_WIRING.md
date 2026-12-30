# Play 움직임 연결 · M14

호출 위치는 feat/play-integration 922549ef61의 apps/web/src/components/kids 아래 파일과 줄이다. 구현 가지는 읽기만 했다. 가져올 곳은 `@/components/kids/papercut/motion/PlayMoments`다. 기존 PLAY_FRIENDS 분기 안, 새 그림을 쓰는 화면에서만 넣는다. 무대 부모는 너비와 높이가 있는 position: relative 영역으로 둔다. 새 무대와 기존 캐릭터를 같은 자리에 겹치지 않는다.

## 실제 연결 자리

|파일 · 줄|호출과 상태|
|---|---|
|KidsApp.tsx 399~405|키가 activity.id인 문항 안에서 기존 안내 캐릭터 자리 하나에 AnswerMoment를 넣는다. playing을 listening으로, correct·retry·help·idle을 right·again·helped·undefined로 넘긴다. collect는 적립이 실제로 확정된 이벤트에서만 켠다. 일반 정답마다 적립을 추정하지 않는다.|
|PlayFriendGoods.tsx 30~43, 95~96|책을 고른 직후 BookMoment open을 한 번, finishedNow로 첫 완독이 확인된 직후 done을 한 번 보인다. 두 번째 책을 연 경우 SecondBookMoment를 쓴다. 다시 읽기에서는 onFinish를 재호출하지 않는다. 실제 본문과 문항은 FriendBookView가 맡는다.|
|PlayFriendGoods.tsx 98~107|가게의 그림 영역에는 ShopMoment를 넣고 기존 닫기·구매 버튼을 유지한다. select는 선택한 상품의 배열 위치다. 스킵은 구매를 호출하지 않는다. 보유량·가격·진열 조건은 기존 계산을 둔다.|
|PlayFriendGoods.tsx 109~125|선실의 그림 영역에 Cabin을 넣는다. 캐릭터 그림 묶음에 등록된 id만 넣고, 기존 저장 칸과 그림 자리 s0-0·w0 등의 매핑은 부모에서 한다. 저장은 기존 검증을 거친다.|
|PlayAssessmentRoute.tsx 23~26 → PlayWordFriends.tsx 78~90|KeeperScene의 평가 전·후 그림 영역에 VoyageMoment before·after를 넣는다. 평가 본문과 제출 함수, 제출 뒤 반환값은 그대로 둔다. island는 평가하는 섬 번호로 부모에서 넘긴다.|
|KidsApp.tsx 277~278 → PlayFriendsScenes.tsx 16, 24~35, 38~54|일반 진행은 기존 큐에서 그때 열린 한 장면만 StoryScene으로 등록한다. Custom이 없으면 원래 영상·정지 그림으로 돌아간다. media.component 키와 실제 id를 확인한다. 전체 감상에만 IslandPassage를 쓰고, 아직 만나지 않은 레벨은 meetings에 넣지 않는다. 큐의 markSceneSeen은 기존 onEnd에서 한 번만 처리한다.|
|papercut/PaperHome.tsx 405~419, 508|기존 known과 onWord가 버릇에도 쓰인다. 마친 낱말과 녹음의 교집합을 전달한다. 첫 번째 표시 프레임에 재생을 요청한다. 녹음 재생기에서 지연이 생길 수 있으므로 해당 녹음은 미리 준비한다.|

## 부품별 입력

|부품|입력|움직임 줄이기|
|---|---|---|
|AnswerMoment|mode는 listen, talk, read, write. listening과 collect는 boolean. result는 right, again, helped 중 하나이거나 비움. variant는 0~7. who와 friend는 선택.|반응의 중간 자세로 고정하며 빛 이동을 생략한다.|
|ShopMoment|ids는 그림 id 배열, select는 0부터 센 위치 또는 null, skip은 boolean. 구매·선택 이벤트는 부모 버튼이 받는다.|확대 이동과 불꽃을 생략한다.|
|Cabin|tier 1~3, owned, room, outfit, who, onRoom, onOutfit, lineOf, onSay, listening. room은 물건 id에서 화면 자리로 가는 표다.|놓는 위치는 유지하고 탄성·회전 효과를 낮춘다.|
|BookMoment · SecondBookMoment|mode는 open 또는 done, friend는 pip 같은 소문자 키, who, onEnd. 둘째는 grown을 내부에서 켠다.|정지 자세와 여닫는 효과음 한 번을 남긴다.|
|VoyageMoment|kind는 before, after, sail, diary. island 1~6, who, onEnd.|1.8초 정지 화면을 쓰며 넘길 수 있다.|
|StoryScene|scene.id, film, who, onSay, onSilence, playback, listening, onEnd. film은 마침 영상이 이미 등불까지 보여 준 경우에만 참이다.|컷마다 그림을 고정하고 대사 요청은 계속 보낸다.|
|IslandPassage|island, opening·closing·sailing 영상 주소, meetings 레벨 배열, who, StoryScene의 재생 신호, onEnd. 섬별 항해 영상이 있으면 sailing으로 준다. 없으면 마지막 항해의 공용 연출을 쓴다.|영상을 건너뛰고 정지 장면과 일기를 순서대로 보인다.|

공통으로 reduced와 paused를 넘긴다. 듣는 동안에는 listening으로 실제 재생 상태를 전한다. StoryScene과 Cabin의 listening은 현재 값을 반환하는 함수다. AnswerMoment는 불리언을 받는다. 적립 신호는 false에서 true로 바뀔 때 한 번이며 새 문항에는 다른 key를 준다. 같은 상품을 다시 고르려면 select를 한 번 null로 돌린다.

```tsx
<AnswerMoment key={activity.id} mode="listen" listening={playing} result={result} collect={didEarn} reduced={reduced} />
<ShopMoment ids={artIds} select={selectedIndex} skip={skipped} reduced={reduced} />
<Cabin tier={tier} owned={owned} room={room} outfit={outfit} onRoom={saveRoom} onOutfit={saveOutfit} reduced={reduced} />
<BookMoment mode="open" friend="pip" who="pip" onEnd={showPages} reduced={reduced} />
<SecondBookMoment mode="done" friend="pip" onEnd={closeBook} reduced={reduced} />
<VoyageMoment kind={submitted ? "after" : "before"} island={island} onEnd={closeGuide} reduced={reduced} />
<StoryScene scene={scene} playback={readPlayback} onSay={playLine} onSilence={stop} onEnd={onEnd} reduced={reduced} />
<IslandPassage island={1} opening={introUrl} meetings={[1]} closing={closeUrl} sailing={sailUrl} onEnd={onEnd} reduced={reduced} />
```

### 대사 재생

onSay가 받은 voice의 clip으로 승인된 녹음을 찾는다. voice가 없는 줄은 글만 남긴다. playback은 실제 재생 중인 녹음의 clip, currentTime(초), playing을 반환한다. 일시정지·버퍼 대기·끝에서는 playing이 false다. 다른 녹음이나 재생 전에는 입을 닫는다. onSilence는 장면 전용 재생을 멈춘다. 다음 컷이나 화면으로 넘어가면 늦게 온 재생 요청도 취소한다. 앱에서 기기 음소거 정책이나 학습 진도를 바꾸지 않는다.
