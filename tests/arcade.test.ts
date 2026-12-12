import assert from 'node:assert/strict'
import { test } from 'node:test'
import { arcade, type ArcadeGame, type GameId } from '../src/arcade/index.ts'

function frame(game:ArcadeGame){
  const pixels:string[]=[]
  const surface={
    fillStyle:'',save(){},restore(){},
    fillRect(x:number,y:number,w:number,h:number){
      assert.ok([x,y,w,h].every(Number.isFinite))
      assert.match(this.fillStyle,/^#[0-9a-f]{6}([0-9a-f]{2})?$/i)
      pixels.push(`${x},${y},${w},${h},${this.fillStyle}`)
    },
  }
  game.draw(surface as unknown as CanvasRenderingContext2D)
  assert.ok(pixels.length>100)
  return pixels.join(' ')
}

function play(id:GameId,n:number,press:number,release:number,x=0){
  const game=arcade(id,42),cues:string[]=[]
  game.cue=event=>cues.push(event)
  for(let i=0;i<n;i++){
    const active=i>=press&&i<release
    game.step({x:active?x:0,y:0,action:i===0||active})
  }
  return {game,cues}
}

test('A timed jump, a charged parcel return and an orbit change all score',()=>{
  const leap=play('salto',175,98,123)
  assert.ok(leap.game.score>200&&leap.cues.includes('combo')&&!leap.cues.includes('hit'))
  const delivery=play('blocco',105,0,20,1)
  assert.ok(delivery.game.score>=100&&delivery.cues.includes('combo')&&delivery.cues.includes('bounce'))
  const flock=play('saturno',200,132,134)
  assert.ok(flock.game.score>=300&&flock.cues.includes('jump')&&flock.cues.includes('combo'))
})

for(const id of ['salto','blocco','saturno'] as const){
  test(`${id} · deterministic play, game over and fresh-press restart`,()=>{
    const game=arcade(id,42)
    const step=(action:boolean)=>game.step({x:0,y:0,action})
    assert.equal(game.state,'ready')
    const title=frame(game)
    step(true)
    for(let i=1;i<110;i++)step(false)
    assert.equal(game.state,'playing')
    const playing=frame(game)
    assert.notEqual(playing,title)
    assert.equal(playing,frame(play(id,110,0,1).game))
    for(let i=0;i<2400;i++)step(true)
    assert.equal(game.state,'over')
    assert.ok(game.score>0)
    assert.notEqual(frame(game),playing)
    step(false)
    step(true)
    assert.equal(game.state,'playing')
    assert.equal(game.score,0)
  })
}
