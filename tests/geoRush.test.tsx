// GeoRush timing + cooldown with the shared GuessInput. A seeded Math.random makes the run (and so the round-1 answer) reproducible.
import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
import {render,screen,fireEvent,act} from '@testing-library/react';
import GeoRush from '@/components/GeoRush';
import {COUNTRIES} from '@/data/countries';
import {rng} from '@/lib/seed';
import {storageKey} from '@/lib/launch';

// Advance in 500ms slices so React commits between ticks (the clock interval is created by an effect after 'live' renders).
const wait=(ms:number)=>{for(let left=ms;left>0;left-=500)act(()=>{vi.advanceTimersByTime(Math.min(500,left))})};
const box=()=>screen.getByRole('textbox') as HTMLInputElement;
const type=(v:string)=>fireEvent.change(box(),{target:{value:v}});
const enter=()=>fireEvent.keyDown(box(),{key:'Enter'});
let answer='',wrongName='';
beforeEach(()=>{
  vi.useFakeTimers({toFake:['setTimeout','clearTimeout','setInterval','clearInterval','Date','performance','requestAnimationFrame','cancelAnimationFrame']});vi.setSystemTime(1e6);
  // First 59 draws of buildRun() are the Fisher-Yates shuffle; replay them to learn round 1's country.
  const a=[...COUNTRIES],r=rng(42);for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
  answer=a[0].name;wrongName=answer==='France'?'Germany':'France';
  const m=rng(42);vi.spyOn(Math,'random').mockImplementation(m)});
afterEach(()=>vi.useRealTimers());

describe('GeoRush on the shared GuessInput',()=>{
  it('2s lead-in holds the clock at 0:20, then it runs; the cooldown drops submits for 1s without counting them',()=>{
    render(<GeoRush onMenu={()=>{}}/>);
    wait(1900);expect(screen.getByLabelText('Time left').textContent).toBe('0:20');expect(box().disabled).toBe(true);
    wait(100);expect(box().disabled).toBe(false);                       // clock starts at 2000ms
    wait(3000);expect(screen.getByLabelText('Time left').textContent).toBe('0:17');
    type(wrongName);enter();expect(box().placeholder).toBe('Wait a second…');
    type('spain');wait(500);enter();expect(box().value).toBe('spain');   // dropped, text kept
    wait(600);enter();                                                   // 1.1s after the first wrong guess: accepted as wrong #2
    expect(box().value).toBe('');
    fireEvent.click(screen.getByText('⏭ Skip round'));
    expect(screen.getByRole('dialog',{name:'Round result'}).textContent).toMatch(/Skipped — it was .*\+0 pts · 4\.1s · 2 wrong/);
  });
  it('a correct guess scores 2,000 - 100/s - 100 per wrong guess, and Enter submits it without clicking',()=>{
    render(<GeoRush onMenu={()=>{}}/>);wait(2000+3000);
    type(wrongName);enter();wait(1000);
    type(answer.toLowerCase());enter();                                   // exact match typed in lower case
    expect(screen.getByRole('dialog',{name:'Round result'}).textContent).toMatch(new RegExp(`✓ ${answer}\\+1,500 pts · 4\\.0s · 1 wrong`));
  });
  it('a round that times out ends at 20s and unmount leaves no timers',()=>{
    const base=vi.getTimerCount();const {unmount}=render(<GeoRush onMenu={()=>{}}/>);wait(2000+20000);
    expect(screen.getByRole('dialog',{name:'Round result'}).textContent).toMatch(/Time's up/);
    unmount();expect(vi.getTimerCount()).toBe(base)});
  it('the cooldown and the typed text do not leak into the next round',()=>{
    render(<GeoRush onMenu={()=>{}}/>);wait(2000+1000);type(wrongName);enter();type('keep');
    fireEvent.click(screen.getByText('⏭ Skip round'));wait(2400);        // result banner auto-advances to round 2
    expect(screen.getAllByText(/Round 2 \/ 10/).length).toBeGreaterThan(0);wait(2000);
    expect(box().value).toBe('');expect(box().placeholder).toBe('Guess the country…');expect(box().disabled).toBe(false)});
});

describe('launch high scores',()=>{
  it('ignores the pre-launch best, then records and retains a genuinely completed run',()=>{
    localStorage.setItem('geocue:v1:rush_best','{"score":20000}');
    render(<GeoRush onMenu={()=>{}}/>);
    expect(screen.getByText('HARD')).toBeTruthy();
    wait(3000);type(answer);enter();
    for(let n=2;n<=10;n++){
      fireEvent.click(screen.getByRole('button',{name:`Round ${n} →`}));
      fireEvent.click(screen.getByText('⏭ Skip round'));
    }
    fireEvent.click(screen.getByText('See recap →'));
    expect(screen.getByText(/GeoRush recap/)).toBeTruthy();
    expect(JSON.parse(localStorage.getItem(storageKey('rush_best'))!)).toEqual({score:1900});
    expect(localStorage.getItem('geocue:v1:rush_best')).toBe('{"score":20000}');
  });
});
