import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
import {render,screen,fireEvent,act} from '@testing-library/react';
import Game from '@/components/Game';
import {COUNTRIES} from '@/data/countries';
import {hash,rng} from '@/lib/seed';
import {TUTORIAL_KEY} from '@/components/Tutorial';
import {resultNote} from '@/lib/dailyResult';

vi.mock('@/components/HeroGlobe',()=>({default:()=>null}));
const date='2026-01-01',doneKey='geocue:v1:done:'+date;
const answer=COUNTRIES[Math.floor(rng(hash('geocatch-'+date))()*COUNTRIES.length)].name;
const wrongAnswer=COUNTRIES.find(c=>c.name!==answer)!.name;
const wait=(ms:number)=>act(()=>{vi.advanceTimersByTime(ms)});
const mount=()=>render(<Game season="winter" setSeason={()=>{}} dark={false} setDark={()=>{}}/>);
const begin=()=>{fireEvent.click(screen.getByRole('button',{name:'Daily Challenge #1'}));wait(2800);wait(930)};
const submit=(value:string)=>{const box=screen.getByRole('textbox');fireEvent.change(box,{target:{value}});fireEvent.keyDown(box,{key:'Enter'})};
beforeEach(()=>{vi.useFakeTimers();vi.setSystemTime(new Date(date+'T12:00:00Z'));localStorage.setItem(TUTORIAL_KEY,'1')});
afterEach(()=>vi.useRealTimers());

describe('daily result status',()=>{
  it('preserves positive points and keeps the old scoring formula',()=>{
    mount();begin();wait(3000);submit(wrongAnswer);wait(200);submit(answer);
    expect(screen.getByText('SOLVED')).toBeTruthy();
    expect(screen.getByText('Solved · 5,430 pts (−570 from start)')).toBeTruthy();
    expect(JSON.parse(localStorage.getItem(doneKey)!)).toEqual({s:5430,solved:true});
  });
  it('separates a zero-point solve from a miss and preserves it on return and reload',()=>{
    const view=mount();begin();wait(58000);submit(wrongAnswer);wait(200);submit(answer);
    expect(screen.getByText('SOLVED')).toBeTruthy();
    expect(screen.getByText('Solved · 0 pts (decay floor)')).toBeTruthy();
    expect(JSON.parse(localStorage.getItem(doneKey)!)).toEqual({s:0,solved:true});
    fireEvent.click(screen.getByRole('button',{name:'Menu'}));
    expect(screen.getByText('SOLVED')).toBeTruthy();
    view.unmount();mount();
    expect(screen.getByText('Solved · 0 pts (decay floor)')).toBeTruthy();
  });
  it('shows MISSED when time runs out and persists the explicit outcome',()=>{
    mount();begin();wait(60000);
    expect(screen.getByText('MISSED')).toBeTruthy();
    expect(screen.getByText('Missed · 0 pts (time expired)')).toBeTruthy();
    expect(JSON.parse(localStorage.getItem(doneKey)!)).toEqual({s:0,solved:false});
  });
  it('ignores legacy daily locks, timers, hints and streak without deleting them',()=>{
    const legacy={'gc-done-2026-01-01':'{"s":0}','gc-streak':'{"last":"2026-01-01","n":42}','dailyStartTime:2026-01-01':String(Date.now()-60000),'gc-run-2026-01-01':'{"w":99,"h":3}'};
    Object.entries(legacy).forEach(([k,v])=>localStorage.setItem(k,v));
    mount();expect(screen.queryByText(/42-day streak/)).toBeNull();begin();
    expect(screen.queryByText('MISSED')).toBeNull();expect(screen.getByRole('textbox')).not.toHaveProperty('disabled',true);
    expect(JSON.parse(localStorage.getItem('geocue:v1:streak')!)).toEqual({last:date,n:1});
    Object.entries(legacy).forEach(([k,v])=>expect(localStorage.getItem(k)).toBe(v));
  });
  it('keeps the floor note exclusive to correct answers',()=>{
    expect(resultNote({s:0,solved:true})).toContain('decay floor');
    expect(resultNote({s:0,solved:false})).not.toContain('decay floor');
  });
});
