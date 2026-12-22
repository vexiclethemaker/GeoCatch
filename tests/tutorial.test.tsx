// Practice round (Daily / Standard rules): clock hard-paused for Steps 1-3, runs in Step 4, never touches game storage, cleans up;
// spotlight is positioned in viewport coordinates, outside the frame's backdrop-filter, and clamped inside the viewport.
import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
import {render,screen,fireEvent,act} from '@testing-library/react';
import Tutorial,{TUTORIAL_KEY} from '@/components/Tutorial';

const wait=(ms:number)=>act(()=>{vi.advanceTimersByTime(ms)});
const clockText=()=>screen.getByLabelText('Time left').textContent;
const box=()=>screen.getByRole('textbox') as HTMLInputElement;
const click=(t:string)=>fireEvent.click(screen.getByText(t));
const toLive=()=>{wait(1200);click('Next →');click('Next →');click('Start the clock ⏱')};
beforeEach(()=>{vi.useFakeTimers({toFake:['setTimeout','clearTimeout','setInterval','clearInterval','Date','performance','requestAnimationFrame','cancelAnimationFrame']});vi.setSystemTime(1e6)});
afterEach(()=>vi.useRealTimers());

describe('tutorial (Standard mode)',()=>{
  it('uses the Daily format: 1:00 clock, 6,000 pts, three hint buttons, no GeoRush wording',()=>{
    render(<Tutorial onExit={()=>{}}/>);wait(1200);
    expect(clockText()).toBe('1:00');expect(screen.getByText('6,000 pts')).toBeTruthy();
    expect(screen.getAllByText(/Hint [123] · −/).length).toBe(3);
    expect(document.body.textContent).not.toMatch(/GeoRush wording|20s round|0:20|Border outline unlocks|Flag unlocks|Round \d \/ 10/)});
  it('Steps 1-3 keep the clock paused; Step 4 runs it; scoring is -100/s and -250 per wrong guess; only the flag is stored',()=>{
    const exit=vi.fn();render(<Tutorial onExit={exit}/>);
    wait(1200);expect(screen.getByText('Step 1 of 4')).toBeTruthy();wait(15000);expect(clockText()).toBe('1:00');expect(box().disabled).toBe(true);
    click('Next →');expect(screen.getByText('Step 2 of 4')).toBeTruthy();wait(15000);expect(clockText()).toBe('1:00');
    expect((screen.getByText(/Hint 1 · −250/) as HTMLButtonElement).disabled).toBe(true);        // hints locked while paused
    click('Next →');expect(screen.getByText('Step 3 of 4')).toBeTruthy();
    expect(box().disabled).toBe(false);fireEvent.change(box(),{target:{value:'chin'}});expect(screen.getAllByRole('button').some(b=>b.textContent==='China')).toBe(true);
    fireEvent.keyDown(box(),{key:'Enter'});wait(15000);expect(clockText()).toBe('1:00');expect(box().value).toBe('chin');  // Enter does nothing while paused
    click('Start the clock ⏱');expect(screen.queryByText(/Step \d of 4/)).toBeNull();
    wait(3000);expect(clockText()).toBe('0:57');expect(screen.getByText('5,700 pts')).toBeTruthy();
    fireEvent.change(box(),{target:{value:'france'}});fireEvent.keyDown(box(),{key:'Enter'});wait(1100);   // wrong: -250, no cooldown in Standard
    fireEvent.change(box(),{target:{value:'china'}});fireEvent.keyDown(box(),{key:'Enter'});
    expect(screen.getByRole('dialog',{name:'Practice result'}).textContent).toMatch(/5,340 pts · 4\.1s · 1 wrong · 0 hints/);
    expect(localStorage.getItem(TUTORIAL_KEY)).toBe('1');expect(localStorage.length).toBe(1);   // no geocue:v1:streak / geocue:v1:done:* / geocue:v1:run:* / geocue:v1:start:* / geocue:v1:rush_best
    click('Start playing →');expect(exit).toHaveBeenCalledTimes(1)});
  it('hints work in Step 4: cost points, unlock in order with a 5s cooldown',()=>{
    render(<Tutorial onExit={()=>{}}/>);toLive();wait(1000);
    click('💡 Hint 1 · −250');expect(screen.getByText('我每天早上喝茶。')).toBeTruthy();expect(screen.getByText('5,650 pts')).toBeTruthy();   // 6000-100*1-250
    const h2=screen.getByText(/Hint 2 · −750/).closest('button') as HTMLButtonElement;expect(h2.disabled).toBe(true);wait(5100);
    expect((screen.getByText(/Hint 2 · −750/).closest('button') as HTMLButtonElement).disabled).toBe(false)});
  it('Skip tutorial sets the flag, exits, and leaves no timers',()=>{
    const exit=vi.fn();const {unmount}=render(<Tutorial onExit={exit}/>);const base=vi.getTimerCount();wait(1200);
    fireEvent.click(screen.getAllByText('Skip tutorial')[0]);expect(exit).toHaveBeenCalledTimes(1);expect(localStorage.getItem(TUTORIAL_KEY)).toBe('1');
    unmount();expect(vi.getTimerCount()).toBe(base)});
  it('Escape skips; unmounting mid-round clears the clock interval',()=>{
    const exit=vi.fn();const a=render(<Tutorial onExit={exit}/>);wait(1200);fireEvent.keyDown(window,{key:'Escape'});expect(exit).toHaveBeenCalledTimes(1);a.unmount();
    const b=render(<Tutorial onExit={exit}/>);toLive();wait(500);
    b.unmount();expect(vi.getTimerCount()).toBe(0);expect(localStorage.length).toBe(1)});
  it('running out the 60s clock shows the answer and still finishes cleanly',()=>{
    render(<Tutorial onExit={()=>{}}/>);toLive();wait(60500);
    expect(screen.getByRole('dialog',{name:'Practice result'}).textContent).toMatch(/Time's up — it was China/)});
});

describe('spotlight position (regression: offset down/right and clipped at the viewport bottom)',()=>{
  const rectOf=(r:{left:number;top:number;right:number;bottom:number})=>vi.spyOn(Element.prototype,'getBoundingClientRect').mockImplementation(function(this:Element){
    const t=this.getAttribute('data-tour')==='clues'?r:{left:0,top:0,right:0,bottom:0};return {...t,x:t.left,y:t.top,width:t.right-t.left,height:t.bottom-t.top,toJSON(){}} as DOMRect});
  it('is portaled to <body>, outside the frame whose backdrop-filter would re-anchor fixed children',()=>{
    render(<Tutorial onExit={()=>{}}/>);wait(1200);
    const tip=screen.getByRole('dialog',{name:/./,hidden:false});expect(tip.parentElement).toBe(document.body);
    expect(document.querySelector('[data-spotlight]')!.parentElement).toBe(document.body);
    expect(tip.closest('.backdrop-blur-sm')).toBeNull()});
  it('the cut-out is the target rect plus padding, in viewport coordinates',()=>{
    rectOf({left:100,top:200,right:900,bottom:480});render(<Tutorial onExit={()=>{}}/>);wait(1200);
    const h=document.querySelector('[data-hole]')!;
    expect([h.getAttribute('x'),h.getAttribute('y'),h.getAttribute('width'),h.getAttribute('height')]).toEqual(['90','190','820','300'])});
  it('the tooltip sits below the target when there is room, and flips above when there is not; never leaves the viewport',()=>{
    const m=rectOf({left:100,top:100,right:900,bottom:300});const {unmount}=render(<Tutorial onExit={()=>{}}/>);wait(1200);
    let tip=screen.getByRole('dialog');expect(parseFloat(tip.style.top)).toBe(322);                  // hole ends at 310, plus the 12px margin
    unmount();expect(screen.queryByRole('dialog')).toBeNull();expect(document.querySelector('[data-spotlight]')).toBeNull();m.mockRestore();   // portals go away on unmount
    rectOf({left:100,top:640,right:900,bottom:740});render(<Tutorial onExit={()=>{}}/>);wait(1200);   // target near the bottom edge of the 768px viewport
    tip=screen.getByRole('dialog');const top=parseFloat(tip.style.top);
    expect(top).toBeGreaterThanOrEqual(12);expect(top+260).toBeLessThanOrEqual(768-12);expect(top+260).toBeLessThanOrEqual(630);expect(top).toBe(358)});   // flipped above the hole (it starts at 630)
});
