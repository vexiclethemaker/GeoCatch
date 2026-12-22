import {feature,merge} from 'topojson-client';
import {geoMercator,geoPath,geoCentroid,geoAlbers,geoConicEqualArea} from 'd3-geo';
// 110m: coarse, cheap to redraw every frame. Used only for the menu globe's base land/border layers (it has no Andorra, Antigua and Barbuda, etc.).
import world110 from 'world-atlas/countries-110m.json';
// 50m: includes microstates and small islands. Used for everything country-specific (Hint 2 outlines, the highlighted daily country, globe centring).
import world50 from 'world-atlas/countries-50m.json';
// Targeted 10m and geoBoundaries overrides only (data/microstate-outlines.json, built by `npm run build:microstates`). The full 10m world file is never bundled.
import micro from '@/data/microstate-outlines.json';
const w110:any=world110,w50:any=world50;
export const countries:any[]=(feature(w110,w110.objects.countries) as any).features;
export const land:any=feature(w110,w110.objects.land);
const detailed:any[]=(feature(w50,w50.objects.countries) as any).features;
// world-atlas splits Cyprus into id-less pieces (the Republic is 196, the north is 'N. Cyprus'). Dissolve them so the highlight / centring covers the whole island.
const cyprus:any={type:'Feature',id:'196',properties:{name:'Cyprus'},geometry:merge(w50,w50.objects.countries.geometries.filter((g:any)=>String(g.id).padStart(3,'0')==='196'||g.properties?.name==='N. Cyprus'))};
// world-atlas draws France together with its overseas departments (French Guiana, Réunion, Mayotte, Guadeloupe, Martinique), which would shrink Europe to a speck
// in Hint 2 and pull the menu globe's centring into the Atlantic. Keep metropolitan France only (mainland, Corsica and the small coastal islands), as Cyprus is handled above.
const franceSrc:any=detailed.find(f=>String(f.id).padStart(3,'0')==='250');
const france:any=franceSrc&&{...franceSrc,geometry:{type:'MultiPolygon',coordinates:franceSrc.geometry.coordinates.filter((p:any)=>p[0].every(([x,y]:number[])=>x>-10&&x<12&&y>40&&y<53))}};
// Same for the Netherlands (Caribbean islands), New Zealand (Tokelau, Chatham and subantarctic islands) and Norway (Svalbard, Jan Mayen) and Portugal (Azores, Madeira).
const boxed=(id:string,x0:number,x1:number,y0:number,y1:number)=>{const s:any=detailed.find(f=>String(f.id).padStart(3,'0')===id);return {...s,geometry:{type:'MultiPolygon',coordinates:s.geometry.coordinates.filter((p:any)=>p[0].every(([x,y]:number[])=>x>x0&&x<x1&&y>y0&&y<y1))}}};
const mainland:Record<string,any>={'528':boxed('528',0,10,49,55),'554':boxed('554',165,180,-48,-33),'578':boxed('578',0,35,55,72),'620':boxed('620',-10,-6,36.5,43)};
export const byNum=(n:string)=>mainland[n]??(n==='196'?cyprus:n==='250'?france:detailed.find(f=>String(f.id).padStart(3,'0')===n||(n==='383'&&f.properties?.name==='Kosovo'))??(n==='798'?(micro as any).features.find((f:any)=>f.id===n):undefined));
const overrides:any[]=(micro as any).features;
// Hint 2 source labels are shown directly in /dev. The menu globe still uses byNum / 110m.
export const outlineSource=(n:string):'10m'|'50m'|'geoBoundaries'|'50m inset'|null=>{
  const f=overrides.find(f=>f.id===n);
  return f?(f.properties?.resolution==='geoBoundaries'?'geoBoundaries':'10m'):byNum(n)?(n==='840'?'50m inset':'50m'):null;
};
const outlineFeature=(n:string)=>overrides.find(f=>f.id===n)??byNum(n);
// Padding keeps strokes inside the viewBox. fitExtent scales the country's own bounding box to fill the padded square,
// so even a microstate is drawn at full size rather than as a speck.
const PAD=14;
// Countries that straddle the 180° meridian (Fiji) are split by world-atlas into pieces at +180 and -180, which a plain Mercator would draw a whole world apart.
// Rotating the projection to the country's own longitude keeps them together; Mercator is cylindrical, so for every other country the shape is unchanged.
const lons=(c:any):number[]=>typeof c[0]==='number'?[c[0]]:c.flatMap(lons);
const crossesSeam=(f:any)=>{const l=lons(f.geometry.coordinates);return l.some(x=>x>170)&&l.some(x=>x<-170)};
const fit=(f:any,size:number)=>{const p=geoMercator();if(crossesSeam(f))p.rotate([-geoCentroid(f)[0],0]);return p.fitExtent([[PAD,PAD],[size-PAD,size-PAD]],f)};
// US only: the 50m source includes the Aleutians across the antimeridian and Hawaii far offshore.
// A single Mercator fit compresses the lower 48 and Hawaii, and stretches Alaska at high latitude.
// Keep each source polygon (including holes) but fit the three regions independently in disjoint boxes.
const usRegions=(f:any,size:number)=>{
  const groups:{main:any[];alaska:any[];hawaii:any[]}={main:[],alaska:[],hawaii:[]};
  const polygons=f.geometry.type==='MultiPolygon'?f.geometry.coordinates:[f.geometry.coordinates];
  for(const coordinates of polygons){
    const [lon,lat]=geoCentroid({type:'Polygon',coordinates});
    // Alaska is above 49°N in the source; the lower 48's islands are south of that line.
    groups[lat>49?'alaska':lon < -130?'hawaii':'main'].push(coordinates);
  }
  const scale=size/260;
  const specs=[
    {polygons:groups.main,projection:geoAlbers(),box:[[14,14],[246,170]]},
    {polygons:groups.alaska,projection:geoConicEqualArea().rotate([154,0]).parallels([55,65]),box:[[14,182],[143,246]]},
    {polygons:groups.hawaii,projection:geoMercator().rotate([157,0]),box:[[155,182],[246,246]]},
  ];
  return specs.map(({polygons,projection,box})=>{
    const region:any={type:'MultiPolygon',coordinates:polygons};
    const extent=box.map(([x,y])=>[x*scale,y*scale]) as [[number,number],[number,number]];
    const path=geoPath(projection.fitExtent(extent,region));
    return {d:path(region)||'',bounds:path.bounds(region)};
  });
};
// geoPath draws the WHOLE feature, so every polygon of a MultiPolygon (all islands) is rendered, not just the largest one.
export function outline(n:string,size=260){const f=outlineFeature(n);if(!f)return '';return n==='840'?usRegions(f,size).map(r=>r.d).join(''):geoPath(fit(f,size))(f)||''}
// QA helper: the projected pixel bounds of an outline, [[x0,y0],[x1,y1]].
// QA helper: the 50m outline even where a 10m override exists (used to prove the override is more detailed).
export function outline50(n:string,size=260){if(n==='798')return '';const f=byNum(n);if(!f)return '';return geoPath(fit(f,size))(f)||''}
// QA helper: total ring count of the outline's source geometry (every polygon of a MultiPolygon, holes included). geoPath emits one subpath per ring, so Hint 2 draws all of them.
export function outlineRings(n:string):number{const f=outlineFeature(n);if(!f)return 0;const c=f.geometry?.coordinates;if(!c)return 0;return f.geometry.type==='MultiPolygon'?c.reduce((a:number,p:any[])=>a+p.length,0):c.length}
export function outlineBounds(n:string,size=260):[[number,number],[number,number]]|null{const f=outlineFeature(n);if(!f)return null;
  if(n==='840'){
    const b=usRegions(f,size).map(r=>r.bounds);
    return [[Math.min(...b.map(x=>x[0][0])),Math.min(...b.map(x=>x[0][1]))],[Math.max(...b.map(x=>x[1][0])),Math.max(...b.map(x=>x[1][1]))]];
  }
  return geoPath(fit(f,size)).bounds(f) as any}
export const centroid=(n:string):[number,number]=>{const f=byNum(n);return f?geoCentroid(f):[0,0]};
