'use client';
// The fixed-height Border / Flag hint row (moved verbatim from GeoRush in v19 so the practice round shows the identical bar).
// Both slots exist from the start as dashed placeholders, so a reveal never moves the cards or the guess box.
import OutlineShape from './OutlineShape';
import {card} from './ClueCards';
import {clock,flagSrc,OUTLINE_AT,FLAG_AT} from '@/lib/rushRules';

type Props={countryId:string;outlineNote?:string;sil:string;showOutline:boolean;showFlag:boolean;dataTour?:string};
export default function AutoHints({countryId,outlineNote,sil,showOutline,showFlag,dataTour}:Props){
  return <div data-tour={dataTour} className="mt-5 flex justify-center items-stretch gap-4 h-28 w-full" aria-label="Automatic hints">
    <div className={`relative w-28 h-28 shrink-0 rounded-xl ${showOutline?card+' p-2':'border-2 border-dashed border-white/40 text-white/70 grid place-items-center text-center text-xs font-semibold leading-tight'}`}>
      {showOutline?<div className="rush-hint-in w-full h-full flex flex-col items-center"><svg viewBox="0 0 260 260" className={`w-full ${outlineNote?'h-[calc(100%-14px)]':'h-full'}`} role="img" aria-label="Border outline hint"><OutlineShape d={sil} countryId={countryId}/></svg>{outlineNote&&<p className="text-[10px] leading-[14px] font-semibold text-neutral-700 dark:text-neutral-200 text-center whitespace-nowrap">{outlineNote}</p>}</div>:<span>Border<br/>at {clock(OUTLINE_AT)}</span>}</div>
    <div className={`relative h-28 w-[149px] shrink-0 rounded-xl ${showFlag?'border-2 border-white bg-neutral-900 p-1 shadow-[0_0_0_1px_rgba(0,0,0,.55),0_4px_12px_rgba(0,0,0,.35)]':'border-2 border-dashed border-white/40 text-white/70 grid place-items-center text-center text-xs font-semibold leading-tight'}`}>
      {showFlag?<img src={flagSrc(countryId)} alt="Flag hint" className="rush-hint-in w-full h-full object-contain"/>:<span>Flag<br/>at {clock(FLAG_AT)}</span>}</div></div>}
