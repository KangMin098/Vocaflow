// Paired binary outcomes for exactly three fixed contrasts. Requires independent
// participants, one complete row per person, a fixed stopping rule and a margin
// chosen before observation. The caller verifies those design requirements.
type Observation = { independent: boolean }
type Effect = { gapPP:number; lowPP:number; highPP:number; adjustedP:number; aboveMargin:boolean }
const alpha = 0.05
const contrasts = 3

// Exact two-sided McNemar conditional test. For a fair binomial, the smaller
// tail through k is P(X=k) times a rapidly decreasing backward sum. Keeping
// the first factor in log space avoids evaluating 2^-5000 or any factorial.
function pairedP(wins:number, losses:number) {
  const n=wins+losses
  const k=Math.min(wins,losses)
  if (k===Math.floor(n/2)) return 1
  let logMass=-n*Math.LN2
  let tail=1
  let ratio=1
  for(let j=1;j<=k;j++){
    logMass+=Math.log((n-j+1)/j)
    ratio*=(k-j+1)/(n-k+j)
    tail+=ratio
  }
  // Conservative floor for tails below the range of a double. Never report zero.
  return Math.min(1,Math.max(Number.MIN_VALUE,Math.exp(logMass+Math.log(2*tail))))
}

export function effects(byPerson:Observation[][],marginPP:number,minN:number):Effect[] {
  if (!Array.isArray(byPerson) || byPerson.length<1 || byPerson.length>5000 ||
    !Number.isFinite(marginPP) || marginPP<0 || marginPP>100 || !Number.isSafeInteger(minN) || minN<1)
    throw new Error('effects_design_invalid')
  const n=byPerson.length
  const counts=Array.from({length:contrasts},()=>({wins:0,losses:0}))
  for(const row of byPerson){
    if(!Array.isArray(row)||row.length!==contrasts+1) throw new Error('effects_incomplete_pair')
    for(const x of row) if(typeof x?.independent!=='boolean') throw new Error('effects_incomplete_pair')
    for(const [j,c] of counts.entries()){
      const delta=Number(row[0]!.independent)-Number(row[j+1]!.independent)
      if(delta>0)c.wins++
      if(delta<0)c.losses++
    }
  }
  // Each paired difference lies in [-1,1]. Hoeffding's two tails plus
  // Bonferroni (three contrasts) give a simultaneous 95% confidence band.
  const halfWidth=100*Math.sqrt(2*Math.log(2*contrasts/alpha)/n)
  const result=counts.map(({wins,losses})=>{
    const gapPP=100*(wins-losses)/n
    return {gapPP,lowPP:Math.max(-100,gapPP-halfWidth),highPP:Math.min(100,gapPP+halfWidth),
      adjustedP:pairedP(wins,losses),aboveMargin:false as boolean}
  })
  // Holm step-down adjustment for equality tests. The margin decision also
  // requires a strict simultaneous lower bound on the original PP scale.
  let previous=0
  const ranked=[...result].sort((a,b)=>a.adjustedP-b.adjustedP)
  for(const [i,r] of ranked.entries()){
    previous=Math.max(previous,Math.min(1,(contrasts-i)*r.adjustedP))
    r.adjustedP=previous
    r.aboveMargin=n>=minN && r.lowPP>marginPP && previous<=alpha
  }
  return result
}
