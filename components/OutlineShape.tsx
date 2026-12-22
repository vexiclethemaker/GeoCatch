// The border outline shape, used inside a 260x260 <svg> by Hint 2 (Game), the auto-hint row (AutoHints) and /dev.
// Extreme atoll nations (land covers under 0.5% of the box) also get a minimum-size dot on each tiny ring, so the island layout stays readable.
const BOX=260,SPARSE=0.005,TINY=6,DOT=6; // DOT: on-screen diameter in px, the same at any svg size

export function markerDots(d:string):[number,number][]{
  const rings=d.split('M').filter(Boolean).map(s=>(s.match(/-?[\d.]+(?:e-?\d+)?,-?[\d.]+(?:e-?\d+)?/g)||[]).map(p=>p.split(',').map(Number)));
  let area=0;
  for(const r of rings){let t=0;r.forEach(([x,y],i)=>{const [u,v]=r[(i+1)%r.length];t+=x*v-u*y});area+=Math.abs(t/2)}
  if(rings.length<3||area/(BOX*BOX)>=SPARSE)return [];
  return rings.flatMap(r=>{const xs=r.map(p=>p[0]),ys=r.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    return Math.max(x1-x0,y1-y0)<TINY?[[(x0+x1)/2,(y0+y1)/2] as [number,number]]:[]});
}

// Decorative frames around the existing US inset regions in the 260 × 260 viewBox.
// The 127-ring silhouette remains a single, unmodified path.
const US_INSET_FRAMES=[
  {x:8,y:175,width:137,height:77}, // Alaska
  {x:149,y:175,width:103,height:77}, // Hawaii
] as const;

export default function OutlineShape({d,countryId}:{d:string;countryId?:string}){
  return <>
    {countryId==='us'&&d&&US_INSET_FRAMES.map(frame=><rect key={frame.x} {...frame} fill="none" stroke="#1E1E1E" strokeOpacity={0.32} strokeWidth={1} vectorEffect="non-scaling-stroke" className="dark:stroke-[#f3f4f6]" aria-hidden="true"/>)}
    <path d={d} fill="#E5E5E0" stroke="#1E1E1E" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" className="dark:fill-white/[.08] dark:stroke-[#f3f4f6]"/>
    {markerDots(d).map(([x,y],i)=><path key={i} d={`M${x},${y}h.01`} strokeWidth={DOT} strokeLinecap="round" vectorEffect="non-scaling-stroke" className="stroke-[#1E1E1E] dark:stroke-[#f3f4f6]"/>)}
  </>;
}
