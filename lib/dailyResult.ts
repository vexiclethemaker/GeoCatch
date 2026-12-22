// Solve outcome and awarded points are independent: a correct guess can reach the score floor.
import {START} from './standardRules';

export type DailyResult={s:number;solved:boolean};
export function resultNote({s,solved}:DailyResult){
  if(!solved)return 'Missed · 0 pts (time expired)';
  if(s===0)return 'Solved · 0 pts (decay floor)';
  return `Solved · ${s.toLocaleString()} pts (−${(START-s).toLocaleString()} from start)`;
}
