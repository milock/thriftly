// The lower 48 as polygons in the film's map units -> assets/outline.js. Source: npm us-atlas (ISC), from the U.S. Census Bureau.
import fs from 'fs'
const T=JSON.parse(fs.readFileSync('data/atlas/package/nation-10m.json')),{scale:[sx,sy],translate:[tx,ty]}=T.transform
const arcs=T.arcs.map(a=>{let x=0,y=0;return a.map(([dx,dy])=>[(x+=dx)*sx+tx,(y+=dy)*sy+ty])})
const rad=Math.PI/180,s1=Math.sin(29.5*rad),s2=Math.sin(45.5*rad),n=(s1+s2)/2,c=1-s1*s1+2*n*s1,R=l=>Math.sqrt(c-2*n*Math.sin(l*rad))/n,o=R(38)
const proj=([lon,lat])=>{const a=n*(lon+96)*rad,r=R(lat);return[1010+r*Math.sin(a)*2680,636+(r*Math.cos(a)-o)*2680]}
const ring=r=>r.flatMap(i=>i<0?[...arcs[~i]].reverse():arcs[i])
const rings=T.objects.nation.geometries.flatMap(g=>g.arcs.map(p=>ring(p[0]))).filter(r=>r.every(([x,y])=>x>-126&&x<-66&&y>24&&y<50)).map(r=>r.map(proj))
const area=r=>Math.abs(r.reduce((s,p,i)=>{const q=r[(i+1)%r.length];return s+p[0]*q[1]-q[0]*p[1]},0)/2)
const keep=rings.filter(r=>area(r)>25).map(r=>r.filter((p,i)=>!i||Math.hypot(p[0]-r[i-1][0],p[1]-r[i-1][1])>.4).map(p=>p.map(v=>+v.toFixed(1))))
fs.writeFileSync('assets/outline.js','window.OUTLINE='+JSON.stringify(keep))
const all=keep.flat();console.log(rings.length,'rings, kept',keep.length,'points',all.length,'x',Math.min(...all.map(p=>p[0])),Math.max(...all.map(p=>p[0])),'y',Math.min(...all.map(p=>p[1])),Math.max(...all.map(p=>p[1])))
