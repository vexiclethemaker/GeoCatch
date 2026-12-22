'use client';
// Dev-only QA page: preview every wildcard clue card, plus each country's Hint 2 outline, without playing rounds. Not linked from the game; disabled in production.
import {useCallback,useEffect,useMemo,useState} from 'react';
import {COUNTRIES} from '@/data/countries';
import OutlineShape from '@/components/OutlineShape';
import WildcardCard from '@/components/WildcardCard';
import {outline,outlineSource,outlineRings} from '@/lib/geo';
import {generatePlate} from '@/lib/licensePlateGenerator';
import {hash,rng} from '@/lib/seed';
// Seeded so a country's preview stays put until rerolled.

type Stage='1'|'2'|'3'|'all';
const STAGES:{id:Stage;label:string}[]=[{id:'1',label:'60s–30s'},{id:'2',label:'30s–15s'},{id:'3',label:'<=15s'},{id:'all',label:'All'}];
const STAGE_NOTE:Record<Stage,string>={'1':'Tier 1 only (60s–31s on the clock)','2':'Tier 1 + 2 (30s–16s)','3':'Tier 1 + 2 + 3 with “Hint +” (15s and below)','all':'All three stages side by side, in clock order'};

// Plate card widths: the desktop card, and the same card in GeoRush on a 320px-wide phone (320 - page, panel padding and border).
const PLATE_SIZES=[{label:'Full card',w:320},{label:'GeoRush, 320px phone',w:238}];
// globals.css only has `.dark` overrides, so restate the light card edge to keep the light pane light while the page is dark.
const LIGHT_PANE_CSS='.qa-light .clue-card.plate-card{border-color:rgba(52,72,60,.38);box-shadow:0 1px 2px rgba(20,30,25,.08),0 6px 16px -4px rgba(20,30,25,.16)}';
function PlatePreview({id,name,roll}:{id:string;name:string;roll:number}){
  const plate=generatePlate(id,rng(hash(`${id}-${roll}`)));
  return <div className="basis-full space-y-2" aria-label={`License plate previews for ${name}`}>
    <div className="flex flex-wrap gap-4">
      {(['light','dark'] as const).map(mode=><div key={mode} className={`${mode==='dark'?'dark':'qa-light'} rounded-2xl overflow-hidden`} style={{background:mode==='dark'?'#18181B':'#bfe0f5'}}>
        <div className="bg-black/35 p-3">
          <p className="mb-2 text-xs font-semibold text-white">{mode==='dark'?'Dark':'Light'} mode</p>
          <div className="flex flex-wrap items-start gap-4">
            {PLATE_SIZES.map(z=><div key={z.w}>
              <figure className="clue-card plate-card" style={{width:z.w,height:280}}><div className="wc-head"><span>Plate</span></div><img src={plate.src} alt={`${name} plate, ${mode} mode, ${z.label}`} loading="lazy" className="w-full h-full object-contain"/></figure>
              <p className="mt-1 text-xs text-white">{z.label} ({z.w} × 280)</p>
            </div>)}
          </div>
        </div>
      </div>)}
    </div>
    <p className="max-w-3xl text-sm"><b>Plate ruling:</b> {plate.note}</p>
    {plate.hidden&&<p className="max-w-3xl text-sm"><b>Left off on purpose:</b> {plate.hidden}</p>}
  </div>;
}

export default function DevPage(){
  if(process.env.NODE_ENV==='production')return <div className="p-8">Dev route disabled</div>;
  return <DevQA/>;
}

function DevQA(){
  const [sel,setSel]=useState('all');
  const [variant,setVariant]=useState<1|2|3>(1);
  const [stage,setStage]=useState<Stage>('3');
  const [dark,setDark]=useState(false);
  const [roll,setRoll]=useState(0);
  // Overflow reports keyed by "<country>-<variant>-<tiers>": true = text still scrolls at the smallest font step.
  const [over,setOver]=useState<Record<string,boolean>>({});
  useEffect(()=>{setDark(document.documentElement.classList.contains('dark'))},[]);
  useEffect(()=>{document.documentElement.classList.toggle('dark',dark)},[dark]);
  const report=useCallback((key:string,o:boolean)=>setOver(p=>p[key]===o?p:{...p,[key]:o}),[]);

  // Same call the game makes for Hint 2: 10m override when one exists, else 50m; every MultiPolygon ring is drawn.
  const outlines=useMemo(()=>Object.fromEntries(COUNTRIES.map(c=>[c.id,{d:outline(c.num),src:outlineSource(c.num),rings:outlineRings(c.num)}])),[]);
  const list=useMemo(()=>COUNTRIES.filter(c=>sel==='all'||c.id===sel),[sel]);
  const stages:(1|2|3)[]=stage==='all'?[1,2,3]:[Number(stage) as 1|2|3];
  // Only count overflow for cards currently on screen.
  const bad=list.flatMap(c=>stages.map(t=>`${c.id}-${variant}-${t}`)).filter(k=>over[k]);
  const btn=(on:boolean)=>`px-3 py-1.5 rounded-full text-sm font-semibold border ${on?'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 border-transparent':'border-neutral-300 dark:border-neutral-700'}`;

  return <main className="min-h-screen bg-neutral-50 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100 p-4 sm:p-8">
    <style>{LIGHT_PANE_CSS}</style>
    <div className="sticky top-0 z-10 -mx-4 sm:-mx-8 px-4 sm:px-8 py-3 mb-6 bg-neutral-50/95 dark:bg-neutral-950/95 backdrop-blur border-b border-neutral-200 dark:border-neutral-800 space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold">🧪 Wildcard clue QA</h1>
        <span className={`px-3 py-1 rounded-full text-sm font-semibold ${bad.length?'bg-red-100 text-red-800':'bg-emerald-100 text-emerald-800'}`}>{list.length} countr{list.length===1?'y':'ies'} · variant {variant} · {bad.length?`${bad.length} card${bad.length===1?'':'s'} scroll (text too long)`:'all text fits'}</span>
        <button onClick={()=>setDark(d=>!d)} className={btn(false)+' ml-auto'}>{dark?'☀️ Light':'🌙 Dark'}</button>
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <div className="flex items-center gap-2" role="group" aria-label="Variant"><span className="text-sm text-neutral-500">Variant</span>{([1,2,3] as const).map(v=><button key={v} onClick={()=>setVariant(v)} aria-pressed={variant===v} className={btn(variant===v)}>{v}</button>)}</div>
        <div className="flex items-center gap-2" role="group" aria-label="Tier preview"><span className="text-sm text-neutral-500">Tier preview</span>{STAGES.map(s=><button key={s.id} onClick={()=>setStage(s.id)} aria-pressed={stage===s.id} className={btn(stage===s.id)}>{s.label}</button>)}</div>
        <select aria-label="Country" value={sel} onChange={e=>setSel(e.target.value)} className="h-9 px-3 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900">
          <option value="all">All countries</option>
          {COUNTRIES.map(c=><option key={c.id} value={c.id}>{c.flag} {c.name}</option>)}
        </select>
        <button onClick={()=>setRoll(r=>r+1)} className={btn(false)}>Reroll plates</button>
      </div>
      <p className="text-xs text-neutral-500 dark:text-neutral-400">{STAGE_NOTE[stage]}. Cards are the in-game 320 × 280 size.</p>
    </div>

    <div className="grid gap-x-6 gap-y-8 grid-cols-[repeat(auto-fill,minmax(600px,1fr))]">
      {list.map(c=><section key={c.id} className={stage==='all'?'col-span-full':''}>
        <h2 className="text-lg font-bold mb-3">{c.flag} {c.name} <span className="text-sm font-normal text-neutral-500">· id: {c.id} · variant {variant}/3</span></h2>
        <div className="flex flex-wrap gap-5">
          {stages.map(t=>{const key=`${c.id}-${variant}-${t}`;return <div key={key} className="relative" style={{width:320,height:280}}>
            <WildcardCard clues={c.wildcardClues} seed={0} remaining={0} running={false} variantIndex={variant-1} tierCount={t} className="w-full h-full" onMeasure={o=>report(key,o)}/>
            {over[key]&&<span className="absolute -top-2 -right-2 px-2 py-0.5 rounded-full bg-red-600 text-white text-xs font-bold">scrolls</span>}
          </div>})}
          <div className="rounded-2xl border border-[#E5E5E0] dark:border-neutral-700 bg-white/90 dark:bg-neutral-900/90 p-4 flex flex-col items-center text-neutral-900 dark:text-neutral-100" style={{minHeight:280}} aria-label={`Hint 2 outline for ${c.name}`}>
            <svg viewBox="0 0 260 260" className="w-56 h-56"><OutlineShape d={outlines[c.id].d} countryId={c.id}/></svg>
            {c.outlineNote&&<p className="mt-2 text-base font-semibold text-neutral-700 dark:text-neutral-200 text-center">{c.outlineNote}</p>}
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">Hint 2 · {outlines[c.id].src} · {outlines[c.id].rings} ring{outlines[c.id].rings===1?'':'s'}</p>
          </div>
          <PlatePreview id={c.id} name={c.name} roll={roll}/>
        </div>
      </section>)}
    </div>
  </main>;
}
