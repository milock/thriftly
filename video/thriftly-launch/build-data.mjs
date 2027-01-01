// Turns the site's own map and search result into assets/data.js. Usage: node build-data.mjs {repo}
import fs from 'fs'
const repo=process.argv[2]
const {parseHours,isOpenNow}=await import(`${repo}/lib/hours.ts`)
const now=new Date('2027-01-09T17:30:00-08:00')
const rad=Math.PI/180,s1=Math.sin(29.5*rad),s2=Math.sin(45.5*rad),n=(s1+s2)/2,c=1-s1*s1+2*n*s1
const R=l=>Math.sqrt(c-2*n*Math.sin(l*rad))/n,o=R(38)
const proj=({lat,lon})=>{const a=n*(lon+96)*rad,r=R(lat);return[1010+r*Math.sin(a)*2680,636+(r*Math.cos(a)-o)*2680]}   // lib/dot-map.ts, lower 48
const d=fs.readFileSync('data/map.svg','utf8');let x=0,y=0;const pts=[]
for(const path of [...d.matchAll(/ d="([^"]+)"/g)].map(m=>m[1]).filter(p=>/h0/.test(p))){x=0;y=0
  for(const m of path.matchAll(/([mM])\s*(-?[\d.]+)[ ,]?(-?[\d.]+)h0/g)){if(m[1]==='M'){x=+m[2];y=+m[3]}else{x+=+m[2];y+=+m[3]}pts.push([x,y])}}
const C=proj({lat:32.74373,lon:-117.12853})
const near=JSON.parse(fs.readFileSync('data/sd60.json')),in15=JSON.parse(fs.readFileSync('data/sd.json'))
const f=v=>+v.toFixed(3),ids=new Set(in15.stores.map(s=>s.id))
const us=pts.filter(p=>Math.hypot(p[0]-C[0],p[1]-C[1])>40)
const around=near.stores.filter(s=>!ids.has(s.id)).map(s=>proj(s.location).map(f))
const stores=in15.stores.map(s=>{const open=isOpenNow(parseHours(s.openingHours),now,s.timezone);return{p:proj(s.location).map(f),open:open===true,known:open!==null,name:s.name,score:s.score?Math.round(s.score.total):null,mi:f(s.distanceMiles)}})
fs.writeFileSync('assets/data.js','window.DATA='+JSON.stringify({center:C.map(f),us,around,stores}))
console.log('us',pts.length,us.length,'around',around.length,near.total,'stores',stores.length,'open',stores.filter(s=>s.open).length,'unknown',stores.filter(s=>!s.known).length)
const far=Math.max(...stores.map(s=>Math.hypot(s.p[0]-C[0],s.p[1]-C[1])));console.log('center',C,'15mi units',far)
console.log(stores.slice(0,7).map(s=>[s.name,s.score,s.open,s.p,s.mi].join(' ')).join('\n'))
console.log(in15.stores.slice(0,6).map(s=>s.openingHours).join('\n'))
