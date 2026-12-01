// apps/web/src/lib/library/book-cast.ts

type CastEntry = readonly [id: string, name: string, originalName: string, description: string]

interface BookCast {
  slug: string
  characters: readonly CastEntry[]
}

// 각 판본의 삽화 제작에 쓰인 인물 기준 그림과 스포일러 없는 역할 소개.
const bookCasts = new Map<string, BookCast>([
  ['294e13f7-85c1-4281-aa54-2fbc35c1de42', {
    slug: 'anne-of-green-gables',
    characters: [
      ['anne-shirley', '앤 셜리', 'Anne Shirley', '상상력이 풍부한 11세 소녀.'],
      ['matthew-cuthbert', '매슈 커스버트', 'Matthew Cuthbert', '말수가 적고 다정한 농부.'],
      ['marilla-cuthbert', '마릴라 커스버트', 'Marilla Cuthbert', '원칙을 중시하는 매슈의 누이.'],
      ['rachel-lynde', '레이철 린드', 'Mrs. Rachel Lynde', '마을 일에 관심이 많은 이웃.'],
      ['diana-barry', '다이애나 배리', 'Diana Barry', '앤 또래의 밝고 다정한 소녀.'],
      ['gilbert-blythe', '길버트 블라이스', 'Gilbert Blythe', '장난기 많고 공부를 잘하는 학교 친구.'],
      ['josephine-barry', '조세핀 배리', 'Miss Josephine Barry', '다이애나의 엄격하고 재치 있는 고모할머니.'],
      ['mrs-allan', '앨런 부인', 'Mrs. Allan', '다정한 새 목사 부인으로, 앤의 이야기를 귀 기울여 듣는다.'],
      ['mr-allan', '앨런 목사', 'Mr. Allan', '마을에 새로 온 쾌활하고 이상적인 젊은 목사.'],
      ['muriel-stacy', '뮤리얼 스테이시', 'Miss Muriel Stacy', '질문과 관찰로 아이들의 성장을 돕는 새 교사.'],
      ['lucilla-harris', '루실라 해리스', 'Miss Lucilla Harris', '매슈가 옷을 사러 들른 가게의 활달한 점원.'],
      ['ruby-gillis', '루비 길리스', 'Ruby Gillis', '감정이 풍부하고 이야기 모임을 함께하는 학교 친구.'],
      ['jane-andrews', '제인 앤드루스', 'Jane Andrews', '차분하고 실용적인 이야기 모임 친구.'],
    ],
  }],
  ['c4394931-79a4-416f-b083-68a2cef5ded8', {
    slug: 'the-call-of-the-wild',
    characters: [
      ['buck', '벅', 'Buck', '캘리포니아의 넓은 집에서 자란 힘센 개. 낯선 환경을 눈과 코와 몸으로 배운다.'],
      ['spitz', '스피츠', 'Spitz', '눈과 썰매 생활에 익숙한 북방 개. 집단 안에서 자신의 위치를 지킨다.'],
      ['curly', '컬리', 'Curly', '사람과 개에게 다가가기 좋아하는 다정한 뉴펀들랜드 암컷.'],
      ['dave', '데이브', 'Dave', '혼자 쉬기를 좋아하지만 썰매 일에는 능숙한 개.'],
      ['sol-leks', '솔렉스', 'Sol-leks', '한쪽 눈을 잃은 나이 든 썰매개. 조용한 거리를 원한다.'],
      ['perrault', '페로', 'Perrault', '캐나다 정부의 우편을 나르는 작은 체구의 프랑스계 캐나다인.'],
      ['francois', '프랑수아', 'François', '페로와 함께 썰매개를 돌보고 팀을 이끄는 남성 개썰매꾼.'],
      ['john-thornton', '존 손턴', 'John Thornton', '북방에서 생활하는 경험 많은 남자.'],
    ],
  }],
  ['b7706416-107f-4758-9402-f90603c7310c', {
    slug: 'scarlet',
    characters: [
      ['sherlock-holmes', '셜록 홈스', 'Sherlock Holmes', '관찰과 추론으로 사건을 푸는 탐정. 왓슨과 런던에서 하숙집을 구한다.'],
      ['john-watson', '존 왓슨', 'John Watson', '군의관 출신이자 이야기의 화자. 런던에서 홈스를 처음 만난다.'],
      ['stamford', '스탬퍼드', 'Stamford', '왓슨의 옛 지인. 함께 지낼 사람을 찾던 왓슨에게 홈스를 소개한다.'],
      ['inspector-lestrade', '레스트레이드 경감', 'Inspector Lestrade', '런던 경찰의 수사관. 홈스와 같은 사건을 두고 단서를 좇는다.'],
    ],
  }],
  ['ac506006-6147-4d23-8dba-72698eb7e9ae', {
    slug: 'pride-and-prejudice',
    characters: [
      ['elizabeth-bennet', '엘리자베스 베넷', 'Elizabeth Bennet', '베넷가의 둘째 딸. 재치 있고 자기 판단이 뚜렷하다.'],
      ['fitzwilliam-darcy', '피츠윌리엄 다아시', 'Fitzwilliam Darcy', '빙리의 친구. 무도회에서 보인 태도로 엘리자베스에게 강한 첫인상을 남긴다.'],
      ['jane-bennet', '제인 베넷', 'Jane Bennet', '베넷가의 맏딸이자 엘리자베스의 언니. 사람의 좋은 면을 먼저 본다.'],
      ['mrs-bennet', '베넷 부인', 'Mrs. Bennet', '다섯 딸의 어머니. 딸들의 혼사에 열심이다.'],
    ],
  }],
  ['cc1086b0-6a2d-425b-8e73-bb2706484e97', {
    slug: 'cranford',
    characters: [
      ['miss-matty', '매티 젱킨스', 'Miss Matty Jenkyns', '크랜퍼드에 사는 다정한 여성. 친구들과 마을의 일상을 나눈다.'],
      ['miss-pole', '폴 양', 'Miss Pole', '매티의 친구이자 이웃. 마을 소식에 밝고 호기심이 많다.'],
      ['thomas-holbrook', '토머스 홀브룩', 'Thomas Holbrook', '크랜퍼드 근교에 사는 농장주. 매티와 오랫동안 알고 지냈다.'],
      ['martha', '마사', 'Martha', '젱킨스가에서 일하는 젊은 여성. 매티를 가까이에서 돕는다.'],
    ],
  }],
  ['e086d401-26c7-4625-8164-f1b72bde59ba', {
    slug: 'the-blue-castle',
    characters: [
      ['valancy-stirling', '밸런시 스털링', 'Valancy Stirling', '가족의 기대 속에 살아온 스물아홉 살 여성. 마음속 푸른 성에서 자유를 꿈꾼다.'],
      ['barney-snaith', '바니 스네이스', 'Barney Snaith', '호수 근처에 사는 남자. 마을의 소문 속 인물로 밸런시의 관심을 끈다.'],
      ['cissy-gay', '시시 게이', 'Cissy Gay', '밸런시의 옛 학교 친구. 마을에서 떨어져 아버지와 지낸다.'],
      ['abel-gay', '아벨 게이', 'Abel Gay', '시시의 아버지. 목소리가 커서 ‘우렁찬 아벨’로 불린다.'],
    ],
  }],
  ['9124af41-6254-4b6e-b921-3c7a74cc4b97', {
    slug: 'twenty-years-after',
    characters: [
      ['dartagnan', '다르타냥', 'D’Artagnan', '총사대 장교. 새 임무를 맡으며 오래전 동료들을 다시 찾아 나선다.'],
      ['athos', '아토스', 'Athos', '은퇴한 총사. 라울을 돌보며 조용히 살아간다.'],
      ['porthos', '포르토스', 'Porthos', '힘이 세고 호탕한 옛 총사. 부유해진 뒤에도 새로운 모험에 마음이 끌린다.'],
      ['aramis', '아라미스', 'Aramis', '성직자가 된 옛 총사. 교회 밖 정치에도 깊이 관여한다.'],
    ],
  }],
  ['3ad17074-9702-47dc-9271-2c07508a429c', {
    slug: 'the-adventures-of-tom-sawyer',
    characters: [
      ['tom-sawyer', '톰 소여', 'Tom Sawyer', '장난과 모험을 좋아하는 소년. 미시시피강가 마을에서 폴리 이모와 산다.'],
      ['huckleberry-finn', '허클베리 핀', 'Huckleberry Finn', '톰의 친구. 어른들의 규칙에서 벗어난 생활을 해 아이들의 부러움을 산다.'],
      ['aunt-polly', '폴리 이모', 'Aunt Polly', '톰을 돌보는 이모. 톰의 잔꾀에 속으면서도 그를 아낀다.'],
      ['becky-thatcher', '베키 새처', 'Becky Thatcher', '마을에 새로 온 소녀. 톰은 베키에게 깊은 인상을 주고 싶어 한다.'],
    ],
  }],
  ['0aa30fe1-f1b3-4f48-8777-e431b130f920', {
    slug: 'the-adventures-of-huckleberry-finn',
    characters: [
      ['huckleberry-finn', '허클베리 핀', 'Huckleberry Finn', '자기 이야기를 들려주는 소년. 타인의 통제에서 벗어나 자유롭게 살고 싶어 한다.'],
      ['jim', '짐', 'Jim', '미스 왓슨에게 노예로 붙들려 있던 남자. 자유를 찾아 떠나 헉과 함께 강을 내려간다.'],
      ['tom-sawyer', '톰 소여', 'Tom Sawyer', '헉의 친구. 모험담에서 읽은 일을 현실에서도 해 보려 한다.'],
      ['pap-finn', '팹 핀', 'Pap Finn', '헉의 아버지. 오랫동안 자리를 비웠다가 헉 앞에 다시 나타난다.'],
    ],
  }],
  ['4e5376a7-16e6-4591-ab7f-763b70b862ad', {
    slug: 'great-expectations',
    characters: [
      ['pip', '핍', 'Pip', '영국의 습지 마을에서 자라는 고아 소년이자 자신의 이야기를 들려주는 화자.'],
      ['joe-gargery', '조 가저리', 'Joe Gargery', '핍의 매형인 대장장이. 어린 핍이 믿고 의지하는 사람이다.'],
      ['estella', '에스텔라', 'Estella', '해비셤 양과 사는 소녀. 핍은 그녀를 만나 자신이 살아온 환경을 의식한다.'],
      ['miss-havisham', '해비셤 양', 'Miss Havisham', '낡은 저택에 틀어박혀 사는 부유한 여성. 어느 날 어린 핍을 저택으로 부른다.'],
    ],
  }],
  ['081c63b7-c6f4-4c77-bf4f-fd55b08a734e', {
    slug: 'the-odyssey',
    characters: [
      ['odysseus', '오디세우스', 'Ulysses', '이타카의 왕. 트로이 전쟁이 끝난 뒤 고향으로 돌아가려 한다.'],
      ['penelope', '페넬로페', 'Penelope', '오디세우스의 아내. 돌아오지 않는 남편을 기다리며 구혼자들의 압박을 견딘다.'],
      ['telemachus', '텔레마코스', 'Telemachus', '오디세우스와 페넬로페의 아들. 아버지의 소식을 찾아 나선다.'],
      ['athena', '아테나', 'Minerva', '지혜와 전쟁의 여신. 오디세우스와 텔레마코스를 돕는다.'],
    ],
  }],
  ['66b084a0-72a1-414a-98ea-3c27308772fc', {
    slug: 'a-christmas-carol',
    characters: [
      ['ebenezer-scrooge', '에비니저 스크루지', 'Ebenezer Scrooge', '돈을 모으는 데만 관심이 많은 상인. 크리스마스이브에 뜻밖의 방문을 받는다.'],
      ['jacob-marley', '제이컵 말리', 'Jacob Marley', '세상을 떠난 스크루지의 옛 동업자. 유령이 되어 그를 찾아온다.'],
      ['bob-cratchit', '밥 크래칫', 'Bob Cratchit', '스크루지 밑에서 일하는 서기. 넉넉하지 않은 살림에도 가족을 아낀다.'],
      ['tiny-tim', '타이니 팀', 'Tiny Tim', '밥 크래칫의 어린 아들. 몸이 약해 작은 목발을 짚는다.'],
    ],
  }],
])

export function getBookCast(bookId: string): BookCast | undefined {
  return bookCasts.get(bookId)
}
