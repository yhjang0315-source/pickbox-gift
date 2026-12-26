# 배경음: 가야금처럼 뜯는 소리와 나무 두드리는 소리를 계산으로 만든다(외부 음원 없음)
import numpy as np, wave
sr=44100;D=70.5;n=int(sr*D);L=np.zeros(n+sr*4);Rr=np.zeros(n+sr*4);rng=np.random.default_rng(7);B=60/104
def add(t,x,g=1,pan=0):
    i=int(t*sr);L[i:i+len(x)]+=x*g*np.sqrt((1-pan)/2)*1.4;Rr[i:i+len(x)]+=x*g*np.sqrt((1+pan)/2)*1.4
def pluck(f,d=1.8,b=.5):
    N=int(sr/f);x=rng.uniform(-1,1,N);x=np.convolve(x,np.ones(5)/5,'same');m=int(d*sr);y=np.empty(m);buf=x.copy();
    # Karplus-Strong을 한 주기씩
    k=0
    while k<m:
        e=min(N,m-k);y[k:k+e]=buf[:e];buf=.996*((1-b)*buf+b*np.roll(buf,1));k+=N
    y*=np.minimum(1,np.linspace(0,m/200,m));y[-2000:]*=np.linspace(1,0,2000);return y
def wood(f=900,d=.09):
    t=np.arange(int(d*sr))/sr;return np.sin(2*np.pi*f*t)*np.exp(-t*60)
def drum(d=.45):
    t=np.arange(int(d*sr))/sr;return np.sin(2*np.pi*(52*t+22*(1-np.exp(-t*22))/22*3))*np.exp(-t*9)
def shk(d=.06):
    t=np.arange(int(d*sr))/sr;x=rng.normal(0,1,len(t));return np.diff(x,prepend=0)*np.exp(-t*70)
def bell(f,d=2.2):
    t=np.arange(int(d*sr))/sr;return (np.sin(2*np.pi*f*t)+.4*np.sin(2*np.pi*f*2.76*t)*np.exp(-t*4))*np.exp(-t*2.6)
def pad(fs,d):
    t=np.arange(int(d*sr))/sr;e=np.minimum(1,t/1.2)*np.minimum(1,(d-t)/1.2);return sum(np.sin(2*np.pi*f*t+.3*np.sin(2*np.pi*.25*t))+.25*np.sin(4*np.pi*f*t) for f in fs)*e/len(fs)
G=196.;sc=[0,2,4,7,9,12,14,16,19,21];F=lambda i:G*2**(sc[i]/12)
# 도입: 상자 셋
for i,t in enumerate([1.05,1.75,2.45]):add(t,drum(),.75);add(t,pluck(F([0,0,0][i])),.5);add(t,wood(500),.3)
for t,i in [(6.9,4),(7.25,3),(8.4,2),(8.75,1)]:add(t,pluck(F(i)),.42)
add(10.9,bell(F(5)),.16);add(10.9,drum(),.6);add(10.9,pluck(F(0)),.5);add(11.0,pluck(F(3)),.4);add(11.1,pluck(F(5)),.4)
ch=[[0,3,5,7,5,3],[4,7,9,7,5,4],[2,3,7,8,7,3],[1,3,6,7,6,3]];bs=[0,4,2,1];st=12.8;b=0
while st+b*B<63.9:
    t=st+b*B;bar=b//4;c=ch[bar%4];q=b%4;hush=36.2<t<40.4
    for h in range(2):
        i=c[(b*2+h)%6]
        if not hush or h==0:add(t+h*B/2,pluck(F(i),1.5),.3+.06*(h==0),(-.35,.35)[h])
    if q==0:add(t,pad([F(bs[bar%4])/2,F(bs[bar%4])/2*1.5],B*4.6),.085);add(t,pluck(F(bs[bar%4])/2,2),.42)
    if t>24.6 and not hush:
        if q in(0,2):add(t,drum(),.5 if q==0 else .32)
        if q in(1,3):add(t,wood(780),.16,.2)
        for h in range(2):add(t+h*B/2,shk(),.035,-.3)
    b+=1
for i in range(14):add(37.6+i*.17,shk(),.02+.006*i)          # 나누기 전 긴장
add(40.4,drum(),.9);[add(40.4+i*.06,pluck(F(k)),.36,(i-2)*.2) for i,k in enumerate([0,3,5,7,9])]
for i,t in enumerate([45.4,45.55,45.7]):add(t,bell(F([5,7,9][i])),.13,(i-1)*.6)   # 세 선물
for i in range(21):add(54.8+2.8*i/21+.1,wood(620+i*22),.13,-.4)                 # 스물한 칸
add(57.6,bell(F(7)),.14)
for i,k in enumerate([0,3,5,7,9,7,5]):add(65.5+i*B/2,pluck(F(k),3),.4,(i%3-1)*.3)
add(65.5,drum(),.6);add(65.5,pad([F(0)/2,F(3)/2,F(5)/2],5),.12);add(67.7,bell(F(5),2.6),.15)
x=np.stack([L,Rr],1)[:n]
# 짧은 울림
for d,g in((.031,.18),(.047,.14),(.083,.1),(.127,.07)):k=int(d*sr);x[k:,0]+=x[:-k,1]*g;x[k:,1]+=x[:-k,0]*g
x=np.tanh(x/np.percentile(np.abs(x),99.7)*.8);x[-int(1.5*sr):]*=np.linspace(1,0,int(1.5*sr))[:,None];x[:200]*=np.linspace(0,1,200)[:,None]
w=wave.open('music.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes((x*30000).astype('<i2').tobytes());w.close()
