'use client';
// Shared guess box (v19): input + ranked suggestion dropdown + arrow-key selection + Enter-to-submit. Used by Game (Daily / Unlimited /
// Test), GeoRush and the practice round, so the three can never drift apart.
//
// Ranking and Enter resolution are NOT implemented here; they come from lib/suggest.ts unchanged
// (exact > starts-with > word match > substring > fuzzy; Enter submits exact match -> arrowed row for this query -> top suggestion).
//
// The parent owns the game rules: onSubmit(name) judges the guess and says what happened.
//   'correct'  accepted and right  -> box clears
//   'wrong'    accepted and wrong  -> box clears, shakes, and (if cooldownMs>0) ignores submits for cooldownMs
//   'ignored'  not accepted (round not live, expired...) -> nothing changes, typed text is kept
// cooldownMs: typing, the dropdown and the parent's clock keep running during the cooldown; only submits (Enter or a row click) are dropped.
// resetKey: change it when the round changes to clear text, arrow selection, cooldown and shake in one place.
// disabled: while true the box is inert and unfocused; any running cooldown is dropped. Going back to false focuses the box.
import {useEffect,useMemo,useRef,useState} from 'react';
import {rankSuggestions,pickSubmission,moveNav} from '@/lib/suggest';import type {Nav} from '@/lib/suggest';
import {card} from './ClueCards';

export type GuessResult='correct'|'wrong'|'ignored';
type Props={onSubmit:(name:string)=>GuessResult;disabled?:boolean;cooldownMs?:number;resetKey?:string|number;placeholder?:string;className?:string;dataTour?:string};

export default function GuessInput({onSubmit,disabled=false,cooldownMs=0,resetKey,placeholder='Guess the country…',className='',dataTour}:Props){
  const inputRef=useRef<HTMLInputElement>(null);
  const [q,setQ]=useState('');const [shake,setShake]=useState(false);const [cool,setCool]=useState(false);
  const navRef=useRef<Nav>(null),[navI,setNavI]=useState(-1),lastSubmit=useRef(0),coolUntil=useRef(0);
  const coolT=useRef<ReturnType<typeof setTimeout>>(),shakeT=useRef<ReturnType<typeof setTimeout>>();
  const cb=useRef(onSubmit);cb.current=onSubmit;
  const sugg=useMemo(()=>rankSuggestions(q),[q]);
  // Arrow-key selection is tied to the exact query it was made for; any edit clears it, so it can never point at a removed row.
  useEffect(()=>{navRef.current=null;setNavI(-1)},[q]);
  const hi=navI>=0&&navI<sugg.length?navI:-1;
  const dropCool=()=>{clearTimeout(coolT.current);coolUntil.current=0;setCool(false)};
  const dropShake=()=>{clearTimeout(shakeT.current);setShake(false)};
  // Round change: everything per-round resets here.
  useEffect(()=>{setQ('');dropCool();dropShake()},[resetKey]);
  // Enabled -> focus (every new round too); disabled -> blur and drop any cooldown.
  useEffect(()=>{if(disabled){inputRef.current?.blur();dropCool()}else inputRef.current?.focus()},[disabled,resetKey]);
  useEffect(()=>()=>{clearTimeout(coolT.current);clearTimeout(shakeT.current)},[]);

  // One submit path for Enter and for clicking a row. Dropped during a cooldown; a second call within 150ms (key + click, key repeat) is ignored.
  function submit(name:string){
    if(performance.now()<coolUntil.current)return;
    const t=Date.now();if(t-lastSubmit.current<150)return;lastSubmit.current=t;
    const r=cb.current(name);if(r==='ignored')return;
    if(r==='wrong'){
      if(cooldownMs>0){coolUntil.current=performance.now()+cooldownMs;setCool(true);clearTimeout(coolT.current);coolT.current=setTimeout(()=>setCool(false),cooldownMs)}
      setShake(true);clearTimeout(shakeT.current);shakeT.current=setTimeout(()=>setShake(false),300)}
    setQ('');inputRef.current?.focus()}

  return <div data-tour={dataTour} className={`relative w-full max-w-xl ${className}`}>
    <input ref={inputRef} disabled={disabled} value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>{if(e.nativeEvent.isComposing||disabled)return;
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){const v=e.currentTarget.value,list=rankSuggestions(v);if(!list.length)return;e.preventDefault();const i=moveNav(navRef.current,v,list.length,e.key==='ArrowDown'?1:-1);navRef.current={index:i,query:v};setNavI(i);return}
      // stopPropagation + preventDefault: the Enter the box handles must never also reach a window-level Enter listener (Test Run advance, Rush result banner).
      if(e.key!=='Enter')return;e.preventDefault();e.stopPropagation();if(e.repeat)return;
      const v=e.currentTarget.value,g=v.trim();if(g)submit(pickSubmission(v,rankSuggestions(v),navRef.current)??g)}}
      placeholder={cool?'Wait a second…':placeholder} className={`w-full h-14 text-lg px-5 rounded-2xl bg-[#FFFFFF] dark:bg-neutral-900 text-neutral-900 dark:text-white border-2 ${cool?'border-red-400 dark:border-red-500':'border-neutral-300 dark:border-neutral-600'} ${cool?'focus:border-red-500':'focus:border-neutral-900'} outline-none shadow-md disabled:opacity-60 ${shake?'shake':''}`}/>
    {sugg.length>0&&<div className={card+' absolute left-0 right-0 top-16 z-20 shadow-lg'}>{sugg.map((s,i)=><button key={s} onMouseDown={e=>e.preventDefault()} onClick={()=>submit(s)} className={`block w-full text-left px-5 py-3 text-lg hover:bg-neutral-100 dark:hover:bg-neutral-800${i===hi?' bg-neutral-100 dark:bg-neutral-800':''}`}>{s}</button>)}</div>}</div>}
