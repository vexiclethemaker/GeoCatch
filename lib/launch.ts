// Fixed UTC epoch for launch. Set NEXT_PUBLIC_LAUNCH_DATE before the production
// build if Day 1 is scheduled for a different date; never derive this from rebuild time.
export const LAUNCH_DATE=process.env.NEXT_PUBLIC_LAUNCH_DATE||'2026-12-22';
const parsed=new Date(LAUNCH_DATE+'T00:00:00Z');
if(!/^\d{4}-\d{2}-\d{2}$/.test(LAUNCH_DATE)||!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==LAUNCH_DATE){
  throw new Error('NEXT_PUBLIC_LAUNCH_DATE must be a valid UTC date (YYYY-MM-DD)');
}

// A new launch namespace ignores pre-release state without erasing anyone else's storage.
// Local development and Vercel previews have their own namespaces.
const stage=process.env.NODE_ENV==='development'?'dev':process.env.NEXT_PUBLIC_VERCEL_ENV==='preview'?'preview':'launch';
export const storageKey=(name:string)=>`geocue:${stage}:${LAUNCH_DATE}:${name}`;
