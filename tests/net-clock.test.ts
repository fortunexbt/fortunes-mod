import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Quaternion, Vector3 } from 'three'
import { randomStream } from '../src/sim/kit.ts'
import { Clock, Pace, Rtt } from '../src/net/clock.ts'
import { Track } from '../src/net/track.ts'
import { quant } from '../src/net/wire.ts'

const FRAME=1000/60,STATE=1000/30

// Host ms run 5 s behind local ms; one-way latency is 10 ms plus uniform jitter.
function feed(c:Clock,from:number,to:number,jitter:number,rand:()=>number){
  for(let t=from;t<to;t+=STATE)c.sample(t+5000+10+rand()*jitter,t)
}

test('Clock offset converges under jitter and delay follows the formula',()=>{
  const rand=randomStream(7),c=new Clock()
  feed(c,0,12000,40,rand)
  assert.ok(Math.abs(c.offset-5010)<2,`offset ${c.offset}`)
  assert.ok(c.jitter>30&&c.jitter<=40,`jitter ${c.jitter}`)
  assert.equal(c.delay(STATE),STATE+c.jitter+4)
  const still=new Clock()
  feed(still,0,3000,0,rand)
  assert.equal(still.jitter,0)
  assert.equal(still.delay(0),20)
  assert.equal(still.delay(STATE),STATE+4)
  still.extra=500
  assert.equal(still.delay(STATE),250)
})

test('Clock advance steers within 5%, snaps past 250 ms and on cut, and underruns add delay',()=>{
  const c=new Clock(),near=(a:number,b:number)=>Math.abs(a-b)<1e-6
  let now=0,lag=5010
  const target=()=>now-c.offset-c.delay(STATE)
  const step=(dt=FRAME,newest=Infinity)=>{
    now+=dt
    c.sample(now,now-lag)
    return c.advance(now,STATE,newest)
  }
  c.extra=100
  let r=step()
  assert.ok(near(r,target()))
  // A 100 ms drop in delay is steered at the 5% cap, not snapped.
  c.extra=0
  for(let i=0;i<60;i++){
    const before=r
    r=step()
    const k=(r-before)/FRAME
    assert.ok(k>=.95-1e-9&&k<=1.05+1e-9,`rate ${k}`)
    if(i<20)assert.ok(near(k,1.05))
  }
  assert.ok(target()-r>40)
  for(let i=0;i<300;i++)r=step()
  assert.ok(Math.abs(target()-r)<1)
  // And a rise is steered at 0.95.
  c.extra=60
  const before=r
  r=step()
  assert.ok(near((r-before)/FRAME,.95))
  // A long frame gap is followed, not snapped.
  r=step(400)
  assert.ok(Math.abs(r-target())<60)
  // Past 250 ms of error it snaps: here the host clock jumps after 10 s without samples.
  for(let i=0;i<620;i++){now+=FRAME;r=c.advance(now,STATE,Infinity)}
  lag-=1000
  const old=r
  r=step()
  assert.ok(Math.abs(r-target())<.1&&r-old>900)
  // cut() snaps even a small error.
  c.extra=0
  c.cut()
  r=step()
  assert.ok(near(r,target()))
  // Underrun: the render clock stops at the newest sample and the delay grows.
  const delay=c.delay(STATE)
  r=step(FRAME,r-5)
  assert.ok(c.extra>9.9)
  assert.ok(c.delay(STATE)>delay+9.9)
  for(let i=0;i<20;i++)step(FRAME,r)
  assert.ok(near(c.extra,100-2*FRAME/1000))
  for(let i=0;i<600;i++)step()
  assert.ok(c.extra<100-19.9&&c.extra>100-20.1)
})

test('Rtt keeps a 2 s window and a 10 s minimum',()=>{
  const t=new Rtt()
  t.sent(1,0)
  t.got(1,40)
  assert.equal(t.rtt,40)
  t.got(1,50)
  assert.equal(t.rtt,40)
  t.sent(2,1000)
  t.got(2,1080)
  assert.equal(t.rtt,60)
  assert.equal(t.min,40)
  t.sent(3,4000)
  t.got(3,4100)
  assert.equal(t.rtt,100)
  assert.equal(t.min,40)
  t.sent(4,12000)
  t.got(4,12090)
  assert.equal(t.min,90)
})

// Guest inputs at 60 Hz × scale, host consumes one per 60 Hz tick and reports its
// queue depth back at 30 Hz. Both directions see the same jitter.
function pace(jitter:number){
  const rand=randomStream(11+jitter),p=new Pace(),c=new Clock()
  const late=()=>20+rand()*jitter
  const inputs:number[]=[],reports:[number,number][]=[],queue:number[]=[]
  let guest=0,n=0,consumed=-1,tick=0
  const depths:[number,number][]=[]
  for(let now=0;now<13000;now++){
    while(guest<=now){inputs.push(guest+late(),n++);guest+=FRAME/p.scale}
    while(tick<=now){
      for(let i=0;i<inputs.length;i+=2)if(inputs[i]<=tick){
        const k=inputs[i+1]
        if(k>consumed&&!queue.includes(k))queue.push(k)
        inputs.splice(i,2)
        i-=2
      }
      queue.sort((a,b)=>a-b)
      if(queue.length>p.target+3)queue.splice(0,queue.length-p.target)
      const k=queue.shift()
      if(k!==undefined)consumed=k
      depths.push([tick,queue.length])
      if(depths.length%2===0){
        const at=tick+late()
        reports.push([at,queue.length])
        c.sample(at,tick)
      }
      tick+=FRAME
    }
    for(let i=0;i<reports.length;i++)if(reports[i][0]<=now){
      p.report(reports[i][1],c.jitter)
      reports.splice(i--,1)
    }
  }
  return {target:p.target,depths}
}

test('Pace holds the host queue at T±1 for 10 s',()=>{
  for(const [jitter,want] of [[0,1],[20,3],[40,4]]){
    const {target,depths}=pace(jitter)
    assert.equal(target,want,`jitter ${jitter}`)
    for(let from=3000;from<13000;from+=500){
      const w=depths.filter(([t])=>t>=from&&t<from+500).map(([,d])=>d)
      const mean=w.reduce((a,b)=>a+b,0)/w.length
      assert.ok(Math.abs(mean-target)<=1,`jitter ${jitter} at ${from} ms: depth ${mean.toFixed(2)} for T=${target}`)
    }
  }
})

const q=(x:number,f=0)=>quant({x,y:0,z:0},{x:0,y:0,z:0,w:1},f,1)
test('Track holds past the newest sample and never extrapolates',()=>{
  const t=new Track(),p=new Vector3(),r=new Quaternion()
  assert.equal(t.at(0,0,p,r),'none')
  assert.equal(t.newest,-Infinity)
  t.push(0,0,q(0),STATE)
  t.push(STATE,0,q(1),STATE)
  t.push(2*STATE,0,q(2,1),STATE)
  assert.equal(t.newest,2*STATE)
  assert.equal(t.at(STATE*1.5,0,p,r),'move')
  assert.ok(Math.abs(p.x-1.5)<1e-9)
  assert.equal(t.flags,1)
  for(const time of [2*STATE,3*STATE,1e6]){
    assert.equal(t.at(time,0,p,r),'hold')
    assert.equal(p.x,2)
  }
  assert.equal(t.at(-50,0,p,r),'move')
  assert.equal(p.x,0)
  // Three samples only; out-of-order arrivals slot in by time.
  t.push(4*STATE,0,q(4),STATE)
  t.push(3*STATE,0,q(3),STATE)
  t.at(2.5*STATE,0,p,r)
  assert.ok(Math.abs(p.x-2.5)<1e-9)
  t.clear()
  assert.equal(t.at(0,0,p,r),'none')
})

test('Track inserts a synthetic sample after a 200 ms gap',()=>{
  const t=new Track(),p=new Vector3(),r=new Quaternion()
  t.push(0,0,q(0),STATE)
  t.push(200,0,q(1),STATE)
  assert.equal(t.at(100,0,p,r),'move')
  assert.equal(p.x,0)
  t.at(200-STATE/2,0,p,r)
  assert.ok(Math.abs(p.x-.5)<1e-9)
  // No gap, no synthetic sample.
  const u=new Track()
  u.push(0,0,q(0),STATE)
  u.push(STATE*1.4,0,q(1),STATE)
  u.at(STATE*.7,0,p,r)
  assert.ok(Math.abs(p.x-.5)<1e-9)
})

test('Track never lerps across a cut',()=>{
  const t=new Track(),p=new Vector3(),r=new Quaternion()
  t.push(0,0,q(0),STATE)
  t.push(STATE,1,q(1),STATE)
  t.push(2*STATE,1,q(2),STATE)
  for(let time=0;time<STATE;time+=2){
    assert.equal(t.at(time,0,p,r),'move')
    assert.equal(p.x,0)
    t.at(time,1,p,r)
    assert.equal(p.x,1)
  }
  t.at(STATE*1.5,1,p,r)
  assert.ok(Math.abs(p.x-1.5)<1e-9)
  // A gap across a cut gets no synthetic copy of the old pose.
  const u=new Track()
  u.push(0,0,q(0),STATE)
  u.push(300,1,q(5),STATE)
  u.at(299,1,p,r)
  assert.equal(p.x,5)
})
