import type { Mixer } from './mixer'
import { ratio } from './synthesis'

const calls:Record<string,number[]>={
  start:[64,68,71,76],jump:[60,69],bounce:[59,66],coin:[83,88],
  combo:[74,78,81,86],hit:[50,43],clear:[72,76,79,83,84],over:[65,60,56,48]
}

// The cabinet has two voices. Short envelopes keep repeated paddle hits crisp.
export function arcadeSound(m:Mixer,id:string){
  const notes=calls[id]
  if(!notes||!m.fxOn)return
  const soft=id==='hit'||id==='over',up=id==='jump'||id==='bounce'
  const span=up?.043:soft?.107:.068
  for(let i=0;i<notes.length;i++){
    const t=m.time+i*span
    const tone=m.c.createOscillator(),gain=m.c.createGain()
    const hz=440*ratio(notes[i]-69)
    tone.type=soft?'triangle':'square'
    tone.frequency.setValueAtTime(hz,t)
    if(soft||up)tone.frequency.exponentialRampToValueAtTime(hz*(up?1.27:.66),t+span)
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(soft?.099:.028,t+.003)
    gain.gain.exponentialRampToValueAtTime(.0001,t+span*1.72)
    tone.connect(gain).connect(m.ui)
    tone.start(t)
    tone.stop(t+span*1.8)
  }
}
