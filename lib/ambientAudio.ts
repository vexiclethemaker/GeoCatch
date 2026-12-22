// Procedural ambient pad. To swap in a file: replace startAmbient/setVolume with an <audio loop src="/music/theme.mp3"> wrapper.
let ctx:AudioContext|null=null,master:GainNode|null=null,i=0,vol=.5;
const CH=[[261.63,329.63,392],[220,261.63,329.63],[174.61,220,261.63],[196,246.94,293.66]];
function play(){if(!ctx||!master)return;const t=ctx.currentTime;CH[i++%4].forEach((fr,k)=>(['sine','triangle'] as OscillatorType[]).forEach((ty,j)=>{const o=ctx!.createOscillator(),g=ctx!.createGain(),s=t+k*.18;o.type=ty;o.frequency.value=fr*(j?2:1);g.gain.setValueAtTime(0,s);g.gain.linearRampToValueAtTime(j?.05:.12,s+1.2);g.gain.linearRampToValueAtTime(0,t+7);o.connect(g);g.connect(master!);o.start(s);o.stop(t+7.2)}));setTimeout(play,5000)}
export function startAmbient(){if(ctx){ctx.resume();return}const AC=window.AudioContext||(window as any).webkitAudioContext;ctx=new AC();master=ctx.createGain();master.gain.value=vol*.25;const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=1400;master.connect(f);f.connect(ctx.destination);play()}
export function setVolume(v:number){vol=v;if(master)master.gain.value=v*.25}
