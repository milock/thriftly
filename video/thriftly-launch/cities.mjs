// Real store positions, counts, scores and hours for the cities in the film -> assets/cities.js. Usage: node cities.mjs {repo}
import fs from 'fs'
const repo=process.argv[2],cen=JSON.parse(fs.readFileSync(`${repo}/data/city-centroids.json`))
const {parseHours}=await import(`${repo}/lib/hours.ts`)
const SITE='https://www.thriftly.xyz',get=u=>fetch(u)
const want=[['new-york-ny','New York'],['atlanta-ga','Atlanta'],['chicago-il','Chicago'],['houston-tx','Houston'],['denver-co','Denver'],['seattle-wa','Seattle'],['los-angeles-ca','Los Angeles'],['san-diego-ca','San Diego']]
const rad=Math.PI/180,s1=Math.sin(29.5*rad),s2=Math.sin(45.5*rad),n=(s1+s2)/2,c=1-s1*s1+2*n*s1,R=l=>Math.sqrt(c-2*n*Math.sin(l*rad))/n,o=R(38)
const proj=({lat,lon})=>{const a=n*(lon+96)*rad,r=R(lat);return[1010+r*Math.sin(a)*2680,636+(r*Math.cos(a)-o)*2680].map(v=>+v.toFixed(3))}
const home=(await(await get(SITE+'/')).text()).replace(/<!--.*?-->/g,'').replace(/<[^>]+>/g,'|')
const cities=[],scores=[],bars=[]
for(const[slug,name]of want){const p=cen[slug];let best
  const page=home.match(new RegExp(`${name}, [A-Z]{2}\\|+([\\d,]+) stores`))
  for(const r of [25]){const d=await(await get(`${SITE}/api/stores?lat=${p.lat}&lon=${p.lon}&radius=${r}`)).json();best=d}
  cities.push({name,at:proj(p),count:page?+page[1].replace(',',''):null,total25:best.total,dots:best.stores.map(s=>proj(s.location))})
  for(const s of best.stores){if(s.score?.total!=null)scores.push(Math.round(s.score.total));const w=parseHours(s.openingHours);if(w&&w[5]?.length===1)bars.push(w[5][0])}
  console.log(name,'home page',page?.[1],'api 25mi',best.total,best.stores.length)}
let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,mixup=a=>a.map(v=>[rnd(),v]).sort((x,y)=>x[0]-y[0]).map(v=>v[1])
fs.writeFileSync('assets/cities.js','window.CITIES='+JSON.stringify({cities,scores:mixup(scores).slice(0,420),bars:mixup(bars).slice(0,60)}))
console.log('scores',scores.length,Math.min(...scores),Math.max(...scores),'bars',bars.length)
