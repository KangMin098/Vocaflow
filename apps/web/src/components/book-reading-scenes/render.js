// One renderer for every book; scene data is the only source of public identity.
export const escapeXML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function renderStage(scene,target,speaker=scene.speaker){
 const e=escapeXML;
 const present=scene.entities.filter(x=>x.present),mentioned=scene.entities.filter(x=>!x.present);
 let body='<rect width="960" height="580" fill="#f3f0e8"/>';
 if(scene.setting==='holborn')body+='<image href="/reading-scenes/holborn.svg" width="960" height="480" opacity=".4"/>';
 else if(scene.setting==='meadow')body+='<path d="M0 430Q220 365 420 420T960 410V580H0Z" fill="#e2e8d9"/><path d="M40 410l8-20 7 19m800-5 8-25 9 24" fill="none" stroke="#566447" stroke-width="2"/>';
 else body+='<path d="M0 425L160 280L300 420L460 310L650 425L840 320L960 435V580H0Z" fill="#ded9c8"/>';
 const positions=present.length===1?[300]:[110,410];
 present.forEach((person,i)=>{
  const x=positions[i],y=115;
  body+=`<g data-entity="${e(person.id)}" role="img" aria-label="${e(person.publicName+' · 현장 · '+(person.id===speaker?'화자':'인물'))}"><title>${e(person.publicName)}</title>`;
  if(person.id===target)body+=`<rect data-highlight="${e(person.id)}" x="${x+54}" y="${y+32}" width="154" height="330" rx="15" fill="#eee6f4" stroke="#5a328b" stroke-width="5"/>`;
  body+=`<image data-layer="base" href="${e(person.look.asset)}" x="${x}" y="${y}" width="260" height="338"/>`;
  if(person.outfit)body+=`<image data-layer="outfit" href="${e(person.outfit.asset)}" x="${x}" y="${y}" width="260" height="338"/>`;
  person.props.forEach(p=>{body+=`<image data-layer="prop" href="${e(p.asset)}" x="${x+190}" y="${y+170}" width="70" height="70"/>`;});
  body+=`<text x="${x+130}" y="520" font-family="Arial,Malgun Gothic,sans-serif" font-size="25" text-anchor="middle" fill="#302637">${e(person.publicName)}</text>`;
  if(person.id===speaker)body+=`<g data-speaker="${e(person.id)}"><rect x="${x+68}" y="68" width="124" height="42" rx="21" fill="#342640"/><text x="${x+130}" y="96" font-size="23" font-family="Arial,Malgun Gothic,sans-serif" text-anchor="middle" fill="#fff">말하는 사람</text></g>`;
  body+='</g>';
 });
 mentioned.forEach((person,i)=>{
  const y=100+i*180;
  body+=`<g data-entity="${e(person.id)}" data-mentioned="true" role="img" aria-label="${e(person.publicName+' · 현장에 없는 언급 인물')}"><rect ${person.id===target?`data-highlight="${e(person.id)}"`:''} x="690" y="${y}" width="245" height="160" rx="8" fill="#fbfaf6" stroke="${person.id===target?'#5a328b':'#77667e'}" stroke-width="${person.id===target?5:2}" stroke-dasharray="9 6"/><text x="812" y="${y+45}" font-size="24" font-family="Arial,Malgun Gothic,sans-serif" text-anchor="middle" fill="#33243e">현장에 없음</text><text x="812" y="${y+84}" font-size="22" font-family="Arial,Malgun Gothic,sans-serif" text-anchor="middle" fill="#33243e">${e(person.publicName.split(' · ')[0])}</text><text x="812" y="${y+123}" font-size="20" font-family="Arial,Malgun Gothic,sans-serif" text-anchor="middle" fill="#60506b">얼굴 미표시</text></g>`;
 });
 if(scene.hypothesis)body+='<g data-hypothesis="true"><rect x="660" y="350" width="275" height="145" rx="8" fill="#fbfaf6" stroke="#77667e" stroke-width="2" stroke-dasharray="8 5"/><text x="797" y="390" font-size="23" font-family="Arial,Malgun Gothic,sans-serif" text-anchor="middle">방·비용 분담의 가정</text><text x="797" y="439" font-size="33" font-family="Georgia,serif" text-anchor="middle">½ + ½</text><text x="797" y="475" font-size="21" font-family="Arial,Malgun Gothic,sans-serif" text-anchor="middle">실제 지불 아님</text></g>';
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 580" role="img" aria-labelledby="stage-title"><title id="stage-title">${e(scene.label+' · '+scene.entities.map(p=>p.publicName).join(', '))}</title>${body}</svg>`;
}
