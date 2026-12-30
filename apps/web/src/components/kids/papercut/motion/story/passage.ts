// apps/web/src/components/kids/papercut/motion/story/passage.ts
export type PassageStep = { type:'film'; src:string } | { type:'scene'; id:string; afterFilm?:boolean } | { type:'sail'|'diary' }
type Parts = {opening?:string; closing?:string; sailing?:string; meetings?:readonly number[]; reduced?:boolean}
export function passage(island:number,parts:Parts):PassageStep[] {
  const order:PassageStep[]=[]
  const film=(src?:string)=>{
    if(!src||parts.reduced) return false
    order.push({type:'film',src})
    return true
  }
  film(parts.opening)
  order.push({type:'scene',id:'i'+island+'-open'})
  for(const n of parts.meetings??[]) if(Number.isInteger(n)&&n>=1&&n<=5) order.push({type:'scene',id:'i'+island+'-l'+n})
  const afterFilm=film(parts.closing)
  order.push({type:'scene',id:'i'+island+'-close',afterFilm})
  if(!film(parts.sailing)) order.push({type:'sail'})
  order.push({type:'diary'})
  return order
}
