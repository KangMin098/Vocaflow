// apps/web/src/components/kids/papercut/story-books.ts
// 생성물 — art-src/game/story/export-web.mjs 가 complete-books.json·manifest.json 에서 만든다. 손으로 고치지 않는다.
// 완성한 이야기 책 15권(모든 쪽이 독립 판정 통과)의 쪽 그림 로컬 주소. 그래픽 가지의 책 화면 캡처 고정 화면만 읽는다 —
// 학습자 책 자료(BookActivity pages)는 아직 바꾸지 않는다.

export interface StoryBookPage { page: number; text: string; src: string; width: number; height: number }
export interface StoryBook { id: string; unitNo: number; pages: readonly StoryBookPage[] }

export const STORY_BOOKS: readonly StoryBook[] = [
  {
    id: 'unit-fit-sky-things',
    unitNo: 1,
    pages: [
      {
        page: 1,
        text: 'I see the sun.',
        src: '/kids/papercut/story/unit-fit-sky-things/p1.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 2,
        text: 'I see the moon.',
        src: '/kids/papercut/story/unit-fit-sky-things/p2.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 3,
        text: 'I see a star.',
        src: '/kids/papercut/story/unit-fit-sky-things/p3.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 4,
        text: 'I see blue rain.',
        src: '/kids/papercut/story/unit-fit-sky-things/p4.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 5,
        text: 'Here is my red cup.',
        src: '/kids/papercut/story/unit-fit-sky-things/p5.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 6,
        text: 'Here is my book.',
        src: '/kids/papercut/story/unit-fit-sky-things/p6.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 7,
        text: 'Is it the moon?',
        src: '/kids/papercut/story/unit-fit-sky-things/p7.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 8,
        text: 'It is my egg!',
        src: '/kids/papercut/story/unit-fit-sky-things/p8.webp',
        width: 1536,
        height: 1024
      }
    ]
  },
  {
    id: 'unit-fit-colors',
    unitNo: 2,
    pages: [
      {
        page: 1,
        text: 'I see red, blue, and yellow.',
        src: '/kids/papercut/story/unit-fit-colors/p1.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 2,
        text: 'I see green, orange, and pink.',
        src: '/kids/papercut/story/unit-fit-colors/p2.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 3,
        text: 'I see brown, black, and white.',
        src: '/kids/papercut/story/unit-fit-colors/p3.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 4,
        text: 'The sun is yellow.',
        src: '/kids/papercut/story/unit-fit-colors/p4.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 5,
        text: 'My hat is green.',
        src: '/kids/papercut/story/unit-fit-colors/p5.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 6,
        text: 'My egg is white.',
        src: '/kids/papercut/story/unit-fit-colors/p6.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 7,
        text: 'And Pip is pink!',
        src: '/kids/papercut/story/unit-fit-colors/p7.webp',
        width: 1536,
        height: 1024
      }
    ]
  },
  {
    id: 'unit-fit-numbers',
    unitNo: 3,
    pages: [
      {
        page: 1,
        text: 'I see one sun.',
        src: '/kids/papercut/story/unit-fit-numbers/p1.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 2,
        text: 'I see two stars.',
        src: '/kids/papercut/story/unit-fit-numbers/p2.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 3,
        text: 'I see three cups.',
        src: '/kids/papercut/story/unit-fit-numbers/p3.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 4,
        text: 'Here are two green hats.',
        src: '/kids/papercut/story/unit-fit-numbers/p4.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 5,
        text: 'Here is one egg.',
        src: '/kids/papercut/story/unit-fit-numbers/p5.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 6,
        text: 'Here are two eggs!',
        src: '/kids/papercut/story/unit-fit-numbers/p6.webp',
        width: 1536,
        height: 1024
      }
    ]
  },
  {
    id: 'unit-fit-animals',
    unitNo: 4,
    pages: [
      {
        page: 1,
        text: 'I see an orange cat.',
        src: '/kids/papercut/story/unit-fit-animals/p1.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 2,
        text: 'I see a brown dog.',
        src: '/kids/papercut/story/unit-fit-animals/p2.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 3,
        text: 'I see a yellow bird.',
        src: '/kids/papercut/story/unit-fit-animals/p3.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 4,
        text: 'I see a black and white cow.',
        src: '/kids/papercut/story/unit-fit-animals/p4.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 5,
        text: 'Is it a bird?',
        src: '/kids/papercut/story/unit-fit-animals/p5.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 6,
        text: 'It is a fish!',
        src: '/kids/papercut/story/unit-fit-animals/p6.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 7,
        text: 'And here is my brown bear!',
        src: '/kids/papercut/story/unit-fit-animals/p7.webp',
        width: 1536,
        height: 1024
      }
    ]
  },
  {
    id: 'unit-fit-my-room',
    unitNo: 5,
    pages: [
      {
        page: 1,
        text: 'Here is my door.',
        src: '/kids/papercut/story/unit-fit-my-room/p1.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 2,
        text: 'Here is my bed.',
        src: '/kids/papercut/story/unit-fit-my-room/p2.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 3,
        text: 'Here is my green bag.',
        src: '/kids/papercut/story/unit-fit-my-room/p3.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 4,
        text: 'Here is my box.',
        src: '/kids/papercut/story/unit-fit-my-room/p4.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 5,
        text: 'I see my box and a cat!',
        src: '/kids/papercut/story/unit-fit-my-room/p5.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 6,
        text: 'It is my orange cat!',
        src: '/kids/papercut/story/unit-fit-my-room/p6.webp',
        width: 1536,
        height: 1024
      }
    ]
  },
  {
    id: 'unit-fit-body-friends',
    unitNo: 7,
    pages: [
      {
        page: 1,
        text: 'This is my head.',
        src: '/kids/papercut/story/unit-fit-body-friends/p1.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 2,
        text: 'Here are my two eyes.',
        src: '/kids/papercut/story/unit-fit-body-friends/p2.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 3,
        text: 'This is my ear.',
        src: '/kids/papercut/story/unit-fit-body-friends/p3.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 4,
        text: 'This is my mouth.',
        src: '/kids/papercut/story/unit-fit-body-friends/p4.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 5,
        text: 'This is my hand.',
        src: '/kids/papercut/story/unit-fit-body-friends/p5.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 6,
        text: 'This is my foot.',
        src: '/kids/papercut/story/unit-fit-body-friends/p6.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 7,
        text: 'I see my hand and my foot!',
        src: '/kids/papercut/story/unit-fit-body-friends/p7.webp',
        width: 1536,
        height: 1024
      }
    ]
  },
  {
    id: 'unit-fit-my-family',
    unitNo: 8,
    pages: [
      {
        page: 1,
        text: 'This is my mom.',
        src: '/kids/papercut/story/unit-fit-my-family/p1.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 2,
        text: 'This is my dad.',
        src: '/kids/papercut/story/unit-fit-my-family/p2.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 3,
        text: 'My brother is in blue.',
        src: '/kids/papercut/story/unit-fit-my-family/p3.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 4,
        text: 'My sister is in yellow.',
        src: '/kids/papercut/story/unit-fit-my-family/p4.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 5,
        text: 'One, two, three, four in my family.',
        src: '/kids/papercut/story/unit-fit-my-family/p5.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 6,
        text: 'We are five with the baby!',
        src: '/kids/papercut/story/unit-fit-my-family/p6.webp',
        width: 1536,
        height: 1024
      }
    ]
  },
  {
    id: 'unit-fit-breakfast',
    unitNo: 9,
    pages: [
      {
        page: 1,
        text: 'Here is my bread.',
        src: '/kids/papercut/story/unit-fit-breakfast/p1.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 2,
        text: 'Here is my rice.',
        src: '/kids/papercut/story/unit-fit-breakfast/p2.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 3,
        text: 'Here is my milk.',
        src: '/kids/papercut/story/unit-fit-breakfast/p3.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 4,
        text: 'Here is my egg.',
        src: '/kids/papercut/story/unit-fit-breakfast/p4.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 5,
        text: 'Here is my water.',
        src: '/kids/papercut/story/unit-fit-breakfast/p5.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 6,
        text: 'Is it my cake?',
        src: '/kids/papercut/story/unit-fit-breakfast/p6.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 7,
        text: 'It is our cake!',
        src: '/kids/papercut/story/unit-fit-breakfast/p7.webp',
        width: 1536,
        height: 1024
      }
    ]
  },
  {
    id: 'unit-fit-move-together',
    unitNo: 10,
    pages: [
      {
        page: 1,
        text: 'Up, up, up!',
        src: '/kids/papercut/story/unit-fit-move-together/p1.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 2,
        text: 'I run and run!',
        src: '/kids/papercut/story/unit-fit-move-together/p2.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 3,
        text: 'Down, down, down!',
        src: '/kids/papercut/story/unit-fit-move-together/p3.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 4,
        text: 'I sit down.',
        src: '/kids/papercut/story/unit-fit-move-together/p4.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 5,
        text: 'I eat my bread.',
        src: '/kids/papercut/story/unit-fit-move-together/p5.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 6,
        text: 'Here is Mom, and I sleep.',
        src: '/kids/papercut/story/unit-fit-move-together/p6.webp',
        width: 1536,
        height: 1024
      }
    ]
  },
  {
    id: 'unit-fit-big-small',
    unitNo: 11,
    pages: [
      {
        page: 1,
        text: 'I see a big horse.',
        src: '/kids/papercut/story/unit-fit-big-small/p1.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 2,
        text: 'I see a big tree.',
        src: '/kids/papercut/story/unit-fit-big-small/p2.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 3,
        text: 'I see a small mouse.',
        src: '/kids/papercut/story/unit-fit-big-small/p3.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 4,
        text: 'I see a red car.',
        src: '/kids/papercut/story/unit-fit-big-small/p4.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 5,
        text: 'Here is a big box.',
        src: '/kids/papercut/story/unit-fit-big-small/p5.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 6,
        text: 'Here is a small box.',
        src: '/kids/papercut/story/unit-fit-big-small/p6.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 7,
        text: 'I see a horse and a mouse!',
        src: '/kids/papercut/story/unit-fit-big-small/p7.webp',
        width: 1536,
        height: 1024
      }
    ]
  },
  {
    id: 'unit-fit-dress-up',
    unitNo: 13,
    pages: [
      {
        page: 1,
        text: 'This is my brown hair.',
        src: '/kids/papercut/story/unit-fit-dress-up/p1.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 2,
        text: 'This is my green hat.',
        src: '/kids/papercut/story/unit-fit-dress-up/p2.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 3,
        text: 'This is my yellow shoe.',
        src: '/kids/papercut/story/unit-fit-dress-up/p3.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 4,
        text: 'I see two yellow shoes.',
        src: '/kids/papercut/story/unit-fit-dress-up/p4.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 5,
        text: 'This is my green bag.',
        src: '/kids/papercut/story/unit-fit-dress-up/p5.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 6,
        text: 'Here are my hat and my shoe!',
        src: '/kids/papercut/story/unit-fit-dress-up/p6.webp',
        width: 1536,
        height: 1024
      }
    ]
  },
  {
    id: 'unit-fit-warm-cold',
    unitNo: 15,
    pages: [
      {
        page: 1,
        text: 'My red cup is hot.',
        src: '/kids/papercut/story/unit-fit-warm-cold/p1.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 2,
        text: 'I am cold in my blue hat.',
        src: '/kids/papercut/story/unit-fit-warm-cold/p2.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 3,
        text: 'I see the sun and a hot cup.',
        src: '/kids/papercut/story/unit-fit-warm-cold/p3.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 4,
        text: 'I see the moon, and I am cold.',
        src: '/kids/papercut/story/unit-fit-warm-cold/p4.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 5,
        text: 'I see two hot cups.',
        src: '/kids/papercut/story/unit-fit-warm-cold/p5.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 6,
        text: 'I see Mom and a hot cup!',
        src: '/kids/papercut/story/unit-fit-warm-cold/p6.webp',
        width: 1536,
        height: 1024
      }
    ]
  },
  {
    id: 'unit-fit-feelings',
    unitNo: 16,
    pages: [
      {
        page: 1,
        text: 'I am happy.',
        src: '/kids/papercut/story/unit-fit-feelings/p1.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 2,
        text: 'I see the sun, and I am happy.',
        src: '/kids/papercut/story/unit-fit-feelings/p2.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 3,
        text: 'I see rain, and I am sad.',
        src: '/kids/papercut/story/unit-fit-feelings/p3.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 4,
        text: 'Mom, I am sad.',
        src: '/kids/papercut/story/unit-fit-feelings/p4.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 5,
        text: 'I see Mom and a cake!',
        src: '/kids/papercut/story/unit-fit-feelings/p5.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 6,
        text: 'Here is a cake, and I am happy!',
        src: '/kids/papercut/story/unit-fit-feelings/p6.webp',
        width: 1536,
        height: 1024
      }
    ]
  },
  {
    id: 'unit-fit-hands-help',
    unitNo: 19,
    pages: [
      {
        page: 1,
        text: 'This is my arm.',
        src: '/kids/papercut/story/unit-fit-hands-help/p1.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 2,
        text: 'I see my arm and my hand.',
        src: '/kids/papercut/story/unit-fit-hands-help/p2.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 3,
        text: 'Up, up, my arm is up!',
        src: '/kids/papercut/story/unit-fit-hands-help/p3.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 4,
        text: 'I see my arm and a cup.',
        src: '/kids/papercut/story/unit-fit-hands-help/p4.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 5,
        text: 'I see my arm and a cake.',
        src: '/kids/papercut/story/unit-fit-hands-help/p5.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 6,
        text: 'Here is my arm, and I am happy!',
        src: '/kids/papercut/story/unit-fit-hands-help/p6.webp',
        width: 1536,
        height: 1024
      }
    ]
  },
  {
    id: 'unit-fit-feet-go',
    unitNo: 20,
    pages: [
      {
        page: 1,
        text: 'This is my leg.',
        src: '/kids/papercut/story/unit-fit-feet-go/p1.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 2,
        text: 'I see my leg and my foot.',
        src: '/kids/papercut/story/unit-fit-feet-go/p2.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 3,
        text: 'My shoe is blue.',
        src: '/kids/papercut/story/unit-fit-feet-go/p3.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 4,
        text: 'Here is my leg, and I can run!',
        src: '/kids/papercut/story/unit-fit-feet-go/p4.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 5,
        text: 'Here is a horse with four legs.',
        src: '/kids/papercut/story/unit-fit-feet-go/p5.webp',
        width: 1536,
        height: 1024
      },
      {
        page: 6,
        text: 'I sit down.',
        src: '/kids/papercut/story/unit-fit-feet-go/p6.webp',
        width: 1536,
        height: 1024
      }
    ]
  }
]
