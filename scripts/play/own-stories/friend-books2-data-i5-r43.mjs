// scripts/play/own-stories/friend-books2-data-i5-r43.mjs
export const BOOKS = [
  {
    friend: 'Kol',
    title: 'Kol and the Big Notebook',
    pages: [
      { n: 1, text: 'Hello! I am Kol. I am big now. My cottage is in the village.', scene: 'A grown-up chameleon in a hat waves from its cottage door in the village; the hero seen from behind waves back.' },
      { n: 2, text: 'We go to the museum. I look at a bird wing for a minute.', scene: 'Grown Kol and the hero (back view) look at a bird wing in a glass case at the museum.' },
      { n: 3, text: 'I sit on a mushroom. Now I am red and white again!', scene: 'Funny: grown Kol sits on a big mushroom and turns red with white dots; the hero (back view) laughs.' },
      { n: 4, text: 'Half of my calendar has your name. Goodbye for now, friend!', scene: 'Grown Kol shows a calendar with drawings of the hero on half the days; the hero seen from behind, soft fur hat.' },
    ],
    quiz: [
      { kind: 'read_pick_answer', ask: 'What does Kol sit on?', answer: 'A mushroom.', options: ['A mushroom.', 'A bed.', 'A box.'] },
      { kind: 'write_one_sentence', prompt: 'Write a hello to Kol.', model: 'Hello, Kol! I like your cottage.' },
    ],
  },
  {
    friend: 'Jot',
    title: 'Jot and the Purple Plane',
    pages: [
      { n: 1, text: 'I am Jot. I am big and smart now. I can ride a purple plane!', scene: 'A grown-up meerkat in a red scarf sits in a little purple toy plane; the hero seen from behind cheers.' },
      { n: 2, text: 'I throw a ball to you. Can you spell my name?', scene: 'Grown Jot throws a ball to the hero (back view) in a grassy field.' },
      { n: 3, text: 'The wind can blow. Pop! I am in a tree again, so cute.', scene: 'Funny: the wind blows grown Jot into a tree; Jot smiles from a branch.' },
      { n: 4, text: 'Here is my message. You are my sweet friend! What is your answer?', scene: 'Grown Jot hands the hero (back view) a letter; a purple kite flies above.' },
    ],
    quiz: [
      { kind: 'read_pick_answer', ask: 'What can Jot ride now?', answer: 'A purple plane.', options: ['A purple plane.', 'A big fish.', 'A red bed.'] },
      { kind: 'write_one_sentence', prompt: 'Write a message to Jot.', model: 'You are my friend, Jot.' },
    ],
  },
  {
    friend: 'Zun',
    title: 'Zun Leads the Way',
    pages: [
      { n: 1, text: 'A year is over. I am not young now. Follow me!', scene: 'A grown-up Zun walks ahead on a path; the hero follows, seen from behind.' },
      { n: 2, text: 'You lead, then I follow. We go round and round.', scene: 'The hero (back view) and grown Zun walk in a happy circle around a tree.' },
      { n: 3, text: 'Here is a quiz. I wonder why I sit down!', scene: 'Funny: grown Zun gets dizzy from going round and sits down with a silly smile.' },
      { n: 4, text: 'That is a good choice. Next level soon! See you soon!', scene: 'Grown Zun waves goodbye at sunset; the hero seen from behind waves.' },
    ],
    quiz: [
      { kind: 'read_pick_answer', ask: 'Who leads first?', answer: 'You.', options: ['You.', 'A bird.', 'Nobody.'] },
      { kind: 'write_one_sentence', prompt: 'Write about a friend you follow.', model: 'I follow my friend Zun.' },
    ],
  },
  {
    friend: 'Tob',
    title: 'Tob and the Secret Path',
    pages: [
      { n: 1, text: 'I am big now. I promise to plant a tree with you.', scene: 'A grown-up Tob holds a little plant; the hero seen from behind holds a spade.' },
      { n: 2, text: 'We search for a secret path. Pull, pull, pull!', scene: 'Grown Tob and the hero (back view) pull away leaves to show a hidden path.' },
      { n: 3, text: 'We count the shapes. Then I roll down the hill!', scene: 'Funny: grown Tob rolls down a grassy hill like a ball; the hero (back view) laughs.' },
      { n: 4, text: 'I mix the water and wave to you. Same schedule tomorrow?', scene: 'Grown Tob waves beside the new plant at the end of the path; hero seen from behind.' },
    ],
    quiz: [
      { kind: 'read_pick_answer', ask: 'What do Tob and you plant?', answer: 'A tree.', options: ['A tree.', 'A ball.', 'A cake.'] },
      { kind: 'write_one_sentence', prompt: 'Write a promise to Tob.', model: 'I promise to help you, Tob.' },
    ],
  },
  {
    friend: 'Wem',
    title: 'Wem and the Silver Coast',
    pages: [
      { n: 1, text: 'Knock, knock! I am Wem. I am big now. I invite you!', scene: 'A grown-up Wem opens a square door; the hero seen from behind stands outside.' },
      { n: 2, text: 'Our journey goes to the coast. The sea is silver and wild.', scene: 'Grown Wem and the hero (back view) walk along a gentle silver coast.' },
      { n: 3, text: 'A little storm comes. I shout, and my hat flies off!', scene: 'Funny: a soft breezy rain; grown Wem chases its flying hat, not scary.' },
      { n: 4, text: 'We sit by a big tree root. We cheer!', scene: 'Grown Wem and the hero (back view) cheer by a big tree root as the sun comes out.' },
    ],
    quiz: [
      { kind: 'read_pick_answer', ask: 'Where does the journey go?', answer: 'To the coast.', options: ['To the coast.', 'To the moon.', 'To a school.'] },
      { kind: 'write_one_sentence', prompt: 'Write an invite to Wem.', model: 'Come to my house, Wem.' },
    ],
  },
];
