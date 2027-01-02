const $=s=>document.querySelector(s),cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)},out=x=>1-Math.pow(1-cl(x),4),mix=(a,b,m)=>a+(b-a)*m;
const back=x=>{x=cl(x);const c=1.5;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)};
const R=REC;for(const k in R){let t=0;for(const x of R[k].f){x.t=t;t+=x.ms}R[k].len=t}
const ms=(w,k,d=0)=>(R[w].marks[k]??0)/1000+d;
const hit=w=>{const f=R[w].f,i=f.findIndex(q=>q.t>=R[w].marks.clues-1&&q.tap);return f[i+1].t/1000};
// 장면: 시작, 바탕, 천이 펼쳐지는 자리(x,y)
const tp=n=>{const f=R.o.f,k=f.map((q,i)=>q.tap?i:-1).filter(i=>i>=0)[n];return f[k+1].t/1000};
const SC=[['a',0,'#f5d78d',960,540],['b',5.0,'#efc5c2',1500,1000],['c',8.4,'#fffaf3',960,620],['d',12.4,'#c9dfcb',1900,540],['e',18.4,'#cbd4e9',960,1080],['f',26.4,'#344b70',0,540],['g',30.2,'#f5d78d',1400,560],['h',37.4,'#fffaf3',960,0],['i',45.4,'#efc5c2',1900,1000],['j',52.6,'#c9dfcb',700,600]];
const END=58,OPEN=.75,sc={};
SC.forEach(([k,t,c,x,y],i)=>{const e=document.createElement('div');e.className='sc';e.style.background=c;const s=document.createElement('div');s.className='st';document.body.append(e,s);if(c==='#fffaf3')s.style.borderColor='#c93f37';sc[k]={e,s,t,x,y,o:i+1<SC.length?SC[i+1][1]+OPEN+.05:END+9}});
const L=(...a)=>a.map(s=>`<span class="l"><span>${s}</span></span>`).join('');
const TX=[],T=(k,i,o,x,y,h,w)=>{const e=document.createElement('div');e.className='x';e.style.cssText=`left:${x}px;top:${y}px;${w?`width:${w}px;`:''}${w===1920?'text-align:center;':''}${k==='f'?'color:#fffaf3;':''}`;e.innerHTML=h;sc[k].e.append(e);TX.push({i,o,e,ls:[...e.querySelectorAll('.l>span')],ps:[...e.querySelectorAll('p,.pill')]})};
const IM=[],I=(k,src,w,f)=>{const e=document.createElement('img');e.className='im';e.src=src;e.style.width=w+'px';sc[k].e.append(e);IM.push({e,w,f,k})};
// 1 홍삼이 세 상자
const soft=(t,t0)=>t<t0?null:{d:back((t-t0)/.5),q:Math.exp(-(t-t0-.28)*9)*(t>t0+.28?1:0)};
[0,1,2].forEach(i=>I('a','gifts/c-ginseng.webp',430,t=>{const b=soft(t,.35+i*.6);if(!b)return{a:0};const jam=ss(2.75,3.15,t);return{x:960+(i-1)*mix(540,300,jam),y:mix(-300,745,b.d),r:[-7,4,8][i]+(i-1)*5*jam,s:1,sy:1-.1*b.q}}));
T('a',.5,5.9,120,80,`<h1>${L('엄마 생신날,')}</h1>`);T('a',1.7,5.9,120,228,`<h1>${L('홍삼만 세 개 왔어요.')}</h1>`);
const stk=document.createElement('div');stk.className='stk';stk.textContent='겹쳤어요!';stk.style.cssText+='left:960px;top:760px';sc.a.e.append(stk);
// 2
T('b',5.5,9.3,120,120,`<h1>${L('미리 물으면 티가 나고,')}</h1>`);T('b',6.7,9.3,120,272,`<h1>${L('안 물으면 겹쳐요.')}</h1>`);
['c-neck','c-ginseng','c-coffee','c-ginseng','c-tea','c-ginseng'].forEach((n,i)=>I('b',`gifts/${n}.webp`,300,t=>({x:190+i*310,y:mix(1300,830+(i%2)*40,back((t-5.4-i*.09)/.7)),r:(i%2?5:-6)+2*Math.sin(t*2+i),s:n==='c-ginseng'?1+.1*ss(6.9,7.2,t):1-.1*ss(6.9,7.2,t),a:n==='c-ginseng'?1:1-.55*ss(6.9,7.2,t)})));
// 3 보자기
const BJ=[];const boj=(k,w,f)=>{const e=document.createElement('img');e.className='im';e.style.width=w+'px';sc[k].e.append(e);BJ.push({e,w,f,k})};
boj('c',980,t=>({q:1-ss(8.6,10.3,t),x:1390,y:560,s:mix(.9,1,out((t-8.5)/1)),r:0}));
T('c',9.3,13.3,130,250,`<h1 class="big">${L('pickbox')}</h1>`);T('c',9.9,13.3,136,530,`<h2>${L('각자 몰래 고르면','안 겹치게 나눠요.')}</h2>`);
// 4 방 만들기
T('d',13.1,19.3,140,350,`<h2>${L('방을 만들고','한 사람씩 초대해요.')}</h2><p>가입 없이 닉네임만 써요.</p>`);
// 5 고르기
T('e',19.0,22.9,0,50,`<h2 class="m">${L('엄마가 요즘 어떤지, 각자 골라요.')}</h2>`,1920);T('e',23.1,27.3,0,50,`<h2 class="m">${L('셋 다 홍삼을 골랐지만, 서로는 몰라요.')}</h2>`,1920);
// 6 나누기
T('f',26.9,31.1,140,380,`<h2>${L('다 고르면','“지금 나누기”')}</h2>`);
// 7 풀기
T('g',30.9,33.9,0,50,`<h2 class="m">${L('보자기를 풀면 내 담당이 나와요.')}</h2>`,1920);T('g',34.1,38.3,0,50,`<h2 class="m">${L('홍삼은 한 사람만 맡았어요.')}</h2>`,1920);
// 8 기록
T('h',38.1,46.3,140,110,`<h2>${L('무엇을 살지는','AI 답을 세어 봐요.')}</h2>`);
T('h',40.9,46.3,140,800,`<h2 class="m">${L('24번 중 20번이 정관장')}</h2><p style="margin-top:6px">GenRank.com이 AI 6곳에 4주 동안 물은 기록</p>`);
const CE=[];for(let i=0;i<24;i++){const e=document.createElement('div');e.className='cell'+(i<20?'':' e');e.style.left=140+(i%8)*102+'px';e.style.top=430+Math.floor(i/8)*102+'px';if(i<20)e.style.background=['#9cc7a4','#f0c869','#9fb0d8','#e3a3a0','#344b70'][(i*3+Math.floor(i/8))%5];sc.h.e.append(e);CE.push(e)}
// 9 겹침 순위
T('i',46.1,53.5,140,110,`<h2>${L('같은 AI를 쓸수록','같은 이름이 나와요.')}</h2>`);
const num=(i,o,a,b)=>T('i',i,o,140,450,`<div class="big">${L(a)}</div><h2 class="m" style="margin-top:14px">${L(b)}</h2>`);
num(47.3,48.95,'27%','셋이 다른 AI를 쓸 때');num(49.0,50.55,'37%','둘이 ChatGPT를 쓸 때');num(50.6,53.5,'51%','셋 다 ChatGPT를 쓸 때');
T('i',47.4,53.5,140,800,`<p>AI가 추천한 같은 이름을 셋이 볼 가능성이에요.<br>부모님 선물 24가지 기록으로 어림한 평균이에요.</p>`);
// 10 맺음
boj('j',980,t=>({q:ss(52.9,54.8,t),x:1400,y:560,s:1+.03*Math.exp(-(t-54.8)*6)*(t>54.8?Math.sin((t-54.8)*18):0),r:0}));
T('j',53.4,99,130,220,`<h1 class="big">${L('pickbox')}</h1>`);T('j',54.0,99,136,480,`<h2>${L('여럿이 고르는 선물,','겹치지 않게.')}</h2><span class="pill">ai-hapui-l3sk.vercel.app</span><p style="font-size:30px">무료예요. 추천 기록 출처: GenRank.com</p>`);
// 휴대폰
const PH=[];const ph=(k,w,i,pos,keys)=>{const e=document.createElement('div');e.className='ph';e.innerHTML='<div class="s"><img></div><div class="dot"></div>';sc[k].e.append(e);PH.push({w,in:i,pos,keys,e,g:e.querySelector('img'),d:e.querySelector('.dot'),k})};
const W=['a','b','c'];
ph('d','a',12.9,[1270,70,1.17],[[13.5,ms('a','make',-.4)],[15.3,ms('a','room',.2)],[18.2,ms('a','invited',-.6)],[19.6,ms('a','invited',-.05)]]);
W.forEach((w,i)=>ph('e',w,18.9+i*.14,[765+(i-1)*570,215,1.03],[[19.6,ms(w,'pick',.3)],[22.7,hit(w)-.12],[23.0,hit(w)+.02],[25.0,hit(w)+.34],[26.7,ms(w,'picked')],[27.5,ms(w,'picked',.1)]]));
ph('f','a',26.8,[1180,70,1.3],[[27.6,ms('a','assign',.3)],[29.6,ms('a','assign',1.5)],[31,ms('a','assign',1.6)]]);
W.forEach((w,i)=>ph('g',w,30.6+i*.14,[765+(i-1)*570,215,1.03],[[31.7+i*.25,ms(w,'wrapped',.7)],[34.6+i*.25,ms(w,'gift',-1.3)],[38.5,ms(w,'gift',-.1)]]));
ph('h','a',38.0,[1250,70,1.2],[[41.3,ms('a','gift',-.1)],[42.0,ms('a','buy',.1)],[42.5,ms('a','buy',1.2)],[43.9,ms('a','top5')],[46.5,ms('a','top5',2)]]);
ph('i','o',46.0,[1250,70,1.2],[[46.5,ms('o','top',1.2)],[47.2,ms('o','fam',.1)],[48.5,tp(0)-.3],[49.0,tp(0)+.01],[50.1,tp(1)-.3],[50.6,tp(1)+.01],[53.5,tp(1)+.8]]);
const src=(x,u,w)=>{if(x.u!==u){x.u=u;(x.g||x.e).src=u;w.push((x.g||x.e).decode())}};
const C=Object.values(sc);
window.seek=async t=>{const w=[];
  for(const s of C){const on=t>=s.t&&t<s.o;s.e.style.display=on?'block':'none';s.s.style.opacity=0;if(!on)continue;
    const u=s.t?cl((t-s.t)/OPEN):1,m=u<1?u*u*(3-2*u):1;if(m>=1){s.e.style.clipPath='none';continue}
    const l=s.x*(1-m),tp=s.y*(1-m),r=(1920-s.x)*(1-m),b=(1080-s.y)*(1-m),rd=mix(160,24,m);
    s.e.style.clipPath=`inset(${tp}px ${r}px ${b}px ${l}px round ${rd}px)`;const g=20;s.s.style.cssText+=`;left:${l+g}px;top:${tp+g}px;width:${Math.max(0,1920-l-r-2*g)}px;height:${Math.max(0,1080-tp-b-2*g)}px;border-radius:${Math.max(0,rd-g)}px;opacity:${ss(0,.12,m)*(1-ss(.9,1,m))}`}
  const live=k=>t>=sc[k].t&&t<sc[k].o;
  for(const x of IM){if(!live(x.k))continue;const f=x.f(t);x.e.style.opacity=f.a??1;if(f.x==null)continue;x.e.style.transform=`translate(${f.x-x.w/2}px,${f.y-x.w/2}px) rotate(${f.r}deg) scale(${f.s},${f.s*(f.sy??1)})`}
  const z=back((t-3.0)/.35);stk.style.opacity=t>=3?1:0;stk.style.transform=`translate(-50%,-50%) rotate(-6deg) scale(${mix(1.9,1.25,z)})`;
  for(const x of BJ){if(!live(x.k))continue;const f=x.f(t);src(x,`boj/${String(Math.round((1-f.q)*60)).padStart(2,'0')}.png`,w);x.e.style.transform=`translate(${f.x-x.w/2}px,${f.y-x.w*.42}px) rotate(${f.r}deg) scale(${f.s})`}
  CE.forEach((e,i)=>{const a=back((t-(i<20?39.0+i*.085:38.7))/.35);e.style.opacity=cl((t-(i<20?39.0+i*.085:38.7))/.1);e.style.transform=`scale(${mix(i<20?1.5:.9,1,a)})`});
  for(const x of TX){const on=t>=x.i-.02&&t<x.o;x.e.style.opacity=on?1-ss(x.o-.2,x.o,t):0;if(!on)continue;x.ls.forEach((e,i)=>e.style.transform=`translateY(${(1-out((t-x.i-i*.12)/.65))*115}%)`);x.ps.forEach((e,i)=>e.style.opacity=ss(x.i+.4+i*.2,x.i+.9+i*.2,t))}
  for(const x of PH){if(!live(x.k))continue;const a=1-out((t-x.in)/.8);x.e.style.transform=`translate(${x.pos[0]}px,${x.pos[1]+a*1100}px) scale(${x.pos[2]})`;
    const ks=x.keys;let r=ks[0][1];if(t>=ks.at(-1)[0])r=ks.at(-1)[1];else for(let i=0;i+1<ks.length;i++)if(t>=ks[i][0]&&t<ks[i+1][0])r=mix(ks[i][1],ks[i+1][1],(t-ks[i][0])/(ks[i+1][0]-ks[i][0]));
    r=cl(r*1000,0,R[x.w].len-1);const f=R[x.w].f,i=Math.max(0,f.findLastIndex(q=>q.t<=r)),q=f[i];src(x,'live/'+q.i,w);
    const left=q.t+q.ms-r,pv=f[i-1],since=r-q.t;let o=0,k=1,tp=null;if(q.tap&&left<260){tp=q.tap;o=ss(260,120,left);k=1.5-.5*o}else if(pv?.tap&&since<180){tp=pv.tap;o=1-since/180;k=1+since/300}
    x.d.style.opacity=o;if(tp){x.d.style.left=tp[0]+'px';x.d.style.top=tp[1]+'px';x.d.style.transform=`scale(${k})`}}
  await Promise.all(w);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
};
