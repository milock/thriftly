// San Diego stores with real filter flags, Saturday 5:30 PM -> assets/filters.js. Usage: node filters.mjs {repo}
import fs from 'fs'
const repo=process.argv[2],d=JSON.parse(fs.readFileSync('data/sd.json')),{parseHours}=await import(`${repo}/lib/hours.ts`)
const rad=Math.PI/180,s1=Math.sin(29.5*rad),s2=Math.sin(45.5*rad),n=(s1+s2)/2,c=1-s1*s1+2*n*s1,R=l=>Math.sqrt(c-2*n*Math.sin(l*rad))/n,o=R(38)
const proj=({lat,lon})=>{const a=n*(lon+96)*rad,r=R(lat);return[1010+r*Math.sin(a)*2680,636+(r*Math.cos(a)-o)*2680].map(v=>+v.toFixed(3))}
const out=d.stores.map(s=>{const w=parseHours(s.openingHours);return{n:s.name,p:proj(s.location),s:s.score?.total==null?null:Math.round(s.score.total),raw:s.score?.total,open:!!w&&w[5].some(([a,b])=>a<=1050&&1050<b),local:!!s.local,mi:s.distanceMiles,vin:/vintage/i.test(s.category||''),gw:/goodwill/i.test(s.name)}})
const N=f=>out.filter(f).length
console.log('total',out.length,'open',N(x=>x.open),'local',N(x=>x.local),'80+',N(x=>x.raw>=80),'75+',N(x=>x.raw>=75),'70+',N(x=>x.raw>=70),'5mi',N(x=>x.mi<=5),'goodwill',N(x=>x.gw),'vintage',N(x=>x.vin),'open+local+70',N(x=>x.open&&x.local&&x.raw>=70),'open+80',N(x=>x.open&&x.raw>=80))
console.log(out.filter(x=>x.open&&x.raw>=80).map(x=>x.n))
fs.writeFileSync('assets/filters.js','window.SDF='+JSON.stringify({center:proj({lat:32.74373,lon:-117.12853}),stores:out}))
