import type { Vector3 } from 'three'
import type { Effect } from '../sim/types'
import type { Mixer } from './mixer'
import { between, ratio } from './synthesis'

// A scratchy, two-chord organ single on the little portable turntable.
// Index by simulation time so copies of the same record stay in sync.
const tune=[69,0,72,76,0,74,72,0, 67,0,65,64,0,0,62,64,
  69,0,72,79,0,76,74,72, 67,0,69,65,0,64,62,0]
const bass=[50,45,43,48,50,53,43,45]

function record(m:Mixer,point:Vector3,time:number){
  const spot=m.at(point,.159,7,.13)
  if(!spot)return
  const i=Math.floor(time/.364)%tune.length
  if(point.distanceToSquared(m.ear)<100)m.duck(.63)
  if(tune[i])spot.play('tine',.51,ratio(tune[i]-57)*between(.995,1.005),.006)
  if(i%4===0)spot.play('upright',.65,ratio(bass[i/4]-57)).play('kick',.47,.91)
  if(i%4===2)spot.play('rim',.42,.89,.009)
  if(i%2!==0)spot.play('brush',.44,.85,.014)
  spot.play('groove',.078,between(.94,1.07))
}

export function diversion(m:Mixer,e:Effect,time:number){
  const {kind,item,point,power}=e
  const f=between(.94,1.06)
  if(kind==='beep'){
    if(item==='turntable')record(m,point,time)
    else if(item==='beacon'){
      m.at(point,.083,12,.21)?.play('relay',.49,.78).play('chime',.68,1.74,.026)
    }else return false
  }else if(kind==='key'){
    const on=power>.74
    switch(item){
      case 'turntable':
        m.at(point,.153,9,.21)?.play('click',.65,.91).play('groove',.6,on?1.37:-1.64,.019)
        break
      case 'angleLamp':
        m.at(point,.155,8,.18)?.play('relay',1,on?1.24:1.04).play('hinge',.27,f*1.6,.049)
        break
      case 'beacon':
        m.at(point,.151,9,.14)?.play('relay',1,on?1.04:.88).play('plastic',.51,.9,.03)
        break
      case 'globe':
        m.at(point,.144,7,.21)?.play('click',.82,.74).play('hinge',.42,on?1.46:.91,.04)
        break
      case 'deskFan':
        m.at(point,.176,8,.14)?.play('relay',.92,on?.81:.72).play('rattle',.68,1.41,.03)
        break
      case 'horse':
        m.at(point,.17,9,.24)?.play('wood',.91,.73).play('spring',.32,on?.79:.53,.054)
        break
      case 'watercooler':
        m.at(point,.173,9,.17)?.play('click',.91,.79).play('glug',on?.89:.51,f,.074)
        break
      default:return false
    }
  }else if(kind==='tear'){
    if(item==='tape')m.at(point,.218,8,.16)?.play('rip',1,f)
    else if(item==='standee')m.at(point,.194,9,.19)?.play('wood',.61,1.13)
      .play('cloth',.88,f,.024).play('scuff',.74,.48,.067)
    else if(item==='typewriter')m.at(point,.201,10,.21)?.play('typebar',1,f)
    else return false
  }else if(kind==='splash'){
    if(item==='soda'&&power===.51)m.at(point,.207,8,.13)?.play('can',.7,1.16).play('fizz',1,f,.027)
    else if(item==='watercooler'&&power===.29)m.at(point,.086,6,.17)?.play('bubbles',.8,f*1.78)
      .play('spray',.55,f*1.57,.013)
    else return false
  }else if(kind==='squeak'&&item==='hopper'){
    m.at(point,.184,9,.22)?.play('hinge',.51,1.38).play('squeak',.66,f*.68,.066)
  }else if(kind==='clink'){
    if(item==='vending'&&power===.9){
      m.at(point,.224,11,.21)?.play('relay',.87,.74).play('latch',.82,.94,.068)
        .play('can',.87,f,.137).play('drum',.61,.91,.157).play('can',.61,.91,.316)
    }else if(item==='billiards'&&power===1.08){
      const rack=m.at(point,.203,10,.23)
      rack?.play('wood',.57,1.31)
      for(let i=0;i<6;i++)rack?.play('ballClick',between(.52,.89),between(.88,1.11),i*.027+between(0,.018))
    }else if(item==='poolBall'){
      m.at(point,.081+power*.171,7,.15)?.play('ballClick',1,f)
    }else if(item==='football'||item==='hopper'){
      const boot=power===.82
      m.at(point,.072+power*.229,9,.17)?.play('ball',.98,f*(item==='football'?1.26:.79))
        .play('cloth',boot?.88:.51,1.26,.003).play('scuff',boot?.48:.23,1.35,.012)
    }else return false
  }else return false
  return true
}
