'use client';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import type {WildcardClues} from '@/data/countries';
import {pickVariant} from '@/lib/seed';

// useLayoutEffect on the client (measure before paint), useEffect during SSR so React doesn't warn.
const useIso=typeof window!=='undefined'?useLayoutEffect:useEffect;

// Tier windows follow the on-screen clock, which shows floor(secondsLeft): 60–31 → tier1, 30–16 → tier1+2, 15–0 → all three.
export const TIER2_AT=30,TIER3_AT=15;
export function tiersShown(remaining:number,running:boolean){if(!running)return 1;const s=Math.floor(Math.max(0,remaining));return s<=TIER3_AT?3:s<=TIER2_AT?2:1}

// Font steps (px). The step is chosen from the full 3-tier length so text never resizes mid-round, then bumped down if it still overflows.
const SIZES=[17,16,15,14,13.5,13];
const startStep=(chars:number)=>chars<=190?0:chars<=240?1:chars<=285?2:3;

type Props={
  clues:WildcardClues;
  /** Round seed = hash(countryId + mode + roundIndex). Picks the variant. */
  seed:number;
  /** Variant this country showed last round (non-daily modes), so replays rotate. */
  avoid?:number;
  /** Seconds left on the 60s clock. */
  remaining:number;
  /** True only once the clock is actually running (after the flip finishes). */
  running:boolean;
  className?:string;
  /** QA overrides (used by /dev): force a variant and/or a number of visible tiers. */
  variantIndex?:number;tierCount?:1|2|3;
  /** QA hook: reports whether the text had to scroll even at the smallest size. */
  onMeasure?:(overflow:boolean)=>void;
};

export default function WildcardCard({clues,seed,avoid,remaining,running,className='',variantIndex,tierCount,onMeasure}:Props){
  const vi=variantIndex??pickVariant(seed,clues.length,avoid);
  const v=clues[vi];
  const n=tierCount??tiersShown(remaining,running);
  const total=v.tier1.length+v.tier2.length+v.tier3.length;
  const [step,setStep]=useState(startStep(total));
  const body=useRef<HTMLDivElement>(null);
  // New variant/country -> restart from the length-based step.
  useIso(()=>{setStep(startStep(total))},[total,vi]);
  // Still overflowing at this size -> step down; at the smallest size the body scrolls and QA is told.
  useIso(()=>{const el=body.current;if(!el)return;const over=el.scrollHeight>el.clientHeight+1;if(over&&step<SIZES.length-1)setStep(step+1);else onMeasure?.(over)});
  const shown=[v.tier1,v.tier2,v.tier3].slice(0,n);
  return <div className={`wc-card clue-card ${className}`} role="group" aria-label="Wildcard clue" data-variant={vi+1} data-tiers={n}>
    <div className="wc-head"><span>Wildcard</span><span className="wc-pips" aria-hidden="true">{[1,2,3].map(i=><i key={i} className={`wc-pip${i<=n?' on':''}`}/>)}</span></div>
    <div ref={body} className="wc-body" aria-live="polite" style={{fontSize:SIZES[step]}}>
      {shown.map((t,i)=><p key={i} className={`wc-tier t${i+1}${i>0?' wc-reveal':''}`}>{i===2&&<span className="wc-badge">Hint +</span>}{t}</p>)}
    </div>
  </div>;
}
