// 사이트의 3D 보자기가 풀리는 61장을 투명 배경으로 뽑는다(개발 서버 필요): node boj.mjs <개발 서버 주소>
import {createRequire} from 'module';import {mkdirSync} from 'fs';import path from 'path';
const {chromium}=createRequire(import.meta.url)('playwright');const V=path.dirname(new URL(import.meta.url).pathname)+'/boj/';mkdirSync(V,{recursive:true});
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({viewport:{width:1000,height:844},deviceScaleFactor:1.3});
await p.goto(process.argv[2]+'/privacy/');await p.evaluate(async()=>{document.documentElement.innerHTML='<body style="margin:0;background:transparent"><canvas id="k" style="width:1000px;height:844px;display:block"></canvas></body>';document.documentElement.style.background='transparent'});
await p.addStyleTag({content:'astro-dev-toolbar{display:none!important}'});await p.clock.install();await p.clock.pauseAt(new Date(Date.now()+3600e3));
await p.evaluate(async()=>{const m=await import('/src/scripts/bojagi.ts');window.B=m.mountBojagi(document.getElementById('k'),{t:0})});
await p.clock.runFor(200);const shot=i=>p.screenshot({path:`${V}${String(i).padStart(2,'0')}.png`,omitBackground:true});await shot(0);
p.evaluate(()=>{window.B.open(1900)});for(let i=1;i<=60;i++){await p.clock.runFor(34);await shot(i)}await b.close();
