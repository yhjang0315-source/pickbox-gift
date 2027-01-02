// 세 사람의 실제 화면을 단계마다 찍는다: node rec.mjs <사이트 주소> video/live
import {createRequire} from 'module';import {mkdirSync,writeFileSync,rmSync} from 'fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const [B,OUT]=process.argv.slice(2);rmSync(OUT,{recursive:true,force:true});mkdirSync(OUT,{recursive:true});
const br=await chromium.launch({proxy:B.includes('localhost')?undefined:{server:process.env.HTTPS_PROXY},args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const H=800;
class Cam{ // f: [{i:그림, ms, tap}]
  constructor(name){this.name=name;this.f=[];this.n=0;this.marks={}}
  async open(){this.p=await(await br.newContext({viewport:{width:390,height:H},deviceScaleFactor:2,ignoreHTTPSErrors:true,isMobile:true,hasTouch:true,permissions:['clipboard-read','clipboard-write']})).newPage();this.p.setDefaultTimeout(12000);this.p.on('dialog',d=>d.accept());this.p.on('pageerror',e=>console.log(this.name,'오류',e.message));await this.p.addInitScript(()=>{try{Object.defineProperty(navigator,'share',{value:undefined,configurable:true})}catch{}
  // 영상에는 운영자 이름과 이메일이 비치지 않게 그 줄만 가린다
  document.addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent='astro-dev-toolbar,.devbar{display:none!important}';document.head.append(st);for(const e of document.querySelectorAll('body *'))if(!e.children.length&&/^개발 모드/.test(e.textContent.trim()))e.style.display='none';for(const p of document.querySelectorAll('footer p, footer li, footer span'))if(/운영자/.test(p.textContent)&&p.textContent.length<120)p.style.visibility='hidden'})});}
  mark(k){this.marks[k]=this.f.reduce((a,x)=>a+x.ms,0)}
  async shot(ms){const i=`${this.name}${String(this.n++).padStart(4,'0')}.jpg`;await this.p.screenshot({path:`${OUT}/${i}`,type:'jpeg',quality:93});this.f.push({i,ms})}
  hold(ms){this.f.at(-1).ms+=ms}
  async to(sel,top=.4,ms=600){ // 그 자리가 화면의 top 높이에 오도록 부드럽게 내린다
    const y0=await this.p.evaluate(()=>scrollY),y1=await this.p.locator(sel).first().evaluate((e,a)=>Math.max(0,Math.min(document.documentElement.scrollHeight-innerHeight,Math.round(scrollY+e.getBoundingClientRect().top-innerHeight*a))),top);
    if(Math.abs(y1-y0)<12)return;const n=Math.round(ms/33.3);
    for(let i=1;i<=n;i++){const u=i/n,e=u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2;await this.p.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),y0+(y1-y0)*e);await this.shot(33.34)}
  }
  async tap(sel,after=500,pre=260){const l=this.p.locator(sel).first();const b=await l.boundingBox();
    if(!this.f.length)await this.shot(300);this.hold(pre);this.f.at(-1).tap=[Math.round(b.x+Math.min(b.width/2,170)),Math.round(b.y+b.height/2)];await l.click();await this.p.waitForTimeout(350);await this.shot(after)}
  async type(sel,t,per=90){for(let i=1;i<=t.length;i++){await this.p.fill(sel,t.slice(0,i));await this.shot(per)}}
}
const chip=(n,v)=>`label.chip:has(input[name=${n}][value="${v}"])`;
const people=[['큰딸',2,['c-ginseng','c-hike','c-neck']],['둘째 사위',2,['c-ginseng','c-neck','c-coffee']],['막내',1,['c-ginseng','c-tea','c-coffee']]];
const A=new Cam('a'),C=new Cam('b'),D=new Cam('c'),cams=[A,C,D];for(const c of cams)await c.open();
let made=false;
try{
  await A.p.goto(B+'/');await A.p.waitForTimeout(1800);await A.shot(900);await A.to('#create',.02,800);
  A.mark('make');await A.shot(300);await A.tap(chip('who','엄마'),350);await A.tap('.whenbox > summary',300);await A.to(chip('occ','birthday'),.45,400);await A.tap(chip('occ','birthday'),400);await A.to('#create button.primary',.6,400);
  const b=await A.p.locator('#create button.primary').boundingBox();A.hold(300);A.f.at(-1).tap=[Math.round(b.x+b.width/2),Math.round(b.y+b.height/2)];await A.p.click('#create button.primary');await A.p.waitForURL(/\/r\/?\?id=/);made=true;
  await A.p.waitForSelector('#ownerfold > summary:visible');await A.p.waitForTimeout(900);await A.p.evaluate(()=>scrollTo(0,0));A.mark('room');await A.shot(900);await A.tap('#ownerfold > summary',450);await A.p.waitForSelector('#invname:visible');await A.to('#invname',.4,500);
  await A.type('#invname','둘째 사위, 막내');await A.tap('#invform button',500);await A.p.waitForFunction(()=>document.querySelectorAll('#invlist li[data-t]').length===2);await A.p.waitForTimeout(400);await A.shot(500);await A.to('#invlist',.4,400);await A.tap('#invlist .send',900);
  const url=A.p.url().replace('&new=1','').split('#')[0],inv=await A.p.$$eval('#invlist li',e=>e.map(x=>x.dataset.t));
  A.said=await A.p.textContent('#invmsg');A.hold(500);A.mark('invited');
  await C.p.goto(`${url}#i=${inv[0]}`);await D.p.goto(`${url}#i=${inv[1]}`);await A.p.waitForTimeout(1500);
  for(const [k,c] of cams.entries()){const [nick,bud,keys]=people[k];
    await c.p.waitForSelector('#nick:visible');await c.p.evaluate(()=>scrollTo(0,0));c.mark('pick');await c.shot(700);await c.to('#nick',.4,500);if((await c.p.inputValue('#nick'))!==nick)await c.type('#nick',nick,110);
    await c.to('#go',.75,300);await c.tap('#go',400);await c.p.waitForSelector('input[name=budget]:visible');await c.to(`input[name=budget]`,.35,350);
    await c.tap(`label.chip:has(input[name=budget][value="${bud}"])`,400);if(await c.p.isVisible('#go'))await c.tap('#go',400);
    await c.p.waitForSelector(`[data-key=${keys[0]}]:visible`);c.mark('clues');
    for(const q of keys){await c.to(`[data-key=${q}]`,.42,520);await c.tap(`[data-key=${q}]`,380)}
    c.mark('picked');await c.tap('#go',400);await c.p.waitForTimeout(1300);await c.p.evaluate(()=>scrollTo(0,0));await c.shot(1200);c.mark('done')}
  await A.p.reload();await A.p.waitForSelector('#assigntop');await A.p.waitForTimeout(1200);await A.p.evaluate(()=>scrollTo(0,0));A.mark('assign');await A.shot(1100);await A.tap('#assigntop',500);
  await A.p.waitForSelector('#reveal');
  for(const c of cams){if(c!==A)await c.p.reload();await c.p.waitForSelector('#reveal');await c.p.waitForTimeout(1500);await c.p.evaluate(()=>scrollTo({top:document.querySelector('#boj').getBoundingClientRect().top+scrollY-170,behavior:'instant'}));await c.p.waitForTimeout(500);
    c.mark('wrapped');await c.shot(900);const r=await c.p.locator('#reveal').boundingBox();c.hold(250);c.f.at(-1).tap=[Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)];
    await c.p.clock.install();await c.p.clock.pauseAt(new Date(Date.now()+3600e3)).catch(()=>{});
    await c.p.evaluate(()=>document.querySelector('#reveal').click());
    const box=await c.p.locator('#boj').boundingBox(),clip={x:box.x,y:box.y,width:box.width,height:box.height};if(c===D)await c.p.addStyleTag({content:'html.only,html.only *{visibility:hidden!important;background:transparent!important;box-shadow:none!important}html.only #boj{visibility:visible!important}'});
    for(let i=0;i<66;i++){await c.p.clock.runFor(33);await c.shot(33.34);if(c===D){await c.p.evaluate(()=>document.documentElement.classList.add('only'));await c.p.screenshot({path:`${OUT}/z${String(i).padStart(2,'0')}.png`,omitBackground:true,clip});await c.p.evaluate(()=>document.documentElement.classList.remove('only'))}}
    await c.p.clock.resume();await c.p.waitForSelector('#why.ok');await c.p.waitForTimeout(700);await c.shot(1400);c.mark('gift');
    console.log(c.name,(await c.p.textContent('.tag-v')),'|',(await c.p.textContent('.path .mr.mine').catch(()=>'')).trim(),'|',await c.p.textContent('#why'));
    if(c===A){await c.to('.cmp, .todo',.12,700);c.mark('buy');c.hold(1500);await c.to('.aiwhy > summary',.4,600);await c.tap('.aiwhy > summary',500);await c.to('.top5',.1,600);c.mark('top5');c.hold(2600);c.mark('end')}
    else c.hold(2500)}
  // 겹침 순위: 사람마다 쓰는 AI를 바꿔 본다
  const O=new Cam('o');cams.push(O);await O.open();await O.p.goto(B+'/overlap/');await O.p.waitForTimeout(1500);O.mark('top');await O.shot(1200);await O.to('.fam',.03,700);O.mark('fam');await O.shot(900);
  const pick=async(id,v)=>{const b=await O.p.locator('#'+id).boundingBox();O.hold(450);O.f.at(-1).tap=[Math.round(b.x+b.width*.6),Math.round(b.y+b.height/2)];await O.p.selectOption('#'+id,v);await O.p.waitForTimeout(250);await O.shot(900);console.log('겹침',await O.p.textContent('#fpc'),await O.p.textContent('#fsay'))};
  O.mark('ai');console.log('처음',await O.p.textContent('#fpc'));await pick('f1','0');await pick('f2','0');await pick('f2','3');O.mark('end');
}catch(e){console.log('실패',e.message.slice(0,400));for(const c of cams)await c.p.screenshot({path:`${OUT}/fail-${c.name}.png`}).catch(()=>{});process.exitCode=1}
finally{writeFileSync(`${OUT}/rec.js`,'const REC='+JSON.stringify(Object.fromEntries(cams.map(c=>[c.name,{f:c.f,marks:c.marks}])))+';');
  if(made){const p=A.p.url().includes('/r')?A.p:A.p;await p.goto(p.url()).catch(()=>{});await p.waitForTimeout(2500);
    for(let i=0;i<3;i++){await p.evaluate(()=>{for(const d of document.querySelectorAll('details'))d.open=true});const x=p.getByRole('button',{name:/방 파하기/}).and(p.locator(':visible')).first();if(await x.count()){await x.click();await p.waitForTimeout(1800);break}await p.waitForTimeout(800)}
    console.log('초대 말:',A.said);console.log('끝:',(await p.innerText('main')).slice(0,40))}
  console.log(cams.map(c=>`${c.name} ${c.f.length}장 ${Math.round(c.f.reduce((a,x)=>a+x.ms,0))}ms ${JSON.stringify(c.marks)}`).join('\n'));await br.close()}
