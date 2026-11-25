// dist/cast/a02-compare/lesson.js
import {drawScene} from './scene.js';
import {renderStage} from './render.js';

const END = 240;
const keys = ['out','its'];

function findRange(text, phrase, type) {
  const start = text.indexOf(phrase);
  if (!phrase || start < 0 || text.indexOf(phrase,start+phrase.length) >= 0) {
    throw Error('Expected one source match for ' + phrase);
  }
  return {start,end:start+phrase.length,type};
}

function sourceRanges(scene, lesson) {
  const ranges = lesson.cues.map((cue,index)=>findRange(scene.text,cue.phrase,keys[index]));
  ranges.push(findRange(scene.text,lesson.anchor,'antecedent'));
  ranges.sort((a,b)=>a.start-b.start);
  if (ranges.some((range,index)=>index && range.start < ranges[index-1].end)) {
    throw Error('Overlapping lesson source ranges');
  }
  return ranges;
}

function insertOverlay(svg, overlay) {
  return svg.replace('</svg>',overlay+'</svg>');
}

function drawSharing(scene, frame, cue, lesson) {
  const target=cue==='its'?lesson.cues[1].target:null;
  const svg=renderStage(scene,target,target??scene.speaker)
    .replaceAll('href="assets/','href="../assets/')
    .replace('href="../assets/holborn.svg"','href="../../assets/holborn.svg"');
  return cue==='out'
    ? insertOverlay(svg,'<rect data-highlight="out" x="660" y="350" width="245" height="160" rx="8" fill="none" stroke="#76518c" stroke-width="6"/>')
    : svg;
}

const clamp=value=>Math.max(0,Math.min(1,value));

function drawDescent(scene, frame, cue, lesson) {
  const progress=clamp(frame/165);
  const approach=clamp(progress*2);
  const descend=clamp(progress*2-1);
  const {opening,start}=lesson.motion;
  const x=start+(opening-start)*approach;
  const stride=approach*(1-approach)*Math.sin(approach*Math.PI*6)*58;
  const overlay=cue==='out'
    ? `<g data-highlight="out" fill="none" stroke="#875822" stroke-width="5"><path d="M${opening+60} 362v90" marker-end="url(#arrow)"/><ellipse cx="${opening}" cy="476" rx="53" ry="20" stroke-dasharray="8 5"/></g>`
    : cue==='its'
      ? `<g data-highlight="its" fill="none" stroke="#76518c" stroke-width="5"><ellipse cx="${descend<.7?x:opening}" cy="${descend<.7?220+descend*165:476}" rx="65" ry="${descend<.7?115:21}" stroke-dasharray="8 5"/></g>`
      : '';
  return drawScene(scene,END,null,{
    title:lesson.title,
    description:lesson.moments[descend===1?2:descend>0?1:0],
    alice:{x:-55,y:0,stride:0},
    rabbit:{x:x-589,y:descend*200,stride,opacity:1-descend},
    background:`<g><path d="M${opening-72} 458q-22-32 9-47q13-23 34-12q28-31 57-8q43 5 44 60Z" fill="#97a687"/><ellipse cx="${opening}" cy="476" rx="43" ry="15" fill="#535648"/></g>`,
    overlay,
  });
}

const presets={sharing:drawSharing,descent:drawDescent};

export function createLessonVariant(scene, lesson) {
  const draw=Object.hasOwn(presets,lesson.preset)?presets[lesson.preset]:null;
  if (!draw || lesson.cues?.length!==2 || !['out','its'].includes(lesson.anchorCue)) {
    throw Error('Unsupported lesson preset');
  }
  if (lesson.preset==='descent' && ![lesson.motion?.opening,lesson.motion?.start].every(x=>Number.isFinite(x)&&x>=120&&x<=730)) {
    throw Error('Invalid scene positions');
  }
  const ranges=sourceRanges(scene,lesson);
  const staticOnly=lesson.preset==='sharing';
  const byKey=property=>Object.fromEntries(keys.map((key,index)=>[key,lesson.cues[index][property]]));
  return {
    staticOnly,
    sourceLabel:scene.label,
    sourceRanges:()=>ranges,
    cueLabels:byKey('label'),
    antecedentCue:lesson.anchorCue,
    explanations:byKey('explanation'),
    currentLabel:'기존 그림',
    currentNote:'기존 도서 그림입니다.',
    phase:frame=>lesson.moments[staticOnly?0:frame===0?0:frame<165?1:2],
    drawScene:(data,frame,cue)=>draw(data,frame,cue,lesson),
    setCopy(doc) {
      doc.title=lesson.title+' · '+scene.bookTitle;
      doc.querySelector('h1').textContent=lesson.title;
      doc.querySelector('.intro').textContent=lesson.question;
      doc.querySelector('article h2').textContent='원문 단서를 찾아요';
      doc.querySelector('.back').href='../index.html?book='+scene.book+'&scene='+scene.id;
      doc.querySelector('.back').textContent='← 도서 장면';
      for (const el of doc.querySelectorAll('.scope,.eyebrow,.cast')) el.hidden=true;
      doc.querySelector('.modes').hidden=staticOnly;
      if (staticOnly) doc.querySelector('#mode-note').hidden=true;
      else for (const [i,btn] of [...doc.querySelectorAll('[data-frame]')].entries()) btn.textContent=lesson.moments[i];
      for (const [i,key] of keys.entries()) {
        const btn=doc.querySelector('.cues [data-cue='+key+']');
        btn.querySelector('b').textContent=lesson.cues[i].phrase;
        btn.querySelector('span').textContent=lesson.cues[i].label;
      }
    },
  };
}

async function readJson(url) {
  const response=await fetch(url);
  if (!response.ok) throw Error('Lesson HTTP ' + response.status);
  return response.json();
}

export async function loadLesson(id) {
  if (!/^[a-z][a-z0-9-]{1,31}$/.test(id)) throw Error('Invalid lesson ID');
  const lesson=await readJson(new URL('./lessons/'+id+'.json',import.meta.url));
  if (!/^[as]\d{2}$/.test(lesson.source)) throw Error('Invalid book scene ID');
  const scene=await readJson(new URL('../data/'+lesson.source+'.json',import.meta.url));
  return {scene,variant:createLessonVariant(scene,lesson)};
}
