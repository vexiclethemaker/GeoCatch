// Guess-box matching, ranking and submit resolution. Pure functions (no React), so scripts/validateWildcards.ts can test them.
//
// ONE normalizer (norm) is used for canonical names, aliases, ISO codes and the user's input: NFD diacritics stripped, lowercase,
// apostrophes dropped, "&" read as "and", every other run of punctuation / hyphens / spaces collapsed to a single space, trimmed.
// "Côte d’Ivoire", "cote-d-ivoire" and "COTE  DIVOIRE" all meet at the same key (compact() also removes the spaces for exact lookups).
//
// Ranking tiers, best first (an exact hit is decided from the full index BEFORE any partial or fuzzy scoring):
//   0 exact       whole query equals a canonical name, an alias (ALIASES map or Country.aliases), an ISO alpha-2 or an ISO alpha-3 code
//   1 starts-with a canonical name or alias begins with the query
//   2 word match  every query word begins some word of the name/alias ("congo" -> "Republic of the Congo")
//   3 substring   the query appears inside the name or alias
//   4 fuzzy       Levenshtein distance <= 2 against a name or alias (queries of 3+ letters)
// Ties: tier 0 goes name, alias, ISO-2, ISO-3; everything else by shorter canonical name, then alphabetical.
// Every candidate is scored and sorted first; only the final list is cut to `limit`, so nothing is dropped early.
import {COUNTRIES,GUESS_NAMES,ALIASES} from '@/data/countries';
import {lev} from '@/lib/seed';

export const norm=(x:string)=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/['’‘`´]/g,'').replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim();
const compact=(x:string)=>x.replace(/ /g,'');

// ISO 3166 codes. Playable countries are keyed by id (their alpha-2); the decoy names in GUESS_NAMES are listed by name.
const ISO3:Record<string,string>={gw:'GNB',gy:'GUY',ht:'HTI',hn:'HND',hu:'HUN',is:'ISL',in:'IND',id:'IDN',ir:'IRN',iq:'IRQ',ie:'IRL',il:'ISR',it:'ITA',jm:'JAM',jp:'JPN',jo:'JOR',kz:'KAZ',ke:'KEN',ki:'KIR',kw:'KWT',af:'AFG',al:'ALB',dz:'DZA',ad:'AND',ao:'AGO',ag:'ATG',ar:'ARG',am:'ARM',au:'AUS',at:'AUT',az:'AZE',bs:'BHS',bh:'BHR',bd:'BGD',bb:'BRB',by:'BLR',be:'BEL',bz:'BLZ',bj:'BEN',bt:'BTN',bo:'BOL',ba:'BIH',bw:'BWA',br:'BRA',bn:'BRN',bg:'BGR',bf:'BFA',bi:'BDI',cv:'CPV',kh:'KHM',cm:'CMR',ca:'CAN',cf:'CAF',td:'TCD',cl:'CHL',cn:'CHN',co:'COL',km:'COM',cd:'COD',cg:'COG',cr:'CRI',ci:'CIV',hr:'HRV',cu:'CUB',cy:'CYP',cz:'CZE',dk:'DNK',dj:'DJI',dm:'DMA',do:'DOM',ec:'ECU',eg:'EGY',sv:'SLV',gq:'GNQ',er:'ERI',ee:'EST',sz:'SWZ',et:'ETH',fj:'FJI',fi:'FIN',fr:'FRA',ga:'GAB',gm:'GMB',ge:'GEO',de:'DEU',gh:'GHA',gr:'GRC',gd:'GRD',gt:'GTM',gn:'GIN',kg:'KGZ',la:'LAO',lv:'LVA',lb:'LBN',ls:'LSO',lr:'LBR',ly:'LBY',li:'LIE',lt:'LTU',lu:'LUX',mg:'MDG',mw:'MWI',my:'MYS',mv:'MDV',ml:'MLI',mt:'MLT',mh:'MHL',mr:'MRT',mu:'MUS',mx:'MEX',fm:'FSM',md:'MDA',mc:'MCO',mn:'MNG',me:'MNE',ma:'MAR',mz:'MOZ',mm:'MMR',na:'NAM',nr:'NRU',pw:'PLW',pa:'PAN',pg:'PNG',py:'PRY',pe:'PER',ph:'PHL',pl:'POL',pt:'PRT',qa:'QAT',ro:'ROU',ru:'RUS',rw:'RWA',kn:'KNA',lc:'LCA',vc:'VCT',ws:'WSM',sm:'SMR',st:'STP',sa:'SAU',sn:'SEN',rs:'SRB',sc:'SYC',sl:'SLE',sg:'SGP',sk:'SVK',si:'SVN',sb:'SLB',so:'SOM',za:'ZAF',ss:'SSD',es:'ESP',lk:'LKA',sd:'SDN',sr:'SUR',se:'SWE',ch:'CHE',sy:'SYR',tj:'TJK',tz:'TZA',th:'THA',tl:'TLS',tg:'TGO',to:'TON',tt:'TTO',tn:'TUN',tr:'TUR',tm:'TKM',tv:'TUV',ug:'UGA',ua:'UKR',ae:'ARE',gb:'GBR',us:'USA',uy:'URY',uz:'UZB',vu:'VUT',va:'VAT',ve:'VEN',vn:'VNM',ye:'YEM',zm:'ZMB',zw:'ZWE',xk:'XKX',ps:'PSE',tw:'TWN'};
const DECOY_ISO:Record<string,[string,string]>={France:['fr','FRA'],Germany:['de','DEU'],Italy:['it','ITA'],Spain:['es','ESP'],Portugal:['pt','PRT'],Greece:['gr','GRC'],Turkey:['tr','TUR'],Kenya:['ke','KEN'],'South Africa':['za','ZAF'],Nigeria:['ng','NGA'],India:['in','IND'],'South Korea':['kr','KOR'],Vietnam:['vn','VNM'],Thailand:['th','THA'],Indonesia:['id','IDN'],'New Zealand':['nz','NZL'],'United States':['us','USA'],Mexico:['mx','MEX'],Peru:['pe','PER'],'United Kingdom':['gb','GBR'],Ireland:['ie','IRL'],Norway:['no','NOR'],Sweden:['se','SWE'],Russia:['ru','RUS'],Ukraine:['ua','UKR'],'Saudi Arabia':['sa','SAU'],Iran:['ir','IRN'],Pakistan:['pk','PAK'],Philippines:['ph','PHL'],Japan:['jp','JPN'],Morocco:['ma','MAR'],Poland:['pl','POL'],Iceland:['is','ISL'],'United Arab Emirates':['ae','ARE']};

type Entry={name:string;n:string;forms:string[];codes:string[]};
type Index={entries:Entry[];exact:Map<string,{name:string;sub:number}[]>};
let cache:Index|null=null;
function index():Index{
  if(cache)return cache;
  const aliases=new Map<string,Set<string>>(),codes=new Map<string,string[]>();
  const addAlias=(k:string,name:string)=>{const n=norm(k);if(n)(aliases.get(name)??aliases.set(name,new Set()).get(name)!).add(n)};
  for(const [k,v] of Object.entries(ALIASES))addAlias(k,v);
  for(const c of COUNTRIES){for(const a of c.aliases)addAlias(a,c.name);codes.set(c.name,[c.id,ISO3[c.id]])}
  for(const [n,[a2,a3]] of Object.entries(DECOY_ISO))if(!codes.has(n))codes.set(n,[a2,a3]);
  const entries:Entry[]=GUESS_NAMES.map(name=>({name,n:norm(name),forms:[norm(name),...(aliases.get(name)??[])],codes:(codes.get(name)??[]).filter(Boolean).map(norm)}));
  const exact=new Map<string,{name:string;sub:number}[]>();
  const put=(k:string,name:string,sub:number)=>{const key=compact(k);if(!key)return;const a=exact.get(key)??exact.set(key,[]).get(key)!;if(!a.some(x=>x.name===name&&x.sub<=sub))a.push({name,sub})};
  for(const e of entries){put(e.n,e.name,0);for(const f of e.forms.slice(1))put(f,e.name,1);e.codes.forEach((c,i)=>put(c,e.name,2+i))}
  return cache={entries,exact};
}

const better=(a:{name:string;sub:number},b:{name:string;sub:number})=>a.sub-b.sub||a.name.length-b.name.length||a.name.localeCompare(b.name);

// Exact match only (canonical name, alias, ISO alpha-2 or alpha-3), through the same normalizer. Returns the canonical name or null.
export function resolveExact(input:string):string|null{
  const hits=index().exact.get(compact(norm(input)));
  return hits?.length?[...hits].sort(better)[0].name:null;
}

function score(e:Entry,q:string,qc:string,ex:Map<string,{name:string;sub:number}[]>):{tier:number;sub:number}|null{
  const hit=ex.get(qc)?.filter(h=>h.name===e.name).sort(better)[0];
  if(hit)return{tier:0,sub:hit.sub};
  const fc=e.forms.map(compact);
  if(e.forms.some((f,i)=>f.startsWith(q)||fc[i].startsWith(qc)))return{tier:1,sub:0};
  const qw=q.split(' ');
  if(e.forms.some(f=>{const w=f.split(' ');return qw.every(x=>w.some(y=>y.startsWith(x)))}))return{tier:2,sub:0};
  if(e.forms.some((f,i)=>f.includes(q)||fc[i].includes(qc)))return{tier:3,sub:0};
  if(qc.length>=3&&e.forms.some(f=>lev(f,q)<=2))return{tier:4,sub:0};
  return null;
}

// Ranked suggestions for the dropdown (canonical names, each once, at most `limit`).
export function rankSuggestions(input:string,limit=5):string[]{
  const q=norm(input);if(!q)return[];
  const qc=compact(q),{entries,exact}=index();
  const hits:{name:string;tier:number;sub:number}[]=[];
  for(const e of entries){const s=score(e,q,qc,exact);if(s)hits.push({name:e.name,...s})}
  hits.sort((a,b)=>a.tier-b.tier||a.sub-b.sub||a.name.length-b.name.length||a.name.localeCompare(b.name));
  return hits.slice(0,limit).map(h=>h.name);
}

// Arrow-key selection, tied to the exact query it was made for: a later edit makes `query` stale, so it can never point at a removed row.
export type Nav={index:number;query:string}|null;

// Next highlighted row for ArrowDown (+1) / ArrowUp (-1), wrapping. A selection made for a different query counts as "none yet".
export function moveNav(nav:Nav,query:string,len:number,dir:1|-1):number{const cur=nav&&nav.query===query?nav.index:-1;return dir===1?(cur+1)%len:(cur<=0?len-1:cur-1)}

// What Enter submits, decided from the CURRENT input value and the CURRENT suggestions (never from stale state):
// 1) an exact normalized match, 2) the row the user explicitly arrowed to for this very query, 3) the top suggestion, else null.
export function pickSubmission(input:string,suggestions:string[],nav:Nav):string|null{
  const exact=resolveExact(input);if(exact)return exact;
  if(nav&&nav.query===input&&Number.isInteger(nav.index)&&nav.index>=0&&nav.index<suggestions.length)return suggestions[nav.index];
  return suggestions[0]??null;
}
