'use client';
// First-time practice round + spotlight tutorial (v19.1), played in Daily / Standard mode: 60s clock, 6,000 pts, -100/s, -250 per wrong
// guess, three 💡 hint buttons (5s apart), three clue cards. Constants come from lib/standardRules.ts, the same file Game.tsx uses.
//
// Isolation: never touches geocue:v1:streak, geocue:v1:done:*, geocue:v1:start:*, geocue:v1:run:* or geocue:v1:rush_best. Its ONLY persistence is TUTORIAL_KEY,
// written when the tutorial is skipped or the practice round ends. The country is hardcoded (China), so no real round is consumed.
//
// Flow: Step 1 clue cards -> Step 2 hint buttons -> Step 3 guess box (clock hard-paused for all three: no interval exists, t0 is unset)
//       -> Step 4 spotlight gone, clock starts, player guesses (hints and wrong guesses cost points) -> result -> onExit (menu).
// Cleanup: every timeout, interval, rAF loop and window listener is released on skip, completion and unmount.
import {useEffect,useLayoutEffect,useId,useMemo,useRef,useState} from 'react';
import type {ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {COUNTRIES} from '@/data/countries';
import {resolveExact,norm} from '@/lib/suggest';
import {generatePlate} from '@/lib/licensePlateGenerator';
import {wildcardSeed,rng} from '@/lib/seed';
import {outline} from '@/lib/geo';
import WildcardCard from './WildcardCard';
import {FlipCard,wordSize,STAG,FLIP,card} from './ClueCards';
import GuessInput from './GuessInput';import type {GuessResult} from './GuessInput';
import {DUR,START,DRAIN,PEN,CD,HINTS,fmt} from '@/lib/standardRules';

export const TUTORIAL_KEY='geocue:v1:tutorial_done';
const C=COUNTRIES.find(c=>c.id==='cn')!;
type Stage=1|2|3|'live'|'result';
type Res={solved:boolean;time:number;wrong:number;hints:number;pts:number};
const costOf=(h:number)=>HINTS.slice(0,h).reduce((a,b)=>a+b,0);

const STEPS:{sel:string;title:string;extra?:number;body:ReactNode;next:string}[]=[
 {sel:'[data-tour="clues"]',title:'Three clues, one country',next:'Next →',body:<>
  <p><b className="tracking-widest text-xs">WILDCARD</b> A text riddle that starts niche, gets clearer, then turns obvious (marked “Hint +”). It sharpens at 30s and 15s left, and earlier lines stay on screen.</p>
  <p><b className="tracking-widest text-xs">WORD</b> A word or phrase in a local language. Its script and sound narrow down the region.</p>
  <p><b className="tracking-widest text-xs">PLATE</b> A license plate with codes, flags and crests removed. Its colors, layout and letter patterns point to the country.</p>
  <p className="text-neutral-500 dark:text-neutral-400">Use all three together: each one rules countries out.</p></>},
 {sel:'[data-tour="hints"]',title:'Hints cost points',next:'Next →',body:<>
  <p>Three hint buttons, unlocked in order, with a {CD}s cooldown between them:</p>
  <p>💡 <b>Hint 1</b> (−{HINTS[0].toLocaleString()}) a sentence in the local language.<br/>💡 <b>Hint 2</b> (−{HINTS[1].toLocaleString()}) the country’s outline.<br/>💡 <b>Hint 3</b> (−{HINTS[2].toLocaleString()}) the capital city.</p>
  <p className="text-neutral-500 dark:text-neutral-400">They are locked while the clock is paused. Only use them when you are stuck.</p></>},
 {sel:'[data-tour="guess"]',extra:300,title:'Type your guess',next:'Start the clock ⏱',body:<>
  <p>Suggestions appear as you type, best match first: exact names and codes, then names starting with your text, then other matches. Use <b>↑ ↓</b> to pick a row.</p>
  <p>Press <b>Enter</b> to submit: the exact match if there is one, otherwise the row you chose, otherwise the top suggestion.</p>
  <p className="text-neutral-500 dark:text-neutral-400">A wrong guess costs {PEN} pts. Try typing now; the clock starts when you press the button.</p></>},
];

export default function Tutorial({onExit}:{onExit:()=>void}){
  const [stage,setStage]=useState<Stage|0>(0);              // 0 = cards still flipping in
  const [faceUp,setFaceUp]=useState(false);
  const [now,setNow]=useState(0);const t0=useRef(0);
  const [wrong,setWrong]=useState(0);const wrongRef=useRef(0);
  const [hints,setHints]=useState(0);const hintsRef=useRef(0);const [lastHint,setLastHint]=useState(-1e9);
  const [res,setRes]=useState<Res|null>(null);const done=useRef(false);
  const stageRef=useRef<Stage|0>(0);stageRef.current=stage;
  const exit=useRef(onExit);exit.current=onExit;
  const word=C.words[0];
  const plate=useMemo(()=>generatePlate(C.id,rng(7)).src,[]);
  const seed=useMemo(()=>wildcardSeed(C.id,'tutorial',0),[]);
  const sil=useMemo(()=>outline(C.num),[]);
  const markDone=()=>{try{localStorage.setItem(TUTORIAL_KEY,'1')}catch{}};
  const skip=()=>{markDone();exit.current()};

  // Cards flip in, then Step 1 opens. Both timeouts are released on unmount.
  useEffect(()=>{const a=setTimeout(()=>setFaceUp(true),150),b=setTimeout(()=>setStage(s=>s===0?1:s),150+2*STAG+FLIP+100);return()=>{clearTimeout(a);clearTimeout(b)}},[]);
  // Escape skips until the practice round has ended.
  useEffect(()=>{const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape'&&stageRef.current!=='result'){e.preventDefault();skip()}};window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey)},[]);
  // The clock exists only in 'live'. Steps 1-3 have no interval at all, so the pause is hard.
  useEffect(()=>{if(stage!=='live')return;const i=setInterval(()=>setNow(performance.now()),50);return()=>clearInterval(i)},[stage]);

  const live=stage==='live';
  const elapsed=live?Math.min(DUR,(now-t0.current)/1000):stage==='result'?res!.time:0;
  const remaining=DUR-elapsed;
  useEffect(()=>{if(live&&elapsed>=DUR)finish(false)});

  function begin(){t0.current=performance.now();setNow(t0.current);setStage('live')}
  function next(){if(stage===1)setStage(2);else if(stage===2)setStage(3);else if(stage===3)begin()}
  const scoreAt=(t:number,w:number,h:number)=>Math.max(0,Math.round(START-DRAIN*t-w*PEN-costOf(h)));
  function finish(solved:boolean){
    if(done.current)return;done.current=true;
    const time=solved?Math.min(DUR,(performance.now()-t0.current)/1000):DUR,w=wrongRef.current,h=hintsRef.current;
    setRes({solved,time,wrong:w,hints:h,pts:solved?scoreAt(time,w,h):0});
    setStage('result');markDone()}
  function guess(name:string):GuessResult{
    if(stageRef.current!=='live'||done.current)return'ignored';     // Step 3 lets you type, but Enter only counts once the clock runs
    if(performance.now()-t0.current>=DUR*1000){finish(false);return'ignored'}
    const nm=norm(resolveExact(name)??name);
    if(nm===norm(C.name)||C.aliases.some(a=>norm(a)===nm)){finish(true);return'correct'}
    wrongRef.current+=1;setWrong(wrongRef.current);return'wrong'}
  const cool=Math.max(0,CD-(now-lastHint)/1000);
  function hint(){if(!live||cool>0||hints>=3)return;hintsRef.current=hints+1;setHints(hints+1);setLastHint(performance.now())}

  const score=stage==='result'?res!.pts:scoreAt(elapsed,wrong,hints);
  const step=typeof stage==='number'&&stage>0?STEPS[stage-1]:null;
  const panel=card;

  return <div className="relative z-10 w-full max-w-[1056px] flex flex-col items-center bg-black/35 backdrop-blur-sm border border-white/15 rounded-2xl p-6 shadow-xl">
    <div role="status" aria-live="polite" className="w-full mb-3 flex items-center justify-between gap-3 rounded-xl bg-neutral-900/85 border border-white/20 px-4 py-2 text-sm text-white">
      <span>{live?<>⏱ <b>Step 4:</b> the clock is running. Name the country; points drop {DRAIN} every second, and wrong guesses and hints cost extra.</>:stage==='result'?<>🎓 Practice round finished.</>:<>⏸ <b>Practice round</b> · the clock is paused while we walk through the screen.</>}</span>
      {stage!=='result'&&<button onClick={skip} className="shrink-0 underline underline-offset-2 text-white/90 hover:text-white">Skip tutorial</button>}</div>
    <div className="w-full flex justify-between text-2xl font-bold mb-4 px-5 py-2 rounded-2xl bg-white/90 dark:bg-neutral-900/90 backdrop-blur-md border border-[#E5E5E0] dark:border-neutral-700 text-neutral-900 dark:text-white"><span aria-label="Time left">{fmt(DUR-elapsed)}</span><span>{score.toLocaleString()} pts</span></div>
    <svg width="0" height="0" className="absolute" aria-hidden="true"><filter id="gc-sketch"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3"/></filter></svg>

    <div data-tour="clues" className="flex flex-wrap justify-center gap-5 w-full">
      <FlipCard i={0} up={faceUp}><WildcardCard clues={C.wildcardClues} seed={seed} remaining={remaining} running={live||stage==='result'} className="w-full h-full"/></FlipCard>
      <FlipCard i={1} up={faceUp}><div className="clue-card word-card w-full h-full" role="group" aria-label="Word clue"><div className="wc-head"><span>Word</span></div><div className="word-body"><div dir="auto" className={`w-full font-extrabold leading-tight break-words hyphens-none ${wordSize(word.text)}`}>{word.text}</div></div></div></FlipCard>
      <FlipCard i={2} up={faceUp}><figure className="clue-card plate-card w-full h-full" aria-label="Plate clue"><div className="wc-head"><span>Plate</span></div><img src={plate} alt="License plate or street sign clue" className="w-full h-full object-contain"/></figure></FlipCard></div>
    {hints>0&&<div className="mt-6 flex flex-wrap justify-center items-center gap-5">
      {hints>=1&&<div className={panel+' px-6 py-4 max-w-md text-xl font-semibold text-center'}>{C.hintSentence}</div>}
      {hints>=2&&<div className={panel+' p-4 flex flex-col items-center'}><svg viewBox="0 0 260 260" className="w-56 h-56"><path d={sil} fill="#E5E5E0" stroke="#1E1E1E" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round"/></svg>{C.outlineNote&&<p className="mt-2 text-base font-semibold text-neutral-700 dark:text-neutral-200 text-center">{C.outlineNote}</p>}</div>}
      {hints>=3&&<div className={panel+' px-6 py-4 text-xl font-bold'}>Capital: {C.capital}</div>}</div>}
    <GuessInput dataTour="guess" onSubmit={guess} disabled={stage!==3&&!live} resetKey="practice" className="mt-8"/>
    <div data-tour="hints" className="flex flex-wrap justify-center gap-3 mt-4">{HINTS.map((c,i)=>{const act=i===hints,wait=act&&cool>0;return <button key={i} disabled={!act||wait||!live} onClick={hint} className="relative overflow-hidden px-5 py-2.5 text-sm font-medium rounded-full border-2 border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white shadow-sm disabled:opacity-50 hover:border-neutral-900">{i<hints?`✓ Hint ${i+1}`:`💡 Hint ${i+1} · −${c.toLocaleString()}`}{wait&&<span className="ml-2 text-neutral-500 dark:text-neutral-400">{Math.ceil(cool)}s</span>}{wait&&<span className="absolute bottom-0 left-0 h-1 bg-neutral-900" style={{width:`${(1-cool/CD)*100}%`}}/>}</button>})}</div>

    {step&&<Spotlight sel={step.sel} extra={step.extra} interactive={stage===3} n={stage as number} title={step.title} nextLabel={step.next} onNext={next} onSkip={skip}>{step.body}</Spotlight>}

    {/* Portaled like the spotlight: the frame above has backdrop-filter, which would otherwise become the containing block for this fixed overlay. */}
    {stage==='result'&&res&&createPortal(<div className="fixed inset-0 z-[60] bg-black/40 grid place-items-center p-4"><div role="dialog" aria-modal="true" aria-label="Practice result" className={card+' p-6 w-full max-w-sm max-h-[90vh] !overflow-y-auto text-center space-y-3'}>
      <div className="text-5xl">{C.flag}</div>
      <h2 className="text-2xl font-bold">{res.solved?C.name:`Time's up — it was ${C.name}`}</h2>
      <p className="text-sm text-neutral-500 dark:text-neutral-400">Capital: {C.capital}</p>
      <p className="text-lg font-semibold">{res.pts.toLocaleString()} pts<span className="text-sm font-normal text-neutral-500 dark:text-neutral-400"> · {res.time.toFixed(1)}s · {res.wrong} wrong · {res.hints} hint{res.hints===1?'':'s'}</span></p>
      <p className="text-sm">{res.solved?'Every second, wrong guess and hint costs points, so the faster you are, the more you keep.':'No worries, it is only practice and nothing was saved.'}</p>
      <p className="text-sm text-neutral-500 dark:text-neutral-400">Next: the Daily Challenge, or ⚡ GeoRush for ten quick rounds. Replay this tutorial anytime from the menu.</p>
      <button autoFocus onClick={()=>exit.current()} className="w-full py-3 rounded-xl bg-neutral-900 text-white dark:bg-emerald-600 font-medium">Start playing →</button></div></div>,document.body)}
  </div>}

// Dim layer with a rounded cut-out around the target, plus a tooltip beside it.
//
// Positioning (v19.1 fix): everything is `position: fixed` in viewport coordinates and PORTALED to document.body. Rendered inside the game
// frame, the overlay was resolved against that frame instead of the viewport, because the frame has `backdrop-filter`, and a backdrop-filter
// (like transform or filter) makes an element the containing block of its fixed-position descendants. That offset the cut-out and the tooltip.
// The target's rect comes from getBoundingClientRect() in a layout effect and is re-measured on step change, resize and scroll (any scroller),
// plus every frame while mounted (smooth scrolling, the card flip and hint cards all move it); setState only fires when the numbers change.
// The dim layer is an SVG mask (hole = target + padding). `interactive` leaves the hole click-through (Step 3: the guess box must be typeable);
// `extra` stretches the hole downward to include the suggestion dropdown. The tooltip is clamped inside the viewport and flips above/below.
const MARGIN=12,PAD=10;
function Spotlight({sel,extra=0,interactive,n,title,nextLabel,onNext,onSkip,children}:{sel:string;extra?:number;interactive:boolean;n:number;title:string;nextLabel:string;onNext:()=>void;onSkip:()=>void;children:ReactNode}){
  const [box,setBox]=useState<{x:number;y:number;w:number;h:number}|null>(null);const [tipH,setTipH]=useState(260);const [vp,setVp]=useState({w:1024,h:768});
  const tip=useRef<HTMLDivElement>(null),nextBtn=useRef<HTMLButtonElement>(null),maskId=useId().replace(/:/g,'');
  useLayoutEffect(()=>{
    const el=document.querySelector(sel) as HTMLElement|null;if(!el)return;
    el.scrollIntoView({block:'center',behavior:'smooth'});
    let raf=0,last='';
    const measure=()=>{const r=el.getBoundingClientRect(),vw=window.innerWidth,vh=window.innerHeight;
      const x=Math.max(6,r.left-PAD),y=Math.max(6,r.top-PAD),x2=Math.min(vw-6,r.right+PAD),y2=Math.min(vh-6,r.bottom+PAD+extra);
      const b={x,y,w:Math.max(0,x2-x),h:Math.max(0,y2-y)},th=tip.current?.offsetHeight??0;
      const key=[b.x,b.y,b.w,b.h,th,vw,vh].map(Math.round).join();
      if(key!==last){last=key;setBox(b);setVp({w:vw,h:vh});if(th)setTipH(th)}};
    const loop=()=>{measure();raf=requestAnimationFrame(loop)};
    measure();loop();
    window.addEventListener('resize',measure);window.addEventListener('scroll',measure,true);
    return()=>{cancelAnimationFrame(raf);window.removeEventListener('resize',measure);window.removeEventListener('scroll',measure,true)}},[sel,extra]);
  useEffect(()=>{if(!interactive)nextBtn.current?.focus()},[interactive]);

  const W=Math.min(400,vp.w-2*MARGIN),maxH=vp.h-2*MARGIN,H=Math.min(tipH,maxH);
  let left=MARGIN,top=vp.h-H-MARGIN;
  if(box){
    left=Math.min(Math.max(MARGIN,box.x+box.w/2-W/2),vp.w-W-MARGIN);
    const above=box.y-H-MARGIN,below=box.y+box.h+MARGIN,fitsAbove=above>=MARGIN,fitsBelow=below+H<=vp.h-MARGIN,preferBelow=box.y+box.h/2<vp.h/2;
    top=preferBelow?(fitsBelow?below:fitsAbove?above:top):(fitsAbove?above:fitsBelow?below:top);
    top=Math.min(Math.max(MARGIN,top),vp.h-H-MARGIN)}                 // final clamp: never cut off at the top or bottom edge
  const block='fixed z-[60]';
  if(typeof document==='undefined')return null;
  return createPortal(<>
    {box?<>
      {interactive?<>{/* four blockers around the hole, so the hole itself stays clickable */}
        <div className={block} style={{left:0,top:0,right:0,height:box.y}}/><div className={block} style={{left:0,top:box.y+box.h,right:0,bottom:0}}/>
        <div className={block} style={{left:0,top:box.y,width:box.x,height:box.h}}/><div className={block} style={{left:box.x+box.w,top:box.y,right:0,height:box.h}}/></>
        :<div className={block+' inset-0'}/>}
      <svg aria-hidden="true" data-spotlight className={block+' inset-0 w-full h-full pointer-events-none'}>
        <defs><mask id={maskId}><rect width="100%" height="100%" fill="#fff"/><rect data-hole x={box.x} y={box.y} width={box.w} height={box.h} rx="16" fill="#000"/></mask></defs>
        <rect width="100%" height="100%" fill="rgba(0,0,0,.62)" mask={`url(#${maskId})`}/>
        <rect x={box.x} y={box.y} width={box.w} height={box.h} rx="16" fill="none" stroke="#fbbf24" strokeWidth="3"/></svg></>
      :<div className={block+' inset-0 bg-black/60'}/>}
    <div ref={tip} role="dialog" aria-modal="true" aria-labelledby="gc-tour-title" className={card+' fixed z-[61] p-4 space-y-2 text-sm'} style={{left,top,width:W,maxHeight:maxH,overflowY:'auto'}}>
      <div className="flex items-center justify-between"><span className="text-xs font-bold tracking-widest uppercase text-amber-600 dark:text-amber-400">Step {n} of 4</span><span className="flex gap-1" aria-hidden="true">{[1,2,3,4].map(i=><i key={i} className={`w-2 h-2 rounded-full ${i<=n?'bg-amber-500':'bg-neutral-300 dark:bg-neutral-600'}`}/>)}</span></div>
      <h2 id="gc-tour-title" className="text-lg font-bold">{title}</h2>
      <div className="space-y-2 leading-snug">{children}</div>
      <div className="flex items-center justify-between pt-1"><button onClick={onSkip} className="underline underline-offset-2 text-neutral-500 dark:text-neutral-400">Skip tutorial</button>
        <button ref={nextBtn} onClick={onNext} className="px-4 py-2 rounded-xl bg-neutral-900 text-white dark:bg-emerald-600 font-medium">{nextLabel}</button></div></div></>,document.body)}
