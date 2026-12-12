// Five-bit rows keep the score, attract cards and labels legible at native resolution.
const letters:Record<string,number[]>={
  A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[15,16,16,16,16,16,15],
  D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],
  G:[15,16,16,23,17,17,15],H:[17,17,17,31,17,17,17],I:[31,4,4,4,4,4,31],
  J:[7,2,2,2,2,18,12],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],
  M:[17,27,21,21,17,17,17],N:[17,25,25,21,19,19,17],O:[14,17,17,17,17,17,14],
  P:[30,17,17,30,16,16,16],Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],
  S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,17,14],
  V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,27,17],X:[17,17,10,4,10,17,17],
  Y:[17,17,10,4,4,4,4],Z:[31,1,2,4,8,16,31],
  0:[14,17,19,21,25,17,14],1:[4,12,4,4,4,4,14],2:[30,1,1,14,16,16,31],
  3:[30,1,1,14,1,1,30],4:[2,6,10,18,31,2,2],5:[31,16,16,30,1,1,30],
  6:[14,16,16,30,17,17,14],7:[31,1,2,4,8,8,8],8:[14,17,17,14,17,17,14],
  9:[14,17,17,15,1,1,14],'+':[0,4,4,31,4,4,0],'-':[0,0,0,31,0,0,0],
  '!':[4,4,4,4,4,0,4],'?':[14,17,1,6,4,0,4],'.':[0,0,0,0,0,6,6],
  '/':[1,1,2,4,8,16,16],':':[0,6,6,0,6,6,0],"'":[4,4,8,0,0,0,0],
  '<':[2,4,8,16,8,4,2],'>':[8,4,2,1,2,4,8],'%':[25,25,2,4,8,19,19],
}

export const ink='#11162e',cream='#fff4cc',gold='#ffd051',pink='#ff5479',mint='#55f6d2'
export const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n))
export const mod=(a:number,b:number)=>(a%b+b)%b

export function sprite(palette:Record<string,string>,...rows:string[]) {
  const runs:{x:number,y:number,n:number,tint:string}[]=[]
  rows.forEach((row,y)=>{
    for(let i=0;i<row.length;){
      const x=i,c=row[i++]
      while(row[i]===c)i++
      if(palette[c])runs.push({x,y,n:i-x,tint:palette[c]})
    }
  })
  return (s:Screen,x:number,y:number,size=1,flip=false)=>{
    for(const run of runs){
      const col=flip?rows[0].length-run.x-run.n:run.x
      s.box(x+col*size,y+run.y*size,run.n*size,size,run.tint)
    }
  }
}

export class Screen {
  constructor(readonly c:CanvasRenderingContext2D) {}
  box(x:number,y:number,w:number,h:number,tint:string){
    this.c.fillStyle=tint
    this.c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
  }
  line(x:number,y:number,u:number,v:number,tint:string,width=1) {
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(x-u),Math.abs(y-v))))
    for(let i=0;i<=n;i++)this.box(x+(u-x)*i/n,y+(v-y)*i/n,width,width,tint)
  }
  disc(x:number,y:number,rx:number,ry:number,tint:string) {
    ry=Math.max(1,Math.round(ry))
    for(let j=-ry;j<=ry;j++){
      const d=Math.round(rx*Math.sqrt(1-j*j/(ry*ry)))
      this.box(x-d,y+j,2*d+1,1,tint)
    }
  }
  text(label:string,x:number,y:number,tint:string,size=1,center=false) {
    x=Math.round(x-(center?(label.length*6-1)*size/2:0))
    for(const ch of label){
      const glyph=letters[ch]
      if(glyph)for(let j=0;j<7;j++){
        const bits=glyph[j]
        for(let i=0;i<5;i++){
          if(!(bits&(16>>i)))continue
          let n=1
          while(i+n<5&&bits&(16>>(i+n)))n++
          this.box(x+i*size,y+j*size,n*size,size,tint)
          i+=n-1
        }
      }
      x+=6*size
    }
  }
  title(label:string,y:number,tint:string,shade:string,scale=5) {
    const start=Math.floor(160-(label.length*6-1)*scale/2)-5
    for(const layer of [2,1,0]){
      for(let k=0;k<label.length;k++){
        const code=letters[label[k]]
        if(!code)continue
        for(let j=0;j<7;j++)for(let i=0;i<5;i++){
          if(!(code[j]&(16>>i)))continue
          const x=start+(k*6+i)*scale+Math.floor((7-j)*scale*.32)
          const b=y+j*scale
          if(layer===2)this.box(x-2,b-2,scale+5,scale+10,ink)
          else if(layer===1)this.box(x+1,b+4,scale+1,scale+1,shade)
          else {
            this.box(x,b,scale+1,scale,j<3?cream:tint)
            if(!j||!(code[j-1]&(16>>i)))this.box(x,b,scale+1,1,'#ffffff')
          }
        }
      }
    }
  }
  sparkle(x:number,y:number,n:number,color:string) {
    this.box(x-n,y,n*2+1,1,color)
    this.box(x,y-n,1,n*2+1,color)
    this.box(x,y,1,1,cream)
  }
  banner(label:string,y:number,color:string) {
    const w=label.length*6+19,x=Math.round(160-w/2)
    this.box(x-2,y-2,w+4,20,ink)
    this.box(x,y,w,16,color)
    this.text(label,160,y+5,ink,1,true)
  }
}
