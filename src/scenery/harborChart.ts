// Plan view at the same north-up projection as reliefChart. These survey
// symbols show the intact harbor. World damage never alters the seabed here.
export function harborChart(canvas:HTMLCanvasElement) {
  const context=canvas.getContext('2d')
  if(!context)throw new Error('Chart canvas unavailable')
  const c=context
  const ink='#29454d',concrete='#bfbeb1',chalk='#f3efdb',road='#758583'
  const rust='#cc5e36',ochre='#f6c973',steel='#476775',shadow='#142e3f67'
  c.save()
  c.scale(canvas.width/720,canvas.height/720)
  c.translate(360,360)
  c.lineJoin='round'

  function rect(x:number,z:number,w:number,d:number,fill:string|CanvasGradient,edge?:string,size=.76) {
    c.fillStyle=fill
    c.fillRect(x-w/2,z-d/2,w,d)
    if(edge) {
      c.strokeStyle=edge
      c.lineWidth=size
      c.strokeRect(x-w/2,z-d/2,w,d)
    }
  }
  function line(path:number[],width:number,tint:string,dash:number[]=[]) {
    c.beginPath()
    c.moveTo(path[0],path[1])
    for(let i=2;i<path.length;i+=2)c.lineTo(path[i],path[i+1])
    c.strokeStyle=tint
    c.lineWidth=width
    c.setLineDash(dash)
    c.stroke()
    if(dash.length)c.setLineDash([])
  }
  function disc(x:number,z:number,r:number,fill:string,edge?:string,width=.78) {
    c.fillStyle=fill
    c.beginPath()
    c.arc(x,z,r,0,Math.PI*2)
    c.fill()
    if(edge) {
      c.lineWidth=width
      c.strokeStyle=edge
      c.stroke()
    }
  }
  function roof(x:number,z:number,w:number,d:number,tint:string) {
    rect(x+1.35,z+1.9,w+.35,d+.4,shadow)
    rect(x,z,w,d,tint,ink)
    rect(x,z-.22*d,w-.82,.4*d,'#fff1c351')
    line([x-w*.44,z,x+w*.44,z],.55,'#fff9e698')
    rect(x,z+.34*d,w-.82,.2*d,'#102d4230')
  }
  function stair(x:number,z:number,w:number,d:number) {
    rect(x,z,w,d,steel)
    line([x,z-d/2,x,z+d/2],w-.74,chalk,[.63,.93])
  }
  function quay(x:number,z:number,w:number,d:number) {
    rect(x+1.8,z+2.6,w+2,d+2,'#0c294d81')
    rect(x,z,w+2,d+2,'#11536c','#8ed8cc87',.9)
    rect(x,z,w,d,ink)
    rect(x,z,w-2.85,d-2.85,concrete,'#e7d48f',.68)
    for(const s of [-1,1]) {
      for(let k=4;k<d;k+=8)rect(x+s*w/2,z-d/2+k,1.68,2,ink)
      for(let k=4;k<w;k+=8)rect(x-w/2+k,z+s*d/2,2,1.68,ink)
    }
  }

  quay(0,0,104,104)
  for(let i=-44;i<48;i+=8) {
    line([i,-50,i,50],.42,'#304d4b60')
    line([-50,i,50,i],.42,'#304d4b60')
  }
  // Bridge, freight berth and road apron share one continuous road.
  quay(-124.9,0,31,37.5)
  rect(-80.8,1.6,57.6,10.5,'#0b2d489e')
  rect(-80.8,0,58.4,10.5,ink,'#8bdad9',.61)
  rect(-71.8,0,131.8,9,road)
  rect(0,0,12,100,road)
  for(const s of [-1,1]) {
    const z=4.4*s
    line([-138,z,-14,z,-6,s*12.5,-6,s*49.7],.78,ochre)
    line([6,s*49.7,6,0],.78,ochre)
    line([12*s,-34,12*s,44],.54,chalk,[3,1.4])
    for(let i=25;i<=45;i+=5)line([s*7,i,s*11,i],.55,chalk)
    roof(-127.4,s*12,13.32,7.75,'#dbdcd1')
    for(let i=-1;i<=1;i++)rect(-127.4+i*3.33,s*12,.65,7,road)
    line([-131,s*6,-120,s*6],1.2,rust)
  }
  line([-136,0,-12.5,0],.71,chalk,[3.2,2.1])
  for(const x of [-68,-93.6]) {
    rect(x+.88,.96,2,11,shadow)
    rect(x,0,1.43,10.8,rust)
    for(const s of [-1,1])rect(x,5.28*s,2.55,2.55,rust,chalk,.68)
  }

  // The unbridged channel between the takeoff and receiving pier is intentional.
  quay(0,-108.5,26,57)
  rect(0,-108.5,9,53,road,ochre)
  line([0,-84,0,-131],.77,chalk,[3,2])
  for(const s of [-1,1]) {
    for(const z of [-89,-107,-128])disc(11.6*s,z,1.23,rust,chalk,.58)
    for(let z=-89;z>=-130;z-=8)line([5*s,z,11*s,z],.45,'#29454d94')
  }
  rect(0,-130.5,10.4,1.67,rust)
  line([-5,-130.5,5,-130.5],1.65,chalk,[1.66,1.66])
  line([0,-31,0,49],.71,chalk,[3.1,2.1])
  rect(0,-41.5,12,15,steel,ink)
  for(const z of [-38,-42,-46])line([-4,z+1.85,0,z,4,z+1.85],1.45,ochre)

  // Three-bay pavilion and control room over the maintenance garage.
  stair(-45.15,24.7,3.8,9.3)
  for(const [i,tint] of [steel,'#b4b6a8',rust].entries())roof(-38.6+i*8.6,18,8.48,13.8,tint)
  rect(27.54,40.5,11.8,1.32,rust,ink,.55)
  stair(15.21,-14.4,3.12,12.5)
  roof(32.75,-18.5,28.7,24.1,'#789393')
  for(const x of [22.8,32.5,42.15])rect(x,-6.8,7.12,1.5,chalk)
  c.beginPath()
  c.roundRect(29.5,-23.8,17.8,17.8,3.2)
  c.fillStyle=shadow
  c.fill()
  c.beginPath()
  c.roundRect(24.5,-29.5,17.8,17.8,3.2)
  c.fillStyle=chalk
  c.fill()
  c.strokeStyle=rust
  c.lineWidth=1.28
  c.stroke()
  rect(33.4,-20.6,11.25,10.8,steel,ink)
  disc(33.4,-20.6,2.1,ink,'#7cbbbe')
  line([30.6,-22.3,36.2,-18.9],1.5,rust)

  // Bank profile and the gantry with its long rail tracks.
  const bowl=c.createLinearGradient(19.8,0,43.2,0)
  for(const [i,tint] of ['#6a7a78','#a0a9a5','#d6d6c9','#dddcd0','#f4f2dc'].entries())bowl.addColorStop(i/4,tint)
  rect(32.6,22.7,29,16,shadow)
  rect(31.5,21,29,16,steel,ink)
  rect(31.5,21,23.4,14.4,bowl,ochre,.58)
  stair(44.6,8.24,2.7,9.53)
  stair(18.4,33.76,2.7,9.53)
  line([-46,-18.1,-3,-18.1],4,shadow)
  for(const s of [-1,1]) {
    const x=-29+8.15*s
    rect(x,-26.18,2.1,37.22,road,ink,.56)
    for(const sz of [-1,1]) {
      const z=-23.6+sz*9.7
      rect(x,z,3.2,4.4,ink)
      line([x,z,x-s*2.35,-23.6],2.42,rust)
    }
  }
  rect(-28.2,-23.6,43.6,3.85,rust,ink,.76)
  for(let x=-49;x<-10;x+=5)line([x,-22.2,x+2.5,-25,x+5,-22.2],.59,ochre)
  rect(-29,-23.6,8.2,6.6,rust,ink,.65)
  rect(-29,-23.6,5.6,3.75,chalk)
  for(const [x,z] of [[15.46,-3.39],[32.73,-7.46],[43.23,-36.79],[-27.45,-8.51],[-39.27,7.43],[39.73,35.18],[-16.13,28.76]]) {
    disc(x+.62,z+.68,2.25,shadow)
    disc(x,z,2.08,'#477b5e','#d0dbc1',.47)
    disc(x-.5,z-.53,1.07,'#82a966')
  }

  // Northwatch lantern, Echo Ridge reflector and the stilt houses at Driftwood.
  disc(-98,-204,14.2,'#c7c19265','#ece4b658',.7)
  line([-98,-191,-102.65,-212.91,-89.54,-204.1],2.52,'#d7c999')
  roof(-89.54,-204.1,8.3,6.63,rust)
  line([-102.65,-212.91,-98.6,-206.91],6.1,shadow)
  disc(-102.65,-212.91,5.2,chalk,ink)
  disc(-102.65,-212.91,3.67,rust)
  disc(-102.65,-212.91,1.82,'#ffe999',chalk)
  disc(154,-106,13.1,'#cecaaa67','#e9e7bc65')
  line([154,-94,154,-104,145.7,-105.4],2.22,'#cdbe96')
  roof(145.7,-105.4,7.04,6.52,steel)
  disc(145.7,-114,1.14,rust,chalk,.59)
  c.save()
  c.translate(157.53,-107.91)
  c.rotate(.54)
  c.scale(1,.62)
  disc(4.12,5.1,7.86,shadow)
  disc(0,0,7.75,'#d8dfce',ink,1)
  for(let i=0;i<6;i++) {
    c.rotate(Math.PI/6)
    line([0,-7.1,0,7.1],.54,'#829894')
  }
  disc(0,0,1.92,steel)
  c.restore()
  rect(-132,101.75,3.14,3.1,'#a47950',ink)
  rect(-132,99.45,16.3,2.63,'#bd986c',ink)
  for(const s of [-1,1]) {
    const x=-132+s*5.09,z=96-(s<0?1.42:2.48)
    rect(x,z,7.1,s<0?7.47:9.55,'#caaa7a',ink)
    roof(x,z,6.55,5.6,s<0?rust:steel)
  }
  line([-142.85,101.56,-139.72,101.56,-137.65,101.56],2.12,ink)
  line([-142.65,101.56,-139.15,101.56],1.06,chalk)
  c.restore()
  return canvas
}
