// Per-book scene spec (the only part AI writes per book).
export const SPEC: any = {
  book: 'A Study in Scarlet — LCP adapted, B1',
  scenes: {
    street: { title: 'London, 1881', set: 'street', tau: 0.31, cam: { x: 360, y: 330, z: 1.5 }, actors: { watson: { x: 30, dir: 1, pose: 'stand' }, stamford: { x: 1010, dir: -1 } } },
    lab:    { title: "St Bart's Hospital — the chemistry lab", set: 'lab', tau: 0.5, cam: { x: 310, y: 330, z: 1.5 }, actors: { holmes: { x: 440, dir: -1, pose: 'hold', holding: true }, watson: { x: -40, dir: 1 }, stamford: { x: -110, dir: 1 } } },
    baker:  { title: '221B Baker Street', set: 'baker', tau: 0.735, cam: { x: 400, y: 320, z: 1.35 }, actors: { watson: { x: -40, dir: 1 }, holmes: { x: -110, dir: 1 } } },
  },
  lines: [
    { s: 'street', en: 'London, 1881. Dr. John Watson came home from the war, tired and alone.', ko: '1881년 런던. 존 왓슨 박사는 전쟁에서 돌아왔다. 지치고 외로운 몸으로.',
      do: [['watson', 'walk', 330, 0, 'pocket']], cam: { x: 480, y: 240, z: 1 } },
    { s: 'street', en: 'He had little money and no friends in the big, grey city.', ko: '크고 잿빛인 도시에서 그는 돈도 거의 없었고 친구도 없었다.', do: [], cam: { x: 330, y: 340, z: 1.7 } },
    { s: 'street', en: 'One foggy morning, someone called his name in the street.', ko: '안개 낀 어느 아침, 누군가 길에서 그의 이름을 불렀다.',
      do: [['stamford', 'walk', 540, 0.2, 'wave'], ['watson', 'pose', 'stand', 0.8]], cam: { x: 440, y: 320, z: 1.4 } },
    { s: 'street', en: 'It was Stamford, an old friend from the hospital.', ko: '병원 시절의 옛 친구 스탬퍼드였다.',
      do: [['watson', 'tip', 0, 0.1], ['stamford', 'walk', 400, 0.3, 'shake'], ['watson', 'pose', 'shake', 2.6]], cam: { x: 368, y: 345, z: 1.95 } },
    { s: 'street', en: '“I need a cheap room,” said Watson.', ko: '“싼 방이 필요해.” 왓슨이 말했다.',
      do: [['watson', 'pose', 'talk'], ['stamford', 'pose', 'pocket']], cam: { x: 368, y: 345, z: 1.95 } },
    { s: 'street', en: 'Stamford smiled. “I know a man who needs a roommate.”', ko: '스탬퍼드가 웃었다. “룸메이트를 구하는 사람을 한 명 알아.”',
      do: [['stamford', 'pose', 'talk'], ['watson', 'pose', 'pocket']], cam: { x: 368, y: 345, z: 1.95 } },

    { s: 'lab', en: 'The man was in a chemistry lab, bent over his test tubes.', ko: '그 남자는 화학 실험실에서 시험관 위로 몸을 숙이고 있었다.',
      do: [['watson', 'walk', 240, 0.6], ['stamford', 'walk', 170, 0.6, 'pocket']] },
    { s: 'lab', en: 'Suddenly he jumped up. “I’ve found it! I’ve found it!”', ko: '갑자기 그가 벌떡 일어났다. “찾았어! 찾았다고!”',
      do: [['holmes', 'hold', false], ['holmes', 'pose', 'up'], ['holmes', 'jump', 0, 0.15], ['holmes', 'jump', 0, 0.75]] },
    { s: 'lab', en: 'Then he turned and shook Watson’s hand.', ko: '그러고는 돌아서서 왓슨과 악수했다.',
      do: [['holmes', 'walk', 296, 0, 'shake'], ['watson', 'pose', 'shake', 2.2]] },
    { s: 'lab', en: '“You have been in Afghanistan, I see,” he said.', ko: '“아프가니스탄에 다녀오셨군요.” 그가 말했다.',
      do: [['holmes', 'pose', 'point'], ['watson', 'pose', 'stand']], cam: { x: 268, y: 350, z: 2.05 } },
    { s: 'lab', en: 'Watson’s mouth fell open. “How did you know that?”', ko: '왓슨은 입이 떡 벌어졌다. “그걸 어떻게 아셨죠?”',
      do: [['watson', 'pose', 'surprised'], ['holmes', 'pose', 'pocket', 0.4]], cam: { x: 268, y: 350, z: 2.05 } },
    { s: 'lab', en: 'The man only smiled. His name was Sherlock Holmes.', ko: '그 남자는 그저 미소 지었다. 그의 이름은 셜록 홈스였다.',
      do: [['watson', 'pose', 'stand'], ['holmes', 'tip', 0, 0.9]], cam: { x: 320, y: 330, z: 1.6 } },

    { s: 'baker', en: 'A few days later, the two men moved into rooms at 221B Baker Street.', ko: '며칠 뒤, 두 사람은 베이커가 221B번지의 방으로 이사했다.',
      do: [['watson', 'walk', 445], ['holmes', 'walk', 340, 0.5]] },
    { s: 'baker', en: 'That night, the lamp in their window burned late.', ko: '그날 밤, 그들의 창가 등불은 늦게까지 타올랐다.', tau: 0.93,
      do: [['holmes', 'walk', 400, 0], ['watson', 'face', -1, 0.4], ['holmes', 'vanish', 0, 2.2], ['watson', 'walk', 400, 2.4], ['watson', 'vanish', 0, 3.6], ['@', 'lights', 1, 3.8]], cam: { x: 420, y: 300, z: 1.5 } },
    { s: 'baker', en: 'Their adventures were about to begin.', ko: '그들의 모험이 이제 막 시작되려 하고 있었다.', tau: 0.95,
      do: [['@', 'lights', 2, 0.4]], cam: { x: 390, y: 280, z: 1.45 } },
  ],
};


// pages of the book: each page = a paragraph on the right + one illustration shot on the left
export const PAGES: number[][] = [[0, 1], [2, 3], [4, 5], [6, 7], [8, 9], [10, 11], [12, 13], [14]];

// learning vocabulary (dotted underline, tap for meaning)
export const VOCAB: Record<string, { pos: string; ko: string; ex?: string }> = {
  alone: { pos: 'adj.', ko: '혼자인, 외로운' },
  foggy: { pos: 'adj.', ko: '안개가 낀' },
  cheap: { pos: 'adj.', ko: '(값이) 싼' },
  roommate: { pos: 'n.', ko: '룸메이트, 방을 같이 쓰는 사람' },
  chemistry: { pos: 'n.', ko: '화학' },
  suddenly: { pos: 'adv.', ko: '갑자기' },
  adventures: { pos: 'n.', ko: '모험 (adventure의 복수)' },
  burned: { pos: 'v.', ko: '(불이) 타올랐다 (burn의 과거)' },
};
