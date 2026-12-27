// scripts/play-world-c/r52-cover.mjs
// Graphics R52 8979dedc8. Source below preserved verbatim.
// art-src/game/quality-r52/cover.mjs
// Only the page 5 -> 6 joint of the original animals edition, 480x320 art coordinates.
// Keep the same ten transition frames. The reverse of the sheet covers both
// eye positions before the new eye can appear. Do not blend the two faces.
export function fishTurn(next, previous, phase, width, height) {
  if (previous.length !== width*height*3 || next.length !== previous.length)
    throw Error('Expected two equal RGB plates')
  if (phase <= 0) return previous
  if (phase >= 1) return next
  const out=Buffer.from(next)
  const progress=phase*phase*(3-2*phase)
  const spread=16+360*Math.sin(Math.PI*phase)**3
  for (let y=0;y<height;y++) {
    const v=y/height-.5
    const centre=536-612*progress+15*v+12*v*v
    const left=centre-spread/2
    for(let x=0;x<width;x++){
      const offset=x*480/width-left
      const i=3*(y*width+x)
      if(offset<0){
        out[i]=previous[i]
        out[i+1]=previous[i+1]
        out[i+2]=previous[i+2]
      }else if(offset<spread){
        const curve=offset/spread
        const light=.81+.18*Math.sin(Math.PI*curve)+.04*Math.sin(2*Math.PI*curve)
        const grain=(previous[i+1]-previous[Math.max(0,i-2)])*.025
        out[i]=Math.min(255,247*light+grain)
        out[i+1]=235*light+grain
        out[i+2]=203*light+grain
      }else if(offset<spread+24){
        const shade=1-.3*(1-(offset-spread)/24)**2
        for(let c=0;c<3;c++)out[i+c]*=shade
      }
    }
  }
  return out
}
