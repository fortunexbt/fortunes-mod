import { photograph } from './render/workshop'
import type { Location } from './locations'
import { parts } from './sim/catalog'
import { blueprint, type Blueprint, validBlueprint } from './sim/blueprint'
import { Designs, download, type Pattern } from './storage'

export class Workshop {
  private db=new Designs()
  private available=true
  private loading?:Promise<void>
  patterns:Pattern[]=[]
  draft?:{design:Blueprint;image:string}
  detail=''

  load(){
    this.loading??=this.db.list().then(plans=>{this.patterns=plans}).catch(()=>{this.available=false})
    return this.loading
  }
  select(scene:Location){
    this.draft=undefined
    this.detail='Aim at a part before opening the workshop to save everything connected to it.'
    const {hand,player}=scene
    const part=player.fleet.current?.p??hand.held??hand.hover?.piece??hand.nearbySeat
    if(!part)return
    try{
      const design=blueprint(scene.bay,part,player.yaw)
      if(part===hand.nearbySeat)design.name=hand.lastDesign?.name??parts[hand.lastItem].label
      this.draft={design,image:photograph(scene.optics,design)}
    }catch(error){
      this.detail=error instanceof Error?error.message:'Cannot capture this build.'
    }
  }
  get local(){return this.available}
  async save(design:Blueprint,image:string){
    await this.load()
    const saved=await this.db.put(design,image)
    this.patterns.unshift(saved)
    this.available=true
  }
  async remove(id:string){
    await this.db.delete(id)
    this.patterns=this.patterns.filter(p=>p.id!==id)
  }
  async read(file:File){
    if(file.size>8_388_608)throw new Error('The design exceeds the 8 MB limit.')
    let data:unknown
    try{data=JSON.parse(await file.text())}catch{throw new Error('Choose a .machine file from Fortune’s Mod.')}
    if(!validBlueprint(data))throw new Error('This is not a valid Fortune’s Mod design.')
    return data
  }
  export(design:Blueprint){
    const filename=design.name.replace(/[^\p{L}\p{N} _-]/gu,'').trim()||'Machine'
    download(new Blob([JSON.stringify(design)],{type:'application/json'}),filename+'.machine')
  }
}
