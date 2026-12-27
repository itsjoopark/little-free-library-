import { MEDIA } from './scene.js';
/* Quiet, real recordings (Kenney, CC0). Every play varies a little in pitch and level so repeats don't sound stamped. */
export const Sound=(()=>{
  const files=['latch','creak-open','creak-close','shut','slide','place','open','close','key'],raw={},buf={};let ctx=null,out=null,on=true;
  try{on=localStorage.getItem('library-sound')!=='off'}catch{}
  for(const f of files)raw[f]=fetch(MEDIA+'snd/'+f+'.mp3').then(r=>r.ok?r.arrayBuffer():Promise.reject()).catch(()=>null);
  /* browsers only allow audio after a tap, click or key */
  function wake(){if(!on)return;if(!ctx){const A=window.AudioContext||window.webkitAudioContext;if(!A)return;ctx=new A();out=ctx.createGain();out.gain.value=.8;
      const soft=ctx.createBiquadFilter();soft.type='lowpass';soft.frequency.value=6500;out.connect(soft);soft.connect(ctx.destination);
      for(const f of files)raw[f].then(b=>b&&ctx.decodeAudioData(b,d=>buf[f]=d,()=>{}))}
    if(ctx.state==='suspended')ctx.resume().catch(()=>{})}
  for(const e of['pointerdown','pointerup','keydown'])addEventListener(e,wake,true);
  async function one(f,gain,{rate=1,delay=0,tone=0}={}){if(!on||!ctx)return;const asked=ctx.currentTime;for(let i=0;!buf[f]&&i<20;i++)await new Promise(r=>setTimeout(r,20));if(!buf[f]||!on)return;
    const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=buf[f];s.playbackRate.value=rate*(.96+Math.random()*.08);g.gain.value=gain*(.88+Math.random()*.24);let n=g;
    if(tone){n=ctx.createBiquadFilter();n.type='lowpass';n.frequency.value=tone;g.connect(n)}s.connect(g);n.connect(out);s.start(Math.max(ctx.currentTime,asked+delay));Sound.log.push(f);if(Sound.log.length>40)Sound.log.shift()}
  const play={
    doorOpen(){one('latch',.2);one('creak-open',.11,{rate:.86,delay:.16,tone:2600})},
    doorClose(){one('creak-close',.07,{rate:.9,delay:.08,tone:2400})},
    doorShut(){one('shut',.24,{rate:.95,tone:1800});one('latch',.12,{rate:1.08,delay:.09})},
    pull(){one('slide',.13,{rate:1.05,tone:3600})},
    place(){one('place',.2,{rate:.96,tone:2600})},
    key(){one('key',.07,{rate:.92,tone:3400})},
    coverOpen(){one('open',.2,{tone:4200})},
    coverClose(){one('close',.17,{tone:3000})}};
  return{log:[],play:n=>play[n]?.(),get on(){return on},toggle(){on=!on;try{localStorage.setItem('library-sound',on?'on':'off')}catch{}if(on){wake();play.place()}return on}}})();
