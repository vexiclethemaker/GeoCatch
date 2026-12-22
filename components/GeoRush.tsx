'use client';
import {storageKey} from '@/lib/launch';
// GeoRush (v18): 10 rounds x 20s, 20,000 starting score. Self-contained: it never touches standard-mode storage
// (streak, done:*, start:*, run:*) or Game.tsx state. Its only persistence is `storageKey("rush_best")`.
//
// Structure: <GeoRush> owns the run (10 rounds, results, recap). Each round is a <RushRound key=...> child that owns ALL
// per-round state (lead-in timeout, flip timeout, 50ms ticker, wrong guesses, input text, arrow-key selection, hints).
// Changing the key unmounts the previous round, so nothing (timers, hints, input) can leak into the next one.
import {useEffect,useMemo,useRef,useState} from 'react';
import {COUNTRIES} from '@/data/countries';import type {Country,Word} from '@/data/countries';
import {resolveExact,norm} from '@/lib/suggest';
import {generatePlate} from '@/lib/licensePlateGenerator';
import {wildcardSeed} from '@/lib/seed';
import {outline} from '@/lib/geo';
import WildcardCard from './WildcardCard';
import {FlipCard,wordSize,STAG,FLIP,card} from './ClueCards';
import GuessInput from './GuessInput';import type {GuessResult} from './GuessInput';
import AutoHints from './AutoHints';
import {ROUNDS,LIMIT,LEAD,START,ROUND_MAX,DRAIN,PEN,COOLDOWN,MIN_SOLVE,OUTLINE_AT,FLAG_AT,TIER_SCALE,clock,flagSrc} from '@/lib/rushRules';

// --- format: constants live in lib/rushRules.ts (shared with the practice round) --------------------------------------
const FLIP_AT=LEAD-(2*STAG+FLIP);                   // start flipping so the last card lands exactly as the 2s buffer ends
const NEXT_AUTO=2400;                               // result banner auto-advances (Enter / button skips the wait)
const BEST_KEY=storageKey('rush_best');

type RushRound={c:Country;word:Word;sign:string;seed:number};
type Outcome='solved'|'timeout'|'skipped';
type Result={n:number;id:string;name:string;outcome:Outcome;guess:string|null;wrong:number;time:number;hints:{outline:boolean;flag:boolean};pts:number};

// Ten distinct countries per run (Fisher-Yates over the full pool), each with its own random word, plate and wildcard variant.
function buildRun():RushRound[]{const a=[...COUNTRIES];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
  return a.slice(0,ROUNDS).map(c=>({c,word:c.words[Math.floor(Math.random()*c.words.length)],sign:generatePlate(c.id,Math.random).src,seed:wildcardSeed(c.id,'georush',Math.floor(Math.random()*1e9))}))}

// ======================================================================================================================
export default function GeoRush({onMenu}:{onMenu:()=>void}){
  const [run,setRun]=useState<RushRound[]>(buildRun);const [runId,setRunId]=useState(0);
  const [idx,setIdx]=useState(0);const [results,setResults]=useState<Result[]>([]);const [screen,setScreen]=useState<'play'|'recap'>('play');
  const [best,setBest]=useState<{prev:number;isNew:boolean}|null>(null);const recorded=useRef(false);
  const finalScore=results.reduce((a,r)=>a+r.pts,0);
  // Score banked before this round: the run score minus everything earlier rounds cost.
  const bankedBefore=START-results.slice(0,idx).reduce((a,r)=>a+(ROUND_MAX-r.pts),0);
  const onFinish=(r:Result)=>setResults(p=>{const n=p.slice();n[r.n]=r;return n});
  const onNext=()=>{if(idx+1>=ROUNDS)setScreen('recap');else setIdx(idx+1)};
  // Early exit: an unfinished round is dropped (it never happened); with nothing played there is no recap to show.
  const endRun=()=>{if(results.length===0)onMenu();else setScreen('recap')};
  function playAgain(){recorded.current=false;setBest(null);setRun(buildRun());setRunId(x=>x+1);setIdx(0);setResults([]);setScreen('play')}
  // Best score is stored under its own key and only for complete 10-round runs, so partial runs can't set it.
  useEffect(()=>{if(screen!=='recap'||recorded.current)return;recorded.current=true;
    try{const prev=Number(JSON.parse(localStorage.getItem(BEST_KEY)||'null')?.score)||0;const complete=results.length===ROUNDS;
      if(complete&&finalScore>prev){localStorage.setItem(BEST_KEY,JSON.stringify({score:finalScore}));setBest({prev,isNew:true})}else setBest({prev,isNew:false})}catch{setBest(null)}},[screen]);

  if(screen==='recap')return <Recap results={results} score={finalScore} best={best} onAgain={playAgain} onMenu={onMenu}/>;
  return <>
    <button aria-label="End run" title={results.length?'End run and see recap':'Back to menu'} onClick={endRun} className="fixed top-16 left-4 z-20 w-10 h-10 grid place-items-center rounded-full border border-neutral-300 dark:border-neutral-600 bg-white/90 dark:bg-neutral-900/90 text-neutral-900 dark:text-white shadow-md"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11 12 3l9 8M5 10v11h5v-6h4v6h5V10"/></svg></button>
    <RushRoundView key={`${runId}-${idx}`} n={idx} round={run[idx]} bankedBefore={bankedBefore} onFinish={onFinish} onNext={onNext}/></>}

// ======================================================================================================================
function RushRoundView({n,round,bankedBefore,onFinish,onNext}:{n:number;round:RushRound;bankedBefore:number;onFinish:(r:Result)=>void;onNext:()=>void}){
  const C=round.c;
  const [step,setStep]=useState<'lead'|'live'|'over'>('lead');const [faceUp,setFaceUp]=useState(false);
  const [now,setNow]=useState(0);const t0=useRef(0);const [wrong,setWrong]=useState(0);const wrongRef=useRef(0),guesses=useRef<string[]>([]);
  const [res,setRes]=useState<Result|null>(null);
  const done=useRef(false),adv=useRef(false),overAt=useRef(0),stepRef=useRef(step);stepRef.current=step;
  const leadT=useRef<ReturnType<typeof setTimeout>>(),flipT=useRef<ReturnType<typeof setTimeout>>(),autoT=useRef<ReturnType<typeof setTimeout>>();
  const cb=useRef({onFinish,onNext});cb.current={onFinish,onNext};
  const sil=useMemo(()=>outline(C.num),[C]);

  // 2s ready buffer: the clock stays frozen at 0:20 (step 'lead'), the cards flip so they land as it ends, then the clock starts.
  // Both timeouts are cleared on unmount AND by finishRound (skip during the buffer), and the callback re-checks `done`.
  useEffect(()=>{flipT.current=setTimeout(()=>{if(!done.current)setFaceUp(true)},FLIP_AT);
    leadT.current=setTimeout(()=>{if(done.current)return;t0.current=performance.now();setNow(t0.current);setStep('live')},LEAD);
    return()=>{clearTimeout(flipT.current);clearTimeout(leadT.current);clearTimeout(autoT.current)}},[]);
  useEffect(()=>{if(step!=='live')return;const i=setInterval(()=>setNow(performance.now()),50);return()=>clearInterval(i)},[step]);

  const elapsed=step==='lead'?0:step==='over'?res!.time:Math.min(LIMIT,(now-t0.current)/1000);
  const remaining=LIMIT-elapsed;
  useEffect(()=>{if(step==='live'&&elapsed>=LIMIT)finishRound('timeout')});

  // The only place a round ends. Idempotent (solve + expiry + skip can race); stops every timer; reports once to the run.
  function finishRound(outcome:Outcome){
    if(done.current)return;done.current=true;clearTimeout(leadT.current);clearTimeout(flipT.current);
    const live=stepRef.current==='live';
    const time=outcome==='timeout'?LIMIT:live?Math.min(LIMIT,(performance.now()-t0.current)/1000):0;const rem=LIMIT-time;
    const w=wrongRef.current,last=guesses.current[guesses.current.length-1]??null;
    const r:Result={n,id:C.id,name:C.name,outcome,guess:outcome==='solved'?C.name:last,wrong:w,time,
      hints:{outline:live&&rem<=OUTLINE_AT,flag:live&&rem<=FLAG_AT},pts:outcome==='solved'?Math.min(ROUND_MAX,Math.max(MIN_SOLVE,Math.round(ROUND_MAX-DRAIN*time-PEN*w))):0};
    overAt.current=performance.now();setRes(r);setStep('over');cb.current.onFinish(r)}
  function advance(){if(adv.current)return;adv.current=true;clearTimeout(autoT.current);cb.current.onNext()}
  // Result banner: auto-advance, or Enter / button sooner. The Enter that submitted the winning guess is stopped at the input (and
  // ignored here for 350ms), so it can never also advance.
  useEffect(()=>{if(step!=='over')return;autoT.current=setTimeout(advance,NEXT_AUTO);
    const onKey=(e:KeyboardEvent)=>{if(e.key!=='Enter'||e.repeat||e.isComposing||e.defaultPrevented||performance.now()-overAt.current<350)return;e.preventDefault();advance()};
    window.addEventListener('keydown',onKey);return()=>{clearTimeout(autoT.current);window.removeEventListener('keydown',onKey)}},[step]);

  // Guess box: <GuessInput> (shared with standard mode) owns the text, dropdown, arrow keys, Enter and the wrong-guess cooldown.
  // This is only the Rush rule: judge one guess and say what happened.
  function guess(name:string):GuessResult{
    if(stepRef.current!=='live'||done.current)return'ignored';
    if(performance.now()-t0.current>=LIMIT*1000){finishRound('timeout');return'ignored'}
    const full=resolveExact(name)??name,nm=norm(full);
    if(nm===norm(C.name)||C.aliases.some(a=>norm(a)===nm)){finishRound('solved');return'correct'}
    wrongRef.current+=1;setWrong(wrongRef.current);guesses.current.push(full);return'wrong'}

  // Auto hints are derived from the clock (not stored), so they can't survive into another round; the result freezes what had fired.
  const showOutline=step==='over'?res!.hints.outline:step==='live'&&remaining<=OUTLINE_AT;
  const showFlag=step==='over'?res!.hints.flag:step==='live'&&remaining<=FLAG_AT;
  const roundLoss=step==='over'?ROUND_MAX-res!.pts:Math.min(ROUND_MAX-MIN_SOLVE,DRAIN*elapsed+PEN*wrong); // live header = what a correct answer right now would score
  const score=Math.round(bankedBefore-roundLoss);
  const secs=Math.ceil(remaining-1e-9),bar=remaining>OUTLINE_AT?'bg-emerald-500':remaining>FLAG_AT?'bg-amber-500':'bg-red-500';

  return <div className="relative z-10 w-full max-w-[1056px] flex flex-col items-center bg-black/35 backdrop-blur-sm border border-white/15 rounded-2xl p-6 shadow-xl">
    <div className={card+' w-full mb-4 px-5 py-2'}>
      <div className="flex items-center justify-between text-2xl font-bold"><span className="tabular-nums w-20" aria-label="Time left">{clock(secs)}</span>
        <span className="flex flex-col items-center gap-0.5 text-base sm:text-lg tracking-wide"><span className="rounded-full bg-red-700 px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-white">HARD</span><span>⚡ Round {n+1} / {ROUNDS}</span></span><span className="tabular-nums">{score.toLocaleString()} pts</span></div>
      <div className="mt-2 h-1.5 rounded-full bg-neutral-200 dark:bg-neutral-700 overflow-hidden"><div className={`h-full ${bar}`} style={{width:`${remaining/LIMIT*100}%`}}/></div></div>
    <svg width="0" height="0" className="absolute" aria-hidden="true"><filter id="gc-sketch"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3"/></filter></svg>

    <div className="relative flex flex-wrap justify-center gap-5 w-full">
      <FlipCard i={0} up={faceUp}><WildcardCard clues={C.wildcardClues} seed={round.seed} remaining={remaining*TIER_SCALE} running={step!=='lead'} className="w-full h-full"/></FlipCard>
      <FlipCard i={1} up={faceUp}><div className="clue-card word-card w-full h-full" role="group" aria-label="Word clue"><div className="wc-head"><span>Word</span></div><div className="word-body"><div dir="auto" className={`w-full font-extrabold leading-tight break-words hyphens-none ${wordSize(round.word.text)}`}>{round.word.text}</div></div></div></FlipCard>
      <FlipCard i={2} up={faceUp}><figure className="clue-card plate-card w-full h-full" aria-label="Plate clue"><div className="wc-head"><span>Plate</span></div><img src={round.sign} alt="License plate or street sign clue" className="w-full h-full object-contain"/></figure></FlipCard>
      {step==='lead'&&<div role="status" className="rush-lead absolute inset-0 z-10 grid place-items-center pointer-events-none"><div className="rounded-2xl bg-neutral-900/85 border border-white/30 px-8 py-5 text-center text-white shadow-xl"><div className="text-sm font-bold tracking-[.25em] uppercase text-amber-300">Get ready</div><div className="text-4xl font-extrabold">Round {n+1} / {ROUNDS}</div></div></div>}
    </div>

    <AutoHints countryId={C.id} outlineNote={C.outlineNote} sil={sil} showOutline={showOutline} showFlag={showFlag}/>

    <GuessInput onSubmit={guess} disabled={step!=='live'} cooldownMs={COOLDOWN} className="mt-6"/>
    <div className="flex justify-center gap-3 mt-4"><button disabled={step==='over'} onClick={()=>finishRound('skipped')} className="px-5 py-2.5 text-sm font-medium rounded-full border-2 border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white shadow-sm disabled:opacity-50 hover:border-neutral-900">⏭ Skip round</button></div>

    {step==='over'&&res&&<div className="fixed inset-0 z-40 bg-black/40 grid place-items-center p-4"><div role="dialog" aria-label="Round result" className={card+' p-6 w-full max-w-sm text-center space-y-3'}>
      <img src={flagSrc(C.id)} alt="" className="mx-auto h-20 aspect-[4/3] object-contain rounded-lg border-2 border-neutral-300 dark:border-neutral-600 bg-neutral-100 dark:bg-neutral-800 p-0.5"/>
      <h2 className="text-2xl font-bold">{res.outcome==='solved'?`✓ ${C.name}`:res.outcome==='timeout'?`⏱ Time's up — it was ${C.name}`:`Skipped — it was ${C.name}`}</h2>
      <p className="text-lg font-semibold">{res.outcome==='solved'?`+${res.pts.toLocaleString()} pts`:'+0 pts'}<span className="text-sm font-normal text-neutral-500 dark:text-neutral-400"> · {res.time.toFixed(1)}s{res.wrong>0?` · ${res.wrong} wrong`:''}</span></p>
      <button onClick={advance} className="w-full py-3 rounded-xl bg-neutral-900 text-white dark:bg-emerald-600 font-medium">{n+1>=ROUNDS?'See recap →':`Round ${n+2} →`}</button>
      <div className="h-1 rounded-full bg-neutral-200 dark:bg-neutral-700 overflow-hidden"><div className="rush-next h-full bg-neutral-900 dark:bg-emerald-400" style={{animationDuration:`${NEXT_AUTO}ms`}}/></div></div></div>}
  </div>}

// ======================================================================================================================
function Recap({results,score,best,onAgain,onMenu}:{results:Result[];score:number;best:{prev:number;isNew:boolean}|null;onAgain:()=>void;onMenu:()=>void}){
  const played=results.length,solved=results.filter(r=>r.outcome==='solved'),acc=played?Math.round(solved.length/played*100):0;
  const avg=solved.length?solved.reduce((a,r)=>a+r.time,0)/solved.length:null,wrongTotal=results.reduce((a,r)=>a+r.wrong,0),hintCount=results.reduce((a,r)=>a+(r.hints.outline?1:0)+(r.hints.flag?1:0),0);
  const again=useRef<HTMLButtonElement>(null);useEffect(()=>{again.current?.focus()},[]);
  const stat=(k:string,v:string,sub?:string)=><div className="rounded-xl border border-[#E5E5E0] dark:border-neutral-700 px-3 py-2 text-center"><p className="text-xs text-neutral-500 dark:text-neutral-400">{k}</p><p className="text-xl font-bold">{v}</p>{sub&&<p className="text-xs text-neutral-500 dark:text-neutral-400">{sub}</p>}</div>;
  const chip=(t:string)=><span key={t} className="inline-block px-1.5 py-0.5 mr-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-semibold">{t}</span>;
  return <div className={card+' relative z-10 w-full max-w-3xl p-6 space-y-4'}>
    <div className="text-center"><h2 className="text-2xl font-bold">⚡ GeoRush recap</h2><p className="text-sm text-neutral-500 dark:text-neutral-400">{played>=ROUNDS?'Run complete':`Ended early — ${played} of ${ROUNDS} rounds played`}</p></div>
    <div className="text-center"><div className="text-5xl font-extrabold tabular-nums">{score.toLocaleString()}</div><div className="text-sm text-neutral-500 dark:text-neutral-400">final score · {START.toLocaleString()} start</div>
      {best&&(best.isNew?<div className="mt-1 inline-block px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-sm font-semibold">🏆 New best{best.prev?` (was ${best.prev.toLocaleString()})`:''}</div>:best.prev>0&&<div className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">Best: {best.prev.toLocaleString()}</div>)}</div>
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">{stat('Accuracy',`${acc}%`,`${solved.length} of ${played} solved`)}{stat('Avg solve time',avg===null?'—':`${avg.toFixed(1)}s`)}{stat('Auto-hints',String(hintCount),'Border / Flag')}{stat('Wrong guesses',String(wrongTotal))}</div>
    <div className="overflow-x-auto"><table className="w-full min-w-[34rem] text-sm text-left"><thead className="text-xs text-neutral-500 dark:text-neutral-400"><tr><th className="py-1 pr-2">#</th><th className="pr-2">Answer</th><th className="pr-2">Your guess</th><th className="pr-2">Time</th><th className="pr-2">Auto-hints</th><th className="text-right">Pts</th></tr></thead>
      <tbody>{results.map(r=><tr key={r.n} className="border-t border-[#E5E5E0] dark:border-neutral-700"><td className="py-1.5 pr-2 tabular-nums">{r.n+1}</td>
        <td className="pr-2"><span className="inline-flex items-center gap-2"><img src={flagSrc(r.id)} alt="" className="h-4 aspect-[4/3] object-contain rounded-sm border border-neutral-300 dark:border-neutral-600"/>{r.name}</span></td>
        <td className="pr-2">{r.outcome==='skipped'?<span className="text-neutral-500 dark:text-neutral-400">Skipped</span>:r.guess?<span className={r.outcome==='solved'?'text-emerald-700 dark:text-emerald-400':'text-red-600 dark:text-red-400'}>{r.outcome==='solved'?'✓ ':'✗ '}{r.guess}</span>:<span className="text-neutral-500 dark:text-neutral-400">No guess</span>}{r.wrong>0&&r.outcome==='solved'&&<span className="text-xs text-neutral-500 dark:text-neutral-400"> (+{r.wrong} wrong)</span>}</td>
        <td className="pr-2 tabular-nums">{r.time.toFixed(1)}s</td><td className="pr-2">{r.hints.outline||r.hints.flag?<>{r.hints.outline&&chip('Border')}{r.hints.flag&&chip('Flag')}</>:<span className="text-neutral-500 dark:text-neutral-400">—</span>}</td>
        <td className="text-right font-semibold tabular-nums">{r.pts.toLocaleString()}</td></tr>)}</tbody></table></div>
    <div className="flex gap-2"><button ref={again} onClick={onAgain} className="flex-1 py-3 rounded-xl bg-neutral-900 text-white dark:bg-emerald-600 font-medium">Play again</button><button onClick={onMenu} className="flex-1 py-3 rounded-xl border-2 border-neutral-300 dark:border-neutral-600 font-medium">Return to menu</button></div></div>}
