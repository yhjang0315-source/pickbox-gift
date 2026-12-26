const $=s=>document.querySelector(s),cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)},out=x=>1-Math.pow(1-cl(x),4),mix=(a,b,m)=>a+(b-a)*m;
const hx=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
// 때: [시작, 바탕, 선, 글자]
const COL=[[0,'#f2b632','#1b2048','#1b2048'],[6.2,'#c93a66','#a32450','#ffffff'],[14.6,'#cfe5e4','#a9cfcc','#1b2048'],[24.6,'#2f4da0','#223b84','#ffffff'],[36.2,'#1b2048','#f2b632','#ffffff'],[40.4,'#26796a','#1d6356','#ffffff'],[50.4,'#ffffff','#2f4da0','#1b2048'],[64.7,'#f2b632','#1b2048','#1b2048']];
// 그림이 바뀌는 때
const MOR=[[5.6,7.4],[24.0,25.8],[35.6,37.2],[39.8,41.2],[49.8,51.4],[64.1,65.9]];
const END=70.5;
const R=REC;for(const k in R){let t=0;for(const x of R[k].f){x.t=t;t+=x.ms}R[k].len=t}
// 화면: 누구, 보이는 때, [영상초, 녹화 표시 이름+초], 자리(x,y,크기)
const ms=(w,k,d=0)=>(R[w].marks[k]??0)/1000+d;
// 단서를 처음 누른 바로 뒤
const hit=w=>{const f=R[w].f,i=f.findIndex(q=>q.t>=R[w].marks.clues-1&&q.tap);return f[i+1].t/1000};
const PH=[
 {w:'a',in:14.7,out:24.2,pos:[1260,66,1.17],keys:[[15.4,ms('a','make',-.9)],[24.4,ms('a','invited',.3)]]},
 ...['a','b','c'].map((w,i)=>({w,in:25.2+i*.18,out:35.6,pos:[765+(i-1)*605,232,1.02],keys:[[26,ms(w,'pick')],[29.4,hit(w)+.02],[31.6,hit(w)+.3],[35.2,ms(w,'picked',.1)],[35.7,ms(w,'done',-.2)]]})),
 {w:'a',in:36.6,out:40.2,pos:[1190,66,1.5],keys:[[37,ms('a','assign')],[39.3,ms('a','assign',1.5)],[41,ms('a','assign',1.8)]]},
 ...['a','b','c'].map((w,i)=>({w,in:40.7+i*.15,out:50.0,pos:[765+(i-1)*605,232,1.02],keys:[[42,ms(w,'wrapped',.3)],[46,ms(w,'gift',-.9)],[51,ms(w,'gift',-.3)]]})),
 {w:'a',in:50.8,out:64.4,pos:[1210,66,1.36],keys:[[52.2,ms('a','gift',-.2)],[57.6,ms('a','top5',-1.9)],[60.6,ms('a','top5')],[64.5,ms('a','top5',2)]]},
];
const T=(i,o,x,y,h,w)=>({i,o,x,y,h,w});
const L=(...a)=>a.map(s=>`<span class="l"><span>${s}</span></span>`).join('');
const TX=[
 T(1.05,5.9,120,70,`<h1>${L('엄마 생신날,')}</h1>`),T(3.1,5.9,120,222,`<h1>${L('홍삼이 세 상자 왔어요.')}</h1>`),
 T(6.9,10.6,120,120,`<h1>${L('물어보면 티가 나고,')}</h1>`),T(8.4,10.6,120,275,`<h1>${L('안 물어보면 겹치고.')}</h1>`),
 T(10.9,14.5,120,120,`<h1 style="font-size:260px">${L('pickbox')}</h1>`),T(11.5,14.5,130,440,`<h2>${L('각자 몰래 고르면','안 겹치게 나눠 드려요.')}</h2>`),
 T(15.2,24.2,120,300,`<h2>${L('선물방을 만들고','한 사람씩 초대해요.')}</h2><p>가입하지 않아도 되고, 닉네임만 써요.</p>`,900),
 T(25.4,29.5,0,56,`<h2 class="m">${L('엄마가 요즘 어떤지, 각자 골라요.')}</h2>`,1920),T(29.7,32.3,0,56,`<h2 class="m">${L('셋 다 홍삼부터 골랐지만, 서로는 몰라요.')}</h2>`,1920),T(32.5,35.6,0,56,`<h2 class="m">${L('그다음 단서는 저마다 달라요.')}</h2>`,1920),
 T(37,40.0,120,110,`<h2>${L('다 고르면 방 만든 사람이','“지금 나누기”를 눌러요.')}</h2>`,900),
 T(41.3,45.6,0,56,`<h2 class="m">${L('보자기를 풀면 내 담당이 나와요.')}</h2>`,1920),T(46.0,50.0,0,56,`<h2 class="m">${L('홍삼은 한 사람만. 셋 다 달라졌어요.')}</h2>`,1920),
 T(51.2,53.9,120,110,`<h2>${L('어떤 제품을 살지는','AI가 답한 기록에서 찾아요.')}</h2>`,1050),
 T(54.1,64.2,120,110,`<h2>${L('“홍삼 브랜드','어디가 좋아?”')}</h2>`,1050),
 T(57.6,64.2,120,850,`<h2 class="m">${L(`${GRID[1]}번 중 ${GRID[0]}번이 “${GRID[2]}”`)}</h2><p style="margin-top:6px">GenRank.com이 AI 6곳에 4주 동안 물은 기록이에요.<br>5위까지 순위와 기록 링크가 함께 나와요.</p>`,1050),
 T(65.5,99,120,200,`<h1 style="font-size:230px">${L('pickbox')}</h1>`),T(66.0,99,128,480,`<h2 class="m">${L('여럿이 주는 선물,','안 겹치게 나눠요.')}</h2>`),
 T(66.6,99,128,690,`<span class="pill">ai-hapui-l3sk.vercel.app</span><p>무료예요. 혼자 고를 때도 쓸 수 있어요.</p><p style="margin-top:4px;font-size:28px">데이터 출처: GenRank.com</p>`),
];
const LAB=[...[1.0,1.7,2.4].map((i,g)=>({i,o:5.7,x:960+(g-1)*605,y:1003,s:'홍삼'}))];
for(const x of TX){const e=document.createElement('div');e.className='x';e.style.cssText=`left:${x.x}px;top:${x.y}px;${x.w?`width:${x.w}px;`:''}${x.w===1920?'text-align:center;':''}`;e.innerHTML=x.h;$('#txt').append(e);x.e=e;x.ls=[...e.querySelectorAll('.l>span')];x.ps=[...e.querySelectorAll('p,.pill')]}
for(const x of LAB){const e=document.createElement('div');e.className='lab';e.style.cssText=`left:${x.x}px;top:${x.y}px;transform:translateX(-50%)`;e.textContent=x.s;$('#txt').append(e);x.e=e}
for(const x of PH){const e=document.createElement('div');e.className='ph';e.innerHTML='<div class="s"><img></div><div class="dot"></div>';$('#phs').append(e);x.e=e;x.g=e.querySelector('img');x.d=e.querySelector('.dot')}
const gl=$('#c').getContext('webgl',{antialias:true,alpha:false,preserveDrawingBuffer:true}),sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));return o},pr=gl.createProgram();
gl.attachShader(pr,sh(gl.VERTEX_SHADER,$('#vs').textContent));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,'precision mediump float;uniform vec3 C;void main(){gl_FragColor=vec4(C,1.);}'));gl.linkProgram(pr);gl.useProgram(pr);
const N=240,SG=260,d=[];for(let j=0;j<N;j++){const v=(j+.5)/N;for(let i=0;i<=SG;i++){const u=i/SG;if(!i)d.push(0,v,1);d.push(u,v,1,u,v,-1);if(i==SG)d.push(1,v,-1)}}
gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW);const at=gl.getAttribLocation(pr,'a');gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,3,gl.FLOAT,false,0,0);
const U={};for(const n of ['A','N','T','K','M','Q','G','O','C'])U[n]=gl.getUniformLocation(pr,n);
const drop=t=>{if(t<0)return 2.4;const h=1-cl(t/.55);return t<.55?2.4*(1-Math.pow(1-h,2)):.05*Math.exp(-(t-.55)*7)*Math.abs(Math.sin((t-.55)*14))};
window.seek=async t=>{
  let ci=COL.findLastIndex(c=>t>=c[0]-.7);if(ci<0)ci=0;const c1=COL[ci],c0=COL[Math.max(0,ci-1)],cm=ci?ss(c1[0]-.7,c1[0]+.35,t):1,col=j=>hx(c0[j]).map((x,i)=>mix(x,hx(c1[j])[i],cm));
  const bg=col(1),ln=col(2);document.body.style.setProperty('--t',`rgb(${col(3).map(Math.round)})`);
  let K=MOR.filter(m=>t>=m[1]).length,M=K<MOR.length?cl((t-MOR[K][0])/(MOR[K][1]-MOR[K][0])):0;
  gl.clearColor(...bg.map(x=>x/255),1);gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform1f(U.A,16/9);gl.uniform1f(U.N,N);gl.uniform1f(U.T,t);gl.uniform1f(U.K,Math.min(K,5));gl.uniform1f(U.M,K>5?1:M);gl.uniform1f(U.G,GRID[0]*ss(54.8,57.6,t));
  gl.uniform3f(U.O,drop(t-.5),drop(t-1.2),drop(t-1.9));gl.uniform3f(U.C,...ln.map(x=>x/255));gl.drawArrays(gl.TRIANGLE_STRIP,0,d.length/3);
  for(const x of TX){const on=t>=x.i-.02&&t<x.o;x.e.style.opacity=on?1-ss(x.o-.35,x.o,t):0;if(!on)continue;x.ls.forEach((e,i)=>e.style.transform=`translateY(${(1-out((t-x.i-i*.13)/.75))*110}%)`);x.ps.forEach((e,i)=>e.style.opacity=ss(x.i+.45+i*.2,x.i+1+i*.2,t))}
  for(const x of LAB)x.e.style.opacity=ss(x.i,x.i+.25,t)*(1-ss(x.o-.3,x.o,t));
  const w=[];
  for(const x of PH){const on=t>=x.in&&t<x.out;x.e.style.display=on?'':'none';if(!on)continue;
    const a=1-out((t-x.in)/.9),b=Math.pow(cl((t-x.out+.45)/.45),3);x.e.style.transform=`translate(${x.pos[0]}px,${x.pos[1]+a*1100-b*1200}px) scale(${x.pos[2]})`;
    const ks=x.keys;let r=ks[0][1];if(t>=ks.at(-1)[0])r=ks.at(-1)[1];else for(let i=0;i+1<ks.length;i++)if(t>=ks[i][0]&&t<ks[i+1][0])r=mix(ks[i][1],ks[i+1][1],(t-ks[i][0])/(ks[i+1][0]-ks[i][0]));
    r=cl(r*1000,0,R[x.w].len-1);const f=R[x.w].f,i=Math.max(0,f.findLastIndex(q=>q.t<=r)),q=f[i];
    if(x.src!==q.i){x.src=q.i;x.g.src='live2/'+q.i;w.push(x.g.decode())}
    const left=q.t+q.ms-r,pv=f[i-1],since=r-q.t;let o=0,z=1,tp=null;if(q.tap&&left<260){tp=q.tap;o=ss(260,120,left);z=1.5-.5*o}else if(pv?.tap&&since<180){tp=pv.tap;o=1-since/180;z=1+since/300}
    x.d.style.opacity=o;if(tp){x.d.style.left=tp[0]+'px';x.d.style.top=tp[1]+'px';x.d.style.transform=`scale(${z})`}}
  await Promise.all(w);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
};
