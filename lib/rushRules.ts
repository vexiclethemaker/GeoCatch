// Round format shared by GeoRush and the first-time practice round (components/Tutorial.tsx), so the tutorial can never drift
// from the real mode. Values are unchanged from v18.2.
export const ROUNDS=10,LIMIT=20,LEAD=2000;           // 10 rounds, 20s each, 2s ready buffer before the clock starts
export const START=20000,ROUND_MAX=START/ROUNDS;     // 20,000 run score = 10 rounds x 2,000
export const DRAIN=100,PEN=100;                      // pts lost per second / per wrong guess
export const COOLDOWN=1000;                          // ms during which submits are ignored after a wrong guess
export const MIN_SOLVE=100;                          // a correct answer before the clock runs out is always worth at least this
export const OUTLINE_AT=12,FLAG_AT=5;                // auto hints (seconds remaining). Free: no hint-button penalty applies.
export const TIER_SCALE=60/LIMIT;                    // Wildcard tiers are tuned for a 60s clock; compressed onto 20s
export const clock=(s:number)=>`0:${String(Math.max(0,s)).padStart(2,'0')}`;
export const flagSrc=(id:string)=>`/flags/${id}.svg`;
