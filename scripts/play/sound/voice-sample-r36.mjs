// scripts/play/sound/voice-sample-r36.mjs
// 36차 ⑤ (12-28 08:30 조율 5) — 목소리를 견줄 견본 글 20줄(낱말 5 · 짧은 문장 5 · 이야기 낭독 5 · 물음 5, 섬 1·3·6)과
//   후보 길마다 같은 20줄을 만들 요청 파일을 쓴다. **보내지 않는다 · 소리를 만들지 않는다** — 로컬 파일만.
//   값은 R35 가격(PLAY_TTS_OPTIONS_R35.json · 2026-12-28 읽음)으로 셈. 요청 몸은 각 사업자 공식 API 꼴(필드 이름) — 열쇠·주소 없음.
// 실행: node voice-sample-r36.mjs <out 폴더>
import fs from 'node:fs'
import path from 'node:path'

const out = process.argv[2]
if (!out) throw new Error('사용: voice-sample-r36.mjs <out 폴더>')
const L = (id, kind, island, text, from) => ({ id, kind, island, text, from })
const lines = [
  L('w1', 'word', 1, 'cup', 'unit-fit-sky-things'),
  L('w2', 'word', 1, 'egg', 'unit-fit-sky-things'),
  L('w3', 'word', 3, 'jacket', 'unit-fit3-i3-l15-u3'),
  L('w4', 'word', 3, 'skate', 'unit-fit3-i3-l13-u6'),
  L('w5', 'word', 6, 'rainbow', 'unit-fit6-i6-l28-u2'),
  L('s1', 'sentence', 1, 'Here is my red cup.', 'unit-fit-sky-things p5'),
  L('s2', 'sentence', 1, 'It is my orange cat!', 'unit-fit-my-room p6'),
  L('s3', 'sentence', 3, 'I need my blue jacket.', 'unit-fit3-i3-l15-u3 p4'),
  L('s4', 'sentence', 3, 'A puppy and a ball! I am glad.', 'unit-fit3-i3-l12-u2 p8'),
  L('s5', 'sentence', 6, 'Here is a green leaf.', 'unit-fit6-i6-l28-u2 p3'),
  L('n1', 'narration', 1, 'I see red, blue, and yellow. I see green, orange, and pink. The sun is yellow. My hat is green. And Pip is pink!', 'unit-fit-colors p1·p2·p4·p5·p7'),
  L('n2', 'narration', 1, 'I see a yellow bird. I see a black and white cow. Is it a bird? It is a fish!', 'unit-fit-animals p3~p6'),
  L('n3', 'narration', 3, 'Wait, cat! Can you paint? A blue sky and a yellow sun! Is it a fine day? The sun and the cat! I like this day!', 'unit-fit3-i3-l14-u1 p7~p9'),
  L('n4', 'narration', 3, 'Snow! I hope we can skate on the lake. A blue coat! I want to take the coat.', 'unit-fit3-i3-l13-u6 p2·p3'),
  L('n5', 'narration', 6, 'Here is a tree. Can the wind lift a tree? No, I think it is too heavy! After the rain, here is a rainbow. Who can lift a rainbow? Not me!', 'unit-fit6-i6-l28-u2 p6·p8'),
  L('q1', 'question', 1, 'Where is a bird?', '앱 물음 소리(guide)'),
  L('q2', 'question', 1, 'Which birds are different?', '앱 물음 소리(guide)'),
  L('q3', 'question', 3, 'Which picture shows the dog finding the child?', '앱 책 물음(book-questions)'),
  L('q4', 'question', 3, 'Who makes a pair of pants?', '앱 책 물음(book-questions)'),
  L('q5', 'question', 6, 'Can the wind lift a tree?', 'unit-fit6-i6-l28-u2 p6(글 속 물음)'),
]
if (lines.length !== 20) throw new Error('20줄이 아님')
const chars = lines.reduce((a, l) => a + l.text.length, 0)
const usd = (perMillion) => Math.round(chars / 1e6 * perMillion * 10000) / 10000
const kidStyle = 'Read slowly and clearly for a 6-year-old learning English. Warm, friendly, not sing-song. Pause briefly between sentences.'

const providers = {
  amazon_polly: {
    verdict: '예', api: 'POST https://polly.<region>.amazonaws.com/v1/speech (SynthesizeSpeech)', voices: ['Ivy (어린이 · neural)', 'Kevin (어린이 · neural)', 'Joanna (어른 · neural)'],
    price: 'Neural US$16 / 1M 글자(첫 12개월 월 1M 무료)', usd: usd(16),
    body: (l, v) => ({ Engine: 'neural', VoiceId: v, LanguageCode: 'en-US', OutputFormat: 'mp3', SampleRate: '24000', TextType: 'ssml', Text: `<speak><prosody rate="${l.kind === 'word' ? '85%' : '90%'}">${l.text}</prosody></speak>` }),
  },
  google_cloud_tts: {
    verdict: '예(Neural2 · WaveNet) / 모름(Chirp 3 HD · Gemini-TTS)', api: 'POST https://texttospeech.googleapis.com/v1/text:synthesize', voices: ['en-US-Neural2-F', 'en-US-Neural2-D', 'en-US-Wavenet-H'],
    price: 'Neural2 US$16 / 1M 글자(월 1M 무료)', usd: usd(16),
    body: (l, v) => ({ input: { text: l.text }, voice: { languageCode: 'en-US', name: v }, audioConfig: { audioEncoding: 'MP3', speakingRate: l.kind === 'word' ? 0.85 : 0.9, sampleRateHertz: 24000 } }),
  },
  azure_ai_speech: {
    verdict: '예(유료 S0 만)', api: 'POST https://<region>.tts.speech.microsoft.com/cognitiveservices/v1 (SSML · X-Microsoft-OutputFormat: audio-24khz-96kbitrate-mono-mp3)', voices: ['en-US-AnaNeural (어린이)', 'en-US-AvaNeural', 'en-US-AndrewNeural'],
    price: '모름(가격 페이지가 금액을 가림 · 옛 단가 US$15 / 1M 이면)', usd: usd(15),
    body: (l, v) => ({ ssml: `<speak version="1.0" xml:lang="en-US"><voice name="${v}"><prosody rate="${l.kind === 'word' ? '-15%' : '-10%'}">${l.text}</prosody></voice></speak>` }),
  },
  openai_tts: {
    verdict: '예(보호자 동의 · AI 음성 공개)', api: 'POST https://api.openai.com/v1/audio/speech', voices: ['coral', 'marin', 'cedar'],
    price: 'tts-1-hd US$30 / 1M 글자(gpt-4o-mini-tts 오디오 토큰 단가는 R35 에서 확인 못 함)', usd: usd(30),
    body: (l, v) => ({ model: 'gpt-4o-mini-tts', voice: v, input: l.text, instructions: kidStyle, response_format: 'mp3' }),
  },
}
fs.mkdirSync(out, { recursive: true })
const summary = { made: '2026-12-28 36차 ⑤ · 콘텐츠 세션', sent: false, note: '요청 파일만 — 보내지 않았고 소리를 만들지 않았다. ElevenLabs 는 약관 「아니오」라 뺐고, 사람 녹음은 같은 20줄 대본을 성우 견적에 붙인다.',
  lines: lines.length, chars, by_kind: Object.fromEntries(['word', 'sentence', 'narration', 'question'].map((k) => [k, lines.filter((l) => l.kind === k).length])),
  by_island: Object.fromEntries([1, 3, 6].map((n) => [n, lines.filter((l) => l.island === n).length])), providers: {} }
for (const [key, p] of Object.entries(providers)) {
  const reqs = p.voices.flatMap((voice) => { const v = voice.split(' ')[0]; return lines.map((l) => ({ id: `${key}/${v}/${l.id}`, line: l.id, voice: v, body: p.body(l, v) })) })
  fs.writeFileSync(path.join(out, `request-${key}.json`), JSON.stringify({ provider: key, verdict_r35: p.verdict, api: p.api, sent: false, voices: p.voices, requests: reqs }, null, 1) + '\n')
  summary.providers[key] = { verdict_r35: p.verdict, voices: p.voices, requests: reqs.length, price: p.price, usd_per_voice: p.usd, usd_all_voices: Math.round(p.usd * p.voices.length * 10000) / 10000 }
}
fs.writeFileSync(path.join(out, 'voice-sample-20.json'), JSON.stringify({ ...summary, sample: lines, listen_ko: ['같은 20줄을 길·목소리마다 차례로 듣는다(낱말 → 문장 → 낭독 → 물음).', '볼 것: 낱말 끝소리가 또렷한가 · 아이 귀에 빠르지 않은가 · 물음 끝이 올라가는가 · Pip 같은 이름을 바르게 읽는가 · 같은 목소리로 6시간을 들어도 지치지 않는가.'] }, null, 1) + '\n')
console.log(JSON.stringify(summary, null, 1))
