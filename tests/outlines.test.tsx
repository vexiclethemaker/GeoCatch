import {describe,it,expect} from 'vitest';
import {render} from '@testing-library/react';
import {renderToStaticMarkup} from 'react-dom/server';
import OutlineShape from '@/components/OutlineShape';
import AutoHints from '@/components/AutoHints';
import {outline,outline50,outlineBounds,outlineRings,outlineSource} from '@/lib/geo';
import micro from '@/data/microstate-outlines.json';
import {COUNTRIES} from '@/data/countries';
import {generatePlate} from '@/lib/licensePlateGenerator';
import {hash,rng} from '@/lib/seed';

const upgraded=['052','212','048','492','520','470','807','585'];
const vertexCount=(d:string)=>(d.match(/[ML]/g)||[]).length;
const rings=(d:string)=>d.split('M').filter(Boolean).map(r=>{
  const points=[...r.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(m=>[Number(m[1]),Number(m[2])]);
  return {x0:Math.min(...points.map(p=>p[0])),y0:Math.min(...points.map(p=>p[1])),x1:Math.max(...points.map(p=>p[0])),y1:Math.max(...points.map(p=>p[1]))};
});

describe('v33 targeted outline audit',()=>{
  it.each(upgraded)('%s uses attributed fine geometry and renders every ring',num=>{
    const f=micro.features.find(f=>f.id===num)!;
    expect(f.properties.resolution).toBe('geoBoundaries');
    expect(f.properties.sourceURL).toContain('geoboundaries.org');
    expect(f.properties.rings).toBe(outlineRings(num));
    expect(outlineSource(num)).toBe('geoBoundaries');
    expect(vertexCount(outline(num))).toBeGreaterThanOrEqual(200);
    expect(vertexCount(outline(num))).toBeGreaterThanOrEqual(vertexCount(outline50(num))*2);
    expect(rings(outline(num))).toHaveLength(outlineRings(num));
  });
  it.each([130,260,520])('US retains all 127 rings in three separated regions at size %s',size=>{
    const s=size/260;
    const r=rings(outline('840',size));
    const main=r.filter(b=>b.y1<=171*s);
    const alaska=r.filter(b=>b.y0>=181*s&&b.x1<=144*s);
    const hawaii=r.filter(b=>b.y0>=181*s&&b.x0>=154*s);
    expect(outlineSource('840')).toBe('50m inset');
    expect(outlineRings('840')).toBe(127);
    expect(r).toHaveLength(127);
    expect([main.length,alaska.length,hawaii.length]).toEqual([52,68,7]);
    for(const [group,minWidth] of [[main,230],[alaska,110],[hawaii,89]] as const){
      expect(Math.max(...group.map(b=>b.x1))-Math.min(...group.map(b=>b.x0))).toBeGreaterThanOrEqual(minWidth*s);
    }
    const b=outlineBounds('840',size)!;
    expect(b[0][0]).toBeGreaterThanOrEqual(13*s);
    expect(b[0][1]).toBeGreaterThanOrEqual(13*s);
    expect(b[1][0]).toBeLessThanOrEqual(247*s);
    expect(b[1][1]).toBeLessThanOrEqual(247*s);
  });
  it('retains 195 countries, corrected Tonga tier and deterministic South Africa preview',()=>{
    expect(COUNTRIES).toHaveLength(195);
    expect(COUNTRIES.find(c=>c.id==='to')?.wildcardClues[0].tier2).toBe('Only Pacific island kingdom never annexed as a colony.');
    const plate=decodeURIComponent(generatePlate('za',rng(hash('za-0'))).src);
    expect(plate).toContain('AK TY 87 GP');
    expect(plate).toContain('stroke="#1e3a8a"');
  });
});

describe('v33.1 US inset frames',()=>{
  const d=outline('840');
  it('renders precisely two unfilled theme-aware hairline rectangles without changing the 127-ring path',()=>{
    const {container}=render(<svg viewBox="0 0 260 260"><OutlineShape countryId="us" d={d}/></svg>);
    const frames=Array.from(container.querySelectorAll('rect'));
    expect(frames).toHaveLength(2);
    for(const frame of frames){
      expect(frame.getAttribute('fill')).toBe('none');
      expect(frame.getAttribute('stroke-width')).toBe('1');
      expect(frame.getAttribute('vector-effect')).toBe('non-scaling-stroke');
      expect(frame.getAttribute('class')).toContain('dark:stroke-[#f3f4f6]');
    }
    const paths=container.querySelectorAll('path');
    expect(paths).toHaveLength(1);
    expect(paths[0].getAttribute('d')).toBe(d);
    expect(rings(d)).toHaveLength(127);
  });
  it.each([[320,280],[238,280],[96,96]])('contains each inset with clearance in a %sx%s viewport', (w,h)=>{
    const {container}=render(<svg width={w} height={h} viewBox="0 0 260 260"><OutlineShape countryId="us" d={d}/></svg>);
    const frames=Array.from(container.querySelectorAll('rect')).map(r=>{
      const x0=Number(r.getAttribute('x')),y0=Number(r.getAttribute('y'));
      return {x0,y0,x1:x0+Number(r.getAttribute('width')),y1:y0+Number(r.getAttribute('height'))};
    });
    const scale=Math.min(w,h)/260;
    const r=rings(d);
    const main=r.filter(b=>b.y1<=171);
    const alaska=r.filter(b=>b.y0>=181&&b.x1<=144);
    const hawaii=r.filter(b=>b.y0>=181&&b.x0>=154);
    expect([main.length,alaska.length,hawaii.length]).toEqual([52,68,7]);
    for(const [i,group] of [alaska,hawaii].entries()){
      const f=frames[i];
      // The 1px frame and 2px outline have a combined 1.5px half-stroke clearance.
      for(const b of group){
        expect(Math.min(b.x0-f.x0,b.y0-f.y0,f.x1-b.x1,f.y1-b.y1)*scale).toBeGreaterThan(1.5);
      }
      expect(Math.min(f.x0,f.y0,260-f.x1,260-f.y1)*scale).toBeGreaterThan(0.5);
    }
    expect((frames[1].x0-frames[0].x1)*scale).toBeGreaterThan(1);
    expect((frames[0].y0-Math.max(...main.map(b=>b.y1)))*scale).toBeGreaterThan(1.5);
  });
  it('does not add rectangles for any other country',()=>{
    for(const c of COUNTRIES.filter(c=>c.id!=='us')){
      const markup=renderToStaticMarkup(<svg><OutlineShape countryId={c.id} d="M14,14L246,246Z"/></svg>);
      expect(markup).not.toContain('<rect');
    }
  });
  it('passes the US country ID to the shared GeoRush hint renderer',()=>{
    const {container}=render(<AutoHints countryId="us" sil={d} showOutline={true} showFlag={false}/>);
    expect(container.querySelectorAll('svg rect')).toHaveLength(2);
  });
});
