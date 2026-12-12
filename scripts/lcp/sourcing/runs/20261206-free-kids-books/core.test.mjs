// scripts/lcp/sourcing/runs/20261206-free-kids-books/core.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { itemLicense, parseListing, robotsPolicy, dedupeItems, englishEvidence, genresOf } from './core.mjs'

test('CC 분류·무료 문구와 일반 CC 링크만으로 통과하지 않는다', () => {
  assert.equal(itemLicense('<p>This book is free.</p><a href="/license/creative-commons/">Creative Commons</a>').verdict, 'hold')
  assert.equal(itemLicense('<p>Creative Commons CC-BY 4.0</p>').verdict, 'hold')
})
test('버전 없는 책별 CC-BY를 버전 추정 없이 보존한다', () => {
  const r = itemLicense('<p>Copyright: This book is licensed under Creative Commons CC-BY and provided by the author.</p>')
  assert.equal(r.verdict, 'pass'); assert.equal(r.license, 'CC BY'); assert.equal(r.url, null)
})
test('NC/ND가 함께 있으면 허용 문구보다 우선 거절한다', () => {
  for (const code of ['by-nc', 'by-nd', 'by-nc-sa', 'by-nc-nd']) {
    const r = itemLicense(`<p>This book is licensed under <a href="https://creativecommons.org/licenses/${code}/4.0/">CC</a>.</p>`)
    assert.equal(r.verdict, 'reject', code)
  }
})
test('개작 동일조건을 라이선스에 보존하고 상충 문구는 보류한다', () => {
  assert.equal(itemLicense('<p>This book is licensed under CC-BY-SA.</p>').license, 'CC BY-SA')
  assert.equal(itemLicense('<p>This book is licensed under CC-BY.</p><p>This book is licensed under CC-BY-SA.</p>').verdict, 'hold')
})
test('미국 사이트의 PD 분류·주장을 한국 보호기간 확인으로 대체하지 않는다', () => {
  assert.equal(itemLicense('<p>This book is in the public domain.</p>').verdict, 'hold')
})
test('표지·그림 라이선스를 책 본문 라이선스로 오인하지 않는다', () => {
  assert.equal(itemLicense('<p>The image for this book is licensed under CC-BY.</p>').verdict, 'hold')
})
test('robots의 구체적 사용자·최장 경로·allow 동률·속도 제한을 따른다', () => {
  const robots = 'User-agent: *\nDisallow: /private/\nAllow: /private/open/\nCrawl-delay: 3\nUser-agent: VocaflowCatalog\nDisallow: /\nAllow: /catalog/\nCrawl-delay: 5'
  assert.equal(robotsPolicy(robots, '/catalog/books').allowed, true)
  assert.equal(robotsPolicy(robots, '/other').allowed, false)
  assert.equal(robotsPolicy(robots, '/catalog/books').delayMs, 5000)
  assert.equal(robotsPolicy(robots, '/private/open/', 'OtherBot').allowed, true)
  assert.equal(robotsPolicy(robots, '/private/closed/', 'OtherBot').allowed, false)
})
test('목록 두 책을 서로 섞지 않고 글자·저자·경로·실측 인기를 추출한다', () => {
  const card = (id, name, desc) => `<div class="book_header"><h2><a href="https://freekidsbooks.org/${id}/">${name}</a></h2><p class="author">Written By Amy Illustrated By Bob</p></div><p class="age_group">Categories: <a href="/subject/adventure/" rel="category tag">Adventure</a></p><div class="book_description_middle"><p class="description"><p>${desc}</p></div><!--<a class="download-book" href="/read/">Read</a>--><a class="download-book" href="/not-a-pdf/">Not PDF</a><a data-id="${id}" class="download-book" href="https://freekidsbooks.org/wp-content/uploads/${id}.pdf">PDF</a>Views:4 Downloads : 1,234`
  const parsed = parseListing(card(1, 'A &amp; B', 'First description') + card(2, 'Second', 'Second description') + '<a href="/shelf/page/8/">Last</a>', '/shelf/')
  assert.equal(parsed.pages, 8); assert.equal(parsed.items.length, 2)
  assert.equal(parsed.items[0].title, 'A & B'); assert.equal(parsed.items[0].author, 'Amy')
  assert.equal(parsed.items[0].downloads, 1234); assert.equal(parsed.items[0].description, 'First description')
  assert.equal(parsed.items[1].postId, '2'); assert.equal(parsed.items[1].fileUrl.endsWith('/2.pdf'), true)
})
test('같은 URL만 합치며 다른 작품의 같은 제목은 지우지 않는다', () => {
  const rows = dedupeItems([{ url:'a', title:'Same', scopes:['x'] },{ url:'a', title:'Same', scopes:['y'] },{ url:'b', title:'Same', scopes:['x'] }])
  assert.equal(rows.length, 2); assert.deepEqual(rows[0].scopes,['x','y'])
})
test('외국어 서가와 근거가 약한 언어는 보류한다', () => {
  const item = { title:'The tale',description:'This is a story of a child and her friend in the forest.',categories:[] }
  assert.equal(englishEvidence(item).language, 'en')
  assert.equal(englishEvidence({...item,categories:[{url:'/foreign-language/french/',name:'French'}]}).language,null)
  assert.equal(englishEvidence({...item,description:null,title:'Name'}).language,null)
})
test('장르는 원래 항목의 분류에서만 고른다', () => {
  assert.deepEqual(genresOf({categories:[{name:'Adventure'},{name:'Humour'}]}),['adventure','humor'])
  assert.deepEqual(genresOf({categories:[{name:'All FKB Books'}]}),[])
})
