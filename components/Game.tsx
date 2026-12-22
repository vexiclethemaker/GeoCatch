'use client';
import {storageKey,LAUNCH_DATE} from '@/lib/launch';
import {useEffect,useMemo,useRef,useState} from 'react';
import {COUNTRIES,Country} from '@/data/countries'; import {resolveExact,norm} from '@/lib/suggest';
import WildcardCard from './WildcardCard';
import GeoRush from './GeoRush';import Tutorial,{TUTORIAL_KEY} from './Tutorial';import GuessInput from './GuessInput';import type {GuessResult} from './GuessInput';
import OutlineShape from './OutlineShape';
import {FlipCard,wordSize,STAG,FLIP} from './ClueCards';
import HeroGlobe from './HeroGlobe';import type {Season} from './Backdrop';import {outline} from '@/lib/geo';import {startAmbient,setVolume} from '@/lib/ambientAudio';
import {generatePlate} from '@/lib/licensePlateGenerator';
import {utcDate,hash,rng,dayNumber,lev,wildcardSeed,pickVariant} from '@/lib/seed';
import {DUR,START,DRAIN,PEN,CD,HINTS,fmt} from '@/lib/standardRules';
import {resultNote,type DailyResult} from '@/lib/dailyResult';
const KOFI='https://ko-fi.com/vexthemaker';
// Card reveal: stagger between cards, flip duration, and the longest we wait for assets before flipping anyway.
const SAFE=2800;
const DEV=process.env.NODE_ENV==='development';
// Random runs avoid repeating the previous word (and wildcard variant) for a country.
const prev:Record<string,unknown>={};
const lastVariant:Record<string,number>={};
// Session counter used as the roundIndex for non-daily rounds (daily uses the puzzle number, so it stays reproducible).
let roundSeq=0;
type Mode='daily'|'unlimited'|'test';
function make(c:Country,r:()=>number,fresh:boolean,mode:Mode,roundIndex:number){const p=<T,>(k:string,a:T[])=>{const pool=fresh&&a.length>1?a.filter((_,i)=>i!==prev[k]):a;const x=pool[Math.floor(r()*pool.length)];if(fresh)prev[k]=a.indexOf(x);return x};
const word=p(c.id+'w',c.words),plate=generatePlate(c.id,r);
// Wildcard seed = hash(countryId + mode + roundIndex); the card picks its variant from it (avoiding the last one shown in non-daily modes).
const seed=wildcardSeed(c.id,mode,roundIndex),avoid=fresh?lastVariant[c.id]:undefined;if(fresh)lastVariant[c.id]=pickVariant(seed,c.wildcardClues.length,avoid);
return{c,word,sign:plate.src,signNote:plate.note,signHidden:plate.hidden,seed,avoid}}
type Round=ReturnType<typeof make>;
// Keep the v33.1 daily seed salt for reproducibility; it is not display branding.
function pick(m:Mode){const daily=m==='daily';const r=daily?rng(hash('geocatch-'+utcDate())):Math.random;return make(COUNTRIES[Math.floor(r()*COUNTRIES.length)],r,!daily,m,daily?dayNumber():++roundSeq)}
// Test Run walks a chosen slice of the active pool: one batch of 10 countries (in file order) or all of them.
const ALL=COUNTRIES.map(c=>c.id),BATCH=10;
const BATCHES=Array.from({length:Math.ceil(ALL.length/BATCH)},(_,i)=>{const ids=ALL.slice(i*BATCH,(i+1)*BATCH),nm=(id:string)=>COUNTRIES.find(c=>c.id===id)!.name;
  return {label:`Batch ${i+1} (${i*BATCH+1}–${i*BATCH+ids.length})`,sub:`${nm(ids[0])} → ${nm(ids[ids.length-1])}`,ids}});
const ago=(n:number)=>new Date(Date.now()-n*864e5).toISOString().slice(0,10);
function readStreak(){try{const s=JSON.parse(localStorage.getItem(storageKey('streak'))||'null');return s&&(s.last===utcDate()||s.last===ago(1))?s.n as number:0}catch{return 0}}
function bumpStreak(){try{const s=JSON.parse(localStorage.getItem(storageKey('streak'))||'null'),t=utcDate();if(s&&s.last===t)return s.n as number;const n=s&&s.last===ago(1)?s.n+1:1;localStorage.setItem(storageKey('streak'),JSON.stringify({last:t,n}));return n as number}catch{return 0}}
// Daily run is stored per UTC date so leaving or refreshing can't reset the clock, hints or penalties
const startKey=(d:string)=>storageKey('start:')+d,runKey=(d:string)=>storageKey('run:')+d;
function readRun(d:string){try{return JSON.parse(localStorage.getItem(runKey(d))||'null')||{}}catch{return {}}}
type Props={season:Season;setSeason:(s:Season)=>void;dark:boolean;setDark:(d:boolean)=>void};
export default function Game({season,setSeason,dark,setDark}:Props){
const [phase,setPhase]=useState<'menu'|'play'|'done'|'rush'|'tutorial'>('menu');
const [mode,setMode]=useState<'daily'|'unlimited'|'test'>('daily');const [ti,setTi]=useState(0);
const [round,setRound]=useState<Round>();
const [t0,setT0]=useState(0);const [now,setNow]=useState(0);
const [wrong,setWrong]=useState(0);const [hints,setHints]=useState(0);const [lastHint,setLastHint]=useState(0);
const [zoom,setZoom]=useState('');
const [pay,setPay]=useState(false);const [tut,setTut]=useState(false);const [streak,setStreak]=useState(0);const [won,setWon]=useState(false);const [locked,setLocked]=useState<string|null>(null);const [msg,setMsg]=useState('');
const [testSel,setTestSel]=useState(false);const [pool,setPool]=useState<string[]>(ALL);const poolRef=useRef<string[]>(ALL);poolRef.current=pool;const firstBatch=useRef<HTMLButtonElement>(null);
const [mounted,setMounted]=useState(false);const [menuDate,setMenuDate]=useState(LAUNCH_DATE);const [rid,setRid]=useState(0);const [faceUp,setFaceUp]=useState(false);const [running,setRunning]=useState(false);const [base,setBase]=useState(0);
useEffect(()=>{setMounted(true);setMenuDate(utcDate());setLocked(localStorage.getItem(storageKey('done:')+utcDate()));setStreak(readStreak());if(!localStorage.getItem(TUTORIAL_KEY))setPhase('tutorial');},[]);
// A menu left open across midnight must show the new puzzle and its own lock.
useEffect(()=>{if(phase!=='menu')return;let last=utcDate();
const refresh=()=>{const d=utcDate();if(d===last)return;last=d;setMenuDate(d);setLocked(localStorage.getItem(storageKey('done:')+d));setStreak(readStreak())};
const id=setInterval(refresh,1000);return()=>clearInterval(id)},[phase]);
const launched=dayNumber(menuDate)>=1;
// The clock only runs once every card is face-up; until then it holds at whatever the daily run had already used.
const elapsed=running?Math.min(DUR,(now-t0)/1000):Math.min(DUR,base/1000);
const score=Math.max(0,Math.round(START-DRAIN*elapsed-wrong*PEN-HINTS.slice(0,hints).reduce((a,b)=>a+b,0)));
const final=useRef(0);const day=useRef('');const gotIt=useRef<HTMLButtonElement>(null);
function closeTut(){localStorage.setItem(storageKey('has_seen_tutorial'),'1');setTut(false)}
// Escape closes the how-to-play card; focus moves onto its button so Enter/Space also dismiss it.
useEffect(()=>{if(!tut)return;gotIt.current?.focus();const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();closeTut()}};window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey)},[tut]);
// Escape closes the Test Run batch picker; focus lands on its first option so Enter/Space pick it.
useEffect(()=>{if(!testSel)return;firstBatch.current?.focus();const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();setTestSel(false)}};window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey)},[testSel]);
function runTest(ids:string[]){poolRef.current=ids;setPool(ids);setTestSel(false);startRef.current('test',0)}
const live=useRef({mode,phase,ti});live.current={mode,phase,ti};
const timerOn=useRef(false),busy=useRef(false),startRef=useRef<(m:'daily'|'unlimited'|'test',idx?:number)=>void>(()=>{});
useEffect(()=>{if(phase!=='play'||!running)return;const i=setInterval(()=>setNow(Date.now()),50);return()=>clearInterval(i)},[phase,running]);
// Starts the 60s clock exactly once per round, and only after the last card has finished flipping.
function startTimer(){if(timerOn.current||live.current.phase!=='play')return;timerOn.current=true;const n=Date.now(),t=n-base;setT0(t);setNow(n);setRunning(true);if(live.current.mode==='daily')localStorage.setItem(startKey(day.current),String(t))}
// Round begins face-down: preload the plate image and fonts (the wildcard card is plain text), then flip. SAFE caps the wait.
useEffect(()=>{if(phase!=='play'||!round||faceUp)return;let dead=false;const go=()=>{if(!dead)setFaceUp(true)};const safety=setTimeout(go,SAFE);
const load=(src:string)=>new Promise<boolean>(res=>{const im=new Image();im.onload=()=>res(true);im.onerror=()=>res(false);im.src=src;if(im.complete&&im.naturalWidth>0)res(true)});
(async()=>{await load(round.sign);try{await document.fonts?.ready}catch{}go()})().catch(go);
return()=>{dead=true;clearTimeout(safety)}},[rid,phase,faceUp]);
// Fallback in case transitionend never fires (reduced motion, background tab): start the clock once the flip must have finished.
useEffect(()=>{if(phase!=='play'||!faceUp)return;const id=setTimeout(startTimer,2*STAG+FLIP+150);return()=>clearTimeout(id)},[rid,phase,faceUp]);
// Transition guard: set when Enter advances, cleared once the new round/phase has committed.
useEffect(()=>{busy.current=false},[rid,phase,mode]);
// Test mode Enter, strictly split by phase:
//  - active round: this listener never acts. Submitting is the guess box's job (see its onKeyDown), and an empty/disabled box does nothing, so a round can't be skipped by accident.
//  - result screen: Enter advances to the next country, even if a button has focus (preventDefault stops that button's own click so it can't fire twice).
// A keystroke the guess box already handled arrives here with defaultPrevented set (and is also stopped at the input), so the Enter that submits a winning guess can never also advance.
// One stable window listener; all state is read from refs (live, busy, startRef) so it can never go stale.
useEffect(()=>{if(mode!=='test')return;const onKey=(e:KeyboardEvent)=>{if(e.key!=='Enter'||e.repeat||e.isComposing||e.defaultPrevented)return;const s=live.current;if(s.mode!=='test'||s.phase!=='done'||busy.current)return;
busy.current=true;e.preventDefault();startRef.current('test',(s.ti+1)%poolRef.current.length)};
window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey)},[mode]);
useEffect(()=>{if(phase==='play'&&elapsed>=DUR)finish(false)});
function finish(w:boolean){final.current=w?score:0;setWon(w);setPhase('done');if(mode==='daily')localStorage.setItem(storageKey('done:')+day.current,JSON.stringify({s:final.current,solved:w} satisfies DailyResult))}
function menu(){setMenuDate(utcDate());timerOn.current=false;setFaceUp(false);setRunning(false);setLocked(localStorage.getItem(storageKey('done:')+utcDate()));setZoom('');setMsg('');setPhase('menu')}
function start(m:'daily'|'unlimited'|'test',idx=0){if(!DEV&&m!=='daily')return;if(m==='daily'&&dayNumber()<1)return;setMode(m);setTi(idx);if(m==='unlimited'&&localStorage.getItem(storageKey('unlocked'))!=='1'){setPay(true);return}const d=utcDate(),n=Date.now();let bs=0,run:{w?:number;h?:number}={};
if(m==='daily'){if(localStorage.getItem(storageKey('done:')+d)){menu();return}day.current=d;const saved=Number(localStorage.getItem(startKey(d)));if(saved>0)bs=Math.max(0,n-Math.min(saved,n));run=readRun(d);setStreak(bumpStreak())}
// New round: cards go straight back face-down and the clock stays paused until the reveal finishes.
timerOn.current=false;setRid(x=>x+1);setFaceUp(false);setRunning(false);setBase(bs);
setRound(m==='test'?make(COUNTRIES.find(c=>c.id===poolRef.current[idx])!,Math.random,true,'test',++roundSeq):pick(m));setWrong(run.w||0);setHints(run.h||0);setLastHint(0);setMsg('');setZoom('');setT0(n);setNow(n);setPhase('play')}
startRef.current=start;
// Guess box (text, dropdown, arrow keys, Enter) is <GuessInput> (v19), shared with GeoRush and the practice round; rid resets it each round.
function save(w:number,h:number){if(mode==='daily')localStorage.setItem(runKey(day.current),JSON.stringify({w,h}))}
function guess(name:string):GuessResult{if(!round||phase!=='play'||!running)return'ignored';if(Date.now()-t0>=DUR*1000){setNow(Date.now());return'ignored'}const nm=norm(resolveExact(name)??name);if(nm===norm(round.c.name)||round.c.aliases.some(a=>norm(a)===nm)){finish(true);return'correct'}setWrong(wrong+1);save(wrong+1,hints);return'wrong'}
const cool=Math.max(0,CD-(now-lastHint)/1000);
function hint(){if(!running||cool>0||hints>=3)return;setHints(hints+1);save(wrong,hints+1);setLastHint(Date.now())}
const C=round?.c;const sil=useMemo(()=>C?outline(C.num):'',[C]);
async function share(){if(!C)return;const fs=final.current,puzzle=dayNumber(day.current||utcDate());
const url=window.location.origin,t=`GeoCue #${puzzle} 🌍 | ${resultNote({s:fs,solved:won})} | ⏱️ ${fmt(elapsed)} | 💡 ${hints} hint${hints===1?'':'s'}\nPlay: ${url}`;
const W=900,H=560,cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d')!,F='system-ui,sans-serif';
g.fillStyle='#F4F4F2';g.fillRect(0,0,W,H);g.strokeStyle='#E5E5E0';g.lineWidth=3;g.strokeRect(20,20,W-40,H-40);
g.fillStyle='#1E1E1E';g.font=`700 42px ${F}`;g.fillText('🌍 GeoCue',54,92);g.textAlign='right';g.font=`600 34px ${F}`;g.fillText('#'+puzzle,W-54,92);g.textAlign='left';
g.font=`800 130px ${F}`;g.fillText(fs.toLocaleString(),54,250);g.font=`500 28px ${F}`;g.fillStyle='#777';g.fillText(resultNote({s:fs,solved:won}),54,290);
g.fillStyle='#E5E5E0';g.fillRect(54,330,W-108,30);g.fillStyle='#1E1E1E';g.fillRect(54,330,(W-108)*fs/START,30);
g.fillStyle='#1E1E1E';g.font=`600 32px ${F}`;g.fillText(`⏱️ ${fmt(elapsed)}     💡 ${hints} hint${hints===1?'':'s'}     🎯 ${wrong+(won?1:0)} guess${wrong+(won?1:0)===1?'':'es'}`,54,430);
g.fillStyle='#777';g.font=`500 26px ${F}`;g.fillText(url.replace(/^https?:\/\//,''),54,500);
const bp=new Promise<Blob>((res,rej)=>cv.toBlob(b=>b?res(b):rej(),'image/png'));
try{await navigator.clipboard.write([new ClipboardItem({'image/png':bp,'text/plain':new Blob([t],{type:'text/plain'})})]);setMsg('Scorecard image + link copied!')}
catch{try{await navigator.clipboard.writeText(t)}catch{}try{const b=await bp;const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=`geocue-${puzzle}.png`;a.click()}catch{}setMsg('Link + caption copied; scorecard PNG downloaded.')}}
const card="rounded-2xl border border-[#E5E5E0] dark:border-neutral-700 bg-white/90 dark:bg-neutral-900/90 backdrop-blur-md shadow-sm overflow-hidden text-neutral-900 dark:text-neutral-100";
const cf=card.replace(' backdrop-blur-md','');// backdrop-filter breaks backface-visibility in some browsers
const Globes=<>
<div className="fixed top-4 left-4 z-50 flex items-center gap-1 rounded-full border border-neutral-300 dark:border-neutral-600 dark:border-neutral-700 bg-white/85 dark:bg-neutral-900/85 backdrop-blur-sm px-2 py-1 shadow-sm text-xs text-neutral-900 dark:text-white">
{([['winter','❄️','Winter'],['spring','🌸','Spring'],['summer','☀️','Summer'],['autumn','🍂','Autumn']] as [Season,string,string][]).map(([s,e,n])=><button key={s} title={n} onClick={()=>{setSeason(s);localStorage.setItem(storageKey('season'),s)}} className={`px-2 py-1 rounded-full ${season===s?'bg-neutral-900 text-white dark:bg-emerald-600 dark:bg-white dark:text-neutral-900':''}`}>{e}<span className="hidden sm:inline"> {n}</span></button>)}
<span className="w-px h-4 bg-neutral-300 dark:bg-neutral-600"/><button onClick={()=>{const d=!dark;setDark(d);localStorage.setItem(storageKey('theme'),d?'dark':'light')}} className="px-2 py-1">{dark?'☀️':'🌙'}<span className="hidden sm:inline"> {dark?'Light':'Dark'}</span></button></div><Volume/>
{tut&&<div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] grid place-items-center p-4"><div role="dialog" aria-modal="true" aria-labelledby="gc-help-title" className={card+' p-6 w-full max-w-sm max-h-[90vh] !overflow-y-auto space-y-3'}><h2 id="gc-help-title" className="text-xl font-bold">How to play</h2>
<p><b>🎯 Goal:</b> name the country from three clue cards in 60 seconds.</p>
<p><b>🃏 Wildcard clue:</b> a text clue that gets easier in 3 timed tiers: <b>60s–30s</b> (niche), <b>30s–15s</b> (clearer) and <b>≤15s</b> (the obvious one, marked “Hint +”). Earlier tiers stay on screen.</p>
<p><b>🗣️ Word:</b> a word or phrase in a local language.</p>
<p><b>🚗 License plate:</b> the colors, layout and letter patterns are clues. Country codes, flags and crests are removed.</p>
<p><b>💡 Hints:</b> a sentence, the country outline, then the capital, with a 5s cooldown between each.</p>
<p><b>⏱️ Scoring:</b> start at 6,000 pts and lose 100 per second. Wrong guesses cost 250 and hints cost points.</p>
<p><b>📅 Daily:</b> the clock keeps running if you leave or refresh.</p>
<button ref={gotIt} className="w-full py-3 rounded-xl bg-neutral-900 text-white dark:bg-emerald-600 font-medium" onClick={closeTut}>Got it, let's play</button></div></div>}</>;
const home=phase==='play'&&<button aria-label="Main menu" title={mode==='daily'?'Main menu (the daily clock keeps running)':'Main menu (leaves this round)'} onClick={menu} className="fixed top-16 left-4 z-20 w-10 h-10 grid place-items-center rounded-full border border-neutral-300 dark:border-neutral-600 bg-white/90 dark:bg-neutral-900/90 text-neutral-900 dark:text-white shadow-md"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11 12 3l9 8M5 10v11h5v-6h4v6h5V10"/></svg></button>;
// GeoRush (v18) owns its own state and storage; Game only hands it the screen and gets back to the menu via menu().
if(phase==='rush')return <main className="min-h-screen flex flex-col justify-center items-center relative px-4 pt-24 pb-16">{Globes}<GeoRush onMenu={menu}/></main>;
if(phase==='tutorial')return <main className="min-h-screen flex flex-col justify-center items-center relative px-4 pt-28 pb-20">{Globes}<Tutorial onExit={menu}/></main>;
const dn=locked?pick('daily').c.num:undefined;
if(phase==='menu')return <main className="min-h-screen flex flex-col justify-center items-center relative">{Globes}<div className={card+' p-8 z-10 text-center space-y-4 w-[24rem] max-w-full relative'}><HelpButton onClick={()=>setTut(true)}/><ShareButton/>
<HeroGlobe num={dn} dark={dark}/><h1 className="text-3xl font-bold">🌍 GeoCue</h1>
{streak>0&&<div className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-sm font-semibold">🔥 {streak}-day streak</div>}
{launched&&<p className={locked?'text-lg font-semibold':'text-sm text-neutral-500 dark:text-neutral-400'}>Next puzzle in <Countdown/> <span className="text-xs font-normal">(00:00 UTC)</span></p>}
{!launched?<button disabled className="w-full py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 font-medium">Daily opens {LAUNCH_DATE} (UTC)</button>:locked?<ResultStatus result={JSON.parse(locked) as DailyResult}/>:<button onClick={()=>start('daily')} className="w-full py-3 rounded-xl bg-neutral-900 text-white dark:bg-emerald-600 font-medium">{mounted&&localStorage.getItem(startKey(utcDate()))?'Resume ':''}Daily Challenge #{dayNumber(menuDate)}</button>}
<button disabled={!DEV} onClick={()=>start('unlimited')} className="w-full py-3 rounded-xl border-2 border-neutral-300 dark:border-neutral-600 font-medium disabled:opacity-60">Unlimited 🔒{!DEV&&<span className="block text-xs font-normal">Coming soon</span>}</button>
<button disabled={!launched} onClick={()=>setPhase('rush')} className="w-full py-3 rounded-xl border-2 border-amber-400 dark:border-amber-500 font-medium disabled:opacity-60"><span className="inline-flex items-center justify-center gap-2">⚡ GeoRush <span className="rounded-full bg-red-700 px-2 py-0.5 text-xs font-extrabold tracking-wide text-white">HARD</span></span><span className="block text-xs font-normal text-neutral-600 dark:text-neutral-300">10 rounds · Only 20s each</span></button>
{DEV&&<button onClick={()=>setTestSel(true)} className="w-full py-2 rounded-xl border-2 border-dashed border-neutral-300 dark:border-neutral-600 text-sm">🧪 Test Run ({ALL.length} Countries)</button>}
<button onClick={()=>setPhase('tutorial')} className="text-sm underline underline-offset-2 text-neutral-500 dark:text-neutral-400">▶ Replay tutorial</button></div>
{DEV&&testSel&&<div className="fixed inset-0 z-30 bg-black/40 backdrop-blur-[2px] grid place-items-center p-4" onClick={()=>setTestSel(false)}><div role="dialog" aria-modal="true" aria-labelledby="gc-test-title" onClick={e=>e.stopPropagation()} className={card+' p-6 w-[24rem] max-w-full max-h-[90vh] !overflow-y-auto text-center space-y-3'}><h2 id="gc-test-title" className="text-xl font-bold">🧪 Test Run</h2><p className="text-sm text-neutral-500 dark:text-neutral-400">Pick which countries to playtest.</p>
{BATCHES.map((b,i)=><button key={b.label} ref={i===0?firstBatch:undefined} onClick={()=>runTest(b.ids)} className="w-full py-3 rounded-xl border-2 border-neutral-300 dark:border-neutral-600 font-medium hover:border-neutral-900 dark:hover:border-neutral-300">{b.label}<span className="block text-xs font-normal text-neutral-500 dark:text-neutral-400">{b.sub}</span></button>)}
<button onClick={()=>runTest(ALL)} className="w-full py-3 rounded-xl bg-neutral-900 text-white dark:bg-emerald-600 font-medium">All ({ALL.length})</button><button className="text-sm underline" onClick={()=>setTestSel(false)}>Close (Esc)</button></div></div>}
{DEV&&pay&&<div className="fixed inset-0 z-30 bg-black/40 grid place-items-center"><div className={card+' p-6 space-y-3 w-80'}><b>Unlock Unlimited — $2 one-time</b><p className="text-sm">Mock checkout: replace with your Stripe Payment Link / LemonSqueezy URL and verify server-side.</p><button className="w-full py-2 rounded-xl bg-neutral-900 text-white dark:bg-emerald-600" onClick={()=>{localStorage.setItem(storageKey('unlocked'),'1');setPay(false)}}>Simulate purchase</button><button className="text-sm underline" onClick={()=>setPay(false)}>Close</button></div></div>}</main>;
return <main className="min-h-screen flex flex-col justify-center items-center relative px-4 pt-28 pb-20">{Globes}{home}
<div className="relative z-10 w-full max-w-[1056px] flex flex-col items-center bg-black/35 backdrop-blur-sm border border-white/15 rounded-2xl p-6 shadow-xl">
<div className="w-full flex justify-between text-2xl font-bold mb-4 px-5 py-2 rounded-2xl bg-white/90 dark:bg-neutral-900/90 backdrop-blur-md border border-[#E5E5E0] dark:border-neutral-700 text-neutral-900 dark:text-white"><span>{fmt(DUR-elapsed)}</span><span>{score.toLocaleString()} pts</span></div>
<svg width="0" height="0" className="absolute" aria-hidden="true"><filter id="gc-sketch"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3"/></filter></svg>
<div className="flex flex-wrap justify-center gap-5 w-full">
{round&&<FlipCard i={0} up={faceUp}><WildcardCard key={rid} clues={round.c.wildcardClues} seed={round.seed} avoid={round.avoid} remaining={DUR-elapsed} running={running} className="w-full h-full"/></FlipCard>}
<FlipCard i={1} up={faceUp}><div className="clue-card word-card w-full h-full" role="group" aria-label="Word clue"><div className="wc-head"><span>Word</span></div><div className="word-body"><div dir="auto" className={`w-full font-extrabold leading-tight break-words hyphens-none ${wordSize(round?.word.text||'')}`}>{round?.word.text}</div></div></div></FlipCard>
<FlipCard i={2} up={faceUp} onLast={startTimer}><figure className="clue-card plate-card w-full h-full" aria-label="Plate clue"><div className="wc-head"><span>Plate</span></div><img src={round?.sign} alt="License plate or street sign clue" className="w-full h-full object-contain cursor-zoom-in" onClick={()=>setZoom(round!.sign)}/></figure></FlipCard></div>
{hints>0&&<div className="mt-6 flex flex-wrap justify-center items-center gap-5">
{hints>=1&&<div className={card+' px-6 py-4 max-w-md text-xl font-semibold text-center'}>{C?.hintSentence}</div>}
{hints>=2&&<div className={card+' p-4 flex flex-col items-center'}><svg viewBox="0 0 260 260" className="w-56 h-56"><OutlineShape d={sil} countryId={C?.id}/></svg>{C?.outlineNote&&<p className="mt-2 text-base font-semibold text-neutral-700 dark:text-neutral-200 text-center">{C.outlineNote}</p>}</div>}
{hints>=3&&<div className={card+' px-6 py-4 text-xl font-bold'}>Capital: {C?.capital}</div>}</div>}
<GuessInput onSubmit={guess} disabled={!running||phase!=='play'} resetKey={rid} className="mt-8"/>
<div className="flex flex-wrap justify-center gap-3 mt-4">{HINTS.map((c,i)=>{const act=i===hints,wait=act&&cool>0;return <button key={i} disabled={!act||wait||!running} onClick={hint} className="relative overflow-hidden px-5 py-2.5 text-sm font-medium rounded-full border-2 border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white shadow-sm disabled:opacity-50 hover:border-neutral-900">{i<hints?`✓ Hint ${i+1}`:`💡 Hint ${i+1} · −${c.toLocaleString()}`}{wait&&<span className="ml-2 text-neutral-500 dark:text-neutral-400">{Math.ceil(cool)}s</span>}{wait&&<span className="absolute bottom-0 left-0 h-1 bg-neutral-900" style={{width:`${(1-cool/CD)*100}%`}}/>}</button>})}</div></div>
{zoom&&<div className="fixed inset-0 z-30 bg-black/80 grid place-items-center cursor-zoom-out" onClick={()=>setZoom('')}><img src={zoom} className={`max-h-[90vh] max-w-[90vw] rounded-2xl ${zoom===round?.sign?'w-[640px]':''}`} alt=""/></div>}
{phase==='done'&&C&&<div className="fixed inset-0 z-40 bg-black/40 grid place-items-center p-4"><div className={card+' p-6 w-full max-w-md max-h-[85vh] !overflow-y-auto space-y-3'}>
<div className="text-center"><div className="text-5xl">{C.flag}</div><h2 className="text-2xl font-bold">{won?C.name:`It was ${C.name}`}</h2><p className="text-sm text-neutral-500 dark:text-neutral-400">Capital: {C.capital}</p></div>
<ResultStatus result={{s:final.current,solved:won}}/>
<p className="text-center text-sm">⏱️ {fmt(elapsed)} · {wrong+(won?1:0)} guesses · 💡 {hints}</p>
<div className="flex gap-2"><button className="flex-1 py-2 rounded-xl bg-neutral-900 text-white dark:bg-emerald-600" onClick={share}>Share</button><button className="flex-1 py-2 rounded-xl border" onClick={menu}>Menu</button></div>{mode==='test'&&<button className="w-full py-2 rounded-xl border-2 border-dashed" onClick={()=>start('test',(ti+1)%pool.length)}>Next Test Country ({ti+1}/{pool.length}) →</button>}
{msg&&<p className="text-center text-sm text-neutral-500 dark:text-neutral-400">{msg}</p>}
{round&&<DidYouKnow round={round}/>}
<a href={KOFI} target="_blank" rel="noopener noreferrer" className="block text-[10px] text-neutral-400 hover:text-neutral-600">☕ Buy me a coffee</a></div></div>}
</main>}

function ResultStatus({result}:{result:DailyResult}){
return <div className="text-center space-y-1"><span className={`inline-block px-3 py-1 rounded-full text-xs font-bold tracking-wider ${result.solved?'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200':'bg-neutral-200 text-neutral-800 dark:bg-neutral-700 dark:text-neutral-100'}`}>{result.solved?'SOLVED':'MISSED'}</span><p className="text-sm font-medium">{resultNote(result)}</p></div>}
function DidYouKnow({round:{c,word,signNote,signHidden,seed,avoid}}:{round:Round}){
const clue=c.wildcardClues[pickVariant(seed,c.wildcardClues.length,avoid)];
const facts:[string,string,string][]=[
['Word meaning',`${word.text}: “${word.meaning}”`,word.note||`A common ${c.lang} word or phrase.`],
['Wildcard clue',clue.tier3,`${clue.tier1} ${clue.tier2}`],
['Plate or sign','On the street',signNote],
...(signHidden?[['Left off this plate','Hidden on purpose',signHidden] as [string,string,string]]:[])];
return <section className="space-y-2"><h3 className="font-bold">Did you know?</h3>{facts.map(([k,h,x])=><div key={k} className="rounded-xl border border-[#E5E5E0] dark:border-neutral-700 px-3 py-2 text-sm"><p className="text-xs text-neutral-500 dark:text-neutral-400">{k}</p><p className="font-semibold">{h}</p><p>{x}</p></div>)}</section>}
function HelpButton({onClick}:{onClick:()=>void}){return <button aria-label="How to play" title="How to play" onClick={onClick} className="absolute top-3 left-3 z-10 w-10 h-10 grid place-items-center rounded-full border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-lg font-bold">?</button>}
function ShareButton(){const [txt,setTxt]=useState('');const [ok,setOk]=useState(false);
async function go(){const t='Guess the country every day in 60 seconds! 🌍 Play GeoCue: '+window.location.origin;setTxt(t);try{await navigator.clipboard.writeText(t);setOk(true)}catch{setOk(false)}}
const a='underline underline-offset-2';
return <><button aria-label="Share GeoCue" title="Share" onClick={go} className="absolute top-3 right-3 z-10 w-10 h-10 grid place-items-center rounded-full border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg></button>
{txt&&<div role="status" className="absolute top-14 right-3 left-3 z-10 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 p-3 text-sm shadow-lg space-y-2"><p className="font-semibold">{ok?'Copied!':'Copy this message:'}</p>{!ok&&<p className="select-all break-words">{txt}</p>}<div className="flex flex-wrap justify-center gap-4"><a className={a} target="_blank" rel="noopener noreferrer" href={'https://wa.me/?text='+encodeURIComponent(txt)}>WhatsApp</a><a className={a} target="_blank" rel="noopener noreferrer" href="https://discord.com/channels/@me">Discord (paste it)</a>{'share' in navigator&&<button className={a} onClick={()=>navigator.share({text:txt}).catch(()=>{})}>More…</button>}<button className={a} onClick={()=>setTxt('')}>Close</button></div></div>}</>}
function Countdown(){const [s,set]=useState(0);useEffect(()=>{const f=()=>{const n=new Date;set((Date.UTC(n.getUTCFullYear(),n.getUTCMonth(),n.getUTCDate()+1)-n.getTime())/1000)};f();const i=setInterval(f,1000);return()=>clearInterval(i)},[]);const p=(x:number)=>String(Math.floor(x)).padStart(2,'0');return <>{p(s/3600)}:{p(s%3600/60)}:{p(s%60)}</>}
function Volume(){const [v,setV]=useState(.5);const [pm,setPm]=useState(.5);
useEffect(()=>{const s=localStorage.getItem(storageKey('volume'));if(s!==null){setV(+s);setVolume(+s)}const go=()=>{startAmbient();window.removeEventListener('pointerdown',go)};window.addEventListener('pointerdown',go);return()=>window.removeEventListener('pointerdown',go)},[]);
const set=(x:number)=>{setV(x);setVolume(x);localStorage.setItem(storageKey('volume'),String(x));if(x>0)setPm(x)};
return <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2 bg-white/85 dark:bg-neutral-900/85 backdrop-blur-sm border border-neutral-300 dark:border-neutral-700 px-3 py-2 rounded-full shadow-sm text-neutral-900 dark:text-white"><button aria-label="Mute" onClick={()=>set(v>0?0:pm)}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5z"/>{v===0?<path d="m22 9-6 6M16 9l6 6"/>:<><path d="M15.5 8.5a5 5 0 0 1 0 7"/>{v>=.5&&<path d="M19 5a10 10 0 0 1 0 14"/>}</>}</svg></button><input type="range" min="0" max="1" step="0.05" value={v} onChange={e=>set(+e.target.value)} className="w-24 accent-neutral-900 dark:accent-white"/></div>}
