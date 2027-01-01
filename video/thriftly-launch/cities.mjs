// Real store positions around eight big cities -> assets/cities.js. Usage: node cities.mjs {repo}
import fs from 'fs'
const repo=process.argv[2],cen=JSON.parse(fs.readFileSync(`${repo}/data/city-centroids.json`))
const SITE='https://www.thriftly.xyz'
const want=[['new-york-ny','New York'],['atlanta-ga','Atlanta'],['chicago-il','Chicago'],['houston-tx','Houston'],['denver-co','Denver'],['seattle-wa','Seattle'],['los-angeles-ca','Los Angeles'],['san-diego-ca','San Diego']]
const rad=Math.PI/180,s1=Math.sin(29.5*rad),s2=Math.sin(45.5*rad),n=(s1+s2)/2,c=1-s1*s1+2*n*s1,R=l=>Math.sqrt(c-2*n*Math.sin(l*rad))/n,o=R(38)
const proj=({lat,lon})=>{const a=n*(lon+96)*rad,r=R(lat);return[1010+r*Math.sin(a)*2680,636+(r*Math.cos(a)-o)*2680].map(v=>+v.toFixed(3))}
const cities=[]
for(const[slug,name]of want){const p=cen[slug]
  const d=await(await fetch(`${SITE}/api/stores?lat=${p.lat}&lon=${p.lon}&radius=25`)).json()
  cities.push({name,at:proj(p),dots:d.stores.map(s=>proj(s.location))});console.log(name,d.total,d.stores.length)}
fs.writeFileSync('assets/cities.js','window.CITIES='+JSON.stringify({cities}))
