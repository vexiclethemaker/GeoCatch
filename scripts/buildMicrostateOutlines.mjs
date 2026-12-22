// Extracts high-detail (10m) outlines for tiny / fragmented / blocky-at-50m countries into data/microstate-outlines.json,
// so Hint 2 can draw them without shipping the full countries-10m.json (~3 MB) to the browser. 50m has only ~20-80 vertices for these shapes.
// Add a country: put its numeric id (the Country.num value) in IDS and run `npm run build:microstates`.
// Every ring of a MultiPolygon is kept (all islands), never just the largest polygon.
// world-atlas's 10m file drops some small islands (e.g. Bahrain has 1 polygon, Cabo Verde 9). For ids in COMPLETE_FROM_NE the script
// also reads Natural Earth's own 10m countries GeoJSON (the source world-atlas is built from) and uses it when it has MORE polygons.
// Set NE_FILE=/path/ne_10m_admin_0_countries.geojson to use a local copy instead of downloading.
import {createRequire} from 'node:module';
import {writeFileSync,readFileSync,existsSync} from 'node:fs';
import {geoArea} from 'd3-geo';
const require=createRequire(import.meta.url);
const {feature,merge}=require('topojson-client');
const world=require('world-atlas/countries-10m.json');
const IDS=['020','028','044','048','052','084','096','108','132','174','196','262','212','222','226','748','270','308','624','388','296','414','422','426','438','442','462','470','584','480','583','492','520','807','585','634','659','662','670','882','674','678','690','702','798','383','275']; // ad, ag, bs, bh, bb, bz, bn, bi, cv, km, cy, dj, dm, sv, gq, sz, gm, gd, lb, ls, li, lu, mv, mt, mh, mu, fm, mc, nr, mk, pw, qa, kn, lc, vc, ws, sm, st (tiny, fragmented or blocky at 50m)
// Features already in data/microstate-outlines.json are kept exactly as they are. REBUILD_ALL=1 regenerates Natural Earth entries only; curated geoBoundaries entries are preserved.
// MERGE_WITH: world-atlas draws some islands as several id-less features. Cyprus (196) is split into the Republic, N. Cyprus, the UN buffer zone and the two British bases;
// they are dissolved into ONE shape (shared borders removed) so Hint 2 shows the whole island without internal lines.
const MERGE_WITH={'196':['N. Cyprus','Cyprus U.N. Buffer Zone','Dhekelia','Akrotiri']};
const COMPLETE_FROM_NE=['048','132']; // bh (1 -> 7 polygons), cv (9 -> 11)
// Mauritius (480): Agaléga and Rodrigues lie hundreds of km away and would shrink the main island to a speck, so only the main island is drawn.
const MAIN_ONLY=['480'];
const NE_URL='https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson';
const round=a=>typeof a[0]==='number'?a.map(n=>Math.round(n*1e5)/1e5):a.map(round); // ~1 m precision is plenty
// A sliver islet wound the wrong way reads as "the whole globe minus the islet" to d3 (area over a hemisphere) and wrecks the outline: reverse its rings.
const rewind=g=>{const fix=p=>geoArea({type:'Polygon',coordinates:p})>2*Math.PI?p.map(r=>[...r].reverse()):p;return {type:g.type,coordinates:g.type==='MultiPolygon'?g.coordinates.map(fix):fix(g.coordinates)}};
const polys=g=>g.type==='MultiPolygon'?g.coordinates.length:1;
const all=feature(world,world.objects.countries).features;
const OUT=new URL('../data/microstate-outlines.json',import.meta.url);
const existing=existsSync(OUT)?JSON.parse(readFileSync(OUT,'utf8')).features:[];
const kept=process.env.REBUILD_ALL?existing.filter(f=>f.properties?.resolution==='geoBoundaries'):existing;
const todo=IDS.filter(id=>!kept.some(f=>f.id===id));
let ne=null;
if(COMPLETE_FROM_NE.some(id=>todo.includes(id))){const txt=process.env.NE_FILE?readFileSync(process.env.NE_FILE,'utf8'):await (await fetch(NE_URL)).text();ne=JSON.parse(txt).features}
const features=IDS.map(id=>{const old=kept.find(f=>f.id===id);if(old){console.log(`${id} ${old.properties?.name}: kept as is`);return old}
  const f=all.find(f=>String(f.id).padStart(3,'0')===id||(id==='383'&&f.properties?.name==='Kosovo'));if(!f)throw new Error('not in 10m: '+id);
  let geom=f.geometry,src='world-atlas 10m';
  if(MERGE_WITH[id]){const parts=world.objects.countries.geometries.filter(g=>String(g.id).padStart(3,'0')===id||MERGE_WITH[id].includes(g.properties?.name));geom=merge(world,parts);src=`world-atlas 10m, ${parts.length} features dissolved into one`}
  if(COMPLETE_FROM_NE.includes(id)){const n=ne.find(x=>String(x.properties.ISO_N3).padStart(3,'0')===id);
    if(n&&polys(n.geometry)>polys(geom)){geom=n.geometry;src='Natural Earth 10m'}}
  if(MAIN_ONLY.includes(id)){geom={type:'Polygon',coordinates:[...geom.coordinates].sort((a,b)=>b[0].length-a[0].length)[0]};src+=', main island only'}
  // Palau (585): the remote south-western islets would shrink the main group to a speck, so only the islands east of 133°E are drawn.
  if(id==='585'){geom={type:'MultiPolygon',coordinates:geom.coordinates.filter(p=>p[0][0][0]>133)};src+=', main island group only'}
  console.log(`${id} ${f.properties?.name}: ${polys(geom)} polygon(s) from ${src}`);
  return {type:'Feature',id,properties:{name:f.properties?.name},geometry:rewind({type:geom.type,coordinates:round(geom.coordinates)})}});
const out=JSON.stringify({type:'FeatureCollection',features});
writeFileSync(OUT,out);
console.log(`wrote data/microstate-outlines.json: ${features.length} features, ${(out.length/1024).toFixed(1)} KB`);
