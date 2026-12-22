// Shared guess box: Enter resolution, arrow keys, cooldown, reset on round change. Fake timers drive Date.now AND performance.now.
import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
import {render,screen,fireEvent,act} from '@testing-library/react';
import {useState} from 'react';
import GuessInput from '@/components/GuessInput';import type {GuessResult} from '@/components/GuessInput';

beforeEach(()=>{vi.useFakeTimers({toFake:['setTimeout','clearTimeout','setInterval','clearInterval','Date','performance']});vi.setSystemTime(1e6)});
afterEach(()=>vi.useRealTimers());
const box=()=>screen.getByRole('textbox') as HTMLInputElement;
const type=(v:string)=>fireEvent.change(box(),{target:{value:v}});
const enter=()=>fireEvent.keyDown(box(),{key:'Enter'});
const key=(k:string)=>fireEvent.keyDown(box(),{key:k});
const wait=(ms:number)=>act(()=>{vi.advanceTimersByTime(ms)});

describe('Enter resolution (lib/suggest.ts rules, through the component)',()=>{
  it('exact match beats an arrowed row',()=>{const f=vi.fn<(n:string)=>GuessResult>(()=>'correct');render(<GuessInput onSubmit={f}/>);
    type('china');key('ArrowDown');key('ArrowDown');enter();expect(f).toHaveBeenCalledWith('China')});
  it('partial text submits the top suggestion',()=>{const f=vi.fn<(n:string)=>GuessResult>(()=>'correct');render(<GuessInput onSubmit={f}/>);type('chin');enter();expect(f).toHaveBeenCalledWith('China')});
  it('an arrowed row is used for the query it was made for, and dropped when the text changes',()=>{const f=vi.fn<(n:string)=>GuessResult>(()=>'correct');render(<GuessInput onSubmit={f}/>);
    type('chi');key('ArrowDown');key('ArrowDown');const second=screen.getAllByRole('button')[1].textContent;enter();expect(f).toHaveBeenLastCalledWith(second);
    wait(200);type('chi');key('ArrowDown');key('ArrowDown');type('chin');enter();expect(f).toHaveBeenLastCalledWith('China')});   // stale arrow selection ignored
  it('clicking a row submits it; row click + Enter inside 150ms is one submit',()=>{const f=vi.fn<(n:string)=>GuessResult>(()=>'correct');render(<GuessInput onSubmit={f}/>);
    type('chin');fireEvent.click(screen.getAllByRole('button')[0]);expect(f).toHaveBeenCalledTimes(1);type('chin');enter();expect(f).toHaveBeenCalledTimes(1);wait(200);type('chin');enter();expect(f).toHaveBeenCalledTimes(2)});
  it('Enter is stopped at the input so window-level Enter listeners never see it',()=>{const w=vi.fn();window.addEventListener('keydown',w);render(<GuessInput onSubmit={()=>'correct'}/>);type('china');enter();window.removeEventListener('keydown',w);expect(w).not.toHaveBeenCalled()});
  it("'ignored' keeps the typed text",()=>{render(<GuessInput onSubmit={()=>'ignored'}/>);type('china');enter();expect(box().value).toBe('china')});
});

describe('cooldownMs',()=>{
  it('drops submits for the full cooldown, keeps typed text, then accepts again',()=>{const f=vi.fn<(n:string)=>GuessResult>(()=>'wrong');render(<GuessInput onSubmit={f} cooldownMs={1000}/>);
    type('france');enter();expect(f).toHaveBeenCalledTimes(1);expect(box().value).toBe('');expect(box().placeholder).toBe('Wait a second…');
    type('spain');wait(500);enter();expect(f).toHaveBeenCalledTimes(1);expect(box().value).toBe('spain');
    fireEvent.click(screen.getAllByRole('button')[0]);expect(f).toHaveBeenCalledTimes(1);          // row click is dropped too
    wait(500);expect(box().placeholder).toBe('Guess the country…');enter();expect(f).toHaveBeenCalledTimes(2)});
  it('without cooldownMs a wrong guess does not block the next one',()=>{const f=vi.fn<(n:string)=>GuessResult>(()=>'wrong');render(<GuessInput onSubmit={f}/>);type('france');enter();wait(200);type('spain');enter();expect(f).toHaveBeenCalledTimes(2)});
  it('disabling drops the cooldown and its timer',()=>{const f=vi.fn<(n:string)=>GuessResult>(()=>'wrong');const {rerender}=render(<GuessInput onSubmit={f} cooldownMs={1000}/>);
    type('france');enter();wait(200);rerender(<GuessInput onSubmit={f} cooldownMs={1000} disabled/>);rerender(<GuessInput onSubmit={f} cooldownMs={1000}/>);expect(box().placeholder).toBe('Guess the country…');
    type('spain');enter();expect(f).toHaveBeenCalledTimes(2)});
  it('unmount leaves no timers behind',()=>{const {unmount}=render(<GuessInput onSubmit={()=>'wrong'} cooldownMs={1000}/>);const base=vi.getTimerCount();   // baseline = React's own timer after mount
    type('france');enter();unmount();expect(vi.getTimerCount()).toBe(base)});
});

describe('resetKey',()=>{
  it('clears text, arrow selection and cooldown when the round changes, and refocuses',()=>{
    const f=vi.fn<(n:string)=>GuessResult>(()=>'wrong');
    function H(){const [k,setK]=useState(1);return <><button data-testid="next" onClick={()=>setK(k+1)}/><GuessInput onSubmit={f} cooldownMs={1000} resetKey={k}/></>}
    render(<H/>);type('france');enter();wait(200);type('spa');key('ArrowDown');fireEvent.click(screen.getByTestId('next'));
    expect(box().value).toBe('');expect(box().placeholder).toBe('Guess the country…');expect(document.activeElement).toBe(box());
    type('spain');enter();expect(f).toHaveBeenCalledTimes(2)});
});
