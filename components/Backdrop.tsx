'use client';
import {storageKey} from '@/lib/launch';
import {useEffect,useRef} from 'react';
export type Season='winter'|'spring'|'summer'|'autumn';
const W=480,H=270,GY=180;
const hh=(n:number)=>{const x=Math.sin(n*127.1)*43758.5453;return x-Math.floor(x)};
const noise=(x:number)=>{const i=Math.floor(x),f=x-i;return hh(i)*(1-f)+hh(i+1)*f};
const P={
winter:{sky:['#7fa6d6','#dcebf7'],ground:['#e9f1f8','#d2e0ee','#ffffff'],hill:['#8fa6bd','#6d869f'],leaf:[['#1f4a44','#2f6658','#4a8272']],water:['#8cc4e4','#b5def2','#e4f6ff'],berry:'#d8323c',snow:92},
spring:{sky:['#4fa9ea','#cdeefb'],ground:['#79c450','#5fac45','#a4dc68'],hill:['#4f9a68','#35785a'],leaf:[['#1d5c3a','#2f8446','#63b84e']],water:['#2384c9','#46aae4','#a8e4fa'],berry:'#3b5bd6',snow:44},
summer:{sky:['#2f94e8','#bde7ff'],ground:['#5cb03c','#438f34','#88cc48'],hill:['#3d8a50','#276844'],leaf:[['#154a30','#22703a','#4aa044']],water:['#1673c4','#2f9be4','#9adcfa'],berry:'#e23b4e',snow:20},
autumn:{sky:['#5f9fd6','#f5e3c4'],ground:['#b99a45','#9b7c36','#d8b858'],hill:['#97743f','#73562f'],leaf:[['#8a3d14','#c96a1c','#f0992c'],['#6e1f22','#a8342a','#d85a34'],['#96700f','#cc9a18','#f0c83a'],['#1f4a34','#2f6640','#4a844a']],water:['#2b7cb4','#4c9ccb','#b4def0'],berry:'#f08a1a',snow:36}};
const tint=(h:string,dark:boolean)=>{if(!dark)return h;const n=parseInt(h.slice(1),16);return `rgb(${(n>>16&255)*.32|0},${(n>>8&255)*.37|0},${(n&255)*.55|0})`};
const riverX=(y:number)=>{const k=y-GY;return 292+Math.sin(k*.07)*28-k*.4};
const riverW=(y:number)=>3+(y-GY)*.3;
function build(s:Season,dark:boolean,lit:boolean){
const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d')!,p=P[s],winter=s==='winter';
const R=(x:number,y:number,w:number,h:number,col:string,raw=false)=>{g.fillStyle=raw?col:tint(col,dark);g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))};
const disc=(x:number,y:number,r:number,col:string)=>{for(let j=-r;j<=r;j++){const w=Math.round(Math.sqrt(r*r-j*j));R(x-w,y+j,w*2+1,1,col)}};
const sky=g.createLinearGradient(0,0,0,GY);sky.addColorStop(0,dark?'#090d22':p.sky[0]);sky.addColorStop(1,dark?'#243361':p.sky[1]);g.fillStyle=sky;g.fillRect(0,0,W,GY);
if(dark){for(let i=0;i<140;i++)R(hh(i)*W,hh(i+50)*120,1,1,'#ffffff',true);g.fillStyle='#f5f1d0';for(let j=-11;j<=11;j++){const w=Math.sqrt(121-j*j)|0;g.fillRect(400-w,42+j,w*2,1)}}
// Jagged peaks: lit left face, slate-purple right face, gullies and ragged snowcaps
const peak=(cx:number,top:number,l:number,r:number,seed:number)=>{for(let x=cx-l;x<=cx+r;x++){
const d=x<cx?(cx-x)/l:(x-cx)/r;
const y0=Math.round(top+d*(GY-top)+(noise(x/11+seed)-.5)*22*Math.min(1,d*4)+(noise(x/4+seed)-.5)*6);
for(let y=y0;y<GY;y++){const k=y-top,shade=x>cx+k*.22+(noise(y/9+seed)-.5)*18;
const streak=noise((x+(shade?-1:1)*k*.75)/8+seed*3);
const green=!winter&&y>top+(GY-top)*.55+streak*24;
let col=shade?(streak>.6?'#47557f':streak<.3?'#7a6f9c':'#5b668f'):(streak>.62?'#b7b3b8':streak<.3?'#77788c':'#96949f');
if(green)col=s==='autumn'?(shade?'#6d5a50':streak>.55?'#c09a50':'#9c7c42'):(shade?'#2f6668':streak>.55?'#7cbc58':'#4f9a50');
if(k<p.snow*(.35+streak*1.1)&&(winter||s!=='summer'||streak>.45))col=shade?(streak>.55?'#8ba4cf':'#aec3e4'):(streak>.55?'#ffffff':'#e4eefb');
R(x,y,1,1,col)}
R(x,y0,1,1,x<cx?'#d5dcea':'#3d466b')}};
peak(248,96,100,96,9);peak(118,58,150,140,2);peak(362,42,150,160,5);
// Layered foothills with a fringe of distant trees
[[154,0],[168,1]].forEach(([base,n])=>{for(let x=0;x<W;x++){const y=base+(noise(x/46+n*7)-.5)*26+(noise(x/9+n)-.5)*5;R(x,y,1,GY-y+2,p.hill[n]);if(x%4===0){const t=3+hh(x+n)*5;for(let j=0;j<t;j++)R(x-j/3,y-t+j,1+j*2/3,1,p.hill[n])}}});
R(0,GY,W,H-GY,p.ground[0]);
for(let i=0;i<1600;i++){const x=hh(i)*W,y=GY+hh(i+400)*(H-GY);R(x,y,2+hh(i+2)*3,1,p.ground[1+(i%2)])}
// River with banks and layered depth
for(let y=GY;y<H;y++){const x=riverX(y),w=riverW(y),j=noise(y/5)*3;
R(x-w-4-j,y,w*2+8+j*2,1,winter?'#ffffff':'#8a6a44');R(x-w-1,y,w*2+2,1,winter?'#7d9cba':'#4f4a38');
R(x-w,y,w*2,1,p.water[0]);R(x-w*.65,y,w*1.3,1,p.water[1]);
if(winter&&hh(y)>.7)R(x-w*.8+hh(y+1)*w,y,w*.5,1,p.water[2])}
const pine=(x:number,y:number,h:number,i:number)=>{const [dk,md,lt]=p.leaf[i%p.leaf.length],tw=Math.max(2,h/14);
R(x-tw,y-h*.2,tw*2,h*.2,'#5b3a22');R(x,y-h*.2,tw,h*.2,'#3b2416');
for(let t=0;t<5;t++){const th=h*.27,ty=y-h+t*h*.155,max=h*(.09+t*.045);
for(let r=0;r<th;r++){const w=Math.max(1,max*r/th+(hh(i+t*31+r)-.5)*3);
R(x-w,ty+r,w,1,md);R(x,ty+r,w,1,dk);
if(r%3===0){R(x-w,ty+r,w*.55,1,lt);R(x+w*.4,ty+r,w*.3,1,md)}
if(winter&&(r<3||r>th-3)){R(x-w,ty+r,w*.8,1,'#f4f9ff');R(x+w*.3,ty+r,w*.5,1,'#c3d6ec')}}
R(x-max*.7,ty+th,max*1.4,1,dk)}};
const bush=(x:number,y:number,r:number,i:number)=>{const [dk,md,lt]=p.leaf[i%p.leaf.length];
[[-r,0,r*.8],[r,0,r*.8],[0,-r*.45,r]].forEach(([a,b,q])=>{const n=Math.round(q);disc(x+a,y+b,n+1,'#1c2a22');disc(x+a,y+b,n,dk);disc(x+a-1,y+b-1,n-2,md);disc(x+a-2,y+b-3,Math.max(1,n-5),winter?'#f4f9ff':lt)});
if(i%2===0)for(let k=0;k<9;k++){const bx=x+(hh(i+k)-.5)*r*3,by=y-r*.6+hh(i+k+40)*r;R(bx,by,2,2,p.berry);R(bx,by,1,1,'#ffffff')}};
const cabin=()=>{const O='#241308',X=104,T=200,B=234,L=66,Rt=142;
g.fillStyle='rgba(0,0,0,.25)';g.fillRect(L-8,B,Rt-L+20,4);
R(120,160,14,30,O);R(122,162,10,28,'#9a5a48');for(let y=165;y<190;y+=4){R(122,y,10,1,'#5e342c');R(124+(y%8?4:0),y-3,1,3,'#5e342c')}R(118,158,18,5,O);R(120,159,14,3,'#8d8d94');
R(L-2,T,Rt-L+4,B-T+1,O);
for(let y=T;y<B;y+=6){R(L,y,Rt-L,2,'#d98a3d');R(L,y+2,Rt-L,2,'#b86a2a');R(L,y+4,Rt-L,2,'#7c4218');
for(const x of [L-5,Rt-2]){R(x,y,7,6,O);R(x+1,y+1,5,4,'#e2a760');R(x+2,y+2,3,2,'#8a5326')}}
for(let r=0;r<36;r++){const y=T-34+r,w=5+r*1.25;R(X-w-2,y,w*2+4,1,O);R(X-w,y,w,1,r%5===4?'#8a3f18':'#d2701f');R(X,y,w,1,r%5===4?'#6e3014':'#ac531a');
for(let x=X-w+((r/5|0)%2)*4+2;x<X+w;x+=8)R(x,y,1,1,'#7a3512');
R(X-w,y,3,1,winter?'#ffffff':'#f0a04a')}
R(X-6,T-36,12,3,O);R(X-48,T+2,96,3,O);R(X-48,T,96,2,winter?'#ffffff':'#e8953c');
const pane=(x:number,y:number,w:number,h:number)=>{R(x-3,y-3,w+6,h+6,O);R(x-2,y-2,w+4,h+4,'#8a4a1e');R(x,y,w,h,lit?'#ffd93d':'#1b2745',true);R(x,y,w,h/3,lit?'#fff3a0':'#3a4a74',true);R(x+w/2-1,y,2,h,'#6b3512');R(x,y+h/2-1,w,2,'#6b3512');R(x-4,y+h+3,w+8,2,winter?'#ffffff':'#6b3512')};
for(let r=0;r<10;r++){R(X-r*1.4-3,172+r,r*2.8+6,1,O);R(X-r*1.4,173+r,r*2.8,1,winter&&r<3?'#ffffff':'#c4651d')}
R(X-12,182,24,14,O);R(X-11,182,22,13,'#b86a2a');pane(X-5,184,10,8);
pane(76,210,18,13);
R(108,207,20,27,O);R(110,209,16,25,'#8c4c1f');for(let x=114;x<126;x+=4)R(x,209,1,25,'#5e3012');R(121,221,2,3,'#ffd93d',true);R(105,B,26,3,'#8d8d94');
if(winter){R(118,155,18,4,'#ffffff');R(L-6,B-1,Rt-L+12,4,'#ffffff')}};
const trees=[[16,214,62],[40,200,46],[58,206,54],[156,204,52],[176,194,36],[204,188,26],[228,186,20],[338,190,30],[362,200,48],[396,192,34],[420,214,66],[452,204,54],[476,232,80],[22,262,88],[388,240,58],[184,224,44]];
const bushes=[[50,234,9],[152,236,8],[198,200,5],[222,244,8],[343,222,7],[368,258,11],[432,250,9],[90,258,10],[130,250,6],[176,262,9],[318,194,4],[462,264,10]];
const items:[number,()=>void][]=[[B0,cabin],...trees.map(([x,y,h],i):[number,()=>void]=>[y,()=>pine(x,y,h,i)]),...bushes.map(([x,y,r],i):[number,()=>void]=>[y,()=>bush(x,y,r,i)])];
items.sort((a,b)=>a[0]-b[0]).forEach(([,f])=>f());
for(let i=0;i<220;i++){const x=hh(i+7)*W,y=GY+6+hh(i+8)*82;if(Math.abs(x-riverX(y))>riverW(y)+8&&(x<58||x>150||y>240)){R(x,y-2,1,3,p.ground[1]);if(s==='spring')R(x-1,y-3,2,2,i%2?'#ff8fb8':'#ffffff')}}
return c}
const B0=234;
export default function Backdrop({season,dark}:{season:Season;dark:boolean}){
const ref=useRef<HTMLCanvasElement>(null);
useEffect(()=>{const g=ref.current!.getContext('2d')!,winter=season==='winter';
const still=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const n=winter?160:season==='spring'?60:season==='autumn'?50:0;
const ps=Array.from({length:n},(_,i)=>({x:hh(i)*W,y:hh(i+99)*H,v:.3+hh(i+7)*.5,ph:hh(i+3)*6}));
const F=(x:number,y:number,w:number,h:number,col:string)=>{g.fillStyle=col;g.fillRect(x|0,y|0,w,h)};
let lit=true;try{lit=localStorage.getItem(storageKey('lights'))!=='off'}catch{}
let scene=build(season,dark,lit);
// one visitor at a time: each leg is [x0,y0,x1,y1,ms]; a leg that stays put is perching
let legs:number[][]=[],t1=0,wait=performance.now()+4000;
const wildlife=(t:number)=>{if(!legs.length){if(t<wait)return;const dir=Math.random()<.5?1:-1,a=dir>0?-14:W+14,b=W-a,y=24+Math.random()*60;
if(Math.random()<.45){const chim=dark&&Math.random()<.5,px=chim?127:104,py=chim?150:159;legs=[[a,y,px,py,4500],[px,py,px,py,6000],[px,py,b,y,5500]]}else legs=[[a,y,b,y+20,dark?12000:9000]];t1=t}
const [x0,y0,x1,y1,d]=legs[0],k=Math.min(1,(t-t1)/d),sit=x0===x1,e=k*k*(3-2*k);
const x=x0+(x1-x0)*e,y=y0+(y1-y0)*e+(sit?0:Math.sin(k*Math.PI)*10),up=Math.sin(t/(dark?220:90))>0,dir=x1<x0?-1:1;
if(dark){const c='#8d7a68';F(x-3,y-3,7,8,c);F(x-3,y-5,2,2,c);F(x+2,y-5,2,2,c);F(x-1,y+1,3,3,'#c9b8a0');
if(!sit){F(x-10,y+(up?-4:1),7,2,c);F(x+4,y+(up?-4:1),7,2,c)}
g.shadowColor='#ffd93d';g.shadowBlur=6;if(!sit||t%3200>160){F(x-2,y-2,2,2,'#ffe866');F(x+1,y-2,2,2,'#ffe866')}g.shadowBlur=0}
else{const c='#2b2f45';F(x-3,y,7,3,c);F(x+dir*4-1,y-2,3,3,c);F(x+dir*6,y-1,2,1,'#f0a020');F(x-dir*5,y-1,2,2,c);
if(sit){F(x-1,y+3,1,2,'#f0a020');F(x+2,y+3,1,2,'#f0a020')}else F(x-1,y+(up?-4:3),3,4,c)}
if(k>=1){legs.shift();t1=t;if(!legs.length)wait=t+10000+Math.random()*15000}};
const draw=()=>{g.drawImage(scene,0,0)};
// the UI sits above the canvas, so listen on window and ignore anything over UI
const hit=(e:MouseEvent)=>{const n=e.target as HTMLElement;if(!n.matches('html,body,main,canvas'))return false;const cv=ref.current!,cw=cv.clientWidth,ch=cv.clientHeight,k=Math.max(cw/W,ch/H),x=(e.clientX-(cw-W*k)*(window.innerWidth<640?.18:.5))/k,y=(e.clientY-(ch-H*k))/k;return x>=60&&x<=147&&y>=154&&y<=238};
const move=(e:MouseEvent)=>{document.body.style.cursor=hit(e)?'pointer':''};
const click=(e:MouseEvent)=>{if(!hit(e))return;lit=!lit;try{localStorage.setItem(storageKey('lights'),lit?'on':'off')}catch{}scene=build(season,dark,lit);if(still)draw()};
window.addEventListener('mousemove',move);window.addEventListener('click',click);
let id=0,last=performance.now();
const tick=(t:number)=>{const dt=Math.max(0,Math.min(50,t-last))/16.7;last=t;draw();
for(let i=0;i<6;i++){const x=((t/260+i*97)%(W+80))-50,y=16+hh(i+20)*62,col=dark?'rgba(80,95,140,.55)':'#ffffff',sh=dark?'rgba(55,68,108,.55)':'#cbe2f6';
F(x+10,y-7,16,4,col);F(x+5,y-3,32,4,col);F(x,y+1,48,4,col);F(x+4,y+5,38,3,sh);F(x+22,y-5,10,2,col)}
if(season!=='winter')for(let i=0;i<34;i++){const y=GY+4+hh(i+60)*84,w=riverW(y),x=riverX(y+0)+(hh(i+61)-.5)*w*1.4;
if(Math.sin(t/450+i*2)>0)F(x+Math.sin(t/600+i)*2,y,2+(w/8|0),1,dark?'#7f95d0':P[season].water[2])}
else for(let i=0;i<10;i++){const y=GY+8+hh(i+60)*80;if(Math.sin(t/300+i*5)>.9){const x=riverX(y)+(hh(i)-.5)*riverW(y);F(x-1,y,3,1,'#fff');F(x,y-1,1,3,'#fff')}}
for(let i=0;i<7;i++){const k=((t/110+i*14)%98)/98,r=3+(k*6|0);F(125+Math.sin(k*5+i)*4+k*16,156-k*56,r,r,`rgba(232,232,238,${.75*(1-k)})`)}
ps.forEach(q=>{q.y+=q.v*dt;q.x+=(Math.sin(t/700+q.ph)*.4+(winter?0:.3))*dt;if(q.y>H){q.y=-2;q.x=hh(t+q.ph)*W}if(q.x>W)q.x=0;
F(q.x,q.y,winter&&q.v<.55?1:2,winter&&q.v>.55?2:1,winter?'#fff':season==='spring'?(q.ph>3?'#ffc0d8':'#fff'):(q.ph>3?'#e8621a':'#e0a812'))});
if(!still){wildlife(t);id=requestAnimationFrame(tick)}};
tick(last);return()=>{cancelAnimationFrame(id);window.removeEventListener('mousemove',move);window.removeEventListener('click',click);document.body.style.cursor=''}},[season,dark]);
return <canvas ref={ref} width={W} height={H} aria-hidden className="fixed inset-0 w-full h-full object-cover object-[18%_100%] sm:object-bottom -z-10" style={{imageRendering:'pixelated'}}/>}
