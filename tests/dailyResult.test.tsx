import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
import {render,screen,fireEvent,act} from '@testing-library/react';
import Game from '@/components/Game';
import {COUNTRIES} from '@/data/countries';
import {hash,rng,dayNumber} from '@/lib/seed';
import {LAUNCH_DATE,storageKey} from '@/lib/launch';
import {TUTORIAL_KEY} from '@/components/Tutorial';
import {resultNote} from '@/lib/dailyResult';

vi.mock('@/components/HeroGlobe',()=>({default:()=>null}));
const date=LAUNCH_DATE,doneKey=storageKey('done:'+date);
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
    const legacy={['gc-done-'+date]:'{"s":0}','gc-streak':JSON.stringify({last:date,n:42}),['dailyStartTime:'+date]:String(Date.now()-60000),['gc-run-'+date]:'{"w":99,"h":3}',
      ['geocue:v1:done:'+date]:'{"s":0,"solved":true}', 'geocue:v1:streak':JSON.stringify({last:date,n:99}),['geocue:v1:start:'+date]:String(Date.now()-60000),['geocue:v1:run:'+date]:'{"w":99,"h":3}','geocue:v1:rush_best':'{"score":20000}','geocue:v1:unlocked':'1','geocue:v1:tutorial_done':'1'};
    Object.entries(legacy).forEach(([k,v])=>localStorage.setItem(k,v));
    mount();expect(screen.queryByText(/42-day streak/)).toBeNull();begin();
    expect(screen.queryByText('MISSED')).toBeNull();expect(screen.getByRole('textbox')).not.toHaveProperty('disabled',true);
    expect(JSON.parse(localStorage.getItem(storageKey('streak'))!)).toEqual({last:date,n:1});
    Object.entries(legacy).forEach(([k,v])=>expect(localStorage.getItem(k)).toBe(v));
  });
  it('keeps the floor note exclusive to correct answers',()=>{
    expect(resultNote({s:0,solved:true})).toContain('decay floor');
    expect(resultNote({s:0,solved:false})).not.toContain('decay floor');
  });
});

describe('Day 1 launch',()=>{
  it('starts at puzzle #1 and advances at UTC midnight, not on rebuild',()=>{
    expect(dayNumber()).toBe(1);
    const zero=new Date(date+'T00:00:00Z').getTime();
    vi.setSystemTime(zero-1);expect(dayNumber()).toBe(0);
    vi.setSystemTime(zero+86400000-1);expect(dayNumber()).toBe(1);
    vi.setSystemTime(zero+86400000);expect(dayNumber()).toBe(2);
  });
  it('shows HARD before starting and hides Test Run and the mock checkout',()=>{
    mount();
    expect(screen.getByRole('button',{name:/GeoRush HARD/})).toBeTruthy();
    expect(screen.queryByRole('button',{name:/Test Run/})).toBeNull();
    const unlimited=screen.getByRole('button',{name:/Unlimited/}) as HTMLButtonElement;
    expect(unlimited.disabled).toBe(true);
    expect(screen.queryByText(/simulate purchase/i)).toBeNull();
    expect(screen.queryByText(/day streak/)).toBeNull();
    expect(localStorage.getItem(storageKey('rush_best'))).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:/GeoRush HARD/}));
    expect(screen.getByText('HARD')).toBeTruthy();
    expect(screen.getByLabelText('Time left').textContent).toBe('0:20');
  });
  it('keeps daily and GeoRush locked before launch and enables them at midnight without a reload',()=>{
    const zero=new Date(date+'T00:00:00Z').getTime();
    vi.setSystemTime(zero-1000);
    mount();
    expect((screen.getByRole('button',{name:/Daily opens/}) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button',{name:/GeoRush HARD/}) as HTMLButtonElement).disabled).toBe(true);
    wait(1000);
    expect((screen.getByRole('button',{name:'Daily Challenge #1'}) as HTMLButtonElement).disabled).toBe(false);
    expect((screen.getByRole('button',{name:/GeoRush HARD/}) as HTMLButtonElement).disabled).toBe(false);
  });
  it('ignores old tutorial and unlock flags on a fresh launch',()=>{
    localStorage.removeItem(TUTORIAL_KEY);
    localStorage.setItem('geocue:v1:tutorial_done','1');
    localStorage.setItem('geocue:v1:unlocked','1');
    mount();wait(1200);
    expect(screen.getAllByText('Skip tutorial').length).toBeGreaterThan(0);
    expect(localStorage.getItem(TUTORIAL_KEY)).toBeNull();
  });
});
