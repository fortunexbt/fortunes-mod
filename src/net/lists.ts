import type { ListOps } from './ctl'

// Guards a hostile op list from expanding a small list without bound.
const LIMIT=1<<20

// Identity diff: runs of items the receiver already holds travel as [start,count].
export function diffList<T>(prev:readonly T[],next:readonly T[]):ListOps|undefined{
  if(prev===next)return
  const at=new Map<T,number>(),ops:ListOps=[]
  for(let i=prev.length-1;i>=0;i--)at.set(prev[i],i)
  for(let j=0;j<next.length;){
    const i=at.get(next[j])
    if(i===undefined){ops.push([next[j++]]);continue}
    let n=1
    while(j+n<next.length&&i+n<prev.length&&prev[i+n]===next[j+n])n++
    ops.push([i,n])
    j+=n
  }
  return ops
}

export function patchList<T>(prev:readonly T[],ops:ListOps):T[]{
  if(!Array.isArray(ops))throw new RangeError('ops')
  const out:T[]=[]
  for(const o of ops){
    if(!Array.isArray(o))throw new RangeError('ops')
    if(o.length===1)out.push(o[0] as T)
    else if(o.length===2){
      const [s,n]=o
      if(!Number.isInteger(s)||!Number.isInteger(n)||s<0||n<1||s+n>prev.length)throw new RangeError('ops')
      for(let i=s;i<s+n;i++)out.push(prev[i])
    }
    else throw new RangeError('ops')
    if(out.length>LIMIT)throw new RangeError('ops')
  }
  return out
}
