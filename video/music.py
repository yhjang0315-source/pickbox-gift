# 배경음: 천을 댄 피아노처럼 둥근 건반 소리와 낮은 화음만 쓴다. 계산으로 만들며 외부 음원은 없다
import numpy as np, wave
sr=48000;D=70.5;n=int(sr*D);X=np.zeros((n+sr*8,2))
def add(t,x,g,pan=0.):
    i=int(t*sr);X[i:i+len(x),0]+=x*g*np.cos((pan+1)*np.pi/4);X[i:i+len(x),1]+=x*g*np.sin((pan+1)*np.pi/4)
def key(m,d=3.6):  # 높은 배음일수록 여리고 빨리 사라진다
    f=440*2**((m-69)/12);t=np.arange(int(d*sr))/sr;x=np.zeros(len(t))
    for h,a in((1,1),(2,.22),(3,.06),(4,.015)):x+=a*np.sin(2*np.pi*f*h*t)*np.exp(-t*(1.1+.7*h)*(f/260)**.35)
    return x*np.minimum(1,t/.018)**2*np.minimum(1,(d-t)/.3)
def pad(ms,d):
    t=np.arange(int(d*sr))/sr;e=np.sin(np.pi/2*np.minimum(1,t/1.8))**2*np.sin(np.pi/2*np.minimum(1,(d-t)/1.8))**2
    return sum(np.sin(2*np.pi*440*2**((m-69)/12)*t+i)for i,m in enumerate(ms))*e/len(ms)
# 도입: 상자가 하나씩 놓일 때 낮은 음 하나씩, 질문 두 줄
for t,m in((1.05,48),(1.75,52),(2.45,55),(3.1,60),(6.9,64),(7.5,60),(8.4,62),(9.0,57)):add(t,key(m,4.5),.3)
add(.4,pad([48,55,60],6.6),.13);add(6.2,pad([45,52,60],5.2),.13)
C=[([48,55,64,67],[60,64,67,72]),([45,52,60,64],[60,64,69,72]),([41,53,57,60],[57,60,65,69]),([43,50,59,62],[59,62,67,71])]
P=[0,2,1,3,2,1];BAR=3.6;t=10.9;b=0                       # 한 마디 3.6초, 여섯 음씩 잔잔하게
while t<64.5:
    lo,hi=C[b%4];last=t+BAR>64.5
    add(t,pad(lo,BAR+2.4),.15);add(t,key(lo[0],4.5),.26)
    for i,p in enumerate(P):
        if last and i>2:break
        if 36.2<t+i*.6<40.2 and i%2:continue              # 나누기 전에는 비워 둔다
        add(t+i*.6,key(hi[p]),.17+.05*(i==0),(-.25,.25)[i%2])
    t+=BAR;b+=1
for i,m in enumerate((67,72,76)):add(45.5+i*.16,key(m),.15,(i-1)*.4)   # 세 선물
add(57.6,key(76),.14)
for i,m in enumerate((60,64,67,72)):add(65.5+i*.45,key(m,5),.24)
add(65.3,pad([48,55,64],5.2),.16)
x=X[:n].copy()
for d,g in((.043,.16),(.071,.13),(.113,.1),(.173,.07)):k=int(d*sr);x[k:]+=X[:n-k,::-1]*g
F=np.fft.rfft(x,axis=0);f=np.fft.rfftfreq(n,1/sr);F*=(1/np.sqrt(1+(f/1800)**4))[:,None];x=np.fft.irfft(F,n,axis=0)  # 고음을 깎는다
x*=.55/np.abs(x).max();x[:480]*=np.linspace(0,1,480)[:,None];x[-3*sr:]*=(np.linspace(1,0,3*sr)**1.5)[:,None]
w=wave.open('music.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes((x*32767).astype('<i2').tobytes());w.close()
