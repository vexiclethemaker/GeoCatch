'use client';
import {useEffect,useRef,useState} from 'react';
import {geoOrthographic,geoPath,geoGraticule10} from 'd3-geo';
import {land,countries,byNum,centroid} from '@/lib/geo';
const TILT=-23.5,grat=geoGraticule10(),FC:any={type:'FeatureCollection',features:countries};
export default function HeroGlobe({num,dark}:{num?:string;dark:boolean}){
const [r,setR]=useState<[number,number]>([0,-15]);
const s=useRef({l:0,p:-15,vl:0,vp:0,drag:false,rel:-1e9,x:0,y:0,t:0,z:1,px:0,py:0,tz:1,tx:0,ty:0,pan:false});const el=useRef<SVGSVGElement>(null);const [v,setV]=useState([1,0,0]);
const clamp=()=>{const o=s.current,m=135*(o.tz-1);o.tx=Math.max(-m,Math.min(m,o.tx));o.ty=Math.max(-m,Math.min(m,o.ty))};
useEffect(()=>{const n=el.current!;const wheel=(e:WheelEvent)=>{e.preventDefault();const o=s.current,z=Math.max(1,Math.min(4,o.tz*Math.exp(-e.deltaY*(e.deltaMode?.05:.0015))));o.tx*=z/o.tz;o.ty*=z/o.tz;o.tz=z;o.vl=o.vp=0;o.rel=performance.now();clamp()};n.addEventListener('wheel',wheel,{passive:false});return()=>n.removeEventListener('wheel',wheel)},[]);
const nr=useRef(num);nr.current=num;
useEffect(()=>{let id=0,last=performance.now();const tick=(t:number)=>{const dt=Math.min(64,t-last);last=t;const o=s.current;
if(!o.drag){o.l+=o.vl*dt;o.p=Math.max(-80,Math.min(80,o.p+o.vp*dt));const f=Math.exp(-dt/350);o.vl*=f;o.vp*=f;
if(o.tz<1.01&&t-o.rel>1500){const k=Math.min(1,dt/450),n=nr.current;if(n){const [cx,cy]=centroid(n);o.l+=(((-cx-o.l+540)%360)-180)*k;o.p+=(-cy-o.p)*k}else{o.l+=dt*.01;o.p+=(-15-o.p)*Math.min(1,dt/1500)}}}
const q=1-Math.exp(-dt/110);o.z+=(o.tz-o.z)*q;o.px+=(o.tx-o.px)*q;o.py+=(o.ty-o.py)*q;setV([o.z,o.px,o.py]);setR([o.l,o.p]);id=requestAnimationFrame(tick)};id=requestAnimationFrame(tick);return()=>cancelAnimationFrame(id)},[]);
const proj=geoOrthographic().scale(135*v[0]).translate([150+v[1],150+v[2]]).rotate([r[0],r[1],TILT]).clipAngle(90),path=geoPath(proj),f=num?byNum(num):null;
const ink=dark?'#94A3B8':'#1E293B';
// Microstates are only a few pixels across on the globe (Andorra is ~1px), so the shape alone is invisible. Below 18px we also pulse a ring around it.
const bb=f?path.bounds(f):null,sz=bb&&isFinite(bb[0][0])?Math.max(bb[1][0]-bb[0][0],bb[1][1]-bb[0][1]):-1,small=sz>=0&&sz<18,mx=bb?(bb[0][0]+bb[1][0])/2:0,my=bb?(bb[0][1]+bb[1][1])/2:0;
return <svg ref={el} onContextMenu={e=>e.preventDefault()} viewBox="0 0 300 300" className="w-[280px] h-[280px] max-w-full mx-auto cursor-grab active:cursor-grabbing select-none" style={{touchAction:'none'}}
onPointerDown={e=>{if(e.button!==0&&e.button!==2)return;s.current.pan=e.button===2;e.currentTarget.setPointerCapture(e.pointerId);const o=s.current;o.drag=true;o.x=e.clientX;o.y=e.clientY;o.t=performance.now();o.vl=o.vp=0}}
onPointerMove={e=>{const o=s.current;if(!o.drag)return;const n=performance.now(),dt=Math.max(1,n-o.t),dx=(e.clientX-o.x)*.5,dy=(e.clientY-o.y)*.5;if(!dx&&!dy)return;if(o.pan){const k=600/e.currentTarget.getBoundingClientRect().width;o.tx+=dx*k;o.ty+=dy*k;clamp();o.x=e.clientX;o.y=e.clientY;return}o.tz=1;o.tx=o.ty=0;o.l+=dx;o.p=Math.max(-80,Math.min(80,o.p-dy));o.vl=.6*o.vl+.4*dx/dt;o.vp=.6*o.vp-.4*dy/dt;o.x=e.clientX;o.y=e.clientY;o.t=n}}
onPointerUp={()=>{const o=s.current;o.drag=false;o.rel=performance.now()}} onPointerCancel={()=>{const o=s.current;o.drag=false;o.rel=performance.now()}}>
<clipPath id="gc"><circle cx="150" cy="150" r="149"/></clipPath><g clipPath="url(#gc)">
<path d={path({type:'Sphere'} as any)||''} fill={dark?'#0f172a':'#FFFFFF'} stroke={ink} strokeWidth="1.5"/>
<path d={path(grat)||''} fill="none" stroke={ink} strokeOpacity=".1" strokeWidth=".5"/>
<path d={path(FC)||''} fill="none" stroke={ink} strokeOpacity=".55" strokeWidth=".5" strokeLinejoin="round"/>
<path d={path(land)||''} fill={ink} fillOpacity=".12" stroke={ink} strokeWidth="1.2" strokeLinejoin="round"/>
{f&&<path d={path(f)||''} className="glow" stroke="#065f46" strokeWidth={small?2:1.2}/>}{small&&<circle cx={mx} cy={my} r={Math.max(9,sz/2+6)} className="glow-ring"/>}</g></svg>}
