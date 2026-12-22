// Daily / Standard mode round format, shared by Game.tsx and the practice round (components/Tutorial.tsx). Values unchanged from v18.2.
export const DUR=60,START=6000,DRAIN=100,PEN=250,CD=5,HINTS=[250,750,1250];   // 60s, 6,000 pts, -100/s, -250 per wrong guess, 5s between hints, hint costs
export const fmt=(s:number)=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
