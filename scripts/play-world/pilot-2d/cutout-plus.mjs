// 「다」 판: 조각과 배경은 island4-open 그대로, 움직임의 기준만 넣었다(예비 · 눌림과 늘어남 · 곡선 길 · 넘침 · 뒤따름 · 무게 · 따라가는 카메라)
// 풍차가 깨어나면 Bix가 낱말의 섬에 내려 우리를 반긴다.
import {createCanvas,loadImage,Path2D} from '@napi-rs/canvas'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const assets={}
for(const n of fs.readdirSync('art'))assets[n.split('.')[0]]=await loadImage('art/'+n)
const canvas=createCanvas(1280,800), c=canvas.getContext('2d')
c.imageSmoothingQuality='high'
const {sin,cos,PI,exp}=Math, tau=PI*2
const S=(a,b,t)=>{const u=Math.min(1,Math.max(0,(t-a)/(b-a)));return u*u*(3-2*u)}
const bump=(x,w)=>exp(-((x/w)**2)) 
const at=(x,y,r,s,h,fn)=>{c.save();c.translate(x,y);c.rotate(r);c.scale(s,h);fn();c.restore()}
function shadow(d=0,b=d*1.5,a=.32){c.shadowColor='rgba(62,30,24,'+a+')';c.shadowBlur=b;c.shadowOffsetX=d*.48;c.shadowOffsetY=d}
function img(n,...v){c.drawImage(assets[n],...v)}
function shape(p,color,stroke,w=2){const path=new Path2D(p);if(color){c.fillStyle=color;c.fill(path)}if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke(path)}}
function oval(x,y,w,h,col){c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fill()}
function grad(x,y,X,Y,...colors){let g=c.createLinearGradient(x,y,X,Y);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
const grain=c.createPattern(assets['paper-grain'],'repeat')
function felt(p,color){shape(p,color);shadow();c.save();c.clip(new Path2D(p));c.globalCompositeOperation='multiply';c.globalAlpha=.72;c.fillStyle=grain;c.fillRect(-500,-500,1800,1000);c.restore()}
const stage={dock:1.84,back:1.96,hill:2.34,tower:2.94,wind:3.85,hop:4.7,land:5.57,wave:6.92,rest:7.8}
function spring(t,d){const q=t/d*1.02;return q<=0?0:1-exp(-5*q)*cos(11.5*q)}
// ── 움직임의 기준 ──
const EZ={s:u=>u*u*(3-2*u),io:u=>u*u*u*(u*(6*u-15)+10),o:u=>1-(1-u)**3,i:u=>u*u*u}
const K=(t,...k)=>{if(t<=k[0][0])return k[0][1];for(let i=1;i<k.length;i++)if(t<k[i][0]){const a=k[i-1],b=k[i];return a[1]+(b[1]-a[1])*EZ[b[2]||'s']((t-a[0])/(b[0]-a[0]))}return k.at(-1)[1]}
const ring=(t,t0,f,q,a)=>t<t0?0:a*exp(-q*(t-t0))*sin(f*(t-t0))
class Lag{constructor(k,q){this.k=k;this.q=q;this.x=0;this.v=0}to(g,dt,push=0){for(let i=0;i<4;i++){this.v+=((g-this.x)*this.k-this.v*this.q+push)*dt/4;this.x+=this.v*dt/4}return this.x}}
const lag={earL:new Lag(210,9),earR:new Lag(190,9),tail:new Lag(120,7),tie:new Lag(110,6.5),lens:new Lag(80,4),head:new Lag(260,17),foreL:new Lag(230,15),foreR:new Lag(230,15),hair:new Lag(300,14)}
let last=null
function bix(t,x,y,size,flight,hop){
 const dt=1/30,sc=size/977
 const vx=last?(x-last.x)/dt:0,vy=last?(y-last.y)/dt:0,ax=last?(vx-last.vx)/dt:0,ay=last?(vy-last.vy)/dt:0;last={x,y,vx,vy}
 const PX=Math.max(-60,Math.min(60,-ax*.012)),PY=Math.max(-90,Math.min(90,-ay*.010))
 const H=stage.hop,LD=stage.land
 let sy=1+K(t,[2.36,0],[2.52,-.08,'o'],[2.74,.07,'o'],[3.05,0],[4.16,0],[4.56,-.13],[H,.0,'i'],[H+.1,.17,'o'],[H+.38,.02],[LD-.1,.1],[LD,.06],[LD+.07,-.24,'o'],[LD+.29,.08],[LD+.48,-.03],[LD+.7,0],[6.72,0],[6.9,-.05],[7.12,.035,'o'],[7.36,0])
 sy+=ring(t,1.94,14,6,-.05)+.011*sin(2.5*t)
 const sx=1/Math.sqrt(sy)**1.2
 const drop=K(t,[2.36,0],[2.52,14,'o'],[2.74,0,'o'],[4.16,0],[4.56,44],[H,20,'i'],[H+.1,0,'o'],[LD,0],[LD+.07,46,'o'],[LD+.3,0],[LD+.5,5],[LD+.7,0],[6.72,0],[6.9,12],[7.12,0,'o'])
 const sway=5*sin(2.6*t)*(1-hop)+K(t,[1.9,0],[2.04,24,'o'],[2.3,-8],[2.6,0],[4.2,0],[4.56,-16],[H,10,'i'],[H+.3,0],[5.85,0],[6.1,12],[6.4,12],[6.72,-10],[6.9,8],[7.14,-11,'o'],[7.4,-8])
 const lean=.02*sin(2.6*t)*(1-hop)+K(t,[1.9,.03],[2.04,.2,'o'],[2.26,-.07],[2.5,0],[4.16,0],[4.56,.2],[H,.12,'i'],[H+.12,.16,'o'],[H+.5,-.04],[LD,-.1],[LD+.08,.15,'o'],[LD+.3,-.05],[LD+.55,.01],[6.72,0],[6.9,.06],[7.12,-.07,'o'],[7.4,-.045])
 // 눈이 먼저, 고개가 나중. 고개는 아래로 휘어 돈다
 const eye=K(t,[0,.7],[2.6,.7],[5.55,.3],[5.72,1,'o'],[6.26,.8],[6.36,-1,'o'],[6.62,-.9],[6.72,0,'o'],[7.2,0])
 const turn=K(t,[0,.7],[4.7,.8],[5.7,.1],[5.84,.1],[6.1,1,'io'],[6.42,.95],[6.72,-1,'io'],[6.8,-.95],[7.06,.1,'io'],[7.5,0])
 const dip=K(t,[5.84,0],[5.98,9],[6.14,-3],[6.42,-2],[6.57,10],[6.74,-2],[6.9,11],[7.1,-5,'o'],[7.4,0])+K(t,[2.36,0],[2.52,12,'o'],[2.74,-8,'o'],[3.1,-3],[3.9,0])
 const tilt=lag.head.to(K(t,[0,-.03],[2.5,-.02],[3,.05],[3.7,-.05],[4.56,-.1],[H+.2,.07],[LD,.02],[5.84,0],[6.1,-.1],[6.42,-.1],[6.72,.1],[6.84,.1],[6.92,-.06],[7.16,.13],[8.4,.09]),dt,PX*.18)
 const lift=K(t,[6.9,0],[7.16,1,'i'],[7.24,1.1,'o'],[7.4,1]),wv=K(t,[7.2,0],[7.34,1],[8.4,.9],[8.9,.1]),wig=wv*sin(11.5*(t-7.2))
 const armL=K(t,[1.9,.1],[2.04,.8,'o'],[2.3,.12],[2.52,.05],[2.74,.75,'o'],[3.1,.4],[3.7,.35],[4.2,.12],[4.56,-.55],[H,-.3,'i'],[H+.14,1.35,'o'],[H+.5,1.7],[LD,1.75],[LD+.12,.55,'o'],[LD+.34,.85],[LD+.72,.08],[6.9,.04],[7.16,.26,'o'],[7.5,.16])
 const armR=K(t,[1.9,.1],[2.04,.9,'o'],[2.3,.12],[2.52,.05],[2.74,.85,'o'],[3.1,.45],[3.7,.4],[4.2,.12],[4.56,-.6],[H,-.3,'i'],[H+.14,1.6,'o'],[H+.5,1.85],[LD,1.8],[LD+.12,.5,'o'],[LD+.36,.8],[LD+.74,.08],[6.72,.08],[6.9,-.12],[7.16,1.5,"o"],[7.36,1.33])
 const fL=lag.foreL.to(armL,dt),fR=lag.foreR.to(armR,dt)
 const part=(X,Y,W,Hh,x,y,w=W,h=Hh)=>img('cast-bix',X,Y,W,Hh,x,y,w,h)
 at(x,y,0,sc*sx,sc*sy,()=>{
  const hx=sway,hy=-296+drop,A=140,B=156
  for(const side of [-1,1]){
   const air=flight*(side<0?1:.85),st=bump(t-H-.1,.1),lead=side>0?1:-1
   let fx=side*(66+10*(drop/44))+air*(lead*46)-st*34,fy=-air*44+st*26
   const px=hx+side*60,py=hy; let dx=fx-px,dy=fy-py,d=Math.hypot(dx,dy),d2=Math.min(d,A+B-1)
   const base=Math.atan2(-dx,dy),bend=Math.acos(Math.min(1,(A*A+d2*d2-B*B)/(2*A*d2))),a=base-side*bend
   const kx=px-A*sin(a),ky=py+A*cos(a),a2=Math.atan2(-(fx-kx),fy-ky)
   at(kx,ky,a2,1,1,()=>part(side<0?137:230,324,90,174,-45,-26,90,182))
   at(px,py,a,1,1,()=>part(side<0?1164:1263,0,97,204,-48,0,97,188))
  }
  at(hx,hy+1,lean,1,1,()=>{
   const tl=lag.tail.to(.1*sin(2.6*t),dt,PX*.5+PY*.4)
   at(70,-22,tl,1,1,()=>part(1177,324,110,86,-3,-63))
   part(589,0,178,256,-165,-233)
   const br=1+.014*sin(2.5*t)
   at(0,0,0,br,1,()=>part(0,0,211,320,-105,-294))
   const ti=lag.tie.to(0,dt,PX*.7+18*sin(9*t)*(t<1.9?1:.3))
   at(0,-190,ti,1,1+.0022*Math.max(0,PY),()=>part(1119,324,56,98,-27,4))
   at(79,-36,lag.lens.to(0,dt,PX*.6),1,1,()=>part(644,324,51,134,-15,-5))
   for(const side of [-1,1]){
    const u=side<0?armL:armR,f=side<0?fL:fR
    at(side*90,-240,-side*u,side,1,()=>{
     at(27,112,-(f-u)*1.5-(side>0?.5*lift+.4*wig:.12*u)-.05,1,1,()=>part(396,324,69,172,-27,-22))
     part(556,324,85,155,-25,-23)
    })
   }
   at(14*turn,-231+dip,tilt-lean*.5,1-.03*Math.abs(turn),1+K(t,[LD,0],[LD+.1,-.09,'o'],[LD+.32,.05],[LD+.55,0]),()=>{
    const eL=lag.earL.to(K(t,[2.5,0],[2.74,-.35,'o'],[3.3,-.1],[5.6,0],[5.75,-.25,'o'],[6.5,0]),dt,-PY*.55+PX*.5+12*sin(8*t)*(t<1.9?1:.2)),eR=lag.earR.to(K(t,[2.5,0],[2.74,-.35,'o'],[3.3,-.1],[5.6,0],[5.75,-.25,'o'],[6.5,0]),dt,-PY*.55-PX*.5+12*sin(8*t+1)*(t<1.9?1:.2))
    at(-166-6*turn,-160,-eL,-1,1,()=>part(868,324,167,133,-47,-79))
    at(166-6*turn,-160,eR,1,1,()=>part(868,324,167,133,-47,-79))
    part(214,0,372,287,-186,-278)
    at(26*turn,-.45*dip,0,1,1,()=>{
     const blink=1-.96*Math.max(...[1.2,2.5,4.2,LD+.1,5.97,6.56,6.9,8.1].map((k,i)=>bump(t-k,i===3?.09:.049))),wide=1+.14*bump(t-2.86,.2)+.1*bump(t-H-.2,.2)
     for(const i of [-1,1]){at(i*46,-147,0,wide,blink*wide,()=>part(142,507,44,57,-22+eye*4,-27));part(i<0?583:635,508,48,22,i*46-24,-198-8*lift-12*bump(t-2.8,.22))}
     at(5*turn,0,0,1,1,()=>part(1038,324,79,109,-39,-174))
     part(775,508,49,22,-32,-62,64,27)
    })
    at(-195+turn*7+195,-300,lag.hair.to(0,dt,PX*.12),1,1,()=>part(770,0,391,206,-195,-91))
   })
  })
 })
}
function boat(t,bx,by,jump,flight){
 at(bx,by,.028*sin(3*t)+ring(t,1.94,8,2.8,.09)-ring(t,4.7,8,2.4,.075),1,1,()=>{
 shadow(5)
 felt('M-103 5 L-103 -300 Q-97 -310 -91 -300 L-89 5Z','#95502f')
 at(-96,-292,.045*sin(4*t),1,1,()=>{
 felt('M0 0 Q-39 -17 -86 0 L-62 14 L-85 32 Q-43 14 0 33Z','#e65643')
 })
 shadow(5)
 felt('M-107 -260 Q-200 -154 -176 -48 Q-148 -35 -107 -49Z',grad(-186,0,-106,0,'#ec7143','#ffae60','#e95331'))
 shadow(5)
 felt('M-84 -264 Q15 -180 38 -56 Q-10 -29 -85 -47Z',grad(-84,0,38,0,'#f5d394','#fff7dc','#f4d397'))
 c.setLineDash([7,6]);shape('M-74 -237 L-74 -57 Q-12 -46 24 -61',null,'#d69a53',3);c.setLineDash([])
 img('harbor-hull',-191,-38,382,150)
 })
}
function hull(bx,by,t){
 at(bx,by,.028*sin(3*t)+ring(t,1.94,8,2.8,.09)-ring(t,4.7,8,2.4,.075),1,1,()=>{
 shadow(5)
 felt('M-179 -15 Q0 26 179 -18 Q155 95 0 94 Q-135 96 -179 -15Z',grad(0,-14,0,95,'#2d91ab','#185875','#203e61'))
 shape('M-172 -13 Q-5 28 172 -15',null,'#ffbd52',10)
 c.setLineDash([12,8]);shape('M-150 19 Q0 64 152 17',null,'#fff3c7',4);c.setLineDash([])
 for(let i of [-112,112]){shadow(3);oval(i,9,21,21,'#fff3d8');oval(i,9,14,14,'#d35436');oval(i,9,9,9,'#255e76');shadow()}
 })
}
function mill(t){
 let u=t-stage.tower, rise=spring(u,1.07)
 if(u<=0)return
 const tile=(x,y,w,h,X,Y,W,H)=>img('mill-atlas',x,y,w,h,X,Y,W,H)
 at(1002,526,0,1,rise,()=>{
 oval(0,0,103,11,'#54301050')
 shadow(6,9)
 for(let i=0;i<6;i++){
  let w=174-i*14
  if(i%2)tile(0,436,160,83,-w/2,-52-i*44,w,58)
  else tile(166,436,169,83,-w/2,-52-i*44,w,58)
 }
 tile(0,203,140,122,-80,-369,160,122)
 tile(263,524,50,56,-26,-58,52,60)
 tile(367,524,41,44,-17,-128,34,36)
 for(let i=0;i<3;i++)tile(i==1?141:71,524,68,68,60+i*12,-97+32*i,48,48)
 shadow()
 let q=Math.max(0,t-stage.wind),angle=-.24+1.4*(q<1?q*q/2:q-.5)+ring(t,stage.wind-.5,9,3,-.3)
 at(0,-299,angle,1,1,()=>{
 shadow(7,9)
 for(let i=0;i<4;i++)at(0,0,i*PI/2,1,1,()=>{
 tile(0,0,180,199,-131,-136,137,150)
 })
 tile(144,203,114,114,-29,-29,58,58)
 })
 })
}
function frame(t){
 const shake=t>5.57?exp(-9*(t-5.57))*sin(46*(t-5.57)):0
 let z=K(t,[0,1.2],[1.9,1.06],[2.9,.9],[4.4,.95],[5.5,1.0],[6.7,1.04],[8,1.2,'io'],[9.8,1.22]),dx=K(t,[0,330],[1.9,150],[2.9,20],[4.5,40],[5.6,-60],[6.7,-50],[8,-20,'io'],[9.8,-24])+5*sin(.9*t),cy=K(t,[0,-90],[1.9,-40],[2.9,0],[4.6,-6],[5.1,34],[5.65,-14],[6.6,-10],[8,-44,'io'],[9.8,-46])+9*shake,pan=S(0,7.85,t)
 img('home2-sky',0,0,1536,413,-60+dx*.1,-40+cy*.35,1430,475)
 img('sea2-bg',0,399,1500,501,-60+dx*.14,390+cy*.35+ (z-1)*-10,1440,470)
 at(640+dx*.35,400+cy*.5,0,1+(z-1)*.35,1+(z-1)*.35,()=>{
 shadow(6,11,.19)
 img('map-cloud-a',-535+5*t,-330,235,132)
 img('map-cloud-b',-209+5*t,-280,144,91)
 img('map-cloud-a',389+3*t,-298,182,102)
 shadow()
 for(let i=0;i<2;i++)at(-322-21*t+72*i,-176+42*i+9*sin(t*2+i),-.12,1,1+.13*sin(t*5+i),()=>img('prop-gull',-30,-20,66-18*i,51-14*i))
 })
 at(640+dx,400+cy,0,z,z,()=>at(-640,-400,0,1,1,()=>{
 const back=spring(t-stage.back,1.18),hill=spring(t-stage.hill,1.02)
 if(back>.001)at(870,660,0,1,back,()=>{
 c.save();c.beginPath();c.ellipse(90,0,470,345,0,0,tau);c.clip()
 img('home2-back',-530,-640,1220,1100);c.restore()
 })
 for(let i=0;i<3;i++){
  let x=310+317*i+17*sin(t+i)
  oval(x,528+i*48,62,3,'#b9f6dc88');oval(x+24,537+i*48,34,2,'#fff7dc99')
 }
 // Shoreline and meandering path
 at(416+165*S(.52,1,hill),688,0,1,1,()=>{
 c.globalAlpha=1-S(.76,1,hill)
 shadow(6)
 felt('M25 -5 Q31 -60 201 -64 Q309 -96 720 -59 L1200 -48 V154 H270 Q-9 74 25 -5Z','#b76a37')
 shadow(5)
 felt('M25 -21 Q31 -80 201 -84 Q309 -116 720 -79 L1200 -68 V136 H270 Q-9 54 25 -21Z','#f9cb75')
 for(let i=0;i<24;i++){
 let x=110+i*35,y=-30+23*sin(i*2.34)+.11*x
 oval(x+2,y+4,10,6,'#8b503443')
 oval(x,y,10,6,i%3?'#fce3a6':'#fff2d2')
 }
 for(let [x,y,w] of [[225,-31,65],[248,-25,45],[569,-42,93],[620,-42,56],[715,54,72]]){
 img('prop-grass',x-w/2,y-w,w,w)
 }
 })
 if(hill>.001)at(416,688,0,1,hill,()=>{
 shadow(8,13)
 c.save()
 c.clip(new Path2D('M0 -204 Q-4 -330 126 -351 L260 -445 L1110 -445 V240 H58 Q18 65 80 -12 Q16 -39 53 -103 Q14 -134 0 -204Z'))
 at(1045,0,0,-1,1,()=>img('home2-mid',0,350,1536,674,0,-254,1045,458))
 c.restore()
 })
 mill(t)
 let bx=76+269*(1-(1-Math.min(1,t/1.93))**2)+ring(t,1.93,9,3.2,24)+3*sin(3*t)
 let by=597+5*sin(3.5*t)+16*bump(t-4.58,.13)-ring(t,4.72,9,2.6,-22)
 let jump=Math.min(1,Math.max(0,(t-stage.hop)/(stage.land-stage.hop))),flight=4*jump*(1-jump)
 oval(bx,by+75,183,22,'#14495755')
 for(let i=0;i<7;i++){
 let p=(t*1.84+i/7)%1
 oval(bx-142-138*p,by+50-30*sin(PI*p)+6*i,9*(1-p),7*(1-p),'#fffadaaa')
 }
 boat(t,bx,by)
 if(t>=4.92)hull(bx,by,t)
 let x=bx+55+(704-bx-55)*jump,y=by+41+(645-by-41)*jump-215*flight
 if(jump>.45){c.save();c.globalAlpha=S(.45,1,jump);shadow(3,10);oval(x,646,83,13,'#653f2855');c.restore()}
 bix(t,x,y,281+116*S(0,1,jump),flight,jump)
 if(t>5.57&&t<6.15){const q=(t-5.57)/.58;for(let i=0;i<10;i++){const s=i%2?1:-1,o=1-(1-q)**3;oval(x+s*(46+(40+17*i)*o),652-(8+4*(i%5))*o,(15+2*(i%4))*(1-q)*Math.min(1,q*6+.3),(11+2*(i%3))*(1-q)*Math.min(1,q*6+.3),i%3?'#fff0cdee':'#f3d39bee')}}
 if(t<4.92)hull(bx,by,t)
 for(let i=0;i<2;i++){
 let k=15*sin(2*t+i)
 at(-490+k,668+78*i+4*sin(3*t+i),0,1,1,()=>{
 c.clip(new Path2D('M0 0 H802 Q967 3 1030 165 L1030 170 H0Z'))
 img('wave2-'+(1+i),0,0,1030,170)
 })
 }
 if(hill>.001)at(1150,848,0,.89,.89*hill,()=>{
 shadow(5);img('home2-front',960,690,576,334,-238,-334,576,334)
 })
 }))
 if(t<3.9){c.fillStyle='rgba(255,193,102,'+(.1*(1-S(1.9,3.9,t)))+')';c.fillRect(0,0,1280,800)}
}
if(process.argv[2]=='stills'){
 const want=process.argv.slice(3).map(v=>Math.round(v*30));for(let f=0;f<=Math.max(...want);f++){const t=f/30;frame(t);if(!want.includes(f))continue;fs.writeFileSync('/tmp/cut-'+f+'.png',canvas.toBuffer('image/png'))}
}else{
 const ff=spawn('ffmpeg',['-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','1280x800','-r','30','-i','-','-an','-c:v','libx264','-preset','medium','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',process.argv[2]||'island4-open.mp4'],{stdio:['pipe','inherit','inherit']})
 const done=once(ff,'close')
 for(let f=0;f<294;f++){frame(f/30);if(!ff.stdin.write(canvas.data()))await once(ff.stdin,'drain')}
 ff.stdin.end();if((await done)[0])throw Error('encode failed')
}
