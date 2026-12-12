// scripts/kids/expansion/build.cjs
const fs = require('node:fs'), path = require('node:path');
const {createRequire}=require('node:module'), requireTool=createRequire(path.resolve('apps/web/package.json'));
const esbuild=requireTool(requireTool.resolve('esbuild',{paths:[path.resolve('node_modules/.pnpm/node_modules')]}));
(async()=>{
const result = await esbuild.build({stdin:{contents:`import {buildIslandOne,islandOneSpecs} from './apps/web/src/lib/play-content/island-one'; import {PLAY_WORDS} from './apps/web/src/lib/play-content/words'; import {factoryAssets} from './apps/web/src/lib/play-factory/model'; import {validatePlayBundle} from './apps/web/src/app/kids/_data/bundles'; export {buildIslandOne,islandOneSpecs,PLAY_WORDS,factoryAssets,validatePlayBundle};`,resolveDir:process.cwd()},bundle:true,platform:'node',format:'cjs',write:false,tsconfig:'apps/web/tsconfig.json',plugins:[{name:'server-only',setup(build){build.onResolve({filter:/^server-only$/},()=>({path:'server-only',namespace:'empty'}));build.onLoad({filter:/.*/,namespace:'empty'},()=>({contents:''}));}}]});
const Module=require('node:module'), m=new Module('play-content',module);m.paths=module.paths;m._compile(result.outputFiles[0].text,'play-content.cjs');const lib=m.exports;
const manifest=lib.validatePlayBundle(lib.buildIslandOne());
fs.mkdirSync('scripts/kids/expansion',{recursive:true});
fs.writeFileSync('scripts/kids/expansion/island-one.bundle.json',JSON.stringify(manifest,null,2)+'\n');
fs.writeFileSync('scripts/kids/expansion/unit-specs.json',JSON.stringify(lib.islandOneSpecs(),null,2)+'\n');
const absent=lib.factoryAssets(manifest).filter(asset=>!fs.existsSync('apps/web/public'+asset));
fs.writeFileSync('.local/play-expansion-missing.json',JSON.stringify(absent,null,2));
console.log(JSON.stringify({units:manifest.units.length,courses:manifest.courses.length,levels:manifest.islands[0].levels.length,words:Object.keys(lib.PLAY_WORDS).length,missing:absent.length}));
const guides={
listen:'소리를 듣고 맞는 그림을 골라요.', 'listen-find':'소리를 듣고 장면 속에서 맞는 그림을 찾아 눌러요.', 'listen-move':'소리를 듣고 맞는 그림을 손으로 눌러 집으로 옮겨요.',
'listen-order':'첫 번째 소리, 두 번째 소리를 차례대로 들어요. 들은 순서대로 그림을 눌러요.', 'sound-compare':'귀 단추 두 개를 차례로 눌러요. 소리가 같으면 같은 그림, 다르면 다른 그림을 눌러요.',
'picture-card':'그림을 눌러 소리를 듣고 카드를 뒤집어 봐요. 화살표로 다음에 가요.', 'picture-match':'소리를 듣고 어울리는 그림을 차례로 연결해요.', 'word-find':'소리를 듣고 어울리는 그림을 찾아요.', 'word-bingo':'소리를 차례로 듣고 맞는 그림을 찾아요.',
repeat:'귀 단추로 소리를 듣고 따라 말해요. 마이크를 누르면 이 기기에서만 내 목소리를 들어 볼 수 있어요.', chant:'그림을 하나씩 눌러 소리를 듣고 손뼉 치며 따라 말해요.', book:'그림을 누르면 소리가 나요. 귀 단추로 두 낱말을 듣고 화살표로 넘겨요.',
'color-red':'그림을 빨강으로 칠해요. 빨강 색 단추를 눌러요.',
final:'그림을 눌러 낱말을 끝까지 들어요. 마지막에 나는 소리의 글자를 골라요.', 'case-match':'큰 글자를 눌러 소리를 들어요. 같은 소리의 작은 글자를 골라요.',
'space-theater':'큰 재생 단추로 핍의 소풍을 만나요. 화살표로 다음 장면을 보고 귀 단추로 다시 들어요. 글자 단추는 낱말을, 마이크 단추는 내 목소리를 만나요.', 'space-chant':'그림을 누르고 손뼉을 치며 함께 말해요.', 'space-words':'그림을 누르면 소리가 나요. 내 목소리도 들어 볼까요?', 'space-games':'짝 맞추기, 낱말 낚시, 그림 빙고! 그림을 골라 함께 놀아요.', 'space-stickers':'함께 마친 유닛의 그림 친구들이에요.', 'space-inbox':'보호자가 보낸 마음이에요. 편지를 눌러 들어요.',
map:'우리가 있는 소리 섬이에요. 둥근 길을 누르면 만날 낱말을 볼 수 있어요.', placement:'새로운 소리 여행을 시작해요. 귀 단추로 듣고 맞는 그림을 골라요.', promotion:'소리 섬에서 만난 낱말을 다시 들어요. 귀 단추로 듣고 맞는 그림을 골라요.', 'assessment-done':'소리 찾기를 마쳤어요. 집 단추로 돌아가요.', 'praise-heart':'사랑해! 네가 함께한 소리 여행이 참 기뻐.', 'praise-sun':'오늘도 즐겁게 함께했구나. 밝은 햇살을 보내!', 'praise-hug':'꼭 안아 줄게. 천천히 함께해도 괜찮아.',
};guides.listen='소리를 듣고 맞는 그림을 골라요.';
const clips=Object.entries(guides).map(([name,text])=>({id:name.startsWith('space-')||['map','placement','promotion','assessment-done'].includes(name)||name.startsWith('praise-')?name:`guide-${name}`,lang:'ko',text}));
for(const [index,text]of ['따뜻한 햇살 아래 핍이 가방을 들고 소풍을 가요. Sun. Bag.','비가 톡톡 내려요. 핍은 나무 아래에서 잠깐 기다려요. Rain. Tree.','비가 그쳤어요. 문 앞에서 가족이 반갑게 맞아 줘요. Family. Door.','함께 안아 주니 마음이 기뻐요. 내 소풍 이야기를 들려줄래요? Happy. Family.'].entries())clips.push({id:`story-picnic-${index+1}`,lang:'ko',text});
for(const word of Object.keys(lib.PLAY_WORDS))clips.push({id:word,lang:'en',text:word});
for(const quiz of manifest.quizzes.slice(4))for(const question of quiz.questions)clips.push({id:path.basename(question.promptAudio,'.wav'),lang:'quiz',text:question.answer});
const pairs=new Map();for(const course of manifest.courses.slice(20))for(const activity of course.activities)if(activity.kind==='book')for(const page of activity.pages)pairs.set(path.basename(page.audio,'.wav'),page.words.map(w=>w.word).join('. ')+'.');
for(const [id,text]of pairs)clips.push({id,lang:'en',text});
fs.writeFileSync('scripts/kids/expansion/media.json',JSON.stringify({voices:{ko:'Microsoft Heami Desktop',en:'Microsoft Zira Desktop',quiz:'Microsoft Heami Desktop'},process:'Prerecorded installed SAPI voices; quiz voice differs from training; no uploaded child audio; original chants without music.',clips},null,2)+'\n');
})();
