// apps/web/src/lib/course/support-lessons.ts
import 'server-only'
import type { GrammarMini, SupportExercise } from './support-model'

export interface KeyedSupportExercise extends SupportExercise { answer: number; explanation: string }
export interface SupportLesson {
  courseId: string; unitId: string; revision: number; checkItemId: string; sourceArticleId: string
  sentence: string
  probes: { vocabulary: KeyedSupportExercise; structure: KeyedSupportExercise }
  practices: { vocabulary: KeyedSupportExercise; structure: KeyedSupportExercise }
  mini: GrammarMini
  transfer: { itemId: string; articleId: string; vLevel: number }
}

// Directly authored, AI-reviewed support for the three published unit checkpoints.
// Source sentences are exact quotes from the bound checkpoint payload. Short practice
// sentences are identified as authored examples, not quotations or independent tests.
// Keys stay in this server-only module. All observations are assisted, never mastery.
const LESSONS: SupportLesson[] = [
  {
    courseId: 'reading-2-study-method-v1', unitId: 'study-method', revision: 1,
    checkItemId: 'c54ff708-c368-4cf9-9c89-bce796d0b707', sourceArticleId: 'cf69bb5f-3c52-460f-9d10-955eb000fadb',
    sentence: 'They read their notes, feel that everything is clear, and then find that the clearness disappears the moment the page is gone.',
    probes: {
      vocabulary: { sentence: 'They read their notes, feel that everything is clear, and then find that the clearness disappears the moment the page is gone.', focus: 'disappears', prompt: '이 문장에서 disappears는 어떤 변화인가요?', choices: ['분명하게 아는 느낌이 사라진다', '분명하게 아는 느낌이 더 강해진다'], answer: 0, explanation: '페이지를 덮으면 분명하게 안다는 느낌이 사라져요. 글자가 지워진다는 뜻은 아니에요.' },
      structure: { sentence: 'They read their notes, feel that everything is clear, and then find that the clearness disappears the moment the page is gone.', focus: 'the moment the page is gone', prompt: '마지막 구절은 무엇을 알려 주나요?', choices: ['왜 노트를 읽는지', '분명한 느낌이 언제 사라지는지'], answer: 1, explanation: 'the moment는 여기서 ‘~하는 순간’이에요. 페이지가 사라지는 때와 느낌이 사라지는 때를 연결해요.' },
    },
    practices: {
      vocabulary: { sentence: 'The feeling of knowing disappears when the notes are covered.', focus: 'disappears', prompt: '연습용 문장에서는 무엇이 사라지나요?', choices: ['알고 있다는 느낌', '노트에 적힌 글자'], answer: 0, explanation: 'disappears의 주어는 The feeling of knowing이에요. 노트의 글자가 없어지는 것이 아니에요.' },
      structure: { sentence: 'The feeling disappears the moment the page is gone.', focus: 'the moment', prompt: '연습용 문장에서 두 일이 동시에 일어나는 때를 잇는 말은?', choices: ['the feeling', 'the moment'], answer: 1, explanation: 'the moment 뒤의 일이 일어나는 순간, 앞의 일도 일어나요. 원인 설명과 시간 연결을 구분해요.' },
    },
    mini: { title: 'Time · 두 일이 만나는 순간', parts: [
      { text: 'The clearness disappears', label: '무엇이 달라지나요', explanation: '분명하게 아는 느낌이 사라져요. 이 부분이 중심 변화예요.' },
      { text: 'the moment', label: '어떻게 잇나요', explanation: '‘~하는 순간’이라는 시간 연결이에요. because처럼 이유를 묻는 연결과 달라요.' },
      { text: 'the page is gone', label: '언제인가요', explanation: '페이지가 보이지 않게 되는 순간이에요. 앞의 변화가 일어나는 때를 정해요.' },
    ] },
    transfer: { itemId: '9e65cd7c-fcad-4078-a124-0811bec4796c', articleId: '4daf5001-4c44-420f-9b93-ca65b2b94ef4', vLevel: 2 },
  },
  {
    courseId: 'reading-4-ecological-succession-v1', unitId: 'ecological-succession', revision: 1,
    checkItemId: '2e4ed5f8-fda4-41d6-80d6-e20301b8b6ba', sourceArticleId: '8ad5ef35-662c-4885-bd11-d874b61fe5fe',
    sentence: 'They grow out of the body of the tree that once kept them out.',
    probes: {
      vocabulary: { sentence: 'They grow out of the body of the tree that once kept them out.', focus: 'kept them out', prompt: '어린 나무에게 큰 나무가 했던 일은?', choices: ['안에 넣어 보관했다', '자라며 들어오는 것을 가로막았다'], answer: 1, explanation: '큰 나무가 빛을 가려 어린 나무의 성장을 막았어요. kept them out은 그 방해를 가리켜요.' },
      structure: { sentence: 'They grow out of the body of the tree that once kept them out.', focus: 'that once kept them out', prompt: 'that으로 시작하는 부분은 무엇을 설명하나요?', choices: ['the tree', 'They'], answer: 0, explanation: '바로 앞의 the tree를 설명해요. 한때 성장을 막았던 그 나무 위에서 지금 어린 나무가 자란다는 대조예요.' },
    },
    practices: {
      vocabulary: { sentence: 'The canopy kept the seedlings out of the light.', focus: 'kept the seedlings out', prompt: '연습용 문장에서 canopy가 한 일은?', choices: ['어린 나무를 밖으로 옮겼다', '어린 나무가 빛을 받지 못하게 했다'], answer: 1, explanation: 'kept A out of B는 A가 B에 들어가거나 닿지 못하게 하는 뜻이에요. 여기서는 빛을 가린 것이에요.' },
      structure: { sentence: 'Saplings grow on the tree that once blocked their light.', focus: 'that once blocked their light', prompt: '연습용 문장에서 어떤 나무인지를 좁혀 주는 부분은?', choices: ['that once blocked their light', 'Saplings grow'], answer: 0, explanation: 'that 이하가 바로 앞의 the tree를 설명해요. Saplings grow는 어린 나무가 자란다는 중심 내용이에요.' },
    },
    mini: { title: 'Modifier · 어느 나무인지 좁히기', parts: [
      { text: 'the tree', label: '설명할 대상', explanation: '나무라는 대상이에요. 뒤의 구절이 이 나무의 지난 역할을 알려 줘요.' },
      { text: 'that once kept them out', label: '대상을 설명하는 구절', explanation: 'that은 바로 앞의 tree에 연결돼요. 한때 어린 나무의 성장을 가로막았다는 설명이에요.' },
      { text: 'They grow out of the body', label: '지금 일어나는 일', explanation: '어린 나무가 그 나무 몸통에서 자라요. 과거의 방해와 현재의 도움을 대비해 읽어요.' },
    ] },
    transfer: { itemId: '9d2f8fcd-df9d-43ec-8a51-ee2aa1d12aa2', articleId: '688cfd76-bb83-4101-a0d9-c71de0a76f14', vLevel: 4 },
  },
  {
    courseId: 'reading-5-controlled-failure-v1', unitId: 'controlled-failure', revision: 1,
    checkItemId: '7003bd29-df30-4a0e-8ee1-bcab3fa901a5', sourceArticleId: 'a4dae9f3-ad11-4ab6-b0d9-f088a30a35e9',
    sentence: 'Failure cannot be removed from a machine; it can only be placed.',
    probes: {
      vocabulary: { sentence: 'Failure cannot be removed from a machine; it can only be placed.', focus: 'placed', prompt: '이 문맥에서 placed는 어떤 뜻인가요?', choices: ['일어날 위치를 정해 둔다', '완전히 없애 버린다'], answer: 0, explanation: '실패를 완전히 없애는 대신, 어디에서 일어나게 할지를 설계한다는 뜻이에요.' },
      structure: { sentence: 'Failure cannot be removed from a machine; it can only be placed.', focus: 'cannot be removed from a machine; it can only be placed', prompt: '세미콜론 양쪽은 어떤 관계인가요?', choices: ['두 행동이 모두 불가능하다', '제거는 불가능하지만 위치를 정하는 것은 가능하다'], answer: 1, explanation: 'cannot과 can only를 대비해요. ‘제거할 수 없음’과 ‘위치만 정할 수 있음’이 핵심 차이예요.' },
    },
    practices: {
      vocabulary: { sentence: 'The weak part is placed where repairs are easy.', focus: 'is placed', prompt: '연습용 문장에서 약한 부품을 어떻게 하나요?', choices: ['기계에서 아예 없앤다', '수리하기 쉬운 위치에 둔다'], answer: 1, explanation: 'placed는 위치를 정해 두는 뜻이에요. where 이하가 그 위치의 조건을 설명해요.' },
      structure: { sentence: 'Risk cannot be removed; it can only be controlled.', focus: 'cannot be removed; it can only be controlled', prompt: '연습용 문장이 허용하는 판단은?', choices: ['완전히 없앨 수는 없지만 통제할 수 있다', '없애는 것도 통제하는 것도 불가능하다'], answer: 0, explanation: '부정은 removed에, 가능은 controlled에 걸려요. can only가 있다고 두 절을 모두 부정으로 읽지 않아요.' },
    },
    mini: { title: 'Contrast · 불가능과 가능한 것', parts: [
      { text: 'cannot be removed', label: '할 수 없는 일', explanation: '실패를 시스템에서 완전히 없애는 것은 할 수 없다는 판단이에요.' },
      { text: ';', label: '두 판단의 경계', explanation: '앞뒤의 완전한 판단을 잇고, 여기서는 서로 대비시켜요. 앞의 부정을 뒤까지 늘리지 않아요.' },
      { text: 'can only be placed', label: '할 수 있는 일', explanation: '할 수 있는 것은 실패가 일어날 위치를 정하는 일이에요. only가 가능한 선택을 좁혀요.' },
    ] },
    transfer: { itemId: '5cb70ec4-6672-4ea0-80e0-db7c7822184b', articleId: '35f8a39b-5be0-4581-a1d2-a42c0f2a69b3', vLevel: 5 },
  },
]

export function getSupportLesson(courseId: string, unitId: string): SupportLesson | null {
  return LESSONS.find(lesson => lesson.courseId === courseId && lesson.unitId === unitId) ?? null
}
