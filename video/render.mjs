// node render.mjs still t1,t2,... | node render.mjs run <from> <to> <out.mp4>
import {createRequire} from 'module';import {spawn} from 'child_process';import http from 'http';import {readFile} from 'fs/promises';import path from 'path';
const {chromium}=createRequire(import.meta.url)('playwright');const V=path.dirname(new URL(import.meta.url).pathname),NM=path.join(V,'../node_modules/');
const sv=http.createServer(async(q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);try{const b=await readFile(u.startsWith('/nm/')?NM+u.slice(4):/^\/(gifts|fonts)\//.test(u)?V+'/../public'+u:V+u);r.setHeader('content-type',{'.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png'}[path.extname(u)]||'application/octet-stream');r.end(b)}catch{r.statusCode=404;r.end()}}).listen(0);
await new Promise(r=>sv.once('listening',r));
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({viewport:{width:1920,height:1080}});p.on('console',m=>m.type()=='error'&&!/404/.test(m.text())&&console.log(m.text()));p.on('pageerror',e=>console.log('오류',e.message));
await p.goto(`http://localhost:${sv.address().port}/film.html`);await p.evaluate(async()=>{await seek(1);await document.fonts.ready;for(const t of [3,7,10,15,23,28,33,42,50,56])await seek(t);await document.fonts.ready});
const [m,x,y,o]=process.argv.slice(2);const t0=Date.now();
if(m==='still')for(const t of x.split(',').map(Number)){await p.evaluate(t=>seek(t),t);await p.screenshot({path:`${V}/s-${t}.jpg`,type:'jpeg',quality:85})}
else{const ff=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-c:v','mjpeg','-r','30','-i','-','-c:v','libx264','-threads','1','-preset','medium','-crf','20','-pix_fmt','yuv420p','-r','30',o],{stdio:['pipe','inherit','inherit']});
 for(let f=+x;f<+y;f++){await p.evaluate(t=>seek(t),f/30);const s=await p.screenshot({type:'jpeg',quality:96});if(!ff.stdin.write(s))await new Promise(r=>ff.stdin.once('drain',r))}
 ff.stdin.end();await new Promise(r=>ff.on('close',r))}
console.log('걸린 시간',Date.now()-t0);await b.close();sv.close();
