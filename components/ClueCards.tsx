'use client';
import type {ReactNode} from 'react';
// Shared clue-card pieces used by the standard game (Game.tsx) and GeoRush (GeoRush.tsx). Moved verbatim from Game.tsx in v18.
// Card reveal: stagger between cards and flip duration (the longest wait for assets, SAFE, stays in Game.tsx).
export const STAG=140,FLIP=500;
// Full-width (CJK) characters count for more, so Japanese words don't overflow. Phrases are always compact.
export function wordSize(t:string){const w=Array.from(t).reduce((n,ch)=>n+(/[\u3000-\u9fff\uff00-\uffef]/.test(ch)?1.7:1),0);return /\s/.test(t.trim())||w>12?'text-3xl':w>8?'text-4xl':w>6?'text-5xl':'text-6xl'}

// One clue card: sketched globe back, clue on the front. Reset to face-down is instant (no transition in the base state).
export function FlipCard({i,up,onLast,children}:{i:number;up:boolean;onLast?:()=>void;children:ReactNode}){
return <div className={`flip-scene${up?' is-up':''}`}><div className="flip-inner" style={{transitionDelay:up?`${i*STAG}ms`:'0ms'}} onTransitionEnd={e=>{if(up&&onLast&&e.target===e.currentTarget&&e.propertyName==='transform')onLast()}}>
<div className="flip-face"><CardBack/></div><div className="flip-face flip-front">{children}</div></div></div>}
export function CardBack(){return <div className="card-back w-full h-full rounded-2xl relative grid place-items-center shadow-sm"><div className="absolute inset-2 rounded-xl border border-dashed border-current opacity-50"/>
<div className="flex flex-col items-center gap-1"><svg viewBox="0 0 120 120" className="w-32 h-32" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><g filter="url(#gc-sketch)">
<circle cx="60" cy="60" r="42"/><ellipse cx="60" cy="60" rx="17" ry="42"/><ellipse cx="60" cy="60" rx="32" ry="42" opacity=".6"/><path d="M18 60h84"/><path d="M24 40q36 9 72 0M24 80q36-9 72 0" opacity=".7"/>
<path d="M44 34q6 4 4 10t6 6-2 10-8 4-4-8-6-6 2-10z" strokeWidth="1.6"/><path d="M72 58q8-2 12 4t-2 12-8-2-4-8z" strokeWidth="1.6"/><path d="M96 20l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" strokeWidth="1.4"/></g></svg>
<span className="text-sm font-bold tracking-widest uppercase">GeoCatch</span></div></div>}
// Frosted card surface used by the hint row, the practice round and GeoRush.
export const card='rounded-2xl border border-[#E5E5E0] dark:border-neutral-700 bg-white/90 dark:bg-neutral-900/90 backdrop-blur-md shadow-sm overflow-hidden text-neutral-900 dark:text-neutral-100';
