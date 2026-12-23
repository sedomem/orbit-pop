# Özgün müzik döngüleri ve ses efektleri (tamamen sentez)
import numpy as np,subprocess,os,sys
from scipy.signal import butter,sosfilt,fftconvolve
SR=44100;OUT='/home/claude/orbit/src/assets/audio';rng=np.random.default_rng(7)
def f(m):return 440*2**((m-69)/12)
def lp(x,c,o=2):return sosfilt(butter(o,min(c,SR*.45),'low',fs=SR,output='sos'),x,axis=0)
def hp(x,c,o=2):return sosfilt(butter(o,c,'high',fs=SR,output='sos'),x,axis=0)
def T(d):return np.arange(int(d*SR))/SR
def env(n,a,d,s,r,hold):
    t=np.arange(n)/SR;e=np.where(t<a,t/max(a,1e-4),s+(1-s)*np.exp(-(t-a)/d));e*=np.where(t>hold,np.exp(-(t-hold)/r),1);return e
def saw(fr,t,ph=0):
    x=np.zeros_like(t);k=1
    while k*fr<9000 and k<24:x+=np.sin(2*np.pi*k*fr*t+ph*k)/k;k+=1
    return x*.6
def pad(m,d):
    n=T(d+1.6);x=np.zeros((len(n),2))
    for i,c in enumerate((-9,-4,0,5,10)):v=saw(f(m)*2**(c/1200),n,rng.random()*6);p=.5+.1*(i-2)*1.6;x[:,0]+=v*(1-p);x[:,1]+=v*p
    x=lp(x,900+f(m)*1.3);return x*(env(len(n),.5,2,.8,.5,d))[:,None]*.16
def pluck(m,d=.5,b=1.):
    n=T(d+.5);fr=f(m);x=(np.sin(2*np.pi*fr*n+1.8*b*np.exp(-n*9)*np.sin(2*np.pi*fr*2*n))+.35*np.sin(2*np.pi*fr*3.01*n)*np.exp(-n*14))*np.exp(-n*5.2)*np.minimum(n/.003,1);return x*.30
def bell(m,d=1.8):
    n=T(d);fr=f(m);x=sum(a*np.sin(2*np.pi*fr*r*n)*np.exp(-n*k)for r,a,k in((1,1,2.6),(2.76,.45,4.5),(5.4,.22,8),(8.9,.1,13)));return x*np.minimum(n/.002,1)*.22
def lead(m,d):
    n=T(d+.3);v=1+.004*np.sin(2*np.pi*5.3*n)*np.minimum(n/.3,1);ph=2*np.pi*np.cumsum(f(m)*v)/SR;x=np.sin(ph)+.38*np.sin(2*ph)+.18*np.sin(3*ph)+.05*lp(rng.standard_normal(len(n)),3000);return x*env(len(n),.03,.5,.75,.10,d)*.20
def bass(m,d):
    n=T(d+.1);x=saw(f(m),n);x=lp(x,340)+.8*np.sin(2*np.pi*f(m)*n);return x*env(len(n),.006,.35,.6,.05,d)*.40
def kick():n=T(.32);return np.sin(2*np.pi*(46*n+ 95*(1-np.exp(-n*32))/32*1.6))*np.exp(-n*11)*.85
def snare():n=T(.22);return (hp(rng.standard_normal(len(n)),1500)*np.exp(-n*22)*.5+np.sin(2*np.pi*195*n)*np.exp(-n*26)*.4)*.55
def hat(o=0):n=T(.20 if o else .06);return hp(rng.standard_normal(len(n)),7500)*np.exp(-n*(16 if o else 70))*.16
def shaker():n=T(.09);return hp(rng.standard_normal(len(n)),5000)*np.sin(np.pi*np.minimum(n/.09,1))**2*.09
def verb(x,s=2.2,w=.25,c=5200):
    n=T(s);ir=np.stack([lp(rng.standard_normal(len(n)),c)*np.exp(-n*(5.5/s))for _ in(0,1)],1);ir/=np.sqrt((ir**2).sum(0));y=np.stack([fftconvolve(x[:,i],ir[:,i])for i in(0,1)],1);y[:len(x)]*=1;o=y*w;o[:len(x)]+=x;return o
class Mix:
    def __init__(s,sec):s.n=int(sec*SR);s.b={k:np.zeros((s.n+SR*5,2))for k in('dry','wet')}
    def add(s,x,t,g=1,p=0,bus='wet'):
        i=int(t*SR);x=np.stack([x*(1-max(p,0)),x*(1+min(p,0))],1)if x.ndim==1 else x;e=min(i+len(x),len(s.b[bus]));s.b[bus][i:e]+=x[:e-i]*g
    def out(s,loop=True):
        x=s.b['dry']+0;w=verb(s.b['wet'],2.6,.34);m=max(len(x),len(w));y=np.zeros((m,2));y[:len(x)]+=x;y[:len(w)]+=w
        if loop:
            tail=y[s.n:];o=y[:s.n].copy();k=0
            while k<len(tail):q=tail[k:k+s.n];o[:len(q)]+=q;k+=s.n
            y=o
        y=hp(y,32);y/=np.abs(y).max();return np.tanh(y*1.55)*.80
def save(x,n,br='80k',ch=2):
    x=np.clip(x,-1,1);p=(x*32767).astype('<i2').tobytes();subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(SR),'-ac',str(1 if x.ndim==1 else 2),'-i','-','-c:a','aac','-b:a',br,'-movflags','+faststart',f'{OUT}/{n}.m4a'],input=p,check=True);x.astype(np.float32).tofile(f'/tmp/w/{n}.f32')
# ---- müzik: (bpm, akorlar[4-8], dizi, karakter)
def song(name,bpm,ch,mel,style):
    b=60/bpm;bar=4*b;N0=len(ch);ch=ch*2;N=len(ch);M=Mix(N*bar);K,S,Hh,Ho,Sh=kick(),snare(),hat(),hat(1),shaker()
    for i,(root,q) in enumerate(ch):
        t=i*bar;iv={'M':(0,4,7,11),'m':(0,3,7,10),'s':(0,5,7,12),'7':(0,4,7,10)}[q]
        for k in iv[:3]+(iv[3],):M.add(pad(root+12+k,bar),t,.55)
        half=i%N0>=N0//2;B=i>=N0 and i<N0+N0//2
        # bas
        for s,(o,d)in{'groove':[(0,.7),(1.5,.4),(2,.7),(3.5,.4)],'drive':[(x*.5,.4)for x in range(8)],'slow':[(0,1.8),(2.5,1.2)]}[style['b']] and enumerate({'groove':[(0,.7),(1.5,.4),(2,.7),(3.5,.4)],'drive':[(x*.5,.4)for x in range(8)],'slow':[(0,1.8),(2.5,1.2)]}[style['b']]):M.add(bass(root-12+(12 if style['b']=='drive'and s%4==3 else 0),d*b),t+o*b,.62,0,'dry')
        # arpej
        pat=style['a']
        for s in range(16):
            k=pat[s%len(pat)]
            if k is None:continue
            nt=root+24+iv[k%4]+12*(k//4);M.add((bell(nt,1.2)if style.get('bell')else pluck(nt,.4,style.get('br',1))),t+s*b/4,.42*(1 if s%4==0 else .7),.55*np.sin(s*1.3+i))
        # ritim
        if style['d']>0 and not B:
            for x in((0,2)if style['d']<3 else(0,1,2,3)):M.add(K,t+x*b,.62,0,'dry')
            if style['d']==2:M.add(K,t+2.75*b,.4,0,'dry')
            for x in(1,3):M.add(S,t+x*b,.34 if half or style['d']>1 else .2,0,'wet')
            for x in range(8):M.add(Hh if x%2==0 else(Ho if x==7 else Hh),t+x*b/2,.6 if x%2 else .35,.2,'dry')
            for x in range(16):M.add(Sh,t+x*b/4,.7 if x%4==2 else .35,-.3,'dry')
    for(p,m,d)in mel:
        q=p+4*N0
        if p>=2*N0:M.add(lead(m,d*b)if style.get('lead',1)else bell(m,1.6),q*b,.55,.08);M.add(lead(m-5,d*b),q*b,.18,-.3)if style['d']>1 else None
        M.add(bell(m+12,1.4),q*b,.34,.25)
        M.add(lead(m,d*b)if style.get('lead',1)else bell(m,1.6),p*b,.55,.08);M.add(bell(m+12,1.0),p*b,.16,-.25)
    y=M.out();save(np.concatenate([y,y[:int(.5*SR)]]),name);print(name,round(N*bar,4));return y
A=[0,1,2,3,2,1,4,2]
def ml(s,base):  # "derece:süre" -> melodi
    o=[];t=0
    for w in s.split():
        n,d=w.split(':');d=float(d)
        if n!='-':o.append((t,base+int(n),d*.92))
        t+=d
    return o
song('title',96,[(50,'M'),(57,'M'),(47,'m'),(55,'M'),(50,'M'),(54,'m'),(55,'M'),(57,'s')],ml('4:1.5 7:.5 9:2 7:1 4:1 2:2 -1:1.5 2:.5 4:2 2:1 -1:1 -5:2  4:1 7:1 12:2 11:1 9:1 6:2 7:1.5 9:.5 11:1 7:1 9:3 -:1',74),{'b':'groove','a':[0,2,4,2,5,4,2,1],'d':1})
song('world1',104,[(52,'m'),(48,'M'),(55,'M'),(50,'M')]*2,ml('7:1 10:1 12:2 7:1.5 5:.5 3:2 7:1 10:1 14:1 12:1 10:1.5 7:.5 5:2 7:1 10:1 12:1 15:1 14:1.5 12:.5 7:2 10:1 7:1 5:1 7:1 2:3 -:1',71),{'b':'groove','a':[0,2,3,4,2,3,5,4],'d':2})
song('world2',92,[(49,'m'),(45,'M'),(52,'M'),(47,'M')]*2,ml('12:2 7:1 10:1 8:3 7:1 3:2 7:2 5:3 -:1 12:1 15:1 14:1 10:1 12:3 8:1 7:2 3:1 5:1 5:3 -:1',73),{'b':'slow','a':[0,1,2,3,4,5,6,5,4,3,2,1],'d':1,'bell':1,'lead':0})
song('world3',118,[(45,'m'),(45,'m'),(41,'M'),(43,'M')]*2,ml('0:.5 3:.5 7:1 5:.5 3:.5 5:1 0:.5 3:.5 7:1 10:1 7:1 8:1.5 7:.5 5:1 3:1 5:1 7:.5 5:.5 2:2 12:1 10:.5 7:.5 5:1 7:1 12:1 10:.5 7:.5 10:2 8:1 7:1 8:1 10:1 7:3 -:1',69),{'b':'drive','a':[0,None,2,0,3,None,2,1],'d':3,'br':2.2})
song('world4',88,[(53,'M'),(48,'M'),(50,'m'),(46,'M')]*2,ml('7:2 9:1 7:1 4:3 -:1 5:2 9:1 7:1 2:3 -:1 12:2 11:1 7:1 9:3 4:1 5:1 7:1 9:1 12:1 7:3 -:1',77),{'b':'slow','a':[0,2,4,3,5,4],'d':1,'bell':1})
song('world5',110,[(47,'m'),(43,'M'),(50,'M'),(54,'7')]*2,ml('0:1 7:1 3:1 2:1 0:1 8:1 7:2 3:1 7:1 10:1 7:1 11:2 7:1 5:1 12:1 7:1 15:1 14:1 12:1 8:1 12:2 10:1 7:1 3:1 5:1 7:3 -:1',71),{'b':'drive','a':[0,3,1,2,5,2,4,3],'d':3,'br':1.7})
song('boss',132,[(40,'m'),(40,'m'),(41,'M'),(43,'M'),(40,'m'),(44,'m'),(41,'M'),(47,'7')],ml('0:.5 0:.5 3:1 0:.5 0:.5 6:1 0:.5 0:.5 7:1 6:1 3:1 1:1.5 5:.5 8:2 7:1 3:1 -1:2 12:1 10:1 7:1 6:1 8:1 11:1 8:2 13:1.5 12:.5 8:2 11:1 7:1 11:2',76),{'b':'drive','a':[0,None,0,2,None,0,1,None],'d':3,'br':3})
# ---- efektler (tek dosya: her biri ayrı)
def fx(n,x,w=.18,s=1.1,pk=.8):
    x=np.stack([x,x],1)if x.ndim==1 else x;y=verb(np.pad(x,((0,int(SR*.05)),(0,0))),s,w);e=np.abs(y).max(1);k=np.where(e>e.max()*.004)[0][-1]+1;y=y[:k]/np.abs(y).max()*pk;m=int(.01*SR);y[-m:]*=np.linspace(1,0,m)[:,None];save(y.mean(1),n,'56k')
n=T(.22);b=np.sin(2*np.pi*np.cumsum(300+900*np.exp(-n*0)*np.minimum(n/.05,1)*np.exp(-n*4))/SR)*np.exp(-n*26);nz=hp(lp(rng.standard_normal(len(n)),6000),1200)*np.exp(-n*70)*.7;fx('pop',b+nz,.10,.5)
n=T(.30);fx('shoot',lp(rng.standard_normal(len(n)),2500)*np.exp(-n*14)*np.minimum(n/.01,1)*.8+np.sin(2*np.pi*np.cumsum(140+420*np.exp(-n*18))/SR)*np.exp(-n*12),.12,.6,.7)
n=T(.12);fx('bounce',np.sin(2*np.pi*np.cumsum(620+260*np.exp(-n*40))/SR)*np.exp(-n*34),.15,.6,.5)
n=T(.12);fx('snap',np.sin(2*np.pi*np.cumsum(210+260*np.exp(-n*60))/SR)*np.exp(-n*32)+hp(rng.standard_normal(len(n)),2500)*np.exp(-n*130)*.5,.10,.4,.6)
n=T(.45);x=np.zeros(len(n))
for k in range(16):i=int(rng.random()**1.6*.22*SR);d=n[:len(n)-i];x[i:]+=np.sin(2*np.pi*(2200+rng.random()*5200)*d)*np.exp(-d*(24+rng.random()*30))*rng.random()
fx('crack',x+hp(rng.standard_normal(len(n)),3500)*np.exp(-n*34),.2,.9,.7)
n=T(1.3);x=np.sin(2*np.pi*np.cumsum(34+110*np.exp(-n*9))/SR)*np.exp(-n*3.6)*1.3+lp(rng.standard_normal(len(n)),1400)*np.exp(-n*5)*1.1+hp(rng.standard_normal(len(n)),2500)*np.exp(-n*16)*.5;fx('boom',np.tanh(x*1.3),.22,1.8,.9)
n=T(.7);x=hp(rng.standard_normal(len(n)),1800)*(rng.random(len(n))<.22)*np.exp(-n*7)*1.3+saw(92,n)*np.exp(-n*8)*(.5+.5*np.sign(np.sin(2*np.pi*47*n)));fx('zap',np.tanh(x),.2,1.2,.8)
n=T(1.0);x=lp(rng.standard_normal(len(n)),2600)*np.sin(np.pi*np.minimum(n/1.0,1))**.6;fx('fire',x*(1+.6*np.sin(2*np.pi*17*n)),.15,1,.7)
def arp(ns,dt,g=bell,d=1.3):
    L=int((dt*len(ns)+d+.2)*SR);x=np.zeros(L)
    for i,m in enumerate(ns):q=g(m,d);k=int(i*dt*SR);x[k:k+len(q)]+=q[:L-k]
    return x
fx('power',arp([72,76,79,84,88],.055),.3,1.4,.7);fx('star',arp([84,91],.05),.35,1.6,.7);fx('coin',arp([88,95],.06,bell,.5),.15,.6,.5);fx('core',arp([79,84,88,91,96],.07),.4,2,.75)
fx('click',arp([84],.01,pluck,.10),.05,.3,.4)
def fan(ns,dt,last):
    L=int((dt*len(ns)+last+1.5)*SR);x=np.zeros(L)
    for i,c in enumerate(ns):
        for m in c:q=lead(m,dt*.8 if i<len(ns)-1 else last)+.5*np.pad(bell(m+12,1.4),(0,0))[:0].sum();k=int(i*dt*SR);x[k:k+len(q)]+=q;bq=bell(m+12,1.4);x[k:k+len(bq)]+=bq*.6
    return x
fx('win',fan([(62,66,69),(62,66,69),(64,67,71),(66,69,74),(69,74,78,81)],.15,.9),.35,2.2,.85);fx('lose',fan([(65,68),(64,67),(62,65),(57,60,64)],.24,.8),.35,2,.6)
n=T(1.1);x=lp(saw(70,n)+saw(74.5,n)+saw(52,n),700)*env(len(n),.08,.6,.5,.12,.7)*(1+.5*np.sin(2*np.pi*23*n));fx('boss_hit',np.tanh(x*1.6)+np.sin(2*np.pi*np.cumsum(50+120*np.exp(-n*14))/SR)*np.exp(-n*7),.25,1.4,.85)
n=T(.55);fx('whoosh',lp(hp(rng.standard_normal(len(n)),500),3800)*np.sin(np.pi*n/.55)**2,.2,.9,.5)
