import {LAUNCH_DATE} from './launch';
export const utcDate=()=>new Date().toISOString().slice(0,10);
export function hash(s:string){let h=1779033703^s.length;for(let i=0;i<s.length;i++){h=Math.imul(h^s.charCodeAt(i),3432918353);h=(h<<13)|(h>>>19)}return h>>>0}
export function rng(seed:number){return()=>{seed|=0;seed=(seed+0x6d2b79f5)|0;let t=Math.imul(seed^(seed>>>15),1|seed);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}}
export const dayNumber=(date=utcDate())=>Math.floor((Date.parse(date)-Date.parse(LAUNCH_DATE))/864e5)+1;
export function lev(a:string,b:string){const d=Array.from({length:a.length+1},(_,i)=>[i,...Array(b.length).fill(0)]);for(let j=1;j<=b.length;j++)d[0][j]=j;for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[a.length][b.length]}
// Wildcard clue variant: seed = hash(countryId + mode + roundIndex). Daily uses the puzzle number as roundIndex, so a given day is reproducible.
export const wildcardSeed=(countryId:string,mode:string,roundIndex:number)=>hash(countryId+mode+roundIndex);
// Maps a seed to 0..n-1. `avoid` (the variant a non-daily run just showed for this country) is stepped past so replays rotate.
export function pickVariant(seed:number,n:number,avoid?:number){let v=Math.floor(rng(seed)()*n);if(avoid!==undefined&&n>1&&v===avoid)v=(v+1)%n;return v}
