import type { Explorer } from '../sim/explorer'
import type { Mixer } from './mixer'
import { between, ratio, unit } from './synthesis'

// Night Freight · a 32-bar break in D minor. The pedal bass holds under
// changes of upper harmony. Each row gives the bass and three keyboard voices.
const chord=[
  [26,48,53,64], [26,45,52,55], [34,45,50,53], [31,46,53,57],
  [26,46,51,55], [29,48,52,57], [33,43,48,52], [36,43,50,55],
  [26,47,50,53], [27,46,50,55], [33,43,49,58],
]
const bars=[
  0,1,0,4, 0,1,2,6,
  3,7,0,1, 3,2,9,10,
  0,0,8,4, 0,6,2,6,
  3,7,0,1, 2,3,9,10,
]
// Sixteenth-note grid, pitch and gate length. The two phrases answer each
// other. During the middle eight only the low, cut-up response remains.
const lines=[
  [[6,65,3],[9,64,5]], [], [[3,60,5],[11,57,4]], [[13,55,2]],
  [[1,57,4],[7,60,3],[10,62,7]], [], [[5,53,3],[9,57,6]], [],
  [[2,58,4],[7,57,3],[14,53,4]], [], [[7,52,3],[11,53,4]], [[2,50,9]],
  [], [[3,57,3],[7,53,5]], [[10,51,4]], [[3,49,4],[6,46,6]],
]
const kicks=[[0,7,10],[0,3,9,14],[0,6,10,11],[0,7,9,13]]
const ghost=[[3,11,15],[6,10],[7,14],[3,10,15]]

export class Score {
  private readonly instrument:BiquadFilterNode
  private readonly drums:BiquadFilterNode
  private step=0
  private next=-1
  private pulse=0
  private last=-1
  private readonly beat=60/82
  constructor(private mix:Mixer){
    const {c}=mix
    this.instrument=c.createBiquadFilter()
    this.instrument.type='lowpass'
    this.instrument.frequency.value=2900
    this.instrument.Q.value=-3
    this.instrument.connect(mix.score)
    this.drums=c.createBiquadFilter()
    this.drums.type='lowpass'
    this.drums.frequency.value=6700
    this.drums.Q.value=-2
    this.drums.connect(mix.score)
    const send=c.createGain(),tape=c.createBiquadFilter()
    send.gain.value=.246
    tape.frequency.value=2160
    tape.Q.value=-5
    this.instrument.connect(send).connect(tape)
    const left=c.createDelay(1),right=c.createDelay(1)
    left.delayTime.value=this.beat*.751
    right.delayTime.value=this.beat*.5
    const l=c.createStereoPanner(),r=c.createStereoPanner()
    l.pan.value=-.68;r.pan.value=.68
    tape.connect(left).connect(l).connect(mix.score)
    const repeat=c.createGain()
    repeat.gain.value=.68
    left.connect(repeat).connect(right).connect(r).connect(mix.score)
    const feedback=c.createGain()
    feedback.gain.value=.37
    right.connect(feedback).connect(tape)
  }
  update(player:Explorer,under:number){
    const m=this.mix,t=m.time
    if(!m.musicOn){
      this.next=-1
      return
    }
    const {rain,night}=player.bay.settings
    const quiet=m.mode==='pause'||m.mode==='menu'
    const drive=unit((player.velocity.length()-4)/26)
    const target=quiet?.16:unit(.29+drive*.63+(player.fleet.driver?.23:0))*(1-.33*night)
    const dt=Math.max(0,Math.min(.4,t-this.last))
    this.last=t
    this.pulse=target+(this.pulse-target)*Math.exp(-dt*.78)
    const shade=(1-.81*under)*(1-rain*.22-night*.16)
    m.slide(this.instrument.frequency,(2440+1670*this.pulse)*shade,.46)
    m.slide(this.drums.frequency,(5560+2350*this.pulse)*shade,.41)
    if(this.next<0){
      this.next=t+.065
      this.step=0
    }
    const interval=this.beat*.25
    // Keep the audio clock as conductor, even when a visual frame or a scene
    // import takes longer than one sixteenth. Missed notes never arrive in a burst.
    if(this.next<t-.015){
      const skip=Math.ceil((t-this.next)/interval)
      this.next+=skip*interval
      this.step+=skip
    }
    while(this.next<t+.32){
      this.schedule(this.step,this.next)
      this.next+=interval
      this.step++
    }
  }
  private schedule(n:number,time:number){
    const m=this.mix,dest=this.instrument
    const bar=Math.floor(n/16),index=bar%bars.length,s=n%16
    const notes=chord[bars[index]]
    const at=time+(s%2===1?.027:0)+between(-.004,.005)
    const beat=this.beat,drive=this.pulse,bridge=index>=16&&index<24
    const cadence=index%8===7,pan=index%2===0?1:-1
    const skip=bridge&&index<20
    const pattern=(bar+Math.floor(bar/32))%4
    if(s===0){
      for(const i of [1,3]){
        m.play(dest,'haze',between(.029,.049),ratio(notes[i]-57),at+.03*i,(i-2)*.62,beat*4.6)
      }
      m.play(dest,'bass',.126+drive*.032,ratio(notes[0]-45),at+.014,0,beat*(bridge?2.45:1.47))
    }
    if(s===(index%2?7:2)||(!bridge&&s===11&&pattern===2)){
      for(const i of [1,2,3]){
        m.play(dest,'tine',between(.049,.064),ratio(notes[i]-57),at+i*.007,(i-2)*.14,beat*(s===11?.44:1.27))
      }
    }
    if(!cadence&&!skip&&s===(bar%2?9:10)){
      const bass=bar%2?notes[0]+7:notes[0]+12
      m.play(dest,'bass',.11+drive*.029,ratio(bass-45),at+.009,0,beat*.69)
    }
    if(s===14&&(drive>.46||cadence)){
      const next=chord[bars[(index+1)%bars.length]]
      m.play(dest,'bass',.097,ratio(next[0]-44),at,0,beat*.41)
    }
    for(const [snap,key,span] of lines[index%lines.length]){
      if(snap!==s||bridge&&s<7)continue
      const pitch=ratio(key-(bridge?12:0)-57)
      m.play(dest,'tine',between(.072,.103),pitch,at+.013,-.238*pan,beat*span*.25)
    }
    const intensity=(skip?.54:1)*(.73+drive*.48)
    if(cadence&&s>=13){
      if(s===13)m.play(dest,'buckle',.036,-1.62,at,.52*pan,beat*.66)
      return
    }
    const d=this.drums
    if(kicks[pattern].includes(s)&&(!skip||s===0||s===10)){
      m.play(d,'kick',intensity*(s===0?.213:s===11?.114:.158),between(.927,.994),at)
    }
    if(s===4||s===12){
      m.play(d,'rim',intensity*(s===4?.153:.134),between(.846,.932),at+.012,-.094)
      m.play(d,'sheet',.028*intensity,between(.51,.68),at+.016,.28,.19)
    }else if(!skip&&ghost[pattern].includes(s)){
      m.play(d,'rim',intensity*between(.023,.055),between(.93,1.18),at+.017,.154,.118)
    }
    if(s%2===0||drive>.61&&s%2===1&&Math.random()<.54){
      const accent=s%4===2,open=accent&&s===14&&bar%2===1
      m.play(d,'brush',intensity*(accent?.059:.031),between(.629,.826),at+.009,accent?-.31:.39,open?.32:accent?.144:.079)
    }
    if(s===6&&bar%2===0||s===15&&pattern===1){
      m.play(d,'latch',.054*intensity,between(.62,.85),at,.47*pan)
    }
    if(s===10&&index%4===3){
      m.play(dest,'drum',.043,.69,at,.39*pan)
    }
  }
}
