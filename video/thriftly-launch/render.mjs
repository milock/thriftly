// Renders piece.html in parallel, at 1080p or 4K, and adds the kit's sound bed. Same page, browser and encoder settings as piece.mjs.
//   KIT={kit folder} node render.mjs --scale 2 --fps 60 --crf 16 --out out/thriftly-launch-4k.mp4
import fs from 'fs'
import {spawn,spawnSync} from 'child_process'
import {once} from 'events'
const {chromium,serve}=await import(process.env.KIT+'/browser.mjs')
const v=(n,d)=>{const i=process.argv.indexOf('--'+n);return i<0?d:process.argv[i+1]}
const scale=+v('scale',2),fps=+v('fps',60),crf=v('crf','16'),out=v('out','out/film.mp4'),from=+v('from',0),jobs=+v('jobs',4)
const plan=JSON.parse(fs.readFileSync('piece.json')),to=+v('to',plan.duration),N=Math.round((to-from)*fps)
fs.mkdirSync('out',{recursive:true});const dir=out.replace(/\.mp4$/,'-parts');fs.mkdirSync(dir,{recursive:true})
const server=await serve(),chunk=60,todo=[];for(let a=0;a<N;a+=chunk)todo.push(a);const total=todo.length,begun=Date.now()
await Promise.all(Array.from({length:jobs},async()=>{
  for(let a;(a=todo.shift())!==undefined;){
    const part=`${dir}/${String(a).padStart(6,'0')}.mp4`;if(fs.existsSync(part)&&process.argv.includes('--resume'))continue
    // a fresh browser for each second: Chromium softens edges differently depending on what it drew before
    const browser=await chromium.launch(),page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:scale})
    page.on('pageerror',e=>{console.error('page error:',e.message);process.exitCode=1})
    await page.addInitScript(p=>{window.PIECE=p},{duration:plan.duration,w:1920,h:1080,u:10.8,size:'landscape',vertical:false,safe:{top:65,right:65,bottom:65,left:65}})
    await page.goto(server.url+'/piece.html');const cdp=await page.context().newCDPSession(page)
    const enc=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate',String(fps),'-i','-','-vf','scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:v','libx264','-preset','veryfast','-crf','6','-threads','2',part+'.tmp.mp4'],{stdio:['pipe','inherit','inherit']})
    for(let i=a;i<Math.min(N,a+chunk);i++){await page.evaluate(t=>window.seek(t),from+i/fps)
      const b=Buffer.from((await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:95,optimizeForSpeed:true,...(scale>1&&{clip:{x:0,y:0,width:1920,height:1080,scale}})})).data,'base64');if(!enc.stdin.write(b))await once(enc.stdin,'drain')}
    await browser.close();enc.stdin.end();const[c]=await once(enc,'exit');if(c)throw Error('ffmpeg failed');fs.renameSync(part+'.tmp.mp4',part)
    console.log(`${total-todo.length}/${total} ${Math.round((Date.now()-begun)/1000)}s`)}}))
server.close()
fs.writeFileSync(dir+'/list.txt',fs.readdirSync(dir).filter(f=>/^\d+\.mp4$/.test(f)).sort().map(f=>`file '${f}'`).join('\n'))
const snd=v('sound','build/bed.wav'),has=fs.existsSync(snd)
// the parts are near lossless, and one encode here hides the joins
const r=spawnSync('ffmpeg',['-loglevel','error','-y','-f','concat','-i',dir+'/list.txt',...(has?['-ss',String(from),'-t',String(to-from),'-i',snd,'-map','0:v','-map','1:a','-c:a','aac','-b:a','256k']:[]),'-c:v','libx264','-preset',v('preset','medium'),'-crf',crf,'-pix_fmt','yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-movflags','+faststart',out],{encoding:'utf8'});if(r.status)throw Error(r.stderr)
console.log(out,(fs.statSync(out).size/1e6).toFixed(1)+' MB',Math.round((Date.now()-begun)/1000)+'s');process.exit()
